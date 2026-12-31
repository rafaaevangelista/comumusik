import type { Track } from './types';

export interface Album {
  key: string;
  title: string;
  artist: string;
  year: number;
  coverId: string;
  tracks: Track[];
}

export interface Artist {
  name: string;
  albums: Album[];
  /** Todas as faixas da pessoa ou grupo, inclusive em coletâneas. */
  tracks: Track[];
}

const collator = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' });

/** Sem acentos nem maiúsculas: "joao" encontra "João". */
export const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export const albumKey = (t: Pick<Track, 'album' | 'albumArtist'>) => `${fold(t.albumArtist)}|${fold(t.album)}`;

/** Por artista, álbum, disco e faixa; o que não tem artista vai para o fim. */
export function sortTracks(tracks: Track[]): Track[] {
  return tracks.sort(
    (a, b) =>
      Number(!a.albumArtist) - Number(!b.albumArtist) ||
      collator.compare(a.albumArtist, b.albumArtist) ||
      a.year - b.year ||
      collator.compare(a.album, b.album) ||
      a.discNo - b.discNo ||
      a.trackNo - b.trackNo ||
      collator.compare(a.title, b.title),
  );
}

export function groupAlbums(sorted: Track[]): Album[] {
  const albums = new Map<string, Album>();
  for (const t of sorted) {
    if (!t.album) continue;
    const key = albumKey(t);
    let album = albums.get(key);
    if (!album) {
      album = { key, title: t.album, artist: t.albumArtist, year: t.year, coverId: '', tracks: [] };
      albums.set(key, album);
    }
    album.coverId ||= t.coverId;
    album.tracks.push(t);
  }
  for (const a of albums.values()) {
    a.tracks.sort((x, y) => x.discNo - y.discNo || x.trackNo - y.trackNo || collator.compare(x.title, y.title));
  }
  return [...albums.values()];
}

export function groupArtists(sorted: Track[]): Artist[] {
  const byName = new Map<string, { name: string; tracks: Track[] }>();
  for (const t of sorted) {
    for (const name of new Set([t.artist, t.albumArtist].filter(Boolean))) {
      const entry = byName.get(fold(name)) ?? { name, tracks: [] };
      if (entry.tracks.at(-1) !== t) entry.tracks.push(t);
      byName.set(fold(name), entry);
    }
  }
  return [...byName.values()]
    .map((a) => ({ ...a, albums: groupAlbums(a.tracks) }))
    .sort((a, b) => collator.compare(a.name, b.name));
}

export function searchTracks(tracks: Track[], text: string): Track[] {
  const words = fold(text).split(/\s+/).filter(Boolean);
  if (!words.length) return tracks;
  return tracks.filter((t) => {
    const haystack = fold(`${t.title} ${t.artist} ${t.albumArtist} ${t.album}`);
    return words.every((w) => haystack.includes(w));
  });
}

export const countTracks = (n: number) => `${n} ${n === 1 ? 'faixa' : 'faixas'}`;

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '–';
  const s = Math.round(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}
