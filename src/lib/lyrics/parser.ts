export interface Line {
  time:number;
  end?:number;
  text:string;
  words:{at:number;text:string}[];
}

function seconds(value:string|null) {
  if (!value) return NaN;
  const unit=/^(\d+(?:\.\d+)?)(ms|s|m|h)$/.exec(value);
  if (unit) return Number(unit[1])*({ms:.001,s:1,m:60,h:3600}[unit[2]]??1);
  return value.split(":").reduce((sum,part)=>sum*60+Number(part),0);
}

function ttml(text:string) {
  if (/<!DOCTYPE/i.test(text)) return [];
  const doc=new DOMParser().parseFromString(text,"application/xml");
  const lines:Line[]=[];
  for (const p of Array.from(doc.getElementsByTagNameNS("*","p"))) {
    const pieces=Array.from(p.getElementsByTagNameNS("*","span")).filter(el=>el.hasAttribute("begin"));
    const begin=seconds(p.getAttribute("begin")??pieces[0]?.getAttribute("begin")??null);
    if (!Number.isFinite(begin)) continue;
    const end=seconds(p.getAttribute("end"));
    const dur=seconds(p.getAttribute("dur"));
    const start=Number.isFinite(end)?end:begin+dur;
    const words:Line["words"]=[];
    let content="";
    for (const br of Array.from(p.getElementsByTagNameNS("*","br"))) br.replaceWith(" ");
    const nodes=doc.createTreeWalker(p,NodeFilter.SHOW_TEXT);
    while(nodes.nextNode()){
      const node=nodes.currentNode;
      const raw=node.textContent?.replace(/\s+/g," ")??"";
      content+=raw;
      const mark=node.parentElement?.closest("[begin]");
      if(!pieces.length) continue;
      if(!raw.trim() && words.length) {words[words.length-1].text+=raw;continue}
      const stamp=mark && mark!==p?seconds(mark.getAttribute("begin")):begin;
      const at=stamp<begin && !mark?.getAttribute("begin")?.includes(":") ? stamp : stamp-begin;
      if(raw.trim()) words.push({text:raw,at:Number.isFinite(at)?Math.max(0,at):0});
    }
    lines.push({time:begin,end:Number.isFinite(start)?start:undefined,text:content.trim(),words});
  }
  return lines;
}

export function parseLrc(text:string):Line[]{
  if (/<(?:\w+:)?tt[\s>]/i.test(text)) return ttml(text).sort((a,b)=>a.time-b.time);
  const lines:Line[]=[];
  const offset=Number(text.match(/\[offset:\s*([+-]?\d+)\]/i)?.[1]??0)/1000;
  for(const raw of text.split(/\r?\n/)){
    const tags=[...raw.matchAll(/\[(\d+):(\d+(?:[.:]\d+)?)\]/g)];
    if(!tags.length)continue;
    const body=raw.replace(/\[[^\]]*\]/g,"").trim();
    const time=(m:RegExpMatchArray)=>Number(m[1])*60+Number(m[2].replace(":","."));
    const marks=[...body.matchAll(/<(\d+):(\d+(?:[.:]\d+)?)>/g)];
    const words=marks.map((m,i)=>({at:time(m)-time(tags[0]),text:body.slice(m.index!+m[0].length,marks[i+1]?.index)})).filter(w=>w.text);
    if(marks[0]?.index)words.unshift({at:0,text:body.slice(0,marks[0].index)});
    const clean=body.replace(/<\d+:\d+(?:[.:]\d+)?>/g,"").trim();
    for(const tag of tags)lines.push({time:time(tag)-offset,text:clean,words});
  }
  return lines.sort((a,b)=>a.time-b.time);
}

export function locate(lines:Line[],now:number) {
  let lo=0,hi=lines.length;
  while(lo<hi){const mid=(lo+hi)>>1;if(lines[mid].time<=now)lo=mid+1;else hi=mid}
  return lo-1;
}

export function timedWords(lines:Line[],i:number) {
  const line=lines[i];
  if(!line)return [];
  if(line.words.length)return line.words;
  const parts=line.text.match(/\S+\s*/g)??[];
  const span=Math.min(8,(line.end??lines[i+1]?.time??line.time+4)-line.time);
  return parts.map((text,k)=>({text,at:span*k/parts.length}));
}
