<script lang="ts">
  import Actions from '../components/Actions.svelte';
  import TrackList from '../components/TrackList.svelte';
  import { library } from '../lib/library.svelte';

  let { id }: { id: string } = $props();
  let playlist = $derived(library.playlists.find((p) => p.id === id));
  let tracks = $derived(library.resolve(playlist?.trackIds ?? []));
  let missing = $derived((playlist?.trackIds.length ?? 0) - tracks.length);

  function rename() {
    const name = prompt('Novo nome da playlist', playlist!.name)?.trim();
    if (name) void library.savePlaylist({ ...playlist!, name });
  }

  function remove() {
    if (!confirm(`Apagar a playlist ${playlist!.name}? Os arquivos de música não são afetados.`)) return;
    void library.removePlaylist(playlist!);
    location.hash = '#/playlists';
  }
</script>

{#if playlist}
  <h1>{playlist.name}</h1>
  <Actions title={playlist.name} {tracks} />
  {#if missing}
    <p class="muted">
      {missing} {missing === 1 ? 'faixa não está' : 'faixas não estão'} mais nas suas nuvens.
      <button class="link" onclick={() => library.savePlaylist({ ...playlist, trackIds: tracks.map((t) => t.id) })}>Tirar da playlist</button>
    </p>
  {/if}
  {#if !playlist.trackIds.length}
    <p class="muted">Playlist vazia. Use o menu ⋮ de uma faixa ou álbum para adicionar músicas.</p>
  {/if}
  <!-- Com faixas ausentes, as posições na tela e na playlist diferem; editar fica para depois da limpeza. -->
  <TrackList {tracks} playlist={missing ? undefined : playlist} />
  <p>
    <button class="link" onclick={rename}>Renomear</button> ·
    <button class="link" onclick={remove}>Apagar playlist</button>
  </p>
{:else}
  <p class="muted">Esta playlist não existe mais.</p>
{/if}
