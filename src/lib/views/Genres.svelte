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
 import {genreKey,genreHue,genreIcon} from "../genreIcons";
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
 const groups=$derived.by(()=>{
   // "Hip Hop" and "Hip-Hop" are one genre: group by a key without spaces or dashes, show the most used spelling
   const map=new Map<string,{name:string;rows:Track[];spell:Map<string,number>}>();
   const none=t("genres.none");
   for(const row of library.tracks){
     const names=(row.genre||"").split(/[;|/>]/).map(v=>v.trim()).filter(Boolean);
     const seen=new Set<string>();
     for(const raw of names.length?names:[none]){
       const name=/^regga?e?ton$/i.test(norm(raw))?"Reguetón":raw[0].toUpperCase()+raw.slice(1);
       const k=genreKey(name);
       if(seen.has(k))continue;seen.add(k);
       if(!map.has(k))map.set(k,{name,rows:[],spell:new Map()});
       const g=map.get(k)!;g.rows.push(row);g.spell.set(name,(g.spell.get(name)||0)+1);
     }
   }
   for(const g of map.values())g.name=[...g.spell].sort((a,b)=>b[1]-a[1])[0][0];
   return [...map.values()].sort((a,b)=>a.name.localeCompare(b.name))
 });
 const base=$derived(genre==="*"?library.tracks:groups.find(g=>g.name===genre)?.rows??[]);
 let decade=$state(""),power=$state(""),tone=$state(""),mood=$state(""),occasion=$state("");
 let min=$state<number>(),max=$state<number>(),tab=$state(0),edit=$state(false),target=$state(0),a=$state(""),b=$state(""),busy=$state(false);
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
 const chosen=$derived(target?rows.filter(x=>x.id===target):rows);
 function select(id:number){
   target=id;const item=rows.find(x=>x.id===id);
   a=item?labels[item.path]?.mood||"":"";b=item?labels[item.path]?.occasion||"":"";
 }
 async function save(){
   busy=true;
   try{
     const next={...labels};
     for(const row of chosen)next[row.path]={mood:a.trim()||(!target?labels[row.path]?.mood||"":""),
       occasion:b.trim()||(!target?labels[row.path]?.occasion||"":"")};
     const value=JSON.stringify(next);
     if(DEMO)localStorage.setItem("labels",value);else await invoke("music_labels",{value});
     labels=next;edit=false;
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
   <button class="btn" disabled={!rows.length} onclick={()=>{select(0);edit=!edit}}>Clasificar</button>
 </div>
 {#if edit}
 <div class="bar">
  <select aria-label="Selección" value={target} onchange={e=>select(+e.currentTarget.value)}><option value="0">Todos los resultados ({rows.length})</option>{#each rows as x}<option value={x.id}>{x.title} · {x.artist}</option>{/each}</select>
  <button class="btn" disabled={!chosen.length} onclick={()=>ui.editing=chosen}>Editar géneros y etiquetas</button>
  <input placeholder="Ánimo" bind:value={a}/><input placeholder="Ocasión" bind:value={b}/>
  <button class="btn" disabled={!ready||busy||!chosen.length} onclick={save}>Guardar ánimo y ocasión</button>
 </div>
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
</style>
