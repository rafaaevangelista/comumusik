<script lang="ts">
  import AlbumGrid from '../components/AlbumGrid.svelte';
  import { library } from '../lib/library.svelte';
</script>

<h1>Álbuns</h1>
{#if library.albums.length}
  <AlbumGrid albums={library.albums} />
{:else}
  <p class="muted">Nenhum álbum por enquanto. As músicas sem álbum nas tags aparecem em Faixas.</p>
{/if}
