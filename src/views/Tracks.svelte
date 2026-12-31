<script lang="ts">
  import TrackList from '../components/TrackList.svelte';
  import { library } from '../lib/library.svelte';

  let text = $state('');
  let onlySaved = $state(!navigator.onLine);
  let tracks = $derived(library.search(text).filter((t) => !onlySaved || library.offline.has(t.id)));
</script>

<h1>Faixas</h1>
<div class="filters">
  <input type="search" placeholder="Buscar por título, artista ou álbum" aria-label="Buscar" bind:value={text} />
  <label><input type="checkbox" bind:checked={onlySaved} /> Só as baixadas</label>
</div>
{#if tracks.length}
  {#key `${text}|${onlySaved}`}<TrackList {tracks} />{/key}
{:else}
  <p class="muted">{onlySaved && !text ? 'Nenhuma faixa baixada neste aparelho.' : 'Nada encontrado.'}</p>
{/if}

<style>
  .filters {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px 20px;
    margin-bottom: 16px;
  }
  input[type='search'] {
    flex: 1 1 240px;
  }
</style>
