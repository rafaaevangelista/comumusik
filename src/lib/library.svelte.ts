import { SvelteMap, SvelteSet } from 'svelte/reactivity';
import { db } from './db';
import { AuthError, RemoteError } from './errors';
import { type Album, groupAlbums, groupArtists, searchTracks, sortTracks } from './organize';
import { fetchFile } from './remote';
import { syncSource } from './sync';
import type { Playlist, Source, Track } from './types';

export interface SyncState {
  running: boolean;
  text: string;
  error: string;
}

const message = (e: unknown) =>
  e instanceof AuthError || e instanceof RemoteError ? e.message : `Algo deu errado: ${String(e)}`;

/** Tudo o que a interface mostra: um espelho em memória do banco local. */
class Library {
  ready = $state(false);
  sources = $state.raw<Source[]>([]);
  playlists = $state.raw<Playlist[]>([]);
  tracks = $state.raw(new Map<string, Track>());
  offline = new SvelteSet<string>();
  downloading = new SvelteSet<string>();
  sync = new SvelteMap<string, SyncState>();
  notice = $state('');

  all = $derived(sortTracks([...this.tracks.values()]));
  albums = $derived(groupAlbums(this.all));
  artists = $derived(groupArtists(this.all));

  #running = new Map<string, AbortController>();
  #dirty = new Map<string, Track>();
  #flushTimer = 0;
  #noticeTimer = 0;

  async load() {
    const d = await db();
    const [sources, playlists, tracks, offline] = await Promise.all([
      d.getAll('sources'),
      d.getAll('playlists'),
      d.getAll('tracks'),
      d.getAllKeys('offline'),
    ]);
    this.sources = sources;
    this.playlists = playlists.sort((a, b) => a.name.localeCompare(b.name));
    this.tracks = new Map(tracks.map((t) => [t.id, t]));
    for (const id of offline) this.offline.add(id);
    this.ready = true;
  }

  search(text: string): Track[] {
    return searchTracks(this.all, text);
  }

  album(key: string): Album | undefined {
    return this.albums.find((a) => a.key === key);
  }

  /** As faixas que ainda existem, na ordem pedida. */
  resolve(ids: string[]): Track[] {
    return ids.flatMap((id) => this.tracks.get(id) ?? []);
  }

  notify(text: string) {
    this.notice = text;
    clearTimeout(this.#noticeTimer);
    this.#noticeTimer = window.setTimeout(() => (this.notice = ''), 6000);
  }

  // --- nuvens ---

  async saveSource(source: Source) {
    await (await db()).put('sources', source);
    const known = this.sources.some((s) => s.id === source.id);
    this.sources = known ? this.sources.map((s) => (s.id === source.id ? source : s)) : [...this.sources, source];
    void navigator.storage?.persist?.();
    void this.syncOne(source);
  }

  async removeSource(source: Source) {
    this.#running.get(source.id)?.abort();
    const d = await db();
    const ids = await d.getAllKeysFromIndex('tracks', 'sourceId', source.id);
    const tx = d.transaction(['sources', 'tokens', 'tracks', 'offline'], 'readwrite');
    void tx.objectStore('sources').delete(source.id);
    void tx.objectStore('tokens').delete(source.id);
    for (const id of ids) {
      void tx.objectStore('tracks').delete(id);
      void tx.objectStore('offline').delete(id);
    }
    await tx.done;
    this.sources = this.sources.filter((s) => s.id !== source.id);
    this.sync.delete(source.id);
    this.#replaceTracks(source.id, []);
  }

  syncAll() {
    for (const s of this.sources) void this.syncOne(s);
  }

  async syncOne(source: Source) {
    this.#running.get(source.id)?.abort();
    const controller = new AbortController();
    this.#running.set(source.id, controller);
    const set = (state: SyncState) => {
      if (!controller.signal.aborted) this.sync.set(source.id, state);
    };
    set({ running: true, text: 'Procurando músicas…', error: '' });
    try {
      const failed = await syncSource(
        source,
        {
          onList: (tracks) => this.#replaceTracks(source.id, tracks),
          onTrack: (track) => this.#queueTrack(track),
          onProgress: (done, total) => {
            if (total) set({ running: true, text: `Lendo tags: ${done} de ${total}`, error: '' });
          },
        },
        controller.signal,
      );
      const error = failed ? `${failed} arquivos não puderam ser lidos. Atualize para tentar de novo.` : '';
      set({ running: false, text: '', error });
    } catch (e) {
      set({ running: false, text: '', error: message(e) });
    } finally {
      if (this.#running.get(source.id) === controller) this.#running.delete(source.id);
    }
  }

  #replaceTracks(sourceId: string, tracks: Track[]) {
    const next = new Map([...this.tracks].filter(([, t]) => t.sourceId !== sourceId));
    for (const t of tracks) next.set(t.id, t);
    for (const [id, t] of this.#dirty) if (t.sourceId === sourceId) this.#dirty.delete(id);
    for (const id of this.offline) if (!next.has(id)) void this.removeOffline([id]);
    this.tracks = next;
  }

  /** Junta as faixas recém-lidas, para não reordenar a biblioteca inteira a cada uma. */
  #queueTrack(track: Track) {
    this.#dirty.set(track.id, track);
    this.#flushTimer ||= window.setTimeout(() => {
      this.#flushTimer = 0;
      const next = new Map(this.tracks);
      for (const [id, t] of this.#dirty) next.set(id, t);
      this.#dirty.clear();
      this.tracks = next;
    }, 1500);
  }

