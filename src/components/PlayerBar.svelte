<script lang="ts">
  import { player } from '../lib/player.svelte';
  import Controls from './Controls.svelte';
  import Cover from './Cover.svelte';
  import Icon from './Icon.svelte';
  import NowPlaying from './NowPlaying.svelte';
  import Seek from './Seek.svelte';

  let open = $state(false);
</script>

{#if player.current}
  <section class="bar" aria-label="Tocador">
    <button class="track" aria-label="Abrir tocando agora" onclick={() => (open = true)}>
      <span class="thumb"><Cover id={player.current.coverId} /></span>
      <span class="text">
        <span>{player.current.title}</span>
        <span class="sub">{player.current.artist}</span>
      </span>
    </button>
    <div class="wide"><Controls /><Seek /></div>
    <div class="narrow">
      <button class="icon" aria-label={player.playing ? 'Pausar' : 'Tocar'} onclick={() => player.toggle()}>
        <Icon name={player.playing ? 'pause' : 'play'} size={30} />
      </button>
      <button class="icon" aria-label="Próxima" onclick={() => player.next()}><Icon name="next" /></button>
    </div>
    <div class="progress" style:width="{(100 * player.position) / (player.duration || 1)}%"></div>
  </section>
{/if}
<NowPlaying bind:open />

<style>
  .bar {
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr) minmax(0, 1fr);
    align-items: center;
    gap: 16px;
    padding: 8px 16px;
    border-top: 1px solid var(--hover);
    background: var(--raised);
  }
  .track {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
    text-align: left;
  }
  .thumb {
    width: 48px;
    flex: none;
  }
  .text {
    display: grid;
    min-width: 0;
  }
  .text span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .sub {
    color: var(--muted);
    font-size: 0.86rem;
  }
  .narrow,
  .progress {
    display: none;
  }
  @media (max-width: 720px) {
    .bar {
      grid-template-columns: minmax(0, 1fr) auto;
      padding: 6px 8px;
    }
    .wide {
      display: none;
    }
    .narrow {
      display: flex;
    }
    .progress {
      display: block;
      position: absolute;
      left: 0;
      bottom: 0;
      height: 2px;
      background: var(--accent);
    }
  }
</style>
