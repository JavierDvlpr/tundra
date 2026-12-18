<script lang="ts">
  import { t } from "../i18n.svelte";
  import { library } from "../library.svelte";
  import { stats } from "../stats.svelte";
  import { likes } from "../likes.svelte";
  import { SMART, smartCover } from "../smart";
  import DetailHeader from "../DetailHeader.svelte";
  import TrackList from "../TrackList.svelte";

  let { id }: { id: string } = $props();
  const list = $derived(SMART.find((s) => s.id === id)!);
  $effect(() => {
    stats.load();
  });
  const tracks = $derived(
    list.build({ tracks: library.tracks, counts: stats.counts, lastPlayed: stats.lastPlayed, likes: likes.ids }),
  );
</script>

<div class="view">
  <DetailHeader kind={t("kind.smart")} title={t(list.name)} cover={smartCover(list.colors, list.id)} {tracks}>
    {#snippet meta()}<span class="desc">{t(list.desc)}</span>{/snippet}
  </DetailHeader>
  {#if tracks.length}
    <TrackList {tracks} />
  {:else}
    <div class="empty">{t("smart.empty")}</div>
  {/if}
</div>

<style>
  .desc {
    color: var(--text-2);
  }
</style>
