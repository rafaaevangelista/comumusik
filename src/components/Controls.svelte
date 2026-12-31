<script lang="ts">
  import { player } from '../lib/player.svelte';
  import Icon from './Icon.svelte';

  let { large = false }: { large?: boolean } = $props();
  const repeatLabel = { off: 'Repetir: desligado', all: 'Repetir: fila', one: 'Repetir: esta faixa' };
</script>

<div class={['controls', { large }]}>
  <button class={['icon', { on: player.shuffled }]} aria-label="Aleatório" aria-pressed={player.shuffled} onclick={() => player.toggleShuffle()}>
    <Icon name="shuffle" size={20} />
  </button>
  <button class="icon" aria-label="Anterior" onclick={() => player.previous()}><Icon name="previous" size={large ? 34 : 24} /></button>
  <button class={['play', { loading: player.loading }]} aria-label={player.playing ? 'Pausar' : 'Tocar'} onclick={() => player.toggle()}>
    <Icon name={player.playing ? 'pause' : 'play'} size={large ? 34 : 24} />
  </button>
  <button class="icon" aria-label="Próxima" onclick={() => player.next()}><Icon name="next" size={large ? 34 : 24} /></button>
  <button class={['icon repeat', { on: player.repeat !== 'off' }]} aria-label={repeatLabel[player.repeat]} onclick={() => player.cycleRepeat()}>
    <Icon name="repeat" size={20} />{#if player.repeat === 'one'}<small>1</small>{/if}
  </button>
</div>

<style>
  .controls {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
  }
  .large {
    justify-content: space-between;
    margin-top: 16px;
  }
  .play {
    display: grid;
    place-items: center;
    width: 42px;
    height: 42px;
    border-radius: 50%;
    background: var(--text);
    color: var(--bg);
  }
  .large .play {
    width: 68px;
    height: 68px;
  }
  .large .icon {
    width: 48px;
    height: 48px;
  }
  .loading {
    animation: pulse 0.7s 0.4s infinite alternate;
  }
  @keyframes pulse {
    to {
      opacity: 0.4;
    }
  }
  .on {
    color: var(--accent);
  }
  .repeat {
    position: relative;
  }
  small {
    position: absolute;
    top: 4px;
    right: 4px;
    font-size: 0.65rem;
    font-weight: 700;
  }
</style>
