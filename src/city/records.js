import {conditionKey,forecasts} from '../conditions.js'
import {activities} from './atlas.js'
import {versions} from '../physics/version.js'
import {boardIds,cityScoring,cityVersion,scoreLimits,validScore} from './record-format.js'
import {driverName,identity,validCar} from './record-identity.js'

export {boardIds,cityScoring,validScore} from './record-format.js'
export {identity,validCar,carAt} from './record-identity.js'
export const cityRecordKey=`highway.city.${cityVersion}.${versions.physics}.${cityScoring}`

const presentation={
  radar:['Speed traps',n=>(n/10).toFixed(1)+' km/h'],
  pulse:['Pulse Run',n=>(n/1000).toFixed(3)+' s'],
  slalom:['Slalom',n=>(n/1000).toFixed(3)+' s'],
  drift:['Drift gates',n=>n.toLocaleString('en-US')+' pts'],
  flow:['Street line',n=>n.toLocaleString('en-US')+' pts'],
  jump:['Flight',n=>(n/10).toFixed(1)+' m']
}
export const boards=Object.fromEntries(boardIds.map(kind=>{
  const [min,max]=scoreLimits[kind],[title,format]=presentation[kind]
  return [kind,{title,min,max,format}]
}))
const attempt=(name,value,car)=>validCar(car)?{name,value,car}:{name,value}
const capacity=32
const times=kind=>kind==='slalom'||kind==='pulse'
const stopIds=new Set(activities.map(a=>a.id))
export function localBook(storage,fail=()=>{},mode='clear',adrenaline=false,noobies=false){
  const suffix=noobies?'.noobies':adrenaline?'.adrenaline2':''
  const key=cityRecordKey+'.combined'+suffix
  const stamps=cityRecordKey+'.stops'
  const lists=Object.fromEntries(boardIds.map(k=>[k,[]]))
  const found=new Set()
  let flight=0,revision=0,warning=false,seen
  function warn(){if(!warning)fail();warning=true}
  function addStops(ids){
    for(const id of stopIds)if(ids.includes(id))found.add(id)
  }
  function readStops(raw){
    if(typeof raw==='string'&&raw.length<1024)addStops(raw.split(','))
  }
  function parse(raw){
    if(typeof raw!=='string'||!raw||raw.length>32000)return
    try{
      const book=JSON.parse(raw)
      if(book&&typeof book==='object'&&!Array.isArray(book))return book
    }catch{warn()}
  }
  function readBook(book,current=false){
    if(validScore('jump',book.flight))flight=Math.max(flight,book.flight)
    if(Array.isArray(book.found))addStops(book.found)
    for(const kind of boardIds){
      const list=lists[kind]
      if(current)list.length=0
      if(!Array.isArray(book.lists?.[kind]))continue
      for(const row of book.lists[kind].slice(0,capacity)){
        const name=driverName(row?.name)
        if(!name||!validScore(kind,row.value))continue
        const id=identity(name),i=list.findIndex(o=>identity(o.name)===id)
        if(i<0)list.push(attempt(name,row.value,row.car))
        else if(times(kind)?row.value<list[i].value:row.value>list[i].value)list[i]=attempt(name,row.value,row.car)
      }
    }
  }
  try{
    readStops(storage?.getItem(stamps)??storage?.getItem('highway.city.2.2.1.stops')??storage?.getItem('highway.city.1.2.1.stops'))
    // Import each nickname's best legacy attempt once. Subsequent local
    // attempts still replace that driver's entry, including slower finishes.
    const current=seen=storage?.getItem(key)
    const inputs=current?[current]:forecasts.map(m=>storage?.getItem(cityRecordKey+conditionKey(m)+suffix))
    for(const raw of inputs){
      const book=parse(raw)
      if(book)readBook(book)
    }
    if(!current&&inputs.some(Boolean)){
      for(const kind of boardIds)lists[kind].sort((a,b)=>times(kind)?a.value-b.value:b.value-a.value).splice(capacity)
      save()
    }
  }catch{warn()}
  // Rebase before each mutation. This preserves existing saves made after
  // this tab opened without changing the last-attempt rule or the disk keys.
  function refresh(){
    try{
      readStops(storage?.getItem(stamps))
      const raw=storage?.getItem(key)
      if(raw===seen)return
      const book=parse(raw)
      if(book){readBook(book,true);revision++}
      seen=raw
    }catch{warn()}
  }
  function save(){
    revision++
    try{
      const stops=[...found],raw=JSON.stringify({lists,flight,found:stops})
      storage?.setItem(stamps,stops.join(','))
      storage?.setItem(key,raw)
      seen=raw
    }catch{warn()}
  }
  return {
    mode,adrenaline,noobies,get flight(){return flight},get revision(){return revision},found,
    discover(spot){
      if(!stopIds.has(spot)||found.has(spot))return false
      refresh()
      if(found.has(spot))return false
      found.add(spot)
      save()
      return true
    },
    put(kind,who,value,local=false,car){
      const name=driverName(who)
      if(!name||!validScore(kind,value))return false
      refresh()
      const list=lists[kind],id=identity(name)
      const idx=list.findIndex(v=>identity(v.name)===id)
      if(idx>=0)list.splice(idx,1)
      list.unshift(attempt(name,value,car))
      if(list.length>capacity)list.length=capacity
      if(local&&kind==='jump')flight=Math.max(value,flight)
      save()
      return true
    },
    rank(kind){
      if(!boardIds.includes(kind))return []
      return lists[kind].slice().sort((a,b)=>(kind==='slalom'||kind==='pulse')?a.value-b.value:b.value-a.value)
    }
  }
}
