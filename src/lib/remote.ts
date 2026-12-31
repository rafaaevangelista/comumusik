import { db } from './db';
import { AuthError, RemoteError } from './errors';
import * as google from './google';
import * as nextcloud from './nextcloud';
import type { RemoteFile, Source } from './types';

export const listFiles = (s: Source): Promise<RemoteFile[]> =>
  s.type === 'nextcloud' ? nextcloud.listFiles(s) : google.listFiles(s);

/** Busca o arquivo, ou só um trecho dele (`range` no formato do cabeçalho HTTP). */
export async function fetchFile(s: Source, remoteId: string, range?: string, signal?: AbortSignal) {
  const request =
    s.type === 'nextcloud' ? nextcloud.fileRequest(s, remoteId) : await google.fileRequest(s, remoteId);
  if (range) request.headers.set('Range', range);
  let res: Response;
  try {
    res = await fetch(request, { signal });
  } catch (e) {
    if (signal?.aborted) throw e;
    throw new RemoteError(`Sem acesso a ${s.name}. Confira a conexão.`);
  }
  if (res.status === 401) {
    await (await db()).delete('tokens', s.id);
    throw new AuthError(`${s.name} recusou o acesso. Reconecte essa nuvem.`);
  }
  if (!res.ok) throw new RemoteError(`${s.name} respondeu com erro ${res.status}.`);
  return res;
}
