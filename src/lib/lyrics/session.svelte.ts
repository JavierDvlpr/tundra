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

class Session {
  lyrics=$state.raw<Lyrics|null>(null);
  loading=$state(false);
  clock=$state(0);
  offset=$state(0);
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

