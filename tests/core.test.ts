import { describe, expect, it } from 'vitest';
import { parseBackup } from '../src/lib/backup';
import { folderIdFrom } from '../src/lib/google';
import { formatDuration, groupAlbums, groupArtists, searchTracks, sortTracks } from '../src/lib/organize';
import { emptyQueue, enqueueNext, nextIndex, shuffle, startQueue, unshuffle } from '../src/lib/queue';
import { parseRange } from '../src/lib/range';
import { reconcile } from '../src/lib/sync';
import { readTags, RemoteTokenizer } from '../src/lib/tags';
import type { Track } from '../src/lib/types';

const track = (over: Partial<Track>): Track => ({
  id: over.title ?? 'x', sourceId: 's', remoteId: 'r', name: 'x.mp3', size: 1, version: '1', tagged: true,
  title: 'x', artist: 'A', albumArtist: over.artist ?? 'A', album: 'Disco', trackNo: 0, discNo: 0, year: 0,
  duration: 0, coverId: '', ...over,
});

describe('parseRange', () => {
  it.each([
    ['bytes=0-', { start: 0, end: 99 }],
    ['bytes=10-19', { start: 10, end: 19 }],
    ['bytes=90-500', { start: 90, end: 99 }],
    ['bytes=-10', { start: 90, end: 99 }],
    ['bytes=100-', null],
    ['bytes=-', null],
    ['lixo', null],
  ])('%s', (header, expected) => expect(parseRange(header, 100)).toEqual(expected));
});

describe('fila', () => {
  const q = startQueue(['a', 'b', 'c', 'd'], 1, false);
  it('embaralha mantendo a faixa atual e desfaz', () => {
    const s = shuffle(q);
    expect(s.ids[0]).toBe('b');
    expect([...s.ids].sort()).toEqual(['a', 'b', 'c', 'd']);
    expect(unshuffle(s)).toEqual(q);
  });
  it('insere depois da atual, inclusive na ordem original', () => {
    const e = enqueueNext(q, ['x', 'y']);
    expect(e.ids).toEqual(['a', 'b', 'x', 'y', 'c', 'd']);
    expect(e.original).toEqual(e.ids);
    expect(enqueueNext(emptyQueue, ['x']).index).toBe(0);
  });
  it('para no fim ou dá a volta', () => {
    const last = { ...q, index: 3 };
    expect(nextIndex(last, 'off')).toBe(-1);
    expect(nextIndex(last, 'all')).toBe(0);
    expect(nextIndex({ ...q, index: 0 }, 'all', -1)).toBe(3);
  });
});

describe('organização', () => {
  it('agrupa coletâneas pelo artista do álbum e ordena por disco e faixa', () => {
    const sorted = sortTracks([
      track({ title: '2', artist: 'João', albumArtist: 'Vários', trackNo: 2 }),
      track({ title: '3', artist: 'Ana', albumArtist: 'Vários', discNo: 2, trackNo: 1 }),
      track({ title: '1', artist: 'Ana', albumArtist: 'Vários', trackNo: 1 }),
      track({ title: 'solta', album: '' }),
    ]);
    const albums = groupAlbums(sorted);
    expect(albums).toHaveLength(1);
    expect(albums[0]!.tracks.map((t) => t.title)).toEqual(['1', '2', '3']);
    expect(groupArtists(sorted).map((a) => [a.name, a.tracks.length])).toEqual([['A', 1], ['Ana', 2], ['João', 1], ['Vários', 3]]);
  });
  it('busca sem acentos e em qualquer ordem', () => {
    const list = [track({ title: 'Águas de Março', artist: 'Elis' }), track({ title: 'Outra' })];
    expect(searchTracks(list, 'elis aguas')).toEqual([list[0]]);
  });
  it('formata a duração', () => {
    expect([0, 59.6, 3725].map(formatDuration)).toEqual(['–', '1:00', '1:02:05']);
  });
});

describe('sincronização', () => {
  const file = (remoteId: string, version: string) => ({ remoteId, name: `${remoteId}.mp3`, size: 1, version });
  it('mantém as tags do que não mudou, relê o que mudou e remove o que sumiu', () => {
    const known = ['a', 'b', 'c'].map((r) => track({ ...file(r, '1'), id: `s:${r}`, title: `Tag ${r}` }));
    const { tracks, removed } = reconcile('s', [file('a', '1'), file('b', '2'), file('d', '1')], known);
    expect(tracks.map((t) => [t.title, t.tagged])).toEqual([['Tag a', true], ['b', false], ['d', false]]);
    expect(removed).toEqual(['s:c']);
  });
});

describe('leitura de tags', () => {
  it('lê só os blocos necessários de um arquivo grande', async () => {
    // WAV de 20 MB com o bloco LIST (título) depois do áudio.
    const audio = 20 * 1024 * 1024;
    const info = 'INFOINAM\x06\0\0\0Teste\0';
    const size = 44 + audio + 8 + info.length;
    const bytes = new Uint8Array(size);
    const view = new DataView(bytes.buffer);
    const put = (at: number, s: string) => bytes.set(Uint8Array.from(s, (c) => c.charCodeAt(0)), at);
    put(0, 'RIFF'); view.setUint32(4, size - 8, true); put(8, 'WAVEfmt ');
    view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 2, true);
    view.setUint32(24, 44100, true); view.setUint32(28, 176400, true); view.setUint16(32, 4, true); view.setUint16(34, 16, true);
    put(36, 'data'); view.setUint32(40, audio, true);
    put(44 + audio, 'LIST'); view.setUint32(48 + audio, info.length, true); put(52 + audio, info);
    let downloaded = 0;
    const { tags } = await readTags({ name: 'a.wav', size }, async (start, end) => {
      downloaded += end - start + 1;
      return bytes.slice(start, end + 1);
    });
    expect(tags.title).toBe('Teste');
    expect(tags.duration).toBeCloseTo(audio / 176400, 1);
    expect(downloaded).toBeLessThan(1024 * 1024);
  });
});

it('junta blocos vizinhos num pedido só e não repete os já baixados', async () => {
  const bytes = Uint8Array.from({ length: 3_000_000 }, (_, i) => i % 251);
  const reads: number[] = [];
  const tokenizer = new RemoteTokenizer({ name: 'a.flac', size: bytes.length }, async (start, end) => {
    reads.push(start);
    return bytes.slice(start, end + 1);
  });
  await tokenizer.peekBuffer(new Uint8Array(10), { position: 1_000_000 });
  const all = new Uint8Array(bytes.length);
  await tokenizer.readBuffer(all);
  expect(all.every((b, i) => b === bytes[i])).toBe(true);
  expect(reads).toHaveLength(3); // o bloco do meio, o que vem antes e o que vem depois
});

it('extrai o ID da pasta do link do Drive', () => {
  expect(folderIdFrom('https://drive.google.com/drive/u/0/folders/1aB-c_9?usp=sharing')).toBe('1aB-c_9');
  expect(folderIdFrom(' 1aB-c_9 ')).toBe('1aB-c_9');
});

it('recusa cópias de outros aplicativos', () => {
  expect(() => parseBackup('{"sources":[]}')).toThrow('não foi exportado');
  expect(() => parseBackup('')).toThrow('vazio');
  expect(() => parseBackup('{"app":')).toThrow('incompleto');
  expect(() => parseBackup('{"web":{"client_id":"x"}}')).toThrow('credenciais do Google');
  expect(parseBackup('{"app":"comumusik","version":1,"sources":[],"playlists":[]}').sources).toEqual([]);
});
