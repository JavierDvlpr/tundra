<script lang="ts">
  import { t } from "../i18n.svelte";
  import { local as l } from "../locale";
  import { fmtTime } from "../api";
  import Icon from "../Icon.svelte";
  import { mixer } from "./engine.svelte";
  import { autodj, moods, TRANSITIONS } from "./autodj.svelte";
  import { MOODS } from "./planner";
  import { learn } from "./learn";

  let open = $state(localStorage.getItem("dj.queueOpen") !== "0");
  const live = $derived(mixer.a.playing && !mixer.b.playing ? mixer.a : mixer.b.playing && !mixer.a.playing ? mixer.b : null);
  const plan = $derived(autodj.next);
  const wait = $derived(plan && live && autodj.phase === "play" ? Math.max(0, (plan.outAt - live.position) / live.rate) : null);
  let learned = $state(learn.size);

  function toggleOpen() {
    open = !open;
    localStorage.setItem("dj.queueOpen", open ? "1" : "0");
  }
</script>

<div class="automation">
  <label class="mood" title={MOODS[autodj.mood].hint()}>
    <Icon name="sparkle" size={14} />
    <select aria-label={l("Ambiente", "Mood")} value={autodj.mood} onchange={(e) => autodj.configure(moods[e.currentTarget.selectedIndex], autodj.bars, autodj.cycle)}>
      {#each moods as m}<option value={m}>{MOODS[m].name()}</option>{/each}
    </select>
  </label>
  <select aria-label={t("autodj.bars")} value={autodj.bars} onchange={(e) => autodj.configure(autodj.mood, Number(e.currentTarget.value), autodj.cycle)}>
    <option value={0}>{l("Mezcla", "Mix")}: {MOODS[autodj.mood].bars} {t("autodj.bars")} (auto)</option>
    {#each [4, 8, 16, 32] as count}<option value={count}>{count} {t("autodj.bars")}</option>{/each}
  </select>
  <label class="check"><input type="checkbox" checked={autodj.cycle} onchange={(e) => autodj.configure(autodj.mood, autodj.bars, e.currentTarget.checked)} /> {t("autodj.cycle")}</label>
  <span class="status">
    {#if autodj.phase === "mix" && plan}
      <b>{TRANSITIONS[plan.type]()}</b> · {Math.round(autodj.progress * 100)}%
    {:else if autodj.upcoming && plan}
      <b>{TRANSITIONS[plan.type]()}</b>
      {#if wait != null}{l("en", "in")} {fmtTime(wait)}{/if}
      → {autodj.upcoming.title}
    {:else}{t("autodj.ready")}{/if}
  </span>
  <button class="tool" disabled={!autodj.upcoming || autodj.phase === "mix"} onclick={() => autodj.replaceNext()} title={t("autodj.skip")} aria-label={t("autodj.skip")}><Icon name="refresh" size={15} /></button>
  <button class="tool" disabled={!autodj.upcoming || autodj.phase === "mix"} onclick={() => autodj.mixNow()} title={t("autodj.nowTitle")}>{t("autodj.now")}</button>
  <button class="tool" class:on={open} onclick={toggleOpen} aria-expanded={open}>{l("Próximas", "Up next")} <Icon name={open ? "up" : "down"} size={13} /></button>
  <i style:width={autodj.progress * 100 + "%"}></i>
</div>

{#if open}
  <ol class="queue">
    {#each autodj.queue as p, i (p.track.id)}
      <li class:first={i === 0}>
        <span class="n">{i + 1}</span>
        <span class="what"><b>{p.track.title}</b> <small>{p.track.artist}</small></span>
        <span class="why">
          {#each p.reasons.slice(0, 4) as r}<em>{r}</em>{/each}
        </span>
        <button class="mini" disabled={i === 0 || (i === 1 && autodj.phase === "mix")} onclick={() => autodj.moveUp(i)} title={l("Subir", "Move up")} aria-label={l("Subir", "Move up")}><Icon name="up" size={13} /></button>
        <button class="mini" disabled={i === 0 && autodj.phase === "mix"} onclick={() => autodj.veto(i)} title={l("Quitar (y no repetir esta pareja)", "Remove (and avoid this pair)")} aria-label={l("Quitar", "Remove")}><Icon name="x" size={13} /></button>
      </li>
    {:else}
      <li class="empty">{t("autodj.ready")}</li>
    {/each}
    {#if learned}
      <li class="learn">
        {l(`Aprendió de ${learned} cosas que hiciste`, `Learned from ${learned} things you did`)}
        <button class="link" onclick={() => { learn.forget(); learned = 0; }}>{l("Olvidar", "Forget")}</button>
      </li>
    {/if}
  </ol>
{/if}

<style>
  .automation {
    position: relative;
    display: flex;
    gap: 10px;
    align-items: center;
    padding: 6px 10px;
    font-size: 12px;
    background: var(--surface);
    border-radius: var(--radius);
    overflow: hidden;
  }
  select {
    font: inherit;
    color: inherit;
    background: var(--surface-2);
    border: 1px solid var(--line);
    padding: 5px;
    border-radius: 5px;
  }
  .mood {
    display: flex;
    align-items: center;
    gap: 6px;
    color: var(--accent);
  }
  .mood select {
    color: var(--text);
    font-weight: 700;
  }
  .check {
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .status {
    flex: 1;
    min-width: 0;
    color: var(--text-2);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .status b {
    color: var(--text);
    font-weight: 700;
  }
  i {
    position: absolute;
    left: 0;
    bottom: 0;
    height: 3px;
    background: var(--accent-strong);
  }
  button:disabled {
    opacity: 0.4;
  }
  .queue {
    list-style: none;
    margin: 0;
    padding: 4px 6px;
    background: var(--surface);
    border-radius: var(--radius);
    display: grid;
    gap: 1px;
    font-size: 12px;
  }
  .queue li {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 4px 6px;
    border-radius: 6px;
    min-width: 0;
  }
  .queue li:hover {
    background: var(--hover);
  }
  .queue li.first {
    background: color-mix(in srgb, var(--accent) 12%, transparent);
  }
  .n {
    width: 14px;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
    text-align: right;
  }
  .what {
    flex: 0 1 38%;
    min-width: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .what small {
    color: var(--text-2);
  }
  .why {
    flex: 1;
    display: flex;
    gap: 5px;
    min-width: 0;
    overflow: hidden;
  }
  .why em {
    font-style: normal;
    font-size: 10.5px;
    white-space: nowrap;
    padding: 1px 7px;
    border-radius: 10px;
    background: var(--hover);
    color: var(--text-2);
  }
  .mini {
    width: 24px;
    height: 22px;
    display: grid;
    place-items: center;
    border-radius: 5px;
    color: var(--text-2);
  }
  .mini:hover:not(:disabled) {
    background: var(--active);
    color: var(--text);
  }
  .empty,
  .learn {
    color: var(--muted);
  }
  .learn {
    justify-content: flex-end;
    font-size: 11px;
  }
  .link {
    color: var(--accent);
    font-size: 11px;
  }
</style>
