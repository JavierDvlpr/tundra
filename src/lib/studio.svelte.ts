import { api, fileUrl } from "./api";
import { library } from "./library.svelte";
import { analyze, monoMix } from "./dj/engine.svelte";
import { audioCtx } from "./audio/context";
import { DEMO, demoBuffer } from "./demo";
import { energy,storeEnergy } from "./energy";
import { likes } from "./likes.svelte";

export interface Extension {
  format:"tundra-list-1";
  title:string;
  minBpm?:number;
  maxBpm?:number;
  minEnergy?:number;
  genre?:string;
  favorites?:boolean;
  sort:"energy"|"bpm"|"recent";
}

export function parseExtension(raw:string):Extension {
  const x=JSON.parse(raw);
  if(!x || x.format!=="tundra-list-1" || typeof x.title!=="string" || !x.title.trim() || x.title.length>48 ||
    !["energy","bpm","recent"].includes(x.sort) ||
    Object.keys(x).some(k=>!["format","title","minBpm","maxBpm","minEnergy","genre","favorites","sort"].includes(k)) ||
    (x.genre!==undefined && (typeof x.genre!=="string"||x.genre.length>64)) ||
    (x.favorites!==undefined && typeof x.favorites!=="boolean") ||
    [x.minBpm,x.maxBpm,x.minEnergy].some(v=>v!==undefined&&(!Number.isFinite(v)||v<0||v>400)) ||
    x.minEnergy>100 || x.minBpm>x.maxBpm) throw Error("JSON");
  return x;
}

function restore():Extension[] {
  try {return JSON.parse(localStorage.getItem("tundra.extensions") || "[]").map((x:unknown)=>parseExtension(JSON.stringify(x)))}
  catch{return []}
}

class Studio {
  extensions = $state.raw<Extension[]>(restore());
  running = $state(false);
  cancelling = $state(false);
  done = $state(0);
  total = $state(0);
  errors = $state(0);
  current = $state("");
  analyzed = $state(0);

  install(list:Extension[]) {
    localStorage.setItem("tundra.extensions",JSON.stringify(list));
    this.extensions=list;
  }

  tracks(x:Extension) {
    void this.analyzed;
    const ranked=library.tracks.map(t=>({t,e:energy(t)})).filter(({t,e})=>
      (!x.genre || t.genre?.toLowerCase()===x.genre.toLowerCase()) &&
      (!x.favorites || likes.has(t.id)) &&
      (x.minBpm==null || (t.bpm!=null&&t.bpm>=x.minBpm)) &&
      (x.maxBpm==null || (t.bpm!=null&&t.bpm<=x.maxBpm)) &&
      (x.minEnergy==null || (e!=null&&e>=x.minEnergy)));
    return ranked.sort((a,b)=>x.sort==="energy"?(b.e??-1)-(a.e??-1):x.sort==="bpm"?(b.t.bpm??0)-(a.t.bpm??0):b.t.added-a.t.added).map(x=>x.t);
  }

  async scan() {
    if (this.running) return;
    const pending=library.tracks.filter(t=>energy(t)==null || !t.bpm || !t.musicKey);
    this.done=this.errors=0;this.total=pending.length;
    this.running=true;this.cancelling=false;
    try {
      for(const track of pending) {
        if(this.cancelling) break;
        this.current=track.title;
        try {
          if(track.duration>1200) throw Error("Long track");
          const ctx=audioCtx();
          const buffer=DEMO ? demoBuffer(ctx,track.bpm||120,18) :
            await ctx.decodeAudioData(await (await fetch(fileUrl(track.path))).arrayBuffer());
          if(this.cancelling) break;
          const r=await analyze(monoMix(buffer),buffer.sampleRate);
          if(this.cancelling) break;
          if(r.bpm && !track.bpm){
            if(!DEMO) await api.setBpm(track.id,r.bpm,r.offset);
            track.bpm=r.bpm;track.beatOffset=r.offset;
          }
          if(r.key && !track.musicKey){
            if(!DEMO) await api.setKey(track.id,r.key);
            track.musicKey=r.key;
          }
          storeEnergy(track,r);this.analyzed++;
        }catch{this.errors++}
        this.done++;
        await new Promise(resolve=>setTimeout(resolve,60));
      }
    }finally{
      this.running=false; this.current="";
      library.tracks=[...library.tracks];
    }
  }
}
export const studio=new Studio();

