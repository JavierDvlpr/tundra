<script lang="ts">
  import { t } from "../i18n.svelte";
  import { api, fileUrl, type Lyrics } from "../api";
  import { player } from "../player.svelte";
  import { prefs } from "../prefs.svelte";
  import { themes } from "../themes.svelte";
  import { ui } from "../ui.svelte";
  import { backdropFor, coverHsl } from "../covercolor";
  import Cover from "../Cover.svelte";
  import Icon from "../Icon.svelte";
  import { DEMO } from "../demo";

  interface Line {
    time: number;
    text: string;
  }

  let lyrics = $state<Lyrics | null>(null);
  let loading = $state(false);
  let hsl = $state<[number, number, number] | null>(null);
  let box: HTMLDivElement | undefined = $state();
  let userScrolled = 0;

  const track = $derived(player.current);

  /** "[01:23.45]texto" → líneas con tiempo. Una línea puede tener varios tiempos. */
  function parseLrc(text: string): Line[] {
    const out: Line[] = [];
    let offset = 0;
    for (const raw of text.split(/\r?\n/)) {
      const off = raw.match(/^\[offset:\s*([+-]?\d+)\]/i);
      if (off) offset = Number(off[1]) / 1000;
      const stamps = [...raw.matchAll(/\[(\d+):(\d+(?:[.:]\d+)?)\]/g)];
      if (!stamps.length) continue;
      const txt = raw.replace(/\[[^\]]*\]/g, "").trim();
      for (const m of stamps) out.push({ time: Number(m[1]) * 60 + Number(m[2].replace(":", ".")) - offset, text: txt });
    }
    return out.sort((a, b) => a.time - b.time);
  }

  /** Desfase guardado para esta canción, en segundos (positivo = letra más tarde). */
  let offset = $state(0);
  /** "edit" = pegando/editando texto; "tap" = sincronizando tocando cada línea. */
  let mode = $state<"view" | "edit" | "tap">("view");
  let draft = $state("");
  let saving = $state(false);
  let tapLines = $state<string[]>([]);
  let taps = $state<number[]>([]);

  const lines = $derived(lyrics?.synced ? parseLrc(lyrics.synced).map((l) => ({ ...l, time: l.time + offset })) : []);
  const plain = $derived(lyrics?.plain ?? null);
  const activeIdx = $derived.by(() => {
    const now = player.time + 0.25;
    let idx = -1;
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].time <= now) idx = i;
      else break;
    }
    return idx;
  });

  async function fetchLyrics(refresh = false) {
    const tr = track;
    if (!tr) return;
    loading = true;
    try {
      const l = await api.lyrics(tr.id, prefs.lyricsOnline, refresh);
      if (player.current?.id === tr.id) lyrics = l;
    } catch {
      if (player.current?.id === tr.id) lyrics = null;
    } finally {
      loading = false;
    }
  }

  $effect(() => {
    const id = track?.id;
    lyrics = null;
    offset = 0;
    mode = "view";
    if (id != null && !DEMO) api.lyricsOffset(id).then((ms) => player.current?.id === id && (offset = ms / 1000)).catch(() => {});
    fetchLyrics();
    box?.scrollTo({ top: 0 });
  });

  $effect(() => {
    const src = track?.cover;
    hsl = null;
    if (src) coverHsl(fileUrl(src)).then((c) => (hsl = c));
  });

  // Mantener la línea actual en el centro, salvo que el usuario esté desplazándose.
  $effect(() => {
    const i = activeIdx;
    if (!box || i < 0 || Date.now() - userScrolled < 3000) return;
    const el = box.querySelector<HTMLElement>(`[data-i="${i}"]`);
    el?.scrollIntoView({ block: "center", behavior: "smooth" });
  });

  let offsetTimer = 0;
  function nudge(d: number) {
    offset = Math.round((offset + d) * 10) / 10;
    const id = track?.id;
    clearTimeout(offsetTimer);
    if (id != null && !DEMO) offsetTimer = window.setTimeout(() => api.setLyricsOffset(id, Math.round(offset * 1000)).catch(() => {}), 400);
  }

  /** Texto de la letra sin tiempos, para editarla o sincronizarla. */
  function plainText(): string {
    if (lyrics?.synced) return parseLrc(lyrics.synced).map((l) => l.text).join("\n");
    return lyrics?.plain ?? "";
  }

  function startEdit() {
    draft = lyrics?.synced ?? lyrics?.plain ?? "";
    mode = "edit";
  }

  function searchWeb() {
    const tr = track;
    if (!tr) return;
    const q = encodeURIComponent(`${tr.artist} ${tr.title} ${t("lyrics.searchWord")}`);
    api.openLink(`https://www.google.com/search?q=${q}`).catch(() => {});
  }

  async function save(text: string) {
    const tr = track;
    if (!tr) return;
    saving = true;
    try {
      lyrics = DEMO ? { synced: /^\s*\[\d+:/m.test(text) ? text : null, plain: /^\s*\[\d+:/m.test(text) ? null : text, source: "manual" } : await api.saveLyrics(tr.id, text);
      offset = 0;
      mode = "view";
      player.flash(t("lyrics.saved"));
    } catch (e) {
      player.flash(String(e));
    } finally {
      saving = false;
    }
  }

  /** Modo tocar: suena la canción y marcas cuándo empieza cada línea. */
  function startTap(from?: string) {
    const src = (from ?? plainText()).replace(/\[[^\]]*\]/g, "");
    tapLines = src.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (!tapLines.length) return;
    taps = [];
    mode = "tap";
    player.seek(0);
    if (!player.playing) player.toggle();
  }

  function tap() {
    if (taps.length >= tapLines.length) return;
    taps = [...taps, Math.max(0, player.time - 0.15)];
    if (taps.length === tapLines.length) finishTap();
  }

  function undoTap() {
    if (!taps.length) return;
    const back = taps[taps.length - 1];
    taps = taps.slice(0, -1);
    player.seek(Math.max(0, back - 3));
  }

  const stamp = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s - m * 60;
    return `[${String(m).padStart(2, "0")}:${sec.toFixed(2).padStart(5, "0")}]`;
  };

  function finishTap() {
    save(tapLines.map((l, i) => `${stamp(taps[i])}${l}`).join("\n"));
  }

  function onKey(e: KeyboardEvent) {
    if (mode !== "tap") return;
    if (e.code === "Space" || e.key === "Enter" || e.key === "ArrowDown") {
      e.preventDefault();
      e.stopImmediatePropagation();
      tap();
    } else if (e.key === "Backspace" || e.key === "ArrowUp") {
      e.preventDefault();
      e.stopImmediatePropagation();
      undoTap();
    } else if (e.key === "Escape") {
      e.stopImmediatePropagation();
      mode = "view";
    }
  }

  const sourceLabel = $derived(
    lyrics?.source === "lrclib" ? t("lyrics.fromLrclib") : lyrics?.source === "lrc" ? t("lyrics.fromFile") : lyrics?.source === "tag" ? t("lyrics.fromTag") : lyrics?.source === "manual" ? t("lyrics.fromManual") : "",
  );
