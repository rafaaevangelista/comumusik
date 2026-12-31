<script lang="ts">
  import { library } from '../lib/library.svelte';
  import { formatDuration } from '../lib/organize';
  import { player } from '../lib/player.svelte';
  import { sheet } from '../lib/sheet.svelte';
  import type { Playlist, Track } from '../lib/types';
  import Cover from './Cover.svelte';
  import Icon from './Icon.svelte';

  let { tracks, numbered = false, playlist }: { tracks: Track[]; numbered?: boolean; playlist?: Playlist } = $props();

  // Listas longas aparecem aos poucos, conforme a rolagem.
  const PAGE = 150;
  let limit = $state(PAGE);

  function grow(node: HTMLElement) {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) limit += PAGE;
      },
      { rootMargin: '1200px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }

  const subtitle = (t: Track) =>
    numbered ? (t.artist !== t.albumArtist ? t.artist : '') : [t.artist, t.album].filter(Boolean).join(' · ');
</script>

<ol>
  {#each tracks.slice(0, limit) as track, i}
    <li class={{ current: player.current?.id === track.id }}>
      <button class="main" onclick={() => player.play(tracks, i)}>
        {#if numbered}
          <span class="number">{track.trackNo || '–'}</span>
        {:else}
          <span class="thumb"><Cover id={track.coverId} /></span>
        {/if}
        <span class="text">
          <span class="title">{track.title}</span>
          {#if subtitle(track)}<span class="sub">{subtitle(track)}</span>{/if}
        </span>
        {#if library.offline.has(track.id)}
          <span class="saved" title="Baixada"><Icon name="saved" size={16} /></span>
        {:else if library.downloading.has(track.id)}
          <span class="saved busy" title="Baixando"><Icon name="saved" size={16} /></span>
        {/if}
        <span class="time">{formatDuration(track.duration)}</span>
      </button>
      <button
        class="icon"
        aria-label="Opções de {track.title}"
        onclick={() =>
          (sheet.request = {
            title: track.title,
            tracks: [track],
            inPlaylist: playlist && { playlist, index: i },
          })}><Icon name="more" size={20} /></button
      >
    </li>
  {/each}
</ol>
{#if limit < tracks.length}
  {#key limit}<div {@attach grow}></div>{/key}
{/if}

<style>
  ol {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  li {
    display: flex;
    align-items: center;
    border-radius: 8px;
  }
  li:hover {
    background: var(--raised);
  }
  .main {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 56px;
    padding: 6px 8px;
    text-align: left;
  }
  .thumb {
    width: 44px;
    flex: none;
  }
  .number {
    width: 28px;
    flex: none;
    text-align: right;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
  }
  .text {
    flex: 1;
    min-width: 0;
    display: grid;
  }
  .title,
  .sub {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .sub,
  .time {
    color: var(--muted);
    font-size: 0.86rem;
  }
  .time {
    font-variant-numeric: tabular-nums;
  }
  .current .title {
    color: var(--accent);
  }
  .saved {
    display: grid;
    color: var(--accent);
  }
  .busy {
    animation: pulse 1s infinite alternate;
  }
  @keyframes pulse {
    to {
      opacity: 0.25;
    }
  }
</style>
