import type { Playlist, Track } from './types';

export interface SheetRequest {
  title: string;
  tracks: Track[];
  /** Presente quando o menu foi aberto dentro de uma playlist. */
  inPlaylist?: { playlist: Playlist; index: number };
}

/** O menu de ações de faixas; só existe um, aberto por qualquer tela. */
export const sheet = $state<{ request: SheetRequest | null }>({ request: null });
