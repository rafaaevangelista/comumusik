<script lang="ts">
  import { library } from '../lib/library.svelte';
  import { countTracks, fold } from '../lib/organize';
  import { href } from '../lib/router.svelte';
</script>

<h1>Artistas</h1>
<ul class="rows">
  {#each library.artists as a (a.name)}
    <li>
      <a href={href('artistas', fold(a.name))}>
        <span>{a.name}</span>
        <span class="muted">{countTracks(a.tracks.length)}</span>
      </a>
    </li>
  {:else}
    <p class="muted">Nenhum artista por enquanto.</p>
  {/each}
</ul>
