<script lang="ts">
  import { formatDuration } from '../lib/organize';
  import { player } from '../lib/player.svelte';

  // Durante o arraste o controle mostra a posição escolhida, não a que está tocando.
  let dragging = $state<number | null>(null);
  let value = $derived(dragging ?? player.position);
  const clock = (s: number) => (s < 0.5 ? '0:00' : formatDuration(s));
</script>

<div class="seek">
  <span>{clock(value)}</span>
  <input
    type="range"
    min="0"
    max={player.duration || 1}
    step="0.1"
    {value}
    aria-label="Posição na faixa"
    aria-valuetext={clock(value)}
    style:--fill="{(100 * value) / (player.duration || 1)}%"
    oninput={(e) => (dragging = Number(e.currentTarget.value))}
    onchange={(e) => {
      player.seek(Number(e.currentTarget.value));
      dragging = null;
    }}
  />
  <span>{formatDuration(player.duration)}</span>
</div>

<style>
  .seek {
    display: flex;
    align-items: center;
    gap: 10px;
    color: var(--muted);
    font-size: 0.8rem;
    font-variant-numeric: tabular-nums;
  }
  input {
    flex: 1;
    min-width: 0;
    height: 24px;
    margin: 0;
    appearance: none;
    background: none;
    cursor: pointer;
  }
  input::-webkit-slider-runnable-track {
    height: 4px;
    border-radius: 2px;
    background: linear-gradient(to right, var(--accent) var(--fill), var(--hover) var(--fill));
  }
  input::-moz-range-track {
    height: 4px;
    border-radius: 2px;
    background: linear-gradient(to right, var(--accent) var(--fill), var(--hover) var(--fill));
  }
  input::-webkit-slider-thumb {
    appearance: none;
    width: 14px;
    height: 14px;
    margin-top: -5px;
    border-radius: 50%;
    background: var(--text);
  }
  input::-moz-range-thumb {
    width: 14px;
    height: 14px;
    border: 0;
    border-radius: 50%;
    background: var(--text);
  }
</style>
