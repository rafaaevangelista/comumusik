<script lang="ts">
  import type { Album } from '../lib/organize';
  import { href } from '../lib/router.svelte';
  import Cover from './Cover.svelte';

  let { albums }: { albums: Album[] } = $props();
</script>

<div class="grid">
  {#each albums as album (album.key)}
    <a href={href('albuns', album.key)}>
      <Cover id={album.coverId} />
      <span class="title">{album.title}</span>
      <span class="sub">{album.artist || 'Sem artista'}</span>
    </a>
  {/each}
</div>

<style>
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(148px, 1fr));
    gap: 22px 16px;
  }
  a {
    display: grid;
    align-content: start;
    min-width: 0;
    color: inherit;
    text-decoration: none;
    content-visibility: auto;
    contain-intrinsic-size: auto 210px;
  }
  .title {
    margin-top: 8px;
  }
  .title,
  .sub {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .sub {
    color: var(--muted);
    font-size: 0.86rem;
  }
</style>
