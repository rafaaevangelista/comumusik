<script lang="ts">
  import { library } from '../lib/library.svelte';
  import { player } from '../lib/player.svelte';
  import { sheet } from '../lib/sheet.svelte';
  import type { Track } from '../lib/types';
  import Icon from './Icon.svelte';

  /** Botões do topo de um álbum, artista ou playlist. */
  let { title, tracks }: { title: string; tracks: Track[] } = $props();

  let saved = $derived(tracks.length > 0 && tracks.every((t) => library.offline.has(t.id)));
  let busy = $derived(tracks.filter((t) => library.downloading.has(t.id)).length);
</script>

<div class="actions">
  <button class="primary" disabled={!tracks.length} onclick={() => player.play(tracks)}>
    <Icon name="play" size={20} /> Tocar
  </button>
  <button class="pill" disabled={!tracks.length} onclick={() => player.playShuffled(tracks)}>
    <Icon name="shuffle" size={18} /> Aleatório
  </button>
  <button
    class="pill"
    disabled={!tracks.length || busy > 0}
    onclick={() => (saved ? library.removeOffline(tracks.map((t) => t.id)) : library.download(tracks))}
  >
    <Icon name="saved" size={18} />
    {busy ? `Baixando, faltam ${busy}` : saved ? 'Remover do aparelho' : 'Baixar'}
  </button>
  <button class="icon" aria-label="Mais opções" disabled={!tracks.length} onclick={() => (sheet.request = { title, tracks })}>
    <Icon name="more" size={20} />
  </button>
</div>

<style>
  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    margin: 16px 0;
  }
</style>
