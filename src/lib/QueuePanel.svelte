<script lang="ts">
  import { t } from "./i18n.svelte";
  import { player } from "./player.svelte";
  import { menu } from "./nav.svelte";
  import Cover from "./Cover.svelte";
  import Icon from "./Icon.svelte";

  let { open = $bindable(true) }: { open?: boolean } = $props();
  const cur = $derived(player.current);
</script>

<aside class="panel">
  <header>
    <h3>{t("queue.title")}</h3>
    <button class="icon-btn" onclick={() => (open = false)} aria-label={t("queue.close")}><Icon name="x" size={18} /></button>
  </header>
  <div class="scroll">
    {#if cur}
      <div class="label">{t("queue.now")}</div>
      <div class="item current">
        <Cover src={cur.cover} size={44} radius={4} />
        <div class="txt"><span class="t">{cur.title}</span><span class="a">{cur.artist}</span></div>
      </div>
    {/if}
    {#if player.upNext.length}
      <div class="label">{t("queue.next")}</div>
      {#each player.upNext as item, k (item.uid)}
        {@const i = player.index + 1 + k}
        <div class="item" role="button" tabindex="-1" ondblclick={() => player.jumpTo(i)} oncontextmenu={(e) => menu.open(e, [item.track])}>
          <Cover src={item.track.cover} size={44} radius={4} />
          <div class="txt"><span class="t">{item.track.title}</span><span class="a">{#if item.auto}<span class="auto" title={t("radio.badge")}><Icon name="sparkle" size={11} /></span>{/if}{item.track.artist}</span></div>
          <button class="icon-btn rm" onclick={() => player.removeAt(i)} aria-label={t("queue.remove")}><Icon name="x" size={16} /></button>
        </div>
      {/each}
    {:else}
      <p class="none">{t("queue.empty")}</p>
    {/if}
  </div>
</aside>

<style>
  .auto {
    display: inline-flex;
    vertical-align: -1px;
    margin-right: 4px;
    color: var(--accent);
  }
  .panel {
    width: 320px;
    background: var(--surface);
    border-radius: var(--radius);
    display: flex;
    flex-direction: column;
    min-height: 0;
  }
  header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 16px 12px 8px 20px;
  }
  h3 {
    font-size: 17px;
  }
  .scroll {
    overflow-y: auto;
    padding: 0 8px 16px;
  }
  .label {
    font-size: 13px;
    font-weight: 600;
    color: var(--text-2);
    margin: 14px 12px 6px;
  }
  .item {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 6px 8px;
    border-radius: 6px;
  }
  .item:hover {
    background: var(--hover);
  }
  .txt {
    display: flex;
    flex-direction: column;
    min-width: 0;
    flex: 1;
  }
  .t {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .current .t {
    color: var(--accent-strong);
    font-weight: 600;
  }
  .a {
    font-size: 12.5px;
    color: var(--text-2);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .rm {
    opacity: 0;
  }
  .item:hover .rm {
    opacity: 1;
  }
  .none {
    color: var(--text-2);
    font-size: 13px;
    padding: 0 12px;
  }
</style>
