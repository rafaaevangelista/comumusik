<script lang="ts">
  import { library } from '../lib/library.svelte';
  import { countTracks } from '../lib/organize';
  import { href } from '../lib/router.svelte';

  let name = $state('');

  async function create(e: SubmitEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const playlist = await library.createPlaylist(name.trim());
    location.hash = href('playlists', playlist.id);
  }
</script>

<h1>Playlists</h1>
<form onsubmit={create}>
  <input placeholder="Nova playlist" aria-label="Nome da nova playlist" bind:value={name} />
  <button class="primary" disabled={!name.trim()}>Criar</button>
</form>
<ul class="rows">
  {#each library.playlists as p (p.id)}
    <li>
      <a href={href('playlists', p.id)}>
        <span>{p.name}</span>
        <span class="muted">{countTracks(p.trackIds.length)}</span>
      </a>
    </li>
  {/each}
</ul>

<style>
  form {
    display: flex;
    gap: 8px;
    max-width: 420px;
    margin-bottom: 16px;
  }
  input {
    flex: 1;
    min-width: 0;
  }
</style>
