import {identity} from './city/record-identity.js'
import {mountainRoute,passStorageKey} from './mountain-contract.js'
import {categories,forecasts,passTable,validFinish} from './pass-standings.js'
import {ghostMax,markLocalPassTape,readLocalPassTape} from './world-ghost.js'

const prefix='highway.local-pass-ghost.v1/'
const maxText=4*Math.ceil(ghostMax/3)
const keyFor=(board,name)=>{
  const route=mountainRoute(board?.index),driver=identity(name)
  if(!route||!driver||board.archive||board.previous||![1,-1].includes(board.direction)||
    !['standard','adrenaline'].includes(board.division)||board.city&&route.pose===null)return
  return prefix+passStorageKey(passTable(board.direction,board.city),'all',board.division,board.index)+'/'+encodeURIComponent(driver)
}
function load(storage,key){
  const text=storage.getItem(key)
  if(!text||text.length>2*maxText+768)return null
  try{
    const b=JSON.parse(text)
    if(Array.isArray(b?.films)&&b.films.length<=2)return b
  }catch{}
  return null
}
const slot=(bag,key)=>[0,1].includes(bag?.[key])?bag.films[bag[key]]:null
const sameFinish=(a,b)=>a&&b&&identity(a.name)===identity(b.name)&&
  a.time===b.time&&a.drift===b.drift&&a.car===b.car&&a.handling===b.handling
function encode(bytes){
  let raw=''
  for(let i=0;i<bytes.length;i+=4096)raw+=String.fromCharCode(...bytes.subarray(i,i+4096))
  return btoa(raw)
}
const decode=raw=>Uint8Array.from(atob(raw),c=>c.charCodeAt(0)).buffer

// Only the new local PB slots are replaced. Time and drift can belong to
// different real runs; if one finish wins both they share the stored bytes.
// There is no network access, and failure leaves all previously stored runs.
export function saveLocalPassGhost(board,row,tape,metrics,storage){
  try{
    storage??=globalThis.localStorage
    const key=keyFor(board,row?.name),finish=validFinish(row,board?.division),weather=board?.forecast
    if(!key||!finish||!forecasts.includes(weather)||!(tape instanceof Uint8Array)||tape.byteLength>ghostMax)return false
    const keys=categories.filter(k=>finish[k]>0&&metrics.includes(k))
    if(!keys.length)return false
    const kind=passTable(board.direction,board.city),bytes=new Uint8Array(tape)
    const leader={...finish,weather}
    if(!markLocalPassTape(bytes,kind,board.index)||!readLocalPassTape(bytes.buffer,kind,board.index,leader))return false
    const prior=load(storage,key),film={leader,data:encode(bytes)},films=[]
    const bag={films}
    for(const k of categories){
      const f=keys.includes(k)?film:slot(prior,k)
      if(!f)continue
      if(!films.includes(f))films.push(f)
      bag[k]=films.indexOf(f)
    }
    storage.setItem(key,JSON.stringify(bag))
    return true
  }catch{return false}
}

// A stale tape must not attach to a faster time (or a better drift), an
// old-layout archive, a different car, or somebody else's finish row.
export function readLocalPassGhost(board,row,metric,storage){
  try{
    storage??=globalThis.localStorage
    const key=keyFor(board,row?.name),finish=validFinish(row,board?.division)
    if(!key||!finish||!categories.includes(metric)||!finish[metric])return null
    const f=slot(load(storage,key),metric)
    if(typeof f?.data!=='string'||f.data.length>maxText||!sameFinish(f.leader,finish))return null
    const kind=passTable(board.direction,board.city)
    const t=readLocalPassTape(decode(f.data),kind,board.index,{...finish,weather:f.leader.weather})
    if(!t)return null
    return {...t,id:[key,t.duration,t.points,t.variant,t.weather,t.leader.handling].join(':'),key:metric,personal:true}
  }catch{return null}
}