</script>

<svelte:window onkeydowncapture={onKey} />

<section class="lyrics" style="--lyr-bg: {backdropFor(hsl, themes.active.dark)}">
  <header>
    {#if track}
      <Cover src={track.cover} size={48} radius={6} />
      <div class="meta">
        <strong>{track.title}</strong>
        <span>{track.artist}</span>
      </div>
    {/if}
    <div class="actions">
      {#if sourceLabel}<span class="src">{sourceLabel}</span>{/if}
      {#if mode === "view" && lines.length}
        <div class="offset" title={t("lyrics.offsetTitle")}>
          <button onclick={() => nudge(-0.5)} aria-label={t("lyrics.earlier")}>−</button>
          <span class:moved={offset !== 0} ondblclick={() => nudge(-offset)} role="button" tabindex="-1" onkeydown={() => {}}>{offset > 0 ? "+" : ""}{offset.toFixed(1)} s</span>
          <button onclick={() => nudge(0.5)} aria-label={t("lyrics.later")}>+</button>
        </div>
      {/if}
      {#if track && mode === "view"}
        {#if lyrics?.synced || lyrics?.plain}
          <button class="icon-btn" onclick={() => startTap()} title={t("lyrics.tapTitle")}><Icon name="clock" size={17} /></button>
        {/if}
        <button class="icon-btn" onclick={startEdit} title={t("lyrics.editTitle")}><Icon name="edit" size={17} /></button>
      {/if}
      <button class="icon-btn" onclick={() => fetchLyrics(true)} title={t("lyrics.reload")} disabled={loading}>
        <Icon name="refresh" size={17} />
      </button>
      <button class="icon-btn" onclick={() => (ui.lyrics = false)} title={t("common.close")}>
        <Icon name="x" size={18} />
      </button>
    </div>
  </header>

  <div class="scroll" bind:this={box} onwheel={() => (userScrolled = Date.now())}>
    {#if !track}
      <p class="empty-msg">{t("lyrics.nothing")}</p>
    {:else if mode === "edit"}
      <div class="editor">
        <p class="ed-help">{t("lyrics.pasteHelp")}</p>
        <div class="ed-tools">
          <button class="pill" onclick={searchWeb}><Icon name="search" size={15} /> {t("lyrics.searchWeb")}</button>
          <button
            class="pill"
            onclick={async () => {
              try {
                draft = await navigator.clipboard.readText();
              } catch {
                /* sin permiso: que use Ctrl+V */
              }
            }}><Icon name="copy" size={15} /> {t("lyrics.paste")}</button
          >
        </div>
        <textarea bind:value={draft} placeholder={t("lyrics.placeholder")} spellcheck="false"></textarea>
        <div class="ed-foot">
          <button class="pill" onclick={() => (mode = "view")}>{t("playlist.cancel")}</button>
          {#if draft.trim() && !/^\s*\[\d+:/m.test(draft)}
            <button class="pill" onclick={() => startTap(draft)} disabled={saving}><Icon name="clock" size={15} /> {t("lyrics.saveAndSync")}</button>
          {/if}
          <button class="pill primary" onclick={() => save(draft)} disabled={saving || !draft.trim()}>{t("lyrics.save")}</button>
        </div>
      </div>
    {:else if mode === "tap"}
      <div class="tap">
        <p class="tap-help">{t("lyrics.tapHelp")}</p>
        <div class="tap-lines">
          {#each tapLines as l, i (i)}
            {#if i >= taps.length - 2 && i <= taps.length + 3}
              <p class:done={i < taps.length} class:next={i === taps.length}>{l}</p>
            {/if}
          {/each}
        </div>
        <div class="tap-foot">
          <span class="tap-count">{taps.length} / {tapLines.length}</span>
          <button class="pill" onclick={undoTap} disabled={!taps.length}>{t("lyrics.undo")}</button>
          <button class="pill primary big" onclick={tap}>{t("lyrics.mark")}</button>
          <button class="pill" onclick={() => (mode = "view")}>{t("playlist.cancel")}</button>
        </div>
      </div>
    {:else if loading && !lyrics}
      <p class="empty-msg">{t("lyrics.searching")}</p>
    {:else if lyrics?.source === "instrumental"}
      <p class="empty-msg">♪ {t("lyrics.instrumental")} ♪</p>
    {:else if lines.length}
      <div class="lines">
        {#each lines as line, i (i)}
          <button
            class="line"
            class:active={i === activeIdx}
            class:past={i < activeIdx}
            data-i={i}
            onclick={() => {
              userScrolled = 0;
              player.seek(Math.max(0, line.time));
            }}
          >
            {line.text || "♪"}
          </button>
        {/each}
      </div>
    {:else if plain}
      <div class="plain">{plain}</div>
    {:else}
      <div class="empty-msg">
        <p>{t("lyrics.notFound")}</p>
        <p class="hint">{prefs.lyricsOnline ? t("lyrics.hint") : t("lyrics.hintOffline")}</p>
        <div class="ed-tools center">
          <button class="pill" onclick={searchWeb}><Icon name="search" size={15} /> {t("lyrics.searchWeb")}</button>
          <button class="pill primary" onclick={startEdit}><Icon name="edit" size={15} /> {t("lyrics.addOwn")}</button>
        </div>
      </div>
    {/if}
  </div>
</section>

<style>
  .lyrics {
    position: absolute;
    inset: 0;
    z-index: 6;
    display: flex;
    flex-direction: column;
    background: var(--lyr-bg);
    transition: background 0.6s;
  }
  header {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 14px 20px;
  }
  .meta {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .meta strong {
    font-size: 15px;
  }
  .meta span {
    font-size: 13px;
    color: var(--text-2);
  }
  .actions {
    margin-left: auto;
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .src {
    font-size: 12px;
    color: var(--text-2);
    margin-right: 6px;
  }
  .scroll {
    flex: 1;
    overflow-y: auto;
    padding: 8vh 48px 40vh;
    mask-image: linear-gradient(transparent, #000 10%, #000 85%, transparent);
  }
  .lines {
    display: flex;
    flex-direction: column;
    gap: 6px;
    max-width: 820px;
  }
  .line {
    text-align: left;
    font-size: clamp(22px, 2.6vw, 34px);
    font-weight: 800;
    line-height: 1.3;
    padding: 6px 0;
    color: color-mix(in srgb, var(--text) 38%, transparent);
    transition: color 0.25s, transform 0.25s;
    transform-origin: left center;
  }
  .line.past {
    color: color-mix(in srgb, var(--text) 62%, transparent);
  }
  .line.active {
    color: var(--text);
    transform: scale(1.02);
  }
  .line:hover {
    color: var(--text);
  }
  .plain {
    white-space: pre-wrap;
    font-size: 22px;
    font-weight: 700;
    line-height: 1.6;
    max-width: 820px;
  }
  .offset {
    display: flex;
    align-items: center;
    gap: 2px;
    background: rgba(0, 0, 0, 0.18);
    border-radius: 16px;
    padding: 2px;
    font-size: 12px;
    font-variant-numeric: tabular-nums;
  }
  .offset button {
    width: 26px;
    height: 26px;
    border-radius: 50%;
    font-size: 16px;
    font-weight: 700;
  }
  .offset button:hover {
    background: rgba(255, 255, 255, 0.15);
  }
  .offset span {
    min-width: 46px;
    text-align: center;
    opacity: 0.7;
  }
  .offset span.moved {
    opacity: 1;
    font-weight: 700;
  }
  .pill {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 9px 16px;
    border-radius: 20px;
    background: rgba(255, 255, 255, 0.14);
    font-weight: 600;
    font-size: 13.5px;
  }
  .pill:hover:not(:disabled) {
    background: rgba(255, 255, 255, 0.24);
  }
  .pill:disabled {
    opacity: 0.45;
  }
  .pill.primary {
    background: #fff;
    color: #111;
  }
  .pill.big {
    padding: 14px 34px;
    font-size: 16px;
  }
  .editor,
  .tap {
    max-width: 760px;
    margin: 0 auto;
    padding: 10px 0 30px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .ed-help,
  .tap-help {
    margin: 0;
    font-size: 14px;
    line-height: 1.5;
    opacity: 0.85;
  }
  .ed-tools {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
  }
  .ed-tools.center {
    justify-content: center;
    margin-top: 18px;
  }
  textarea {
    min-height: 46vh;
    resize: vertical;
    border-radius: 10px;
    border: 1px solid rgba(255, 255, 255, 0.2);
    background: rgba(0, 0, 0, 0.22);
    color: inherit;
    padding: 14px 16px;
    font: 15px/1.6 inherit;
    font-family: inherit;
    outline: none;
  }
  textarea:focus {
    border-color: rgba(255, 255, 255, 0.5);
  }
  .ed-foot,
  .tap-foot {
    display: flex;
    gap: 8px;
    justify-content: flex-end;
    align-items: center;
  }
  .tap-foot {
    justify-content: center;
    margin-top: 10px;
  }
  .tap-count {
    font-variant-numeric: tabular-nums;
    opacity: 0.7;
    margin-right: 8px;
  }
  .tap-lines {
    min-height: 40vh;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 10px;
  }
  .tap-lines p {
    margin: 0;
    font-size: clamp(20px, 2.6vw, 32px);
    font-weight: 800;
    opacity: 0.35;
    transition: all 0.2s;
  }
  .tap-lines p.done {
    opacity: 0.6;
    font-size: clamp(16px, 1.8vw, 22px);
  }
  .tap-lines p.next {
    opacity: 1;
  }
  .tap-lines p.next::before {
    content: "▶ ";
    font-size: 0.6em;
    vertical-align: 0.2em;
  }
  .empty-msg {
    font-size: 22px;
    font-weight: 700;
    color: var(--text-2);
  }
  .hint {
    font-size: 14px;
    font-weight: 400;
    margin-top: 8px;
    max-width: 520px;
    line-height: 1.5;
  }
</style>
