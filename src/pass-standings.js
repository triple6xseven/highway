import {forecasts} from './conditions.js'
import {identity,validCar} from './city/record-identity.js'

// The server and offline board accept the same bounded finish card.
// Rank by driver, not by device ID. A faster car and a better drift can
// replace different rows and must keep their own model and handling.
// Keep the original mixed boards readable. A recorded run from either
// launch must never qualify for the other launch or its replay slot.
export const downhillTable='descent2',uphillTable='ascent2'
export const passTable=(direction,city=false)=>city?
  direction===-1?'ridgeUp2':'ridgeDown2':direction===-1?uphillTable:downhillTable
export const legacyPass=direction=>direction===-1?'ascent1':'descent1'
export const isMountainBoard=kind=>kind===downhillTable||kind===uphillTable||
  kind==='ridgeDown2'||kind==='ridgeUp2'||kind==='descent1'||kind==='ascent1'
export const uphillBoard=kind=>kind===uphillTable||kind==='ridgeUp2'||kind==='ascent1'
export {forecasts}
export const categories=['time','drift']
export function validFinish(data,division){
  const nick=data?.name
  if(typeof nick!=='string'||nick.length>32||!validCar(data.car))return null
  const name=nick.normalize('NFC').replace(/[\p{Cc}\p{Cf}]/gu,'').trim()
  const {time,drift,handling}=data
  if(!name||Array.from(name).length>14||!Number.isSafeInteger(time)||time<14500||time>1800000||
    !Number.isSafeInteger(drift)||drift<0||drift>999999||
    !(division==='adrenaline'?handling==='adrenaline':handling==='sport'||handling==='pro'||handling==='downhill'))return null
  return {name,time,drift,car:data.car,handling}
}
export const emptyTable=()=>({time:[],drift:[]})
export const better=(a,b,key)=>key==='time'?a<b:a>b
export function recordFinish(old,run,limit=50,keyFor=identity){
  let result=old
  for(const key of categories){
    const rows=old[key]
    if(!run[key])continue
    const id=keyFor(run.name),existing=rows.findIndex(o=>keyFor(o.name)===id)
    const previous=existing<0?(rows.length>=limit?rows.at(-1):null):rows[existing]
    if(previous&&!better(run[key],previous[key],key))continue
    const next=rows.slice()
    if(existing!==-1)next.splice(existing,1)
    const rank=next.findIndex(o=>better(run[key],o[key],key))
    next.splice(rank<0?next.length:rank,0,run)
    if(next.length>limit)next.pop()
    result={...result,[key]:next}
  }
  return result
}
export function readTable(raw,division,acceptOfficial){
  const safe=emptyTable()
  for(const k of categories){
    if(!Array.isArray(raw?.[k]))continue
    for(const entry of raw[k].slice(0,50)){
      const source=division==='all'?entry?.division:division
      if(!['standard','adrenaline'].includes(source))continue
      const row=validFinish(entry,source)
      if(!row||!row[k])continue
      if(division==='all'){
        if(!forecasts.includes(entry.weather))continue
        row.weather=entry.weather
      }
      if(entry.official===true&&acceptOfficial){
        if(!acceptOfficial(entry,k,source))continue
        row.official=true
        row.weather=entry.weather
        row.division=source
      }
      safe[k].push(row)
    }
  }
  return safe
}
// A one-time local migration may rank 500 cards. Normalize each distinct
// nickname once without changing identity, the tie rules or storage format.
export function legacyPassMerger(){
  const keys=new Map()
  const keyFor=name=>{
    let key=keys.get(name)
    if(key===undefined){key=identity(name);keys.set(name,key)}
    return key
  }
  return (table,json,division)=>{
    const old=readTable(JSON.parse(json),division)
    for(const metric of categories)for(const card of old[metric])table=recordFinish(table,card,32,keyFor)
    return table
  }
}
export function passTime(ms,fraction=3){
  if(!Number.isFinite(ms))return '—'
  const s=Math.floor(ms/1000)
  return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')+'.'+String(Math.floor(ms%1000)).padStart(3,'0').slice(0,fraction)
}
