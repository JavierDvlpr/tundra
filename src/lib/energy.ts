import type { Track } from "./api";
import type { AnalyzeOut } from "./dj/analyze.worker";

const key = (track:Track) => "tundra.energy."+track.id+"."+Math.round(track.duration);
export function energy(track:Track) {
  const saved = localStorage.getItem(key(track));
  return saved == null ? null : Number(saved);
}

// Relative band activity and transient density, not a loudness measurement.
export function storeEnergy(track:Track, r:AnalyzeOut) {
  let sum=0, attacks=0, previous=0;
  for (let i=0;i<r.low.length;i++) {
    const level=(r.low[i]*.45+r.mid[i]*.35+r.high[i]*.2)/255;
    attacks+=Math.max(0,level-previous);
    sum+=level;previous=level;
  }
  const n=Math.max(1,r.low.length);
  const score=Math.round(Math.min(100,100*(sum/n*1.35+attacks/n*4+Math.min(1,(r.bpm??0)/180)*.2)));
  try {localStorage.setItem(key(track),String(score))} catch { /* A full cache must not interrupt playback. */ }
  return score;
}
