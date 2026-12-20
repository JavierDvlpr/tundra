import { untrack } from "svelte";
import { invoke } from "@tauri-apps/api/core";
import { emitTo,listen } from "@tauri-apps/api/event";
import { api,type Lyrics } from "../api";
import { DEMO } from "../demo";
import { player } from "../player.svelte";
import { prefs } from "../prefs.svelte";
import { ui } from "../ui.svelte";
import { parseLrc,locate,timedWords } from "./parser";
import { presentation } from "./profile.svelte";
import { local as l } from "../locale";

/** Reaction time when you tap along with the song. */
const REACTION=0.15;

class Session {
  lyrics=$state.raw<Lyrics|null>(null);
  loading=$state(false);
  clock=$state(0);
  offset=$state(0);
  /** "Ajustar sincronización": tapping a line means "this line is playing now". */
  syncing=$state(false);
  /** Two-point fix for lyrics that drift: first point waiting for the second one. */
  stretching=$state(false);
  pin=$state.raw<{orig:number;heard:number}|null>(null);
  private saveTimer=0;
  private replayTimer=0;
  private request=0;
  private demoWindow:Window|null=null;
  lines=$derived.by(()=>{
    const source=this.lyrics?.synced;
    if(!source)return [];
    return parseLrc(source).map(row=>({...row,time:row.time+this.offset,end:row.end==null?undefined:row.end+this.offset}));
  });
  index=$derived(locate(this.lines,this.clock));
  words=$derived(timedWords(this.lines,this.index));
  active=$derived(this.lines[this.index]);
  current=$derived(this.active?.end!=null && this.clock>=this.active.end?undefined:this.active);
  /** Moves the lyrics and saves it for this song. With replay, jumps back a little once you stop clicking so you hear the change. */
  setOffset(value:number,replay=false){
    this.offset=Math.round(value*100)/100;
    const id=player.current?.id, ms=Math.round(this.offset*1000);
    clearTimeout(this.saveTimer);
    if(id!=null && !DEMO)this.saveTimer=window.setTimeout(()=>api.setLyricsOffset(id,ms).catch(()=>{}),400);
    clearTimeout(this.replayTimer);
    if(replay&&player.playing)this.replayTimer=window.setTimeout(()=>{
      const row=this.lines[this.index];
      if(row)player.seek(Math.max(0,row.time-1.5));
    },700);
  }
  nudge(d:number){this.setOffset(this.offset+d,true)}
  /** You tapped a line shown at `time` while hearing it: shift everything so it lands now. */
  heardAt(time:number){
    const heard=player.playbackTime()-REACTION;
    if(!this.stretching){this.setOffset(this.offset+heard-time);return}
    const orig=time-this.offset;
    if(!this.pin){this.pin={orig,heard};return}
    const {orig:o1,heard:n1}=this.pin;
    if(Math.abs(orig-o1)<15){player.flash(l("Elige una línea más lejos de la primera","Pick a line further from the first one"));return}
    const scale=(heard-n1)/(orig-o1);
    if(scale<0.85||scale>1.15){player.flash(l("Eso no cuadra. Vuelve a marcar la primera línea.","That doesn't add up. Mark the first line again."));this.pin=null;return}
    void this.stretch(scale,n1-scale*o1);
  }
  startStretch(){this.stretching=true;this.pin=null}
  cancelStretch(){this.stretching=false;this.pin=null}
  /** Jumps near the end, to a line about 80% into the song, for the second point. */
  goNearEnd(){
    const target=(player.current?.duration??0)*0.8;
    const row=this.lines.find(r=>r.text.trim()&&r.time>=target)??this.lines.at(-1);
    if(row)player.seek(Math.max(0,row.time-4));
  }
  /** Rewrites every timestamp as scale*t+shift, saves it and clears the offset. */
  private async stretch(scale:number,shift:number){
    const source=this.lyrics?.synced, track=player.current;
    if(!source||!track)return;
    const fmt=(t:number)=>{const m=Math.floor(t/60);return `${String(m).padStart(2,"0")}:${(t-m*60).toFixed(2).padStart(5,"0")}`};
    const text=source.replace(/([[<])(\d+):(\d+(?:[.:]\d+)?)([\]>])/g,(_,o,mm,ss,c)=>o+fmt(Math.max(0,scale*(+mm*60+parseFloat(ss.replace(":","."))) +shift))+c);
    try{
      const saved=DEMO?{...this.lyrics!,synced:text,source:"manual" as const}:await api.saveLyrics(track.id,text);
      if(player.current?.id!==track.id)return;
      this.lyrics=saved;
      this.setOffset(0);
      this.stretching=false;this.pin=null;
      player.flash(l("Listo: la letra quedó ajustada de principio a fin","Done: lyrics fixed from start to end"));
    }catch(e){player.flash(String(e))}
  }
  async load(refresh=false){
    const id=player.current?.id;
    const token=++this.request;
    if(id==null){this.loading=false;return}
    this.loading=true;
    try {
      const value=await api.lyrics(id,prefs.lyricsOnline,refresh);
      if(token===this.request && player.current?.id===id)this.lyrics=value;
    }catch{if(token===this.request)this.lyrics=null}
    finally{if(token===this.request)this.loading=false}
  }
  async float(){
    try{
      if(DEMO){
        this.demoWindow=window.open("?overlay=lyrics","tundra-lyrics","popup,width=620,height=154");
        if(!this.demoWindow)throw Error(l("Permite ventanas emergentes","Allow popups"));
      } else await invoke("floating_lyrics",{show:true});
      ui.floating=true;
      ui.lyrics=false;
    }catch(e){player.flash(String(e))}
  }
  async dismiss(){
    if(DEMO)this.demoWindow?.close();
    else await invoke("floating_lyrics",{show:false});
    ui.floating=false;
  }
  connect(){
    const channel=DEMO?new BroadcastChannel("tundra-lyrics"):null;
    const off=DEMO?null:listen("lyrics-closed",()=>ui.floating=false);
    if(channel)channel.onmessage=e=>{if(e.data==="closed")ui.floating=false};
    $effect(()=>{
      const id=player.current?.id;
      const needed=ui.lyrics||ui.floating;
      if(!needed)return;
      this.lyrics=null;
      this.offset=0;
      this.syncing=false;this.stretching=false;this.pin=null;
      let valid=true;
      if(id!=null && !DEMO)api.lyricsOffset(id).then(ms=>{if(valid)this.offset=ms/1000}).catch(()=>{});
      untrack(()=>void this.load());
      return ()=>{valid=false};
    });
    $effect(()=>{
      if(!ui.lyrics && !ui.floating)return;
      this.clock=player.time;
      if(!player.playing)return;
      const interval=window.setInterval(()=>this.clock=player.playbackTime(),40);
      return ()=>clearInterval(interval);
    });
    $effect(()=>{
      if(!ui.floating)return;
      const send=()=>{
        if(DEMO && this.demoWindow?.closed){ui.floating=false;return}
        const payload={
          title:player.current?.title??"Tundra",
          text:this.current?.text || (this.lines.length?"♪":this.lyrics?.plain || player.current?.artist || "…"),
          next:this.lines[this.index+1]?.text??"",
          font:presentation.settings.font,align:presentation.settings.align,
          plain:!!this.lyrics?.plain&&!this.lines.length
        };
        if(channel)channel.postMessage(payload);
        else emitTo("lyrics","lyrics-frame",payload).catch(()=>{});
      };
      const timer=window.setInterval(send,180);
      return ()=>clearInterval(timer);
    });
    return ()=>{channel?.close();off?.then(unlisten=>unlisten())};
  }
}
export const session=new Session();

