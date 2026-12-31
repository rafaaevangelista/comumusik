import { db } from './db';
import type { Playlist, Source } from './types';

interface Backup {
  app: 'comumusik';
  version: 1;
  sources: Source[];
  playlists: Playlist[];
}

export async function exportBackup(): Promise<Blob> {
  const d = await db();
  const [sources, playlists] = await Promise.all([d.getAll('sources'), d.getAll('playlists')]);
  const backup: Backup = { app: 'comumusik', version: 1, sources, playlists };
  return new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
}

/** O motivo, em palavras para o usuário, de um arquivo não poder ser importado. */
export class BackupError extends Error {}

export function parseBackup(text: string): Backup {
  if (!text.trim()) throw new BackupError('O arquivo está vazio. Exporte de novo no outro aparelho.');
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new BackupError('O arquivo está incompleto ou não é um JSON. Exporte de novo no outro aparelho.');
  }
  if (data?.web?.client_id || data?.installed?.client_id) {
    throw new BackupError(
      'Este é o arquivo de credenciais do Google. Em vez de importar, use Conectar Google Drive e copie dele o client_id e o client_secret.',
    );
  }
  const valid =
    data?.app === 'comumusik' &&
    data.version === 1 &&
    Array.isArray(data.sources) &&
    data.sources.every((s: Source) => typeof s.id === 'string' && ['nextcloud', 'google'].includes(s.type)) &&
    Array.isArray(data.playlists) &&
    data.playlists.every((p: Playlist) => typeof p.id === 'string' && Array.isArray(p.trackIds));
  if (!valid) throw new BackupError('Este JSON não foi exportado pelo comumusik.');
  return data;
}

/** Acrescenta ao que já existe; itens com o mesmo ID são substituídos pelos do arquivo. */
export async function importBackup(backup: Backup) {
  const tx = (await db()).transaction(['sources', 'playlists'], 'readwrite');
  for (const s of backup.sources) void tx.objectStore('sources').put(s);
  for (const p of backup.playlists) void tx.objectStore('playlists').put(p);
  await tx.done;
}
