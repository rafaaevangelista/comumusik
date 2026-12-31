<script lang="ts">
  import { library } from '../lib/library.svelte';
  import { player } from '../lib/player.svelte';
  import { href } from '../lib/router.svelte';
  import { sheet } from '../lib/sheet.svelte';

  let dialog: HTMLDialogElement;
  let picking = $state(false);
  let newName = $state('');

  let request = $derived(sheet.request);
  let tracks = $derived(request?.tracks ?? []);
  let ids = $derived(tracks.map((t) => t.id));
  let saved = $derived(ids.every((id) => library.offline.has(id)));
  let albumKey = $derived(
    tracks.length === 1 ? library.albums.find((a) => a.tracks.some((t) => t.id === ids[0]))?.key : undefined,
  );

  $effect(() => {
    if (request) {
      picking = false;
      newName = '';
      dialog.showModal();
    } else dialog.close();
  });

  const close = () => (sheet.request = null);

  function run(action: () => unknown) {
    void action();
    close();
  }

  function editPlaylist(edit: (ids: string[], index: number) => string[]) {
    const { playlist, index } = request!.inPlaylist!;
    run(() => library.savePlaylist({ ...playlist, trackIds: edit(playlist.trackIds, index) }));
  }

  const move = (step: number) =>
    editPlaylist((list, i) => list.toSpliced(i, 1).toSpliced(Math.max(0, i + step), 0, list[i]!));

  function create(e: SubmitEvent) {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    run(async () => {
      await library.createPlaylist(name, ids);
      library.notify(`Playlist ${name} criada.`);
    });
  }
</script>

<dialog bind:this={dialog} onclose={close} onclick={(e) => e.target === dialog && close()}>
  <div class="body">
    <h2>{request?.title}</h2>
    {#if picking}
      <form onsubmit={create}>
        <input placeholder="Nova playlist" aria-label="Nome da nova playlist" bind:value={newName} />
        <button class="primary" disabled={!newName.trim()}>Criar</button>
      </form>
      {#each library.playlists as p (p.id)}
        <button class="item" onclick={() => run(() => library.addToPlaylist(p, ids))}>{p.name}</button>
      {/each}
    {:else}
      <button class="item" onclick={() => run(() => player.playNext(tracks))}>Tocar em seguida</button>
      <button class="item" onclick={() => (picking = true)}>Adicionar a uma playlist…</button>
      {#if saved}
        <button class="item" onclick={() => run(() => library.removeOffline(ids))}>Remover do aparelho</button>
      {:else}
        <button class="item" onclick={() => run(() => library.download(tracks))}>Baixar para ouvir offline</button>
      {/if}
      {#if albumKey}
        <a class="item" href={href('albuns', albumKey)} onclick={close}>Ver álbum</a>
      {/if}
      {#if request?.inPlaylist}
        <button class="item" onclick={() => move(-1)}>Mover para cima</button>
        <button class="item" onclick={() => move(1)}>Mover para baixo</button>
        <button class="item" onclick={() => editPlaylist((list, i) => list.toSpliced(i, 1))}>Tirar da playlist</button>
      {/if}
    {/if}
  </div>
</dialog>

<style>
  dialog {
    width: min(420px, 100vw);
    max-width: none;
    max-height: 80dvh;
    padding: 0;
    border: 0;
    border-radius: 16px;
    background: var(--raised);
    color: inherit;
  }
  .body {
    display: grid;
    padding: 16px 8px calc(8px + env(safe-area-inset-bottom));
  }
  h2 {
    margin: 0 12px 8px;
    font-size: 1rem;
    overflow-wrap: anywhere;
  }
  .item {
    padding: 13px 12px;
    border-radius: 8px;
    color: inherit;
    text-align: left;
    text-decoration: none;
  }
  .item:hover {
    background: var(--hover);
  }
  form {
    display: flex;
    gap: 8px;
    margin: 0 12px 8px;
  }
  form input {
    flex: 1;
    min-width: 0;
  }
  @media (max-width: 720px) {
    dialog {
      margin: auto 0 0;
      width: 100%;
      border-radius: 16px 16px 0 0;
    }
  }
</style>
