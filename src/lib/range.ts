export interface ByteRange {
  start: number;
  /** Inclusivo, como no cabeçalho HTTP. */
  end: number;
}

/** Lê "bytes=a-b", "bytes=a-" e "bytes=-n"; null se inválido ou fora do arquivo. */
export function parseRange(header: string, size: number): ByteRange | null {
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!m || (!m[1] && !m[2])) return null;
  const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
  const end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  return start <= end ? { start, end } : null;
}
