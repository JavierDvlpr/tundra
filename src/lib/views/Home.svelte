<script lang="ts">
  import { t } from "../i18n.svelte";
  import { library, type Album } from "../library.svelte";
  import { player } from "../player.svelte";
  import { nav } from "../nav.svelte";
  import Card from "../Card.svelte";
  import Cover from "../Cover.svelte";
  import { local as l } from "../locale";
  import { studio } from "../studio.svelte";
  import { stats } from "../stats.svelte";
  import { likes } from "../likes.svelte";
  import { similar } from "../radio";
  import { energy } from "../energy";
  import { onMount } from "svelte";
  import Icon from "../Icon.svelte";
  import type { Track } from "../api";
  import { i18n } from "../i18n.svelte";

  /**
   * "Hace un año escuchabas…": lo que más sonó estos mismos días hace un año.
   * Si todavía no hay un año de historial, prueba con hace 6 meses y hace un mes.
   */
  const memory = $derived.by(() => {
    const plays = stats.plays;
    if (!plays.length) return null;
    const byId = new Map(library.tracks.map((x) => [x.id, x]));
    const now = Date.now() / 1000;
    const spans: { days: number; es: string; en: string }[] = [
      { days: 365, es: "Hace un año escuchabas", en: "A year ago you were listening to" },
      { days: 182, es: "Hace seis meses escuchabas", en: "Six months ago you were listening to" },
      { days: 30, es: "Hace un mes escuchabas", en: "A month ago you were listening to" },
    ];
    for (const sp of spans) {
      const center = now - sp.days * 86400;
      const from = center - 3 * 86400;
      const to = center + 3 * 86400;
      const count = new Map<number, number>();
      for (const p of plays) if (p.ts >= from && p.ts <= to) count.set(p.trackId, (count.get(p.trackId) ?? 0) + 1);
      const tracks = [...count.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([id]) => byId.get(id))
        .filter((x): x is Track => !!x)
        .slice(0, 6);
      if (tracks.length >= 3) {
        const date = new Date(center * 1000).toLocaleDateString(i18n.lang === "es" ? "es" : "en", { day: "numeric", month: "long", year: "numeric" });
        return { title: l(sp.es, sp.en), date, tracks, total: [...count.values()].reduce((a, b) => a + b, 0) };
      }
    }
    return null;
  });

  onMount(()=>{void stats.load()});
  let refresh=$state(0);
  const recommendations=$derived.by(()=>{
    void refresh;
    const ids=[...likes.ids.slice(0,4), ...stats.plays.slice(-6).map(p=>p.trackId)];
    if(player.current) ids.push(player.current.id);
    const seeds=ids.flatMap(id=>library.byId.get(id)??[]);
    const last=seeds.at(-1)??library.tracks[0];
    if(!last)return [];
    const skip=new Set(ids);
    const pool=library.tracks.filter(x=>!skip.has(x.id) && x.id!==last.id);
    const picks=similar(seeds.length?seeds:[last],pool.length?pool:library.tracks,new Set([last.id]),18,likes.set);
    const e=energy(last);
    if(e!=null) picks.sort((a,b)=>Math.abs((energy(a)??-100)-e)-Math.abs((energy(b)??-100)-e));
    return picks.slice(0,6);
  });
  const h = new Date().getHours();
  const greeting = $derived(t(h < 12 ? "home.morning" : h < 19 ? "home.afternoon" : "home.evening"));

  const recent = $derived(
    player.recent.map((k) => library.album(k)).filter((a): a is Album => !!a).slice(0, 8),
  );
  const newest = $derived([...library.albums].sort((a, b) => b.added - a.added).slice(0, 12));
  const artists = $derived(
    [...library.artists].sort((a, b) => b.tracks.length - a.tracks.length).slice(0, 12),
  );
</script>

