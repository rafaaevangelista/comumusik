import { db } from './db';
import { AuthError, RemoteError } from './errors';
import { isAudio } from './formats';
import type { GoogleSource, RemoteFile } from './types';

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const FILES_URL = 'https://www.googleapis.com/drive/v3/files';
const FOLDER = 'application/vnd.google-apps.folder';
const PENDING = 'comumusik-google-login';

/** O que o usuário preencheu, guardado enquanto ele passa pela tela do Google. */
type Pending = Omit<GoogleSource, 'type' | 'refreshToken'> & { state: string; verifier: string };

export const redirectUri = () => new URL('./', location.href.split(/[?#]/)[0]).href;

const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

const random = () => base64url(crypto.getRandomValues(new Uint8Array(32)));

/** Aceita o link da pasta copiado do Drive ou o ID puro. */
export const folderIdFrom = (input: string) =>
  /\/folders\/([\w-]+)/.exec(input)?.[1] ?? /[?&]id=([\w-]+)/.exec(input)?.[1] ?? input.trim();

export async function startLogin(source: Omit<GoogleSource, 'type' | 'refreshToken'>) {
  const pending: Pending = { ...source, state: random(), verifier: random() };
  localStorage.setItem(PENDING, JSON.stringify(pending));
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(pending.verifier));
  const params = new URLSearchParams({
    client_id: source.clientId,
    redirect_uri: redirectUri(),
    response_type: 'code',
    scope: 'https://www.googleapis.com/auth/drive.readonly',
    state: pending.state,
    code_challenge: base64url(new Uint8Array(digest)),
    code_challenge_method: 'S256',
    // Os dois são necessários para o Google devolver o refresh token.
    access_type: 'offline',
    prompt: 'consent',
  });
  location.assign(`https://accounts.google.com/o/oauth2/v2/auth?${params}`);
}

/** Na volta da tela do Google, conclui o login. Devolve null se não havia login em curso. */
export async function finishLogin(): Promise<GoogleSource | null> {
  const query = new URLSearchParams(location.search);
  if (!query.has('state')) return null;
  history.replaceState(null, '', location.pathname + location.hash);
  const saved = localStorage.getItem(PENDING);
  localStorage.removeItem(PENDING);
  if (!saved) return null;
  const { state, verifier, ...source } = JSON.parse(saved) as Pending;
  if (state !== query.get('state')) throw new AuthError('O login do Google não corresponde ao pedido. Tente de novo.');
  const code = query.get('code');
  if (!code) throw new AuthError('O login do Google foi cancelado.');
  const token = await requestToken({
    grant_type: 'authorization_code',
    code,
    code_verifier: verifier,
    redirect_uri: redirectUri(),
    client_id: source.clientId,
    client_secret: source.clientSecret,
  });
  if (!token.refresh_token) throw new AuthError('O Google não devolveu um login permanente. Tente de novo.');
  if (!token.scope?.includes('drive.readonly')) {
    throw new AuthError('Faltou marcar a permissão de ver os arquivos do Drive. Tente de novo.');
  }
  await saveToken(source.id, token);
  return { ...source, type: 'google', refreshToken: token.refresh_token };
}

interface TokenResponse {
  access_token: string;
  expires_in: number;
  refresh_token?: string;
  scope?: string;
}

async function requestToken(params: Record<string, string>): Promise<TokenResponse> {
  let res: Response;
  try {
    res = await fetch(TOKEN_URL, { method: 'POST', body: new URLSearchParams(params) });
  } catch {
    throw new RemoteError('Não foi possível falar com o Google. Confira a conexão.');
  }
  const body = await res.json().catch(() => ({}));
  if (res.ok) return body;
  if (res.status >= 500 || res.status === 429) throw new RemoteError(`O Google respondeu com erro ${res.status}.`);
  if (body.error === 'invalid_client') throw new AuthError('ID ou chave secreta do cliente Google incorretos.');
  throw new AuthError('O login do Google expirou. Reconecte essa nuvem.');
}

async function saveToken(sourceId: string, t: TokenResponse) {
  // Um minuto de folga, para o token não vencer no meio de um pedido.
  const expiresAt = Date.now() + (t.expires_in - 60) * 1000;
  await (await db()).put('tokens', { accessToken: t.access_token, expiresAt }, sourceId);
}

async function accessToken(s: GoogleSource): Promise<string> {
  const cached = await (await db()).get('tokens', s.id);
  if (cached && cached.expiresAt > Date.now()) return cached.accessToken;
  const token = await requestToken({
    grant_type: 'refresh_token',
    refresh_token: s.refreshToken,
    client_id: s.clientId,
    client_secret: s.clientSecret,
  });
  await saveToken(s.id, token);
  return token.access_token;
}

export async function fileRequest(s: GoogleSource, remoteId: string): Promise<Request> {
  return new Request(`${FILES_URL}/${encodeURIComponent(remoteId)}?alt=media&supportsAllDrives=true`, {
    headers: { Authorization: `Bearer ${await accessToken(s)}` },
  });
}

interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  md5Checksum?: string;
  modifiedTime: string;
}

async function query(s: GoogleSource, q: string): Promise<DriveFile[]> {
  const files: DriveFile[] = [];
  let pageToken = '';
  do {
    const params = new URLSearchParams({
      q,
      fields: 'nextPageToken,files(id,name,mimeType,size,md5Checksum,modifiedTime)',
      pageSize: '1000',
      supportsAllDrives: 'true',
      includeItemsFromAllDrives: 'true',
    });
    if (pageToken) params.set('pageToken', pageToken);
    const headers = { Authorization: `Bearer ${await accessToken(s)}` };
    const res = await fetch(`${FILES_URL}?${params}`, { headers }).catch(() => {
      throw new RemoteError('Não foi possível falar com o Google Drive. Confira a conexão.');
    });
    if (res.status === 401) {
      await (await db()).delete('tokens', s.id);
      throw new AuthError('O Google recusou o acesso. Reconecte essa nuvem.');
    }
    if (res.status === 404) throw new RemoteError('Pasta não encontrada no Google Drive.');
    if (!res.ok) {
      const detail = (await res.json().catch(() => null))?.error?.message ?? '';
      throw new RemoteError(`O Google Drive respondeu com erro ${res.status}. ${detail}`);
    }
    const page = await res.json();
    files.push(...page.files);
    pageToken = page.nextPageToken ?? '';
  } while (pageToken);
  return files;
}

const toRemote = (f: DriveFile): RemoteFile => ({
  remoteId: f.id,
  name: f.name,
  size: Number(f.size ?? 0),
  version: f.md5Checksum ?? f.modifiedTime,
});

export async function listFiles(s: GoogleSource): Promise<RemoteFile[]> {
  if (!s.folder) {
    const q = "trashed = false and (mimeType contains 'audio/' or mimeType = 'application/ogg')";
    return (await query(s, q)).filter((f) => isAudio(f.name)).map(toRemote);
  }
  const files = new Map<string, RemoteFile>();
  const seen = new Set([s.folder]);
  let level = [s.folder];
  while (level.length) {
    const next: string[] = [];
    // Várias pastas por consulta, para gastar menos pedidos em acervos grandes.
    for (let i = 0; i < level.length; i += 30) {
      const parents = level.slice(i, i + 30).map((id) => `'${id.replace(/['\\]/g, '')}' in parents`);
      for (const f of await query(s, `trashed = false and (${parents.join(' or ')})`)) {
        if (f.mimeType === FOLDER) {
          if (!seen.has(f.id)) next.push(f.id);
          seen.add(f.id);
        } else if (isAudio(f.name)) files.set(f.id, toRemote(f));
      }
    }
    level = next;
  }
  return [...files.values()];
}
