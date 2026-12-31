import { saveCover } from './covers';
import { db } from './db';
import { AuthError, RemoteError } from './errors';
import { albumKey } from './organize';
import { fetchFile, listFiles } from './remote';
import { defaultTags, readTags, type Tags } from './tags';
import type { RemoteFile, Source, Track } from './types';

export interface SyncEvents {
  /** A lista de faixas desta nuvem mudou (novas, removidas). */
  onList(tracks: Track[]): void;
  onTrack(track: Track): void;
  onProgress(done: number, total: number): void;
}

const PARALLEL = 8;

export const trackId = (sourceId: string, remoteId: string) => `${sourceId}:${remoteId}`;

/** Compara o que a nuvem tem com o que já conhecemos. */
export function reconcile(sourceId: string, remote: RemoteFile[], known: Track[]) {
  const old = new Map(known.map((t) => [t.id, t]));
  const tracks = remote.map((file): Track => {
    const id = trackId(sourceId, file.remoteId);
    const before = old.get(id);
    old.delete(id);
    if (before?.version === file.version) return { ...before, ...file };
    return { ...file, id, sourceId, tagged: false, coverId: '', ...defaultTags(file.name) };
  });
  return { tracks, removed: [...old.keys()] };
}

/** Capas por álbum. Guarda promessas, para faixas lidas ao mesmo tempo esperarem a mesma capa. */
type AlbumCovers = Map<string, Promise<string>>;

/** A capa costuma se repetir em todas as faixas do álbum: baixamos só a da primeira que tiver. */
async function albumCover(covers: AlbumCovers, tags: Tags, load: () => Promise<string>): Promise<string> {
  if (!tags.album) return load();
  const key = albumKey(tags);
  const before = covers.get(key);
  const cover = before ? before.catch(() => '').then((id) => id || load()) : load();
  covers.set(key, cover);
  return cover;
}

async function tagTrack(source: Source, track: Track, covers: AlbumCovers): Promise<Track> {
  let failure: unknown;
  const read = async (start: number, end: number) => {
    try {
      const res = await fetchFile(source, track.remoteId, `bytes=${start}-${end}`);
      const bytes = new Uint8Array(await res.arrayBuffer());
      // Um servidor sem suporte a Range devolve o arquivo todo, com status 200.
      return res.status === 206 ? bytes : bytes.subarray(start, end + 1);
    } catch (e) {
      failure = e;
      throw e;
    }
  };
  try {
    const { tags, picture } = await readTags(track, read);
    const coverId = await albumCover(covers, tags, async () => {
      const image = await picture();
      return image ? saveCover(image.data, image.format) : '';
    });
    return { ...track, ...tags, coverId, tagged: true };
  } catch {
    // Falha de rede: a faixa fica sem tags e tentamos na próxima sincronização.
    if (failure instanceof AuthError) throw failure;
    if (failure) throw new RemoteError(`Não foi possível ler ${track.name}.`);
    // Arquivo ilegível: fica com o nome do arquivo, sem insistir.
    return { ...track, tagged: true };
  }
}

/** Atualiza a biblioteca com uma nuvem. Devolve quantas faixas ficaram para a próxima vez. */
export async function syncSource(source: Source, events: SyncEvents, signal: AbortSignal): Promise<number> {
  const remote = await listFiles(source);
  signal.throwIfAborted();
  const d = await db();
  const known = await d.getAllFromIndex('tracks', 'sourceId', source.id);
  signal.throwIfAborted();
  const { tracks, removed } = reconcile(source.id, remote, known);
  const tx = d.transaction('tracks', 'readwrite');
  for (const id of removed) void tx.store.delete(id);
  for (const track of tracks) void tx.store.put(track);
  await tx.done;
  events.onList(tracks);

  const covers: AlbumCovers = new Map();
  for (const t of tracks) if (t.tagged && t.album && t.coverId) covers.set(albumKey(t), Promise.resolve(t.coverId));

  const pending = tracks.filter((t) => !t.tagged);
  let next = 0;
  let done = 0;
  let failed = 0;
  events.onProgress(0, pending.length);
  await Promise.all(
    Array.from({ length: PARALLEL }, async () => {
      while (next < pending.length) {
        signal.throwIfAborted();
        const track = pending[next++]!;
        try {
          const tagged = await tagTrack(source, track, covers);
          signal.throwIfAborted();
          await d.put('tracks', tagged);
          events.onTrack(tagged);
        } catch (e) {
          if (!(e instanceof RemoteError)) throw e;
          failed++;
        }
        events.onProgress(++done, pending.length);
      }
    }),
  );
  return failed;
}