  // --- offline ---

  async download(tracks: Track[]) {
    const wanted = tracks.filter((t) => !this.offline.has(t.id) && !this.downloading.has(t.id));
    for (const t of wanted) this.downloading.add(t.id);
    void navigator.storage?.persist?.();
    try {
      for (const track of wanted) {
        const source = this.sources.find((s) => s.id === track.sourceId);
        if (!source) continue;
        const blob = await (await fetchFile(source, track.remoteId)).blob();
        if (track.size && blob.size !== track.size) throw new RemoteError(`Download incompleto de ${track.title}.`);
        // A nuvem pode ter sido removida durante o download.
        if (!this.tracks.has(track.id)) continue;
        await (await db()).put('offline', blob, track.id);
        this.offline.add(track.id);
        this.downloading.delete(track.id);
      }
    } catch (e) {
      const full = e instanceof DOMException && e.name === 'QuotaExceededError';
      this.notify(full ? 'Não há espaço neste aparelho para mais músicas.' : message(e));
    } finally {
      for (const t of wanted) this.downloading.delete(t.id);
    }
  }

  async removeOffline(ids: string[]) {
    for (const id of ids) this.offline.delete(id);
    const tx = (await db()).transaction('offline', 'readwrite');
    for (const id of ids) void tx.store.delete(id);
    await tx.done;
  }

  // --- playlists ---

  async savePlaylist(playlist: Playlist) {
    await (await db()).put('playlists', playlist);
    this.playlists = [...this.playlists.filter((p) => p.id !== playlist.id), playlist].sort((a, b) =>
      a.name.localeCompare(b.name),
    );
  }

  async createPlaylist(name: string, trackIds: string[] = []) {
    const playlist: Playlist = { id: crypto.randomUUID(), name, trackIds };
    await this.savePlaylist(playlist);
    return playlist;
  }

  async addToPlaylist(playlist: Playlist, trackIds: string[]) {
    await this.savePlaylist({ ...playlist, trackIds: [...playlist.trackIds, ...trackIds] });
    this.notify(`Adicionado a ${playlist.name}.`);
  }

  async removePlaylist(playlist: Playlist) {
    await (await db()).delete('playlists', playlist.id);
    this.playlists = this.playlists.filter((p) => p.id !== playlist.id);
  }
}

export const library = new Library();
