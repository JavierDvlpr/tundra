<script lang="ts">
  import { t, type Key } from "../i18n.svelte";

  let { open = $bindable(false) }: { open?: boolean } = $props();

  const steps: [Key, Key][] = [
    ["guide.s1t", "guide.s1"],
    ["guide.s2t", "guide.s2"],
    ["guide.s3t", "guide.s3"],
    ["guide.s4t", "guide.s4"],
    ["guide.s5t", "guide.s5"],
    ["guide.s6t", "guide.s6"],
  ];
  const terms: [string, Key][] = [
    ["BPM", "guide.g.bpm"],
    ["CUE", "guide.g.cue"],
    ["Hot cue", "guide.g.hot"],
    ["Pitch", "guide.g.pitch"],
    ["Nudge", "guide.g.nudge"],
    ["Kill", "guide.g.kill"],
  ];

  function close() {
    open = false;
    localStorage.setItem("tundra.djGuideSeen", "1");
  }
</script>

<svelte:window onkeydown={(e) => open && e.key === "Escape" && close()} />

{#if open}
  <div class="backdrop" role="presentation" onclick={(e) => e.target === e.currentTarget && close()}>
    <div class="guide" role="dialog" aria-modal="true" aria-label={t("guide.title")}>
      <h2>{t("guide.title")}</h2>
      <p class="intro">{t("guide.intro")}</p>
      <ol>
        {#each steps as [title, body], i}
          <li>
            <span class="n">{i + 1}</span>
            <div>
              <b>{t(title)}</b>
              <p>{t(body)}</p>
            </div>
          </li>
        {/each}
      </ol>
      <h3>{t("guide.glossary")}</h3>
      <dl>
        {#each terms as [term, def]}
          <dt>{term}</dt>
          <dd>{t(def)}</dd>
        {/each}
      </dl>
      <button class="ok" onclick={close}>{t("guide.ok")}</button>
    </div>
  </div>
{/if}

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.45);
    display: grid;
    place-items: center;
    z-index: 300;
    padding: 24px;
  }
  .guide {
    width: min(720px, 100%);
    max-height: 100%;
    overflow-y: auto;
    background: var(--surface-2);
    border: 1px solid var(--line);
    border-radius: 14px;
    box-shadow: var(--shadow);
    padding: 24px 28px;
  }
  h2 {
    font-size: 22px;
  }
  .intro {
    color: var(--text-2);
    line-height: 1.55;
    margin: 8px 0 18px;
  }
  ol {
    list-style: none;
    padding: 0;
    margin: 0;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 14px 22px;
  }
  li {
    display: flex;
    gap: 12px;
  }
  .n {
    flex-shrink: 0;
    width: 26px;
    height: 26px;
    border-radius: 50%;
    background: var(--accent);
    color: var(--surface);
    display: grid;
    place-items: center;
    font-weight: 800;
    font-size: 13px;
  }
  li p {
    margin: 3px 0 0;
    color: var(--text-2);
    font-size: 13px;
    line-height: 1.5;
  }
  h3 {
    font-size: 15px;
    margin: 22px 0 8px;
  }
  dl {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 6px 14px;
    margin: 0;
    font-size: 13px;
  }
  dt {
    font-weight: 700;
  }
  dd {
    margin: 0;
    color: var(--text-2);
  }
  .ok {
    margin-top: 22px;
    width: 100%;
    height: 42px;
    border-radius: 21px;
    background: var(--play-bg);
    color: var(--play-fg);
    font-weight: 700;
  }
</style>
