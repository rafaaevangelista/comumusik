import { parseFromTokenizer, selectCover } from 'music-metadata';
import { AbstractTokenizer, EndOfStreamError, type IReadChunkOptions } from 'strtok3';
import { baseName, mimeOf } from './formats';
import type { RemoteFile, Track } from './types';

export type ReadBytes = (start: number, end: number) => Promise<Uint8Array>;

const CHUNK = 128 * 1024;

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

  #chunk(index: number) {
    let chunk = this.#chunks.get(index);
    if (!chunk) {
      const start = index * CHUNK;
      chunk = this.#read(start, Math.min(start + CHUNK, this.fileInfo.size) - 1);
      this.#chunks.set(index, chunk);
    }
    return chunk;
  }

  async peekBuffer(target: Uint8Array, options?: IReadChunkOptions) {
    const { length, position, mayBeLess } = this.normalizeOptions(target, options);
    const end = Math.min(position + length, this.fileInfo.size);
    const available = Math.max(0, end - position);
    if (available < length && !mayBeLess) throw new EndOfStreamError();
    if (!available) return 0;
    const first = Math.floor(position / CHUNK);
    const last = Math.floor((end - 1) / CHUNK);
    const indexes = Array.from({ length: last - first + 1 }, (_, i) => first + i);
    const chunks = await Promise.all(indexes.map((i) => this.#chunk(i)));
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

export async function readTags(file: Pick<RemoteFile, 'name' | 'size'>, read: ReadBytes) {
  const { common, format } = await parseFromTokenizer(new RemoteTokenizer(file, read), {
    // OGG e Opus só informam a duração no fim do arquivo; o MP3 pode ser estimado sem baixar tudo.
    duration: true,
    estimateDuration: true,
  });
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
  return { tags, picture: selectCover(common.picture) };
}