<div class="view">
  <h1 class="view-title">{greeting}</h1>

  {#if !library.tracks.length}
    <div class="empty">
      {#if library.scanning}
        {t("home.reading")}
      {:else}
        {t("home.empty1")} <b>{library.musicDir}</b>.<br />
        {t("home.empty2")} <Icon name="refresh" size={14} /> {t("home.empty3")}
      {/if}
    </div>
  {:else}
    {#if recent.length}
      <div class="quick">
        {#each recent as a (a.key)}
          <div class="q" role="button" tabindex="-1" onclick={() => nav.go({ name: "album", key: a.key })} onkeydown={() => {}}>
            <Cover src={a.cover} size={64} radius={0} />
            <span>{a.title}</span>
            <button class="play-btn" onclick={(e) => { e.stopPropagation(); player.playList(a.tracks); }} aria-label={t("player.play")}>
              <Icon name="play" size={18} />
            </button>
          </div>
        {/each}
      </div>
    {/if}

    {#if recommendations.length}
      <section class="discovery">
        <div class="heading"><h2>{l("Para ti","For you")}</h2>
          <button class="btn" onclick={()=>refresh++}>{l("Otra selección","Refresh")}</button>
          <button class="btn primary" onclick={()=>player.playList(recommendations)}>{t("player.play")}</button>
        </div>
        <div class="suggestions">
          {#each recommendations as song,i (song.id)}
            <button onclick={()=>player.playList(recommendations,i)}>
              <Cover src={song.cover} size={48} radius={7}/>
              <span><b>{song.title}</b><small>{song.artist}</small></span>
            </button>
          {/each}
        </div>
      </section>
    {/if}
    {#if memory}
      <section class="discovery memory">
        <div class="heading">
          <h2>{memory.title}… <small>{memory.date} · {memory.total} {l("reproducciones esa semana", "plays that week")}</small></h2>
          <button class="btn primary" onclick={() => player.playList(memory.tracks)}>{t("player.play")}</button>
        </div>
        <div class="suggestions">
          {#each memory.tracks as song, i (song.id)}
            <button onclick={() => player.playList(memory.tracks, i)}>
              <Cover src={song.cover} size={48} radius={7} />
              <span><b>{song.title}</b><small>{song.artist}</small></span>
            </button>
          {/each}
        </div>
      </section>
    {/if}
    {#each studio.extensions as ext (ext.title)}
      {@const list=studio.tracks(ext)}
      <div class="heading"><h2>{ext.title} · {list.length}</h2>
        <button class="btn" disabled={!list.length} onclick={()=>player.playList(list)}>{t("player.play")}</button></div>
      <div class="suggestions">
        {#each list.slice(0,6) as song,i}
          <button onclick={()=>player.playList(list,i)}><Cover src={song.cover} size={48} radius={7}/><span><b>{song.title}</b><small>{song.artist}</small></span></button>
        {:else}<p>{l("Sin coincidencias. Revisa el análisis en Ajustes.","No matches. Check analysis in Settings.")}</p>{/each}
      </div>
    {/each}
    <h2 class="section-title">{t("home.recent")}</h2>
    <div class="grid">
      {#each newest as a (a.key)}
        <Card cover={a.cover} title={a.title} subtitle={a.artist} tracks={a.tracks} onopen={() => nav.go({ name: "album", key: a.key })} />
      {/each}
    </div>

    <h2 class="section-title">{t("home.artists")}</h2>
    <div class="grid">
      {#each artists as ar (ar.name)}
        <Card cover={ar.cover} title={ar.name} subtitle={t("kind.artist")} tracks={ar.tracks} round onopen={() => nav.go({ name: "artist", artist: ar.name })} />
      {/each}
    </div>
  {/if}
</div>

<style>
  .memory h2 small {
    font-size: 12.5px;
    font-weight: 500;
    color: var(--text-2);
    margin-left: 8px;
  }
  .discovery {margin:20px 0;background:linear-gradient(112deg,color-mix(in srgb,var(--accent) 18%,var(--surface)),var(--surface-2));padding:18px;border-radius:var(--radius)}
  .heading {display:flex;align-items:center;gap:10px;margin:0 0 12px}
  .heading h2 {flex:1;font-size:22px;font-weight:800}
  .suggestions {display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
  @container(max-width:800px){.suggestions{grid-template-columns:repeat(2,minmax(0,1fr))}}
  .suggestions button {display:flex;align-items:center;gap:12px;text-align:left;padding:6px;border-radius:8px}
  .suggestions button:hover {background:var(--hover)}
  .suggestions span {min-width:0}
  .suggestions b,.suggestions small {display:block;white-space:nowrap;text-overflow:ellipsis;overflow:hidden}
  .suggestions small {color:var(--text-2);margin-top:4px}

  .quick {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
    gap: 10px;
  }
  .q {
    display: flex;
    align-items: center;
    gap: 14px;
    background: var(--hover);
    border-radius: 6px;
    overflow: hidden;
    cursor: pointer;
    font-weight: 600;
    padding-right: 12px;
    transition: background 0.15s;
  }
  .q:hover {
    background: var(--active);
  }
  .q span {
    flex: 1;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .q .play-btn {
    width: 38px;
    height: 38px;
    opacity: 0;
    transition: opacity 0.15s;
  }
  .q:hover .play-btn {
    opacity: 1;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(176px, 1fr));
    grid-auto-rows: auto;
    margin: 0 -12px;
  }
</style>
