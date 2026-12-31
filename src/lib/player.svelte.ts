import { db } from './db';
import { library } from './library.svelte';
import { emptyQueue, enqueueNext, nextIndex, type Queue, type Repeat, shuffle, startQueue, unshuffle } from './queue';
import type { Track } from './types';

const SAVED = 'comumusik-player';

class Player {
  queue = $state.raw<Queue>(emptyQueue);
  repeat = $state<Repeat>('off');
  shuffled = $state(false);
  playing = $state(false);
  loading = $state(false);
  position = $state(0);
  duration = $state(0);

  current = $derived<Track | undefined>(library.tracks.get(this.queue.ids[this.queue.index] ?? ''));

  // Um único elemento para todas as faixas: o iOS só deixa trocar de faixa em
  // segundo plano no elemento que o usuário já pôs para tocar.
  #audio = new Audio();
  #failures = 0;
  /** Posição a retomar quando a faixa carregar. */
  #resumeAt = 0;

  constructor() {
    const a = this.#audio;
    a.preload = 'auto';
    a.addEventListener('play', () => (this.playing = true));
    a.addEventListener('pause', () => {
      this.playing = false;
      this.#save();
    });
    a.addEventListener('waiting', () => (this.loading = true));
    a.addEventListener('playing', () => {
      this.loading = false;
      this.#failures = 0;
    });
    a.addEventListener('timeupdate', () => (this.position = a.currentTime));
    a.addEventListener('loadedmetadata', () => {
      if (this.#resumeAt) a.currentTime = this.#resumeAt;
      this.#resumeAt = 0;
      this.#updateDuration();
    });
    a.addEventListener('durationchange', () => this.#updateDuration());
    a.addEventListener('ended', () => {
      if (this.repeat === 'one') {
        a.currentTime = 0;
        void a.play();
      } else this.next();
    });
    a.addEventListener('error', () => void this.#onError());
    window.addEventListener('pagehide', () => this.#save());

    const session = navigator.mediaSession;
    if (session) {
      session.setActionHandler('play', () => this.toggle(true));
      session.setActionHandler('pause', () => this.toggle(false));
      session.setActionHandler('previoustrack', () => this.previous());
      session.setActionHandler('nexttrack', () => this.next());
      session.setActionHandler('seekto', (e) => this.seek(e.seekTime ?? 0));
    }
  }

  /** Reabre a fila da última vez, parada no mesmo ponto. */
  restore() {
    try {
      const saved = JSON.parse(localStorage.getItem(SAVED) ?? 'null');
      if (!saved) return;
      this.queue = saved.queue;
      this.repeat = saved.repeat;
      this.shuffled = saved.shuffled;
      if (!this.current) {
        this.queue = emptyQueue;
        return;
      }
      this.position = saved.position;
      this.duration = this.current.duration;
      this.#resumeAt = saved.position;
      this.#showInSystem(this.current);
    } catch {
      localStorage.removeItem(SAVED);
    }
  }

  play(tracks: Track[], index = 0) {
    this.queue = startQueue(tracks.map((t) => t.id), index, this.shuffled);
    this.#start();
  }

  playShuffled(tracks: Track[]) {
    this.shuffled = true;
    this.play(tracks, Math.floor(Math.random() * tracks.length));
  }

  playNext(tracks: Track[]) {
    const idle = !this.current;
    this.queue = enqueueNext(idle ? emptyQueue : this.queue, tracks.map((t) => t.id));
    if (idle) this.#start();
    else library.notify('Vai tocar em seguida.');
  }

  toggle(play = this.#audio.paused) {
    if (!this.current) return;
    if (!play) this.#audio.pause();
    else if (this.#audio.src && !this.#audio.error) this.#play();
    else {
      this.#resumeAt = this.position;
      this.#load();
    }
  }

  next() {
    this.#move(nextIndex(this.queue, this.repeat));
  }

  previous() {
    if (this.position > 3) this.seek(0);
    else {
      const i = nextIndex(this.queue, this.repeat, -1);
      if (i < 0) this.seek(0);
      else this.#move(i);
    }
  }

  jump(index: number) {
    this.#move(index);
  }

  seek(seconds: number) {
    this.position = seconds;
    if (this.#audio.readyState) this.#audio.currentTime = seconds;
    else this.#resumeAt = seconds;
  }

  toggleShuffle() {
    this.shuffled = !this.shuffled;
    this.queue = this.shuffled ? shuffle(this.queue) : unshuffle(this.queue);
    this.#save();
  }

  cycleRepeat() {
    this.repeat = this.repeat === 'off' ? 'all' : this.repeat === 'all' ? 'one' : 'off';
    this.#save();
  }

  #move(index: number) {
    if (index < 0) {
      this.#audio.pause();
      this.seek(0);
      return;
    }
    this.queue = { ...this.queue, index };
    this.#start();
  }

  /** Toca a faixa atual da fila desde o começo. */
  #start() {
    const track = this.current;
    if (!track) {
      // Sumiu da nuvem depois de entrar na fila.
      this.#skip();
      return;
    }
    this.#resumeAt = 0;
    this.position = 0;
    this.duration = track.duration;
    this.#load();
    this.#save();
  }

  #load() {
    const track = this.current!;
    this.loading = true;
    this.#audio.src = new URL(`audio/${encodeURIComponent(track.id)}`, document.baseURI).href;
    this.#play();
    this.#showInSystem(track);
  }

  #play() {
    this.#audio.play().catch((e: DOMException) => {
      // AbortError: outra faixa foi pedida antes desta carregar. Erros de mídia vão para #onError.
      if (e.name === 'NotAllowedError') this.loading = false;
    });
  }

