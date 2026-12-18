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

  const lines = $derived(lyrics?.synced ? parseLrc(lyrics.synced) : []);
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
    void track?.id;
    lyrics = null;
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

  const sourceLabel = $derived(
    lyrics?.source === "lrclib" ? t("lyrics.fromLrclib") : lyrics?.source === "lrc" ? t("lyrics.fromFile") : lyrics?.source === "tag" ? t("lyrics.fromTag") : "",
  );
</script>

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
