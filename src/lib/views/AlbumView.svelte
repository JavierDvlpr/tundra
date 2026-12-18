<script lang="ts">
  import { t } from "../i18n.svelte";
  import { library } from "../library.svelte";
  import { nav } from "../nav.svelte";
  import DetailHeader from "../DetailHeader.svelte";
  import TrackList from "../TrackList.svelte";

  let { key }: { key: string } = $props();
  const album = $derived(library.album(key));
</script>

<div class="view">
  {#if album}
    <DetailHeader kind={t("kind.album")} title={album.title} cover={album.cover} tracks={album.tracks}>
      {#snippet meta()}
        <b class="link" role="link" tabindex="-1" onclick={() => nav.go({ name: "artist", artist: album.artist })} onkeydown={() => {}}>{album.artist}</b>
        {#if album.year}<span>· {album.year}</span>{/if}
        <span>·</span>
      {/snippet}
    </DetailHeader>
    <TrackList tracks={album.tracks} showCover={false} showAlbum={false} useTrackNo />
  {:else}
    <p class="empty">{t("album.gone")}</p>
  {/if}
</div>
