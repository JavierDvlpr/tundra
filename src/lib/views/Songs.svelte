<script lang="ts">
  import { t } from "../i18n.svelte";
  import { library } from "../library.svelte";
  import DetailHeader from "../DetailHeader.svelte";
  import TrackList from "../TrackList.svelte";

  const sorted = $derived(
    [...library.tracks].sort((a, b) => a.title.localeCompare(b.title, "es", { sensitivity: "base" })),
  );
</script>

<div class="view">
  <DetailHeader kind={t("kind.library")} title={t("nav.songs")} cover={null} tracks={sorted} />
  <TrackList tracks={sorted} />
</div>
