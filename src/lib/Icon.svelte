<script lang="ts">
  const ICONS: Record<string, string> = {
    home: '<path d="M3 10L10 4Q12 2 14 4L21 10V18L19 20H5L3 18ZM9 16H15"/>',
    songs: '<path d="M9 17V6L20 3V14M9 10L20 7"/><circle cx="6" cy="17" r="3"/><circle cx="17" cy="14" r="3"/>',
    album: '<path d="M6 12A6 6 0 0 1 12 6"/><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2"/>',
    genres: '<path d="M2 7L12 2L22 7L12 12Z M2 12L12 17L22 12 M2 17L12 22L22 17"/>',
    artist: '<path d="M4 20V18Q4 14 9 14H15Q20 14 20 18V20"/><circle cx="12" cy="7" r="4"/>',
    search: '<path d="M15.5 15.5L21 21"/><circle cx="10" cy="10" r="7"/>',
    plus: '<path d="M4 12H20M12 4V20"/>',
    play: '<path fill="currentColor" stroke="none" d="M6 5Q6 2.7 8 3.8L20 10.8Q22 12 20 13.2L8 20.2Q6 21.3 6 19Z"/>',
    pause: '<path fill="currentColor" stroke="none" d="M5 5L6 4H10V19L9 20H5ZM14 5L15 4H19V19L18 20H14Z"/>',
    next: '<path fill="currentColor" stroke="none" d="M4 6Q4 4 6 5L16 11Q17.5 12 16 13L6 19Q4 20 4 18ZM18 5H21V19H18Z"/>',
    prev: '<path fill="currentColor" stroke="none" d="M20 6Q20 4 18 5L8 11Q6.5 12 8 13L18 19Q20 20 20 18ZM6 5H3V19H6Z"/>',
    shuffle: '<path d="M3 18H6L16 6H21M18 3L21 6L18 9M3 6H6L9 9.5M13 14.5L16 18H21M18 15L21 18L18 21"/>',
    repeat: '<path d="M3 13V9L6 6H21L18 3M21 6L18 9M21 11V15L18 18H3L6 21M3 18L6 15"/>',
    "repeat-one": '<path d="M3 13V9L6 6H21L18 3M21 6L18 9M21 11V15L18 18H3L6 21M3 18L6 15M10.5 11L12.5 9.5V14.5"/>',
    volume: '<path d="M3 9H7L12 5V19L7 15H3ZM15.5 9Q18 12 15.5 15M19 6Q24 12 19 18"/>',
    "volume-low": '<path d="M3 9H7L12 5V19L7 15H3ZM15.5 9Q18 12 15.5 15"/>',
    mute: '<path d="M3 9H7L12 5V19L7 15H3ZM16 10L21 15M21 10L16 15"/>',
    queue: '<path d="M3 5H21M3 11H11M3 17H9M15 11L21 15L15 19Z"/>',
    left: '<path d="M15 5L8 12L15 19"/>',
    up: '<path d="M6 15l6-6 6 6"/>',
    down: '<path d="M6 9l6 6 6-6"/>',
    right: '<path d="M9 5L16 12L9 19"/>',
    refresh: '<path d="M20 9A8.5 8.5 0 1 0 20 15M20 4V9H15"/>',
    folder: '<path d="M3 6Q3 4 5 4H9L12 7H19Q21 7 21 9V17L19 19H5Q3 19 3 17ZM3 11H15"/>',
    trash: '<path d="M3 6H21M9 3H15M5 6L6 19L8 21H16L18 19L19 6M10 10V16M14 10V16"/>',
    lyrics: '<path d="M4 5H20M4 10H16M4 15H11M4 20H9M19 17V12L21 13"/><circle cx="16.5" cy="17" r="2.5"/>',
    import: '<path d="M12 3V14M8 10L12 14L16 10M3 14V18L5 20H19L21 18V14"/>',
    exportf: '<path d="M12 14V3M8 7L12 3L16 7M3 14V18L5 20H19L21 18V14"/>',
    copy: '<path d="M8 10L10 8H21V19L19 21H8ZM4 16V5L6 3H16"/>',
    heart: '<path d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 8 3.3 4.5 6.9 4.5c2.1 0 3.6 1.2 5.1 3 1.5-1.8 3-3 5.1-3 3.6 0 5.5 3.5 4.2 6.8-1.8 4.6-9.3 9.2-9.3 9.2z"/>',
    party: '<path d="M3 21L8 7L17 16ZM6 13L11 18M14 10L20 4M12 6V3M18 12H21"/>',
    wave: '<path d="M2 12h2l2-5 3 11 3-14 3 12 2-6 1 2h4"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    moon: '<path d="M12 3a6.5 6.5 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    mini: '<path d="M3 7L5 5H21V17L19 19H3ZM12 12H18V16H12Z"/>',
    expand: '<path d="M3 10V5H8M16 5H21V10M3 14V19H8M16 19H21V14"/>',
    stats: '<path d="M4 19V13M9 19V7M14 19V10M19 19V4"/>',
    settings: '<path d="M7 4H17L22 12L17 20H7L2 12Z"/><circle cx="12" cy="12" r="3.5"/>',
    edit: '<path d="M4 16L17 3L21 7L8 20L3 21ZM14 6L18 10M13 20H21"/>',
    image: '<path d="M3 6L5 4H21V18L19 20H3ZM3 17L9 11L13 15L16 12L21 17"/><circle cx="15" cy="8" r="1.4"/>',
    record: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4" fill="currentColor" stroke="none"/>',
    stop: '<path fill="currentColor" stroke="none" d="M5 7L7 5H19V17L17 19H5Z"/>',
    midi: '<path d="M3 7L5 5H21V17L19 19H3ZM9 5V19M15 5V19M6 5V11M12 5V11M18 5V11"/>',
    sparkle: '<path d="M10 4L12.5 10.5L19 13L12.5 15.5L10 22L7.5 15.5L1 13L7.5 10.5ZM19 2V8M16 5H22"/>',
    phone: '<path d="M6 5L8 3H18V19L16 21H6ZM11 17H13"/>',
    share: '<path d="M8 11L16 6M8 13L16 18"/><circle cx="5.5" cy="12" r="2.5"/><circle cx="18" cy="5" r="2.5"/><circle cx="18" cy="19" r="2.5"/>',
    flame: '<path d="M12 3Q13 8 9 11L7 8Q1 17 10 21Q8 17 13 14Q16 18 14 21Q26 15 12 3Z"/>',
    key: '<path d="M11 13L20 4M16 8L19 11M13 11L15 13"/><circle cx="7.5" cy="16" r="4.5"/>',
    x: '<path d="M5 5L19 19M19 5L5 19"/>',
    clock: '<path d="M12 6V12L16 15"/><circle cx="12" cy="12" r="9"/>',
    list: '<path d="M3 6H5M3 12H5M3 18H5M9 6H21M9 12H21M9 18H18"/>',
    note: '<path d="M14 16V3L20 8"/><circle cx="10" cy="16" r="4"/>',
    sliders: '<path d="M3 7H6M12 7H21M3 17H12M18 17H21"/><circle cx="9" cy="7" r="3"/><circle cx="15" cy="17" r="3"/>',
    dj: '<path d="M7 10V14M17 10V14M4 20H20M4 4H20"/><circle cx="7" cy="12" r="4.5"/><circle cx="17" cy="12" r="4.5"/>',
    palette: '<path d="M12 3A9 9 0 1 0 12 21Q15 21 14 18Q13 15 16 15H18Q21 15 21 12A9 9 0 0 0 12 3Z"/><circle cx="7" cy="12" r="1" fill="currentColor" stroke="none"/><circle cx="10" cy="8" r="1" fill="currentColor" stroke="none"/><circle cx="15" cy="8" r="1" fill="currentColor" stroke="none"/>',
    headphones: '<path d="M3 14V11A9 9 0 0 1 21 11V14M3 13H8V20H5L3 18ZM21 13H16V20H19L21 18Z"/>',
    loop: '<path d="M8 3L4 7L8 11M4 7H16A6 6 0 0 1 16 19H8L4 15"/>',
    logo: '<path fill="currentColor" stroke="none" transform="scale(.24)" d="M9 73L39 21L55 48L66 31L91 73H53V69H63L54 59H59L50 46L41 59H46L37 69H47V73Z"/>',
  };

  let { name, size = 20, stroke = 1.8 }: { name: string; size?: number; stroke?: number } = $props();
</script>

<svg
  width={size}
  height={size}
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width={stroke}
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true">{@html ICONS[name] ?? ""}</svg>
