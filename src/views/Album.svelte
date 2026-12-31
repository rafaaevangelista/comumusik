<script lang="ts">
  import Actions from '../components/Actions.svelte';
  import Cover from '../components/Cover.svelte';
  import TrackList from '../components/TrackList.svelte';
  import { library } from '../lib/library.svelte';
  import { fold } from '../lib/organize';
  import { href } from '../lib/router.svelte';

  let { key }: { key: string } = $props();
  let album = $derived(library.album(key));
</script>

{#if album}
  <header>
    <div class="art"><Cover id={album.coverId} /></div>
    <div>
      <h1>{album.title}</h1>
      {#if album.artist}<a href={href('artistas', fold(album.artist))}>{album.artist}</a>{/if}
      {#if album.year}<span class="muted">{album.artist ? '· ' : ''}{album.year}</span>{/if}
    </div>
  </header>
  <Actions title={album.title} tracks={album.tracks} />
  <TrackList tracks={album.tracks} numbered />
{:else}
  <p class="muted">Este álbum não está mais na biblioteca.</p>
{/if}

<style>
  header {
    display: flex;
    align-items: end;
    gap: 20px;
  }
  .art {
    width: clamp(110px, 28vw, 200px);
    flex: none;
  }
  h1 {
    margin: 0 0 6px;
    overflow-wrap: anywhere;
  }
</style>
