import { local as l } from "../locale";

export const modes=["classic","immersive","cinema","karaoke","visual","compact","canvas"] as const;
export type Mode=typeof modes[number];
export const label=(id:Mode|"floating")=>({
  classic:l("Clásico","Classic"),immersive:l("Inmersivo","Immersive"),cinema:l("Cinematográfico","Cinematic"),
  karaoke:"Karaoke",visual:l("Visualizador","Visualizer"),compact:l("Compacto","Compact"),canvas:"Tundra Canvas",
  floating:l("Flotante","Floating")
})[id];
const initial={mode:"classic" as Mode,font:32,align:"left",dim:true,colors:true};
type Config=typeof initial;
const key="tundra.lyricProfiles";
function restore(){
  try {
    const value=JSON.parse(localStorage.getItem(key)??"null");
    if(value && modes.includes(value.settings.mode)) return value as {settings:Config;profiles:Record<string,Config>};
  }catch{}
  return {settings:{...initial,font:Number(localStorage.getItem("tundra.lyricsSize"))||32},profiles:{} as Record<string,Config>};
}
const data=restore();
class Presentation {
  settings=$state(data.settings);
  profiles=$state(data.profiles);
  persist(){localStorage.setItem(key,JSON.stringify({settings:this.settings,profiles:this.profiles}))}
  patch(v:Partial<Config>){Object.assign(this.settings,v);this.persist()}
  save(name:string){
    if(!name.trim())return;
    this.profiles={...this.profiles,[name.trim()]:{...this.settings}};
    this.persist();
  }
  drop(name:string){delete this.profiles[name];this.persist()}
}
export const presentation=new Presentation();

