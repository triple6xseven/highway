import {setWeather,stepWeather} from '../conditions.js'

// Percentages in fixed wire order. An empty target restores the seeded
// cycle. Only the room owner timestamps a front and chooses its start mix.
export const layers=['rain','snow','thunder','fog']
const source=[...layers,'wet','dusk']
const uint=(n,max)=>Number.isSafeInteger(n)&&n>=0&&n<=max
const percent=n=>uint(n,100)
const clock=g=>g.time+(g.trafficOffset||0)
export const validLayers=v=>Array.isArray(v)&&(v.length===0||v.length===4&&v.every(percent))
export const validFront=(m,time)=>!!m&&m.v===1&&uint(m.rev,1e9)&&m.rev>0&&uint(m.at,1e10)&&
  m.at<=Math.round((time+3)*1000)&&uint(m.seed,4294967295)&&validLayers(m.target)&&
  Array.isArray(m.from)&&m.from.length===6&&m.from.every(n=>uint(n,1000))

export function climateTarget(g){
  if(g.front)return g.front.target.slice()
  const w=g.weather
  if(w?.mode==='cycle')return []
  return layers.map(k=>Math.round((w?.[k]||0)*100))
}
export function localFront(g,target){
  if(!g.city||!validLayers(target))return false
  const w=g.weather
  return acceptFront(g,{v:1,rev:(g.front?.rev||0)+1,at:Math.round(clock(g)*1000),
    seed:w?.seed??(Math.imul(g.seed^0xb1a55,0x9e3779b1)>>>0),
    from:source.map(k=>Math.round((w?.[k]||0)*1000)),target})
}
export function acceptFront(g,m,joining=false){
  if(!g.city||!validFront(m,clock(g))||!joining&&m.rev<=(g.front?.rev??0))return false
  // Copy only the six bounded fields. Never carry extra packet properties
  // into a late join, game state, replay or the next host snapshot.
  const {v,rev,at,seed}=m,target=m.target.slice(),from=m.from.slice()
  const prior=g.weather
  setWeather(g,'cycle')
  const w=g.weather
  w.front=g.front={v,rev,at,seed,target,from}
  w.revision=rev
  w.mode=target.length===0?'cycle':target.some(Boolean)?'mix':'clear'
  w.offset=g.trafficOffset||0
  w.seed=seed
  w.period=121+seed%67
  w.start=at*.001
  w.nextStrike=-1
  stepWeather(g)
  g.daily?.fail(g.time,'Weather changed')
  g.line?.reset(g.player)
  g.onClimate?.(prior?.mode??'clear',joining)
  return true
}
