<script lang="ts">
 import {onMount} from "svelte";
 import {invoke} from "@tauri-apps/api/core";
 import {library,albumKey} from "../library.svelte";
 import {nav} from "../nav.svelte";
 import {ui} from "../ui.svelte";
 import {player} from "../player.svelte";
 import {stats} from "../stats.svelte";
 import {studio} from "../studio.svelte";
 import {energy} from "../energy";
 import {keyName} from "../dj/keys";
 import {autodj} from "../dj/autodj.svelte";
 import {DEMO} from "../demo";
 import {t} from "../i18n.svelte";
 import {genreHue,genreIcon,genreGroups,genreNames,genreKey} from "../genreIcons";
 import {api} from "../api";
 import {local as l} from "../locale";
 import {norm,type Track} from "../api";
 import TrackList from "../TrackList.svelte";
 import Card from "../Card.svelte";
 let {genre}:{genre?:string}=$props();
 type Labels=Record<string,{mood:string;occasion:string}>;
 let labels=$state.raw<Labels>({}),ready=$state(false);
 onMount(()=>{stats.load();(async()=>{
   try{labels=JSON.parse(DEMO?localStorage.getItem("labels")||"{}":await invoke<string>("music_labels",{value:null}));ready=true}
   catch(e){player.flash(String(e))}
 })()});
 const groups=$derived(genreGroups(library.tracks,t("genres.none")));
 const base=$derived(genre==="*"?library.tracks:groups.find(g=>g.name===genre)?.rows??[]);
 let decade=$state(""),power=$state(""),tone=$state(""),mood=$state(""),occasion=$state("");
 let min=$state<number>(),max=$state<number>(),tab=$state(0),edit=$state(false),busy=$state(false);
 let picked=$state<number[]>([]),q=$state(""),newGenre=$state(""),newMood=$state(""),newOcc=$state(""),addGenre=$state(false);
 const unique=(v:string[])=>[...new Set(v.filter(Boolean))].sort();
 const era=(x:Track)=>x.year?String(Math.floor(x.year/10)*10):"";
 const level=(x:Track)=>{const e=energy(x);return e==null?"":e<35?"Baja":e<68?"Moderada":"Alta"};
 const rows=$derived.by(()=>{
   void studio.analyzed;
   return base.filter(x=>(!decade||era(x)===decade)&&(!tone||x.musicKey===tone)&&(!power||level(x)===power)
    &&(!mood||labels[x.path]?.mood===mood)&&(!occasion||labels[x.path]?.occasion===occasion)
    &&(min==null||x.bpm!=null&&x.bpm>=min)&&(max==null||x.bpm!=null&&x.bpm<=max))
 });
 const seconds=$derived(Math.round(rows.reduce((sum,x)=>sum+x.duration,0)));
 const albums=$derived([...new Map(rows.map(x=>[albumKey(x),x])).values()]);
 const artists=$derived(unique(rows.map(x=>x.albumArtist||x.artist)));
 const count=(x:Track)=>stats.counts.get(x.id)||0;
 const top=$derived(rows.filter(count).sort((a,b)=>count(b)-count(a)).slice(0,10));
 // ---- Clasificar: tick songs, then tap an existing genre / mood / occasion ----
 const pickedSet=$derived(new Set(picked));
 const shown=$derived(q.trim()?rows.filter(x=>norm(`${x.title} ${x.artist} ${x.album}`).includes(norm(q.trim()))):rows);
 const pickedRows=$derived(library.tracks.filter(x=>pickedSet.has(x.id)));
 const togglePick=(id:number)=>picked=pickedSet.has(id)?picked.filter(v=>v!==id):[...picked,id];
 const GENRE_IDEAS=["Salsa","Vallenato","Reguetón","Champeta","Merengue","Bachata","Cumbia","Pop","Rock","Rap","Trap","Electrónica"];
 /** Your genres first, then common ones you don't have yet. */
 const genreChips=$derived.by(()=>{
   const mine=groups.filter(g=>g.name!==t("genres.none")).map(g=>g.name);
   const have=new Set(mine.map(genreKey));
   return [...mine,...GENRE_IDEAS.filter(g=>!have.has(genreKey(g)))];
 });
 const MOOD_IDEAS=[l("Alegre","Happy"),l("Romántico","Romantic"),l("Nostálgico","Nostalgic"),l("Enérgico","Energetic"),l("Tranquilo","Calm"),l("Triste","Sad")];
 const OCC_IDEAS=[l("Fiesta","Party"),l("Previa","Pre-party"),l("Carro","Car"),l("Ejercicio","Workout"),l("Trabajar","Work"),l("Dormir","Sleep")];
 const allLabels=(k:"mood"|"occasion",ideas:string[])=>unique([...Object.values(labels).map(v=>v[k]),...ideas]);
 async function setGenre(name:string){
   busy=true;
   try{
     for(const x of pickedRows){
       const have=genreNames(x.genre);
       const g=addGenre&&have.length?(have.some(v=>norm(v)===norm(name))?x.genre!:[...have,name].join("; ")):name;
       if(!DEMO)await api.editTags(x.id,{title:x.title,artist:x.artist,album:x.album,albumArtist:x.albumArtist,year:x.year,genre:g,trackNo:x.trackNo});
     }
     if(!DEMO)await library.load();
     player.flash(l(`"${name}" puesto en ${pickedRows.length} canciones`,`"${name}" applied to ${pickedRows.length} songs`));
     picked=[];newGenre="";
   }catch(e){player.flash(String(e))}finally{busy=false}
 }
 async function setLabel(kind:"mood"|"occasion",value:string){
   busy=true;
   try{
     const next={...labels};
     for(const x of pickedRows)next[x.path]={mood:labels[x.path]?.mood||"",occasion:labels[x.path]?.occasion||"",[kind]:value};
     const json=JSON.stringify(next);
     if(DEMO)localStorage.setItem("labels",json);else await invoke("music_labels",{value:json});
     labels=next;newMood=newOcc="";
     player.flash(l(`"${value}" puesto en ${pickedRows.length} canciones`,`"${value}" applied to ${pickedRows.length} songs`));
   }catch(e){player.flash(String(e))}finally{busy=false}
 }
