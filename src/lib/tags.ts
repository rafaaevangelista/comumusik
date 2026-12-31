import { type IOptions, parseFromTokenizer, selectCover } from 'music-metadata';
import { AbstractTokenizer, EndOfStreamError, type IReadChunkOptions } from 'strtok3';
import { baseName, mimeOf } from './formats';
import type { RemoteFile, Track } from './types';

export type ReadBytes = (start: number, end: number) => Promise<Uint8Array>;

const CHUNK = 256 * 1024;

/**
 * Dá ao leitor de tags acesso aleatório ao arquivo remoto baixando só os blocos
 * que ele pede, em vez do arquivo inteiro.
 */
export class RemoteTokenizer extends AbstractTokenizer {
  fileInfo: { size: number; path: string; mimeType: string };
  #read: ReadBytes;
  #chunks = new Map<number, Promise<Uint8Array>>();

  constructor(file: Pick<RemoteFile, 'name' | 'size'>, read: ReadBytes) {
    super();
    this.fileInfo = { size: file.size, path: file.name, mimeType: mimeOf(file.name) };
    this.#read = read;
  }

  supportsRandomAccess() {
    return true;
  }

  setPosition(position: number) {
    this.position = position;
  }

  /** Pede de uma vez cada sequência de blocos que falta: cada pedido à nuvem custa caro. */
  #load(first: number, last: number) {
    for (let i = first; i <= last; i++) {
      if (this.#chunks.has(i)) continue;
      const from = i;
      while (i < last && !this.#chunks.has(i + 1)) i++;
      const run = this.#read(from * CHUNK, Math.min((i + 1) * CHUNK, this.fileInfo.size) - 1);
      for (let k = from; k <= i; k++) {
        const start = (k - from) * CHUNK;
        this.#chunks.set(k, run.then((bytes) => bytes.subarray(start, start + CHUNK)));
      }
    }
  }

  async peekBuffer(target: Uint8Array, options?: IReadChunkOptions) {
    const { length, position, mayBeLess } = this.normalizeOptions(target, options);
    const end = Math.min(position + length, this.fileInfo.size);
    const available = Math.max(0, end - position);
    if (available < length && !mayBeLess) throw new EndOfStreamError();
    if (!available) return 0;
    const first = Math.floor(position / CHUNK);
    const last = Math.floor((end - 1) / CHUNK);
    this.#load(first, last);
    const chunks = await Promise.all(Array.from({ length: last - first + 1 }, (_, i) => this.#chunks.get(first + i)!));
    chunks.forEach((chunk, i) => {
      const chunkStart = (first + i) * CHUNK;
      const from = Math.max(position, chunkStart);
      const to = Math.min(end, chunkStart + CHUNK);
      target.set(chunk.subarray(from - chunkStart, to - chunkStart), from - position);
    });
    return available;
  }

  async readBuffer(target: Uint8Array, options?: IReadChunkOptions) {
    const { position } = this.normalizeOptions(target, options);
    const read = await this.peekBuffer(target, options);
    this.position = position + read;
    return read;
  }
}

export type Tags = Pick<
  Track,
  'title' | 'artist' | 'albumArtist' | 'album' | 'trackNo' | 'discNo' | 'year' | 'duration'
>;

export const VARIOUS = 'Vários artistas';

/** Usado até as tags serem lidas, e quando o arquivo não tem tags. */
export const defaultTags = (name: string): Tags => ({
  title: baseName(name),
  artist: '',
  albumArtist: '',
  album: '',
  trackNo: 0,
  discNo: 0,
  year: 0,
  duration: 0,
});

/** Lê as tags; `picture` busca a capa, que pode ser bem maior que todo o resto. */
export async function readTags(file: Pick<RemoteFile, 'name' | 'size'>, read: ReadBytes) {
  // As leituras seguintes reaproveitam os blocos que a primeira já baixou.
  const tokenizer = new RemoteTokenizer(file, read);
  const parse = (options: IOptions) => {
    tokenizer.setPosition(0);
    return parseFromTokenizer(tokenizer, options);
  };
  // OGG e Opus só informam a duração no fim do arquivo; o MP3 pode ser estimado sem baixar tudo.
  const options: IOptions = { duration: true, estimateDuration: true, skipCovers: true };
  let { common, format } = await parse({ ...options, skipPostHeaders: true });
  // Tags no fim do arquivo (ID3v1, APE) são raras: só procuramos quando não há no começo.
  if (!common.title) ({ common, format } = await parse(options));
  const artist = common.artist?.trim() ?? '';
  const tags: Tags = {
    title: common.title?.trim() || baseName(file.name),
    artist,
    albumArtist: common.albumArtist?.trim() || (common.compilation ? VARIOUS : artist),
    album: common.album?.trim() ?? '',
    trackNo: common.trackNumber ?? 0,
    discNo: common.discNumber ?? 0,
    year: common.year ?? 0,
    duration: format.duration ?? 0,
  };
  const picture = async () => selectCover((await parse({ skipPostHeaders: true })).common.picture);
  return { tags, picture };
}
