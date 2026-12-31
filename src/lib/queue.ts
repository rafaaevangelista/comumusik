/** A ordem de reprodução, separada do áudio para poder ser testada. */
export interface Queue {
  ids: string[];
  /** Ordem original, para desfazer o modo aleatório. */
  original: string[];
  index: number;
}

export type Repeat = 'off' | 'all' | 'one';

export const emptyQueue: Queue = { ids: [], original: [], index: -1 };

function shuffleArray(ids: string[], random: () => number) {
  const out = [...ids];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

export function startQueue(ids: string[], index: number, shuffled: boolean): Queue {
  const queue = { ids, original: ids, index };
  return shuffled ? shuffle(queue) : queue;
}

/** A faixa atual vai para o começo e o resto é embaralhado. */
export function shuffle(q: Queue, random = Math.random): Queue {
  if (q.index < 0) return q;
  const current = q.ids[q.index]!;
  const rest = q.ids.filter((_, i) => i !== q.index);
  return { ...q, ids: [current, ...shuffleArray(rest, random)], index: 0 };
}

export function unshuffle(q: Queue): Queue {
  return { ...q, ids: q.original, index: q.original.indexOf(q.ids[q.index]!) };
}

/** Coloca logo depois da faixa atual. */
export function enqueueNext(q: Queue, added: string[]): Queue {
  if (q.index < 0) return startQueue(added, 0, false);
  const after = q.original.indexOf(q.ids[q.index]!) + 1;
  return {
    ids: q.ids.toSpliced(q.index + 1, 0, ...added),
    original: q.original.toSpliced(after, 0, ...added),
    index: q.index,
  };
}

/** Índice seguinte, ou -1 quando a fila acabou. */
export function nextIndex(q: Queue, repeat: Repeat, step: 1 | -1 = 1): number {
  const i = q.index + step;
  if (i >= 0 && i < q.ids.length) return i;
  return repeat === 'all' && q.ids.length ? (i + q.ids.length) % q.ids.length : -1;
}
