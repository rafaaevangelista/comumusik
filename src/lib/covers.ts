import { db } from './db';

const SIZE = 480;

/** Guarda a capa reduzida e devolve seu ID; a mesma imagem em várias faixas ocupa um lugar só. */
export async function saveCover(data: Uint8Array, type: string): Promise<string> {
  const bytes = new Uint8Array(data);
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  const id = Array.from(hash.subarray(0, 16), (b) => b.toString(16).padStart(2, '0')).join('');
  const d = await db();
  if (await d.getKey('covers', id)) return id;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(new Blob([bytes], { type }));
  } catch {
    return ''; // imagem corrompida ou em formato desconhecido
  }
  const scale = Math.min(1, SIZE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.85));
  if (!blob) return '';
  await d.put('covers', blob, id);
  return id;
}
