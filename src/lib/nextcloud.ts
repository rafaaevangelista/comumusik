import { AuthError, RemoteError } from './errors';
import { isAudio } from './formats';
import type { NextcloudSource, RemoteFile } from './types';

const DAV = 'DAV:';
const PROPFIND =
  '<?xml version="1.0"?><d:propfind xmlns:d="DAV:"><d:prop><d:resourcetype/><d:getcontentlength/><d:getetag/></d:prop></d:propfind>';

const encodePath = (path: string) => path.split('/').map(encodeURIComponent).join('/');

function davRoot(s: NextcloudSource) {
  return `${s.url}/remote.php/dav/files/${encodeURIComponent(s.user)}`;
}

export function authHeader(s: Pick<NextcloudSource, 'user' | 'appPassword'>) {
  // btoa só aceita Latin-1; o Nextcloud espera UTF-8.
  const bytes = new TextEncoder().encode(`${s.user}:${s.appPassword}`);
  return `Basic ${btoa(String.fromCharCode(...bytes))}`;
}

export function fileRequest(s: NextcloudSource, remoteId: string): Request {
  return new Request(`${davRoot(s)}/${encodePath(remoteId)}`, {
    headers: { Authorization: authHeader(s) },
    // Sem cookies: com eles o Nextcloud exigiria um token CSRF.
    credentials: 'omit',
  });
}

export function parseListing(xml: string, rootPath: string) {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const files: RemoteFile[] = [];
  const folders: string[] = [];
  for (const node of doc.getElementsByTagNameNS(DAV, 'response')) {
    const text = (tag: string) => node.getElementsByTagNameNS(DAV, tag)[0]?.textContent ?? '';
    // href pode vir absoluto ou só com o caminho, e com codificação diferente da nossa.
    const pathname = decodeURIComponent(new URL(text('href'), 'http://x').pathname);
    const path = pathname.slice(rootPath.length).replace(/^\/|\/$/g, '');
    if (node.getElementsByTagNameNS(DAV, 'collection').length) {
      folders.push(path);
      continue;
    }
    const name = path.slice(path.lastIndexOf('/') + 1);
    if (isAudio(name)) {
      files.push({ remoteId: path, name, size: Number(text('getcontentlength')), version: text('getetag') });
    }
  }
  return { files, folders };
}

async function listFolder(s: NextcloudSource, folder: string) {
  let res: Response;
  try {
    res = await fetch(`${davRoot(s)}/${encodePath(folder)}`, {
      method: 'PROPFIND',
      headers: { Authorization: authHeader(s), Depth: '1', 'Content-Type': 'application/xml' },
      body: PROPFIND,
      credentials: 'omit',
    });
  } catch {
    throw new RemoteError(
      'O navegador não conseguiu acessar o Nextcloud. Confira o endereço, a conexão e se este site está liberado no app WebAppPassword.',
    );
  }
  if (res.status === 401) throw new AuthError('Usuário ou senha de app recusados pelo Nextcloud.');
  if (res.status === 404) throw new RemoteError(`Pasta não encontrada no Nextcloud: ${folder || '/'}`);
  if (!res.ok) throw new RemoteError(`O Nextcloud respondeu com erro ${res.status}.`);
  const rootPath = decodeURIComponent(new URL(davRoot(s)).pathname);
  const { files, folders } = parseListing(await res.text(), rootPath);
  // A própria pasta vem na resposta.
  return { files, folders: folders.filter((f) => f !== folder) };
}

export async function listFiles(s: NextcloudSource): Promise<RemoteFile[]> {
  const files: RemoteFile[] = [];
  const queue = [s.folder];
  // Até 8 pastas por vez; cada resposta já libera as subpastas, sem esperar as vizinhas.
  await new Promise<void>((done, fail) => {
    let active = 0;
    let failed = false;
    const pump = () => {
      if (failed) return;
      if (!active && !queue.length) return done();
      while (active < 8 && queue.length) {
        active++;
        listFolder(s, queue.pop()!).then(
          (r) => {
            active--;
            files.push(...r.files);
            queue.push(...r.folders);
            pump();
          },
          (e) => {
            failed = true;
            fail(e);
          },
        );
      }
    };
    pump();
  });
  return files;
}
