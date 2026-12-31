<script lang="ts">
  import { library } from '../lib/library.svelte';
  import { player } from '../lib/player.svelte';
  import Controls from './Controls.svelte';
  import Cover from './Cover.svelte';
  import Icon from './Icon.svelte';
  import Seek from './Seek.svelte';

  let { open = $bindable() }: { open: boolean } = $props();
  let dialog: HTMLDialogElement;

  $effect(() => {
    if (open && player.current) dialog.showModal();
    else dialog.close();
  });

  let upcoming = $derived(
    player.queue.ids
      .map((id, index) => ({ track: library.tracks.get(id), index }))
      .slice(player.queue.index + 1, player.queue.index + 51),
  );
</script>

<dialog bind:this={dialog} onclose={() => (open = false)} aria-label="Tocando agora">
  {#if player.current}
    <div class="body">
      <button class="icon close" aria-label="Fechar" onclick={() => (open = false)}><Icon name="down" /></button>
      <div class="art"><Cover id={player.current.coverId} /></div>
      <h2>{player.current.title}</h2>
      <p>{[player.current.artist, player.current.album].filter(Boolean).join(' · ')}</p>
      <Seek />
      <Controls large />
      {#if upcoming.length}
        <h3>A seguir</h3>
        <ol>
          {#each upcoming as { track, index } (index)}
            {#if track}
              <li>
                <button onclick={() => player.jump(index)}>
                  <span>{track.title}</span><span class="sub">{track.artist}</span>
                </button>
              </li>
            {/if}
          {/each}
        </ol>
      {/if}
    </div>
  {/if}
</dialog>

<style>
  dialog {
    width: 100vw;
    height: 100dvh;
    max-width: none;
    max-height: none;
    padding: 0;
    border: 0;
    background: var(--bg);
    color: inherit;
  }
  .body {
    max-width: 440px;
    margin: 0 auto;
    padding: calc(12px + env(safe-area-inset-top)) 24px 40px;
  }
  .close {
    margin-left: -10px;
  }
  .art {
    width: min(100%, 46dvh);
    margin: 8px auto 24px;
  }
  h2 {
    margin: 0;
    overflow-wrap: anywhere;
  }
  p {
    margin: 4px 0 16px;
    color: var(--muted);
  }
  h3 {
    margin: 32px 0 8px;
    font-size: 1rem;
  }
  ol {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li button {
    display: grid;
    width: 100%;
    padding: 9px 0;
    text-align: left;
  }
  .sub {
    color: var(--muted);
    font-size: 0.86rem;
  }
</style>
