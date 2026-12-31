<script lang="ts">
  import Icon from './Icon.svelte';
  let { id }: { id: string } = $props();
</script>

<span class="cover">
  {#if id}
    <img src="cover/{id}" alt="" loading="lazy" decoding="async" />
  {:else}
    <Icon name="note" size={20} />
  {/if}
</span>

<style>
  .cover {
    display: grid;
    place-items: center;
    aspect-ratio: 1;
    overflow: hidden;
    border-radius: 6px;
    background: var(--raised);
    color: var(--faint);
  }
  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
</style>
