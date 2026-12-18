<script lang="ts">
  import { fileUrl } from "./api";
  import Icon from "./Icon.svelte";

  let { src, size = 48, round = false, radius = 6 }: { src: string | null; size?: number | string; round?: boolean; radius?: number } = $props();
  let failed = $state(false);
  $effect(() => {
    src;
    failed = false;
  });
  const dim = $derived(typeof size === "number" ? `${size}px` : size);
</script>

<div class="cover" style:width={dim} style:height={dim} style:border-radius={round ? "50%" : `${radius}px`}>
  {#if src && !failed}
    <img src={fileUrl(src)} alt="" loading="lazy" draggable="false" onerror={() => (failed = true)} />
  {:else}
    <Icon name="note" size={typeof size === "number" ? Math.max(16, size * 0.35) : 40} stroke={1.4} />
  {/if}
</div>