  #skip() {
    // Para depois de uma volta inteira ou de algumas falhas seguidas.
    const i = nextIndex(this.queue, this.repeat);
    if (i < 0 || ++this.#failures >= Math.min(5, this.queue.ids.length)) {
      this.#failures = 0;
      this.#audio.pause();
      return;
    }
    this.#move(i);
  }

  async #onError() {
    const track = this.current;
    if (!track) return;
    this.loading = false;
    const code = this.#audio.error?.code;
    const offline = !navigator.onLine && !library.offline.has(track.id);
    if (offline) library.notify(`Sem internet: ${track.title} não foi baixada.`);
    else library.notify((await this.#explain(track, code)) ?? `Este navegador não conseguiu tocar ${track.title}.`);
    if (this.current === track) this.#skip();
  }

  /** O <audio> não diz por que falhou; repetimos o pedido para saber se foi a nuvem. */
  async #explain(track: Track, code?: number) {
    if (code === MediaError.MEDIA_ERR_DECODE) return null;
    const res = await fetch(new URL(`audio/${encodeURIComponent(track.id)}`, document.baseURI), {
      headers: { Range: 'bytes=0-0' },
    }).catch(() => null);
    if (res?.status === 401) return 'O login desta nuvem expirou. Reconecte em Nuvens.';
    if (res?.status === 502) return `A nuvem não entregou ${track.title}.`;
    return null;
  }

  #updateDuration() {
    // Alguns formatos só informam a duração no fim; nesse caso vale a das tags.
    const d = this.#audio.duration;
    this.duration = Number.isFinite(d) ? d : (this.current?.duration ?? 0);
    if (this.duration > 0) {
      const position = Math.min(this.#audio.currentTime, this.duration);
      navigator.mediaSession?.setPositionState?.({ duration: this.duration, position });
    }
  }

  async #showInSystem(track: Track) {
    if (!navigator.mediaSession) return;
    const show = (artwork: MediaImage[]) => {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.title,
        artist: track.artist,
        album: track.album,
        artwork,
      });
    };
    show([]);
    const blob = track.coverId ? await (await db()).get('covers', track.coverId) : undefined;
    if (!blob) return;
    // Como data: URL, porque a tela de bloqueio carrega a imagem fora da página.
    const reader = new FileReader();
    reader.onload = () => {
      if (this.current?.id === track.id) show([{ src: String(reader.result), type: blob.type, sizes: '480x480' }]);
    };
    reader.readAsDataURL(blob);
  }

  #save() {
    if (!this.current) return;
    const { queue, repeat, shuffled, position } = this;
    try {
      localStorage.setItem(SAVED, JSON.stringify({ queue, repeat, shuffled, position }));
    } catch {
      // Fila grande demais para o localStorage: só não será retomada.
    }
  }
}

export const player = new Player();
