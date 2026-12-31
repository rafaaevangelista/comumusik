<script lang="ts">
  import Icon, { type IconName } from './components/Icon.svelte';
  import PlayerBar from './components/PlayerBar.svelte';
  import Sheet from './components/Sheet.svelte';
  import { finishLogin } from './lib/google';
  import { library } from './lib/library.svelte';
  import { player } from './lib/player.svelte';
  import { href, router } from './lib/router.svelte';
  import Album from './views/Album.svelte';
  import Albums from './views/Albums.svelte';
  import Artist from './views/Artist.svelte';
  import Artists from './views/Artists.svelte';
  import Clouds from './views/Clouds.svelte';
  import Playlist from './views/Playlist.svelte';
  import Playlists from './views/Playlists.svelte';
  import Tracks from './views/Tracks.svelte';

  const nav: { view: string; label: string; icon: IconName }[] = [
    { view: 'albuns', label: 'Álbuns', icon: 'album' },
    { view: 'artistas', label: 'Artistas', icon: 'artist' },
    { view: 'faixas', label: 'Faixas', icon: 'note' },
    { view: 'playlists', label: 'Playlists', icon: 'playlist' },
    { view: 'nuvens', label: 'Nuvens', icon: 'cloud' },
  ];

  let syncing = $derived([...library.sync.values()].some((s) => s.running));

  async function start() {
    try {
      await library.load();
    } catch (e) {
      library.notify(`Não foi possível abrir a biblioteca deste navegador: ${String(e)}`);
      return;
    }
    player.restore();
    let connected: string | undefined;
    try {
      const source = await finishLogin();
      if (source) {
        connected = source.id;
        await library.saveSource(source);
        location.hash = '#/nuvens';
      }
    } catch (e) {
      library.notify(e instanceof Error ? e.message : String(e));
      location.hash = '#/nuvens';
    }
    if (navigator.onLine) for (const s of library.sources) if (s.id !== connected) void library.syncOne(s);
  }

  void start();
</script>

<div class="app">
  <nav>
    <strong class="brand">comumusik</strong>
    {#each nav as item (item.view)}
      <a href={href(item.view)} aria-current={router.view === item.view ? 'page' : undefined} class={{ syncing: item.view === 'nuvens' && syncing }}>
        <Icon name={item.icon} size={22} /><span>{item.label}</span>
      </a>
    {/each}
  </nav>

  <main>
    {#if library.ready}
      {#if !library.sources.length && router.view !== 'nuvens' && router.view !== 'playlists'}
        <h1>Suas músicas, de todas as suas nuvens</h1>
        <p class="muted">Conecte um Nextcloud ou um Google Drive para montar a biblioteca.</p>
        <a class="primary" href={href('nuvens')}>Conectar uma nuvem</a>
      {:else if router.view === 'artistas'}
        {#if router.param}{#key router.param}<Artist key={router.param} />{/key}{:else}<Artists />{/if}
      {:else if router.view === 'faixas'}
        <Tracks />
      {:else if router.view === 'playlists'}
        {#if router.param}{#key router.param}<Playlist id={router.param} />{/key}{:else}<Playlists />{/if}
      {:else if router.view === 'nuvens'}
        <Clouds />
      {:else if router.param}
        <Album key={router.param} />
      {:else}
        <Albums />
      {/if}
    {/if}
  </main>

  <div class="bottom">
    {#if library.notice}<div class="notice" role="status">{library.notice}</div>{/if}
    <PlayerBar />
  </div>
</div>
<Sheet />

<style>
  .app {
    display: grid;
    grid-template: 1fr auto / 208px minmax(0, 1fr);
    min-height: 100dvh;
  }
  nav {
    position: sticky;
    top: 0;
    align-self: start;
    display: grid;
    gap: 2px;
    padding: 20px 12px;
  }
  .brand {
    padding: 0 12px 16px;
    font-size: 1.2rem;
    letter-spacing: -0.02em;
  }
  nav a {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 10px 12px;
    border-radius: 8px;
    color: var(--muted);
    text-decoration: none;
  }
  nav a:hover {
    color: var(--text);
  }
  nav a[aria-current] {
    background: var(--raised);
    color: var(--text);
  }
  .syncing :global(svg) {
    color: var(--accent);
    animation: pulse 0.8s infinite alternate;
  }
  @keyframes pulse {
    to {
      opacity: 0.3;
    }
  }
  main {
    min-width: 0;
    padding: 24px 28px 48px;
  }
  .bottom {
    position: sticky;
    bottom: 0;
    grid-column: 1 / -1;
    z-index: 1;
  }
  .notice {
    position: absolute;
    bottom: calc(100% + 12px);
    left: 50%;
    width: max-content;
    max-width: calc(100vw - 32px);
    padding: 10px 16px;
    border-radius: 10px;
    background: var(--text);
    color: var(--bg);
    transform: translateX(-50%);
  }
  @media (max-width: 720px) {
    .app {
      grid-template: 1fr auto auto / minmax(0, 1fr);
    }
    main {
      order: 1;
      padding: calc(16px + env(safe-area-inset-top)) 16px 32px;
    }
    .bottom {
      order: 2;
      bottom: calc(56px + env(safe-area-inset-bottom));
    }
    nav {
      order: 3;
      top: auto;
      bottom: 0;
      z-index: 1;
      grid-auto-flow: column;
      grid-auto-columns: 1fr;
      gap: 0;
      height: calc(56px + env(safe-area-inset-bottom));
      padding: 0 4px env(safe-area-inset-bottom);
      background: var(--raised);
    }
    .brand {
      display: none;
    }
    nav a {
      flex-direction: column;
      justify-content: center;
      gap: 2px;
      padding: 0;
      font-size: 0.72rem;
    }
    nav a[aria-current] {
      color: var(--accent);
    }
  }
</style>
