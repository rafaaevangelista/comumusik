/// <reference lib="webworker" />
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { db } from './lib/db';
import { AuthError } from './lib/errors';
import { mimeOf } from './lib/formats';
import { parseRange } from './lib/range';
import { fetchFile } from './lib/remote';

declare const self: ServiceWorkerGlobalScope;

precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();
if (import.meta.env.PROD) registerRoute(new NavigationRoute(createHandlerBoundToURL('index.html')));

self.addEventListener('install', () => void self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

const base = new URL(self.registration.scope).pathname;

// <audio> e <img> não enviam cabeçalhos de autorização. Eles pedem audio/<id> e
// cover/<id> a este site, e aqui o pedido vira um acesso autenticado à nuvem.
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin || !url.pathname.startsWith(base)) return;
  const [, kind, id] = /^(audio|cover)\/(.+)$/.exec(url.pathname.slice(base.length)) ?? [];
  if (kind === 'audio') e.respondWith(audio(decodeURIComponent(id!), e.request));
  if (kind === 'cover') e.respondWith(cover(id!));
});

async function cover(id: string) {
  const blob = await (await db()).get('covers', id);
  if (!blob) return new Response(null, { status: 404 });
  return new Response(blob, { headers: { 'Cache-Control': 'max-age=31536000, immutable' } });
}

async function audio(id: string, request: Request) {
  const d = await db();
  const track = await d.get('tracks', id);
  if (!track) return new Response(null, { status: 404 });
  const saved = await d.get('offline', id);
  const size = saved?.size ?? track.size;
  const headers = new Headers({
    'Content-Type': mimeOf(track.name),
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'no-store',
  });

  const header = request.headers.get('Range');
  const range = header ? parseRange(header, size) : null;
  if (header && !range) {
    headers.set('Content-Range', `bytes */${size}`);
    return new Response(null, { status: 416, headers });
  }

  let body: Blob | ReadableStream | null;
  let partial = range !== null;
  if (saved) {
    body = range ? saved.slice(range.start, range.end + 1) : saved;
  } else {
    const source = await d.get('sources', track.sourceId);
    if (!source) return new Response(null, { status: 404 });
    try {
      const wanted = range ? `bytes=${range.start}-${range.end}` : undefined;
      const res = await fetchFile(source, track.remoteId, wanted, request.signal);
      partial = res.status === 206;
      body = res.body;
    } catch (e) {
      return new Response(null, { status: e instanceof AuthError ? 401 : 502 });
    }
  }
  // Montamos os cabeçalhos aqui porque o CORS pode esconder os da nuvem.
  if (partial && range) {
    headers.set('Content-Range', `bytes ${range.start}-${range.end}/${size}`);
    headers.set('Content-Length', String(range.end - range.start + 1));
    return new Response(body, { status: 206, headers });
  }
  headers.set('Content-Length', String(size));
  return new Response(body, { status: 200, headers });
}
