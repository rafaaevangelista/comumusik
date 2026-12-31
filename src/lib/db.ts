import { type DBSchema, type IDBPDatabase, openDB } from 'idb';
import type { Playlist, Source, Track } from './types';

interface Schema extends DBSchema {
  sources: { key: string; value: Source };
  tracks: { key: string; value: Track; indexes: { sourceId: string } };
  playlists: { key: string; value: Playlist };
  /** Capas reduzidas, com o hash da imagem original como chave. */
  covers: { key: string; value: Blob };
  /** Arquivos baixados para ouvir offline, por ID da faixa. */
  offline: { key: string; value: Blob };
  /** Tokens de acesso temporários do Google, por ID da nuvem. */
  tokens: { key: string; value: { accessToken: string; expiresAt: number } };
}

let connection: Promise<IDBPDatabase<Schema>> | undefined;

/** O mesmo banco é usado pela página e pelo service worker. */
export function db() {
  connection ??= openDB<Schema>('comumusik', 1, {
    upgrade(d) {
      d.createObjectStore('sources', { keyPath: 'id' });
      d.createObjectStore('tracks', { keyPath: 'id' }).createIndex('sourceId', 'sourceId');
      d.createObjectStore('playlists', { keyPath: 'id' });
      d.createObjectStore('covers');
      d.createObjectStore('offline');
      d.createObjectStore('tokens');
    },
    // Deixa outra aba (ou versão nova do app) atualizar o banco.
    blocking: () => {
      void connection?.then((c) => c.close());
      connection = undefined;
    },
    terminated: () => {
      connection = undefined;
    },
  });
  return connection;
}