</script>
<div class="view">
 {#if !genre}
 <div class="bar"><h1>{t("nav.genres")}</h1><button class="btn" onclick={()=>nav.go({name:"genres",genre:"*"})}>{t("genres.explore")}</button></div>
 <div class="tiles">
 {#each groups as g}
   <button class="tile" style="--h:{genreHue(g.name)}" onclick={()=>nav.go({name:"genres",genre:g.name})}>
    <img class="icon" src={genreIcon(g.name)} alt="" draggable="false" loading="lazy" />
    <strong>{g.name}</strong><span>{t("count.songs",{n:g.rows.length})}</span>
   </button>
 {:else}<p>{t("genres.empty")}</p>{/each}
 </div>
 {:else}
 <button class="back" onclick={()=>nav.go({name:"genres"})}>‹ {t("nav.genres")}</button>
 <h1>{genre==="*"?"Toda la música":genre}</h1>
 <p>{rows.length} canciones · {artists.length} artistas · {albums.length} álbumes · {Math.floor(seconds/3600)} h {Math.floor(seconds/60)%60} min {seconds%60} s</p>
 <div class="bar">
   <select aria-label="Década" bind:value={decade}><option value="">Década</option>{#each unique(base.map(era)) as d}<option>{d}</option>{/each}</select>
   <select aria-label="Energía" bind:value={power}><option value="">Energía</option><option>Baja</option><option>Moderada</option><option>Alta</option></select>
   <select aria-label="Tonalidad" bind:value={tone}><option value="">Tonalidad</option>{#each unique(base.map(x=>x.musicKey||"")) as k}<option value={k}>{keyName(k)}</option>{/each}</select>
   <select aria-label="Ánimo" bind:value={mood}><option value="">Ánimo</option>{#each unique(base.map(x=>labels[x.path]?.mood)) as m}<option>{m}</option>{/each}</select>
   <select aria-label="Ocasión" bind:value={occasion}><option value="">Ocasión</option>{#each unique(base.map(x=>labels[x.path]?.occasion)) as o}<option>{o}</option>{/each}</select>
   <input type="number" placeholder="BPM mín." min="0" bind:value={min}/><input type="number" placeholder="BPM máx." min="0" bind:value={max}/>
   <button onclick={()=>{decade=power=tone=mood=occasion="";min=max=undefined}}>Limpiar</button>
 </div>
 <div class="bar">
   <button class="btn primary" disabled={rows.length<2} onclick={()=>{autodj.startSelection(rows);nav.go({name:"dj"})}}>Mezcla automática</button>
   <button class="btn" disabled={!rows.length} onclick={()=>{player.playList(rows);nav.go({name:"party"})}}>Fiesta</button>
   <button class="btn" disabled={!rows.length} class:on={edit} onclick={()=>{edit=!edit;picked=[]}}>{l("Clasificar canciones","Classify songs")}</button>
 </div>
 {#if edit}
 <section class="classify">
  <p class="lead"><b>1.</b> {l("Marca las canciones","Tick the songs")} &nbsp; <b>2.</b> {l("Toca un género, ánimo u ocasión para ponérselo","Tap a genre, mood or occasion to apply it")}</p>
  <div class="cols">
   <div class="pick">
    <div class="pickbar">
     <input placeholder={l("Buscar en esta lista","Search this list")} bind:value={q}/>
     <button onclick={()=>picked=[...new Set([...picked,...shown.map(x=>x.id)])]}>{l("Todas","All")}</button>
     <button onclick={()=>picked=[]} disabled={!picked.length}>{l("Ninguna","None")}</button>
    </div>
    <ul>
     {#each shown as x (x.id)}
      <li class:on={pickedSet.has(x.id)}><label>
       <input type="checkbox" checked={pickedSet.has(x.id)} onchange={()=>togglePick(x.id)}/>
       <span class="t">{x.title}<small>{x.artist}{x.album?" · "+x.album:""}</small></span>
       {#if x.genre}<span class="g">{x.genre}</span>{/if}
       {#if labels[x.path]?.mood}<span class="g m">{labels[x.path].mood}</span>{/if}
       {#if labels[x.path]?.occasion}<span class="g o">{labels[x.path].occasion}</span>{/if}
      </label></li>
     {/each}
    </ul>
   </div>
   <div class="apply" class:off={!picked.length}>
    <p class="count">{picked.length?l(`${picked.length} ${picked.length===1?"canción marcada":"canciones marcadas"}`,`${picked.length} ${picked.length===1?"song":"songs"} ticked`):l("Marca canciones a la izquierda","Tick songs on the left")}</p>
    <h3>{l("Género","Genre")}</h3>
    <div class="chips">
     {#each genreChips as g (g)}
      <button class="chip" style="--h:{genreHue(g)}" disabled={!picked.length||busy} onclick={()=>setGenre(g)}><img src={genreIcon(g)} alt=""/>{g}</button>
     {/each}
    </div>
    <form class="new" onsubmit={e=>{e.preventDefault();if(newGenre.trim())setGenre(newGenre.trim())}}><input placeholder={l("Otro género…","Another genre…")} bind:value={newGenre}/><button disabled={!picked.length||busy||!newGenre.trim()}>{l("Poner","Apply")}</button></form>
    <label class="opt"><input type="checkbox" bind:checked={addGenre}/> {l("Sumarlo al género que ya tienen, sin reemplazarlo","Add it to their current genre instead of replacing it")}</label>
    <h3>{l("Ánimo","Mood")}</h3>
    <div class="chips">{#each allLabels("mood",MOOD_IDEAS) as m}<button class="chip plain" disabled={!picked.length||busy} onclick={()=>setLabel("mood",m)}>{m}</button>{/each}</div>
    <form class="new" onsubmit={e=>{e.preventDefault();if(newMood.trim())setLabel("mood",newMood.trim())}}><input placeholder={l("Otro ánimo…","Another mood…")} bind:value={newMood}/><button disabled={!picked.length||busy||!ready||!newMood.trim()}>{l("Poner","Apply")}</button></form>
    <h3>{l("Ocasión","Occasion")}</h3>
    <div class="chips">{#each allLabels("occasion",OCC_IDEAS) as o}<button class="chip plain" disabled={!picked.length||busy||!ready} onclick={()=>setLabel("occasion",o)}>{o}</button>{/each}</div>
    <form class="new" onsubmit={e=>{e.preventDefault();if(newOcc.trim())setLabel("occasion",newOcc.trim())}}><input placeholder={l("Otra ocasión…","Another occasion…")} bind:value={newOcc}/><button disabled={!picked.length||busy||!ready||!newOcc.trim()}>{l("Poner","Apply")}</button></form>
    <button class="more" disabled={!picked.length} onclick={()=>ui.editing=pickedRows}>{l("Editar todos los datos de las marcadas…","Edit all info of the ticked songs…")}</button>
   </div>
  </div>
 </section>
 {/if}
 <div class="bar">{#each ["Canciones","Más escuchadas","Artistas","Álbumes"] as item,i}<button class:selected={tab===i} onclick={()=>tab=i}>{item}</button>{/each}</div>
 {#if !rows.length}<p>Sin coincidencias. Para filtrar por energía, BPM o tonalidad, analiza la biblioteca en Ajustes.</p>
 {:else if tab<2}
   {#if tab===1&&!top.length}<p>Aún no hay reproducciones.</p>{:else}<TrackList tracks={tab?top:rows}/>{/if}
 {:else}
 <div class="tiles small">
 {#if tab===2}
   {#each artists as artist}{@const tracks=rows.filter(x=>(x.albumArtist||x.artist)===artist)}<Card title={artist} subtitle={tracks.length+" canciones"} cover={tracks[0].cover} {tracks} onopen={()=>nav.go({name:"artist",artist})}/>{/each}
 {:else}
   {#each albums as x}<Card title={x.album} subtitle={x.albumArtist} cover={x.cover} tracks={rows.filter(r=>albumKey(r)===albumKey(x))} onopen={()=>nav.go({name:"album",key:albumKey(x)})}/>{/each}
 {/if}
 </div>
 {/if}
 {/if}
</div>
<style>
 .tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(214px,1fr));gap:17px}
 .small{grid-template-columns:repeat(auto-fill,minmax(148px,1fr))}
 .tile{isolation:isolate;position:relative;overflow:hidden;display:grid;text-align:left;align-content:end;gap:4px;padding:20px 22px;min-height:156px;color:white;
  background:radial-gradient(circle at 82% 26%,hsl(var(--h) 95% 78% / .55),transparent 52%),linear-gradient(140deg,hsl(var(--h) 72% 54%),hsl(calc(var(--h) + 28) 66% 30%));
  border-radius:18px;box-shadow:inset 0 1px 0 #fff3,0 10px 24px -14px hsl(var(--h) 70% 30%);transition:transform .25s,box-shadow .25s}
 .tile:hover{transform:translateY(-4px);box-shadow:inset 0 1px 0 #fff3,0 18px 30px -14px hsl(var(--h) 70% 30%)}
 /* 3D icon, tilted and bleeding off the top-right corner */
 .icon{position:absolute;right:-6%;top:-10%;width:min(58%,124px);aspect-ratio:1;z-index:-1;pointer-events:none;user-select:none;
  transform:rotate(14deg);filter:drop-shadow(0 12px 14px rgba(0,0,0,.35));transition:transform .35s cubic-bezier(.3,1.5,.5,1)}
 .tile:hover .icon{transform:rotate(4deg) translateY(-6px) scale(1.08)}
 .tile strong,.tile span{text-shadow:0 1px 8px rgba(0,0,0,.3)}
 .tile span{font-size:13px;opacity:.9}
 @media (prefers-reduced-motion:reduce){.icon,.tile{transition:none}}
 strong{font-size:23px;letter-spacing:-.03em;overflow-wrap:anywhere}
 .bar{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin:16px 0}
 h1{margin-right:auto}p,.back{color:var(--text-2);margin:10px 0}
 .bar button:not(.btn){padding:8px;font-weight:600}
 .selected{border-bottom:2px solid var(--accent)}
 input,select{max-width:280px;padding:8px;border-radius:9px;background:var(--hover);color:inherit}
 input{width:120px}input[type=number]{width:102px}
 .classify{margin:6px 0 18px;padding:16px;border-radius:16px;background:var(--hover)}
 .lead{margin:0 0 12px;color:var(--text)}
 .cols{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(260px,1fr);gap:16px}
 @media(max-width:900px){.cols{grid-template-columns:1fr}}
 .pickbar{display:flex;gap:8px;margin-bottom:8px}.pickbar input{flex:1;max-width:none;width:auto}
 .pickbar button,.new button,.more{padding:7px 12px;border-radius:9px;background:var(--surface);font-weight:600}
 .classify ul{list-style:none;margin:0;padding:0;max-height:420px;overflow:auto;border-radius:12px;background:var(--surface)}
 .classify li label{display:flex;align-items:center;gap:10px;padding:8px 12px;cursor:pointer}
 .classify li+li{border-top:1px solid var(--border)}
 .classify li.on{background:color-mix(in srgb,var(--accent) 14%,transparent)}
 .classify li input{width:auto;padding:0}
 .t{flex:1;min-width:0;display:grid;font-weight:600;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
 .t small{font-weight:400;color:var(--text-2);overflow:hidden;text-overflow:ellipsis}
 .g{font-size:11.5px;padding:3px 8px;border-radius:20px;background:var(--hover);color:var(--text-2);white-space:nowrap}
 .apply{display:grid;gap:8px;align-content:start}.apply.off .chip{opacity:.55}
 .apply h3{margin:8px 0 0;font-size:13px;text-transform:uppercase;letter-spacing:.06em;color:var(--text-2)}
 .count{margin:0;font-weight:700}
 .chips{display:flex;flex-wrap:wrap;gap:7px}
 .chip{display:flex;align-items:center;gap:6px;padding:5px 11px 5px 6px;border-radius:20px;font-weight:600;font-size:13px;color:#fff;background:linear-gradient(135deg,hsl(var(--h) 65% 48%),hsl(calc(var(--h) + 25) 60% 34%));transition:transform .15s}
 .chip img{width:24px;height:24px}
 .chip.plain{padding:6px 12px;color:var(--text);background:var(--surface)}
 .chip:hover:not(:disabled){transform:translateY(-2px)}
 .chip:disabled{cursor:default}
 .new{display:flex;gap:8px}.new input{flex:1;width:auto}
 .opt{display:flex;align-items:center;gap:8px;font-size:13px;color:var(--text-2)}.opt input{width:auto}
 .more{justify-self:start;margin-top:8px}
 .bar .btn.on{outline:2px solid var(--accent)}
</style>
