<script lang="ts">
  import Actions from '../components/Actions.svelte';
  import AlbumGrid from '../components/AlbumGrid.svelte';
  import TrackList from '../components/TrackList.svelte';
  import { library } from '../lib/library.svelte';
  import { fold } from '../lib/organize';

  let { key }: { key: string } = $props();
  let artist = $derived(library.artists.find((a) => fold(a.name) === key));
</script>

{#if artist}
  <h1>{artist.name}</h1>
  <Actions title={artist.name} tracks={artist.tracks} />
  {#if artist.albums.length}
    <h2>Álbuns</h2>
    <!-- A chave é a mesma da biblioteca, então o link abre o álbum completo. -->
    <AlbumGrid albums={artist.albums} />
  {/if}
  <h2>Faixas</h2>
  <TrackList tracks={artist.tracks} />
{:else}
  <p class="muted">Este artista não está mais na biblioteca.</p>
{/if}
