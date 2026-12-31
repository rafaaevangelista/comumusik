<script lang="ts" module>
  const paths = {
    play: 'M8 5v14l11-7z',
    pause: 'M6 5h4v14H6zM14 5h4v14h-4z',
    next: 'M6 5v14l9-7zM16 5h2.5v14H16z',
    previous: 'M18 5v14l-9-7zM5.5 5H8v14H5.5z',
    shuffle: 'M16 3h5v5l-1.9-1.9L6.4 18.8 5 17.4 17.6 4.7zM5 6.6 6.4 5.2l4.4 4.4-1.4 1.4zM14.6 13.3l4.4 4.4 2-1.9V21h-5l1.7-1.8-4.5-4.5z',
    repeat: 'M7 7h10v3l4-4-4-4v3H5v6h2zM17 17H7v-3l-4 4 4 4v-3h12v-6h-2z',
    more: 'M12 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm0 6a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm0 6a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
    album: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 14.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9zm0-5.5a1 1 0 1 0 0 2 1 1 0 0 0 0-2z',
    artist: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm0 2c-3 0-8 1.5-8 4.5V20h16v-1.5c0-3-5-4.5-8-4.5z',
    note: 'M12 3v10.6A4 4 0 1 0 14 17V7h4V3z',
    playlist: 'M3 6h12v2H3zM3 10h12v2H3zM3 14h8v2H3zM17 6v8.2A3 3 0 1 0 19 17V8h3V6z',
    cloud: 'M19.4 10A7.5 7.5 0 0 0 5.4 8 6 6 0 0 0 6 20h13a5 5 0 0 0 .4-10z',
    saved: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 5v5.2l1.6-1.6L16 12l-4 4-4-4 1.4-1.4 1.6 1.6V7zM7 17h10v1.5H7z',
    down: 'M7.4 8.6 12 13.2l4.6-4.6L18 10l-6 6-6-6z',
    back: 'M20 11H7.8l5.6-5.6L12 4l-8 8 8 8 1.4-1.4L7.8 13H20z',
  };
  export type IconName = keyof typeof paths;
</script>

<script lang="ts">
  let { name, size = 24 }: { name: IconName; size?: number } = $props();
</script>

<svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={paths[name]} /></svg>
