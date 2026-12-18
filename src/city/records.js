import {conditionKey} from '../conditions.js'
import {cityVersion,activities} from './atlas.js'
import {profiles} from '../physics/profiles.js'
import {versions} from '../physics/version.js'

// A speed trap reading is stored in tenths of a km/h, length in decimetres,
// time in milliseconds. One latest valid attempt per nickname on each board.
export const cityScoring=1
export const cityRecordKey=`highway.city.${cityVersion}.${versions.physics}.${cityScoring}`
export const boards={
  radar:{title:'Speed traps',min:100,max:5100,format:n=>(n/10).toFixed(1)+' km/h'},
  pulse:{title:'Pulse Run',min:2200,max:45000,format:n=>(n/1000).toFixed(3)+' s'},
  slalom:{title:'Slalom',min:2550,max:120000,format:n=>(n/1000).toFixed(3)+' s'},
  drift:{title:'Drift gates',min:5,max:30000,format:n=>n.toLocaleString('en-US')+' pts'},
  flow:{title:'Street line',min:85,max:999999,format:n=>n.toLocaleString('en-US')+' pts'},
  jump:{title:'Flight',min:80,max:9000,format:n=>(n/10).toFixed(1)+' m'}
}
export const boardIds=Object.keys(boards)
// Store the model name with the run. Garage selection and array order can change.
const models=new Set(profiles.map(model=>model.name))
export const validCar=name=>models.has(name)
export const carAt=variant=>Number.isInteger(variant)?profiles[variant]?.name:undefined
const attempt=(name,value,car)=>validCar(car)?{name,value,car}:{name,value}
const capacity=32
const driver=name=>typeof name==='string'&&name.length<=32?Array.from(name.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,'').trim()).slice(0,14).join(''):''
export const identity=name=>driver(name).normalize('NFC').toLowerCase()
export function validScore(kind,value){
  return boardIds.includes(kind)&&Number.isSafeInteger(value)&&value>=boards[kind].min&&value<=boards[kind].max
}
export function localBook(storage,fail=()=>{},mode='clear',adrenaline=false){
  const key=cityRecordKey+conditionKey(mode)+(adrenaline?'.adrenaline2':'')
  const stamps=cityRecordKey+'.stops'
  const lists=Object.fromEntries(boardIds.map(k=>[k,[]]))
  const found=new Set()
  let flight=0,revision=0,warning=false
  try{
    const discoveries=storage?.getItem(stamps)??storage?.getItem('highway.city.2.2.1.stops')??storage?.getItem('highway.city.1.2.1.stops')
    if(discoveries&&discoveries.length<1024){
      const ids=discoveries.split(',')
      for(const a of activities)if(ids.includes(a.id))found.add(a.id)
    }
    const raw=storage?.getItem(key)
    if(raw&&raw.length<=32000){
      const book=JSON.parse(raw)
      if(validScore('jump',book?.flight))flight=book.flight
      for(const a of activities)if(Array.isArray(book?.found)&&book.found.includes(a.id))found.add(a.id)
      for(const kind of boardIds)if(Array.isArray(book?.lists?.[kind])){
        for(const row of book.lists[kind].slice(0,capacity)){
          const name=driver(row?.name)
          if(name&&validScore(kind,row.value)&&!lists[kind].some(o=>identity(o.name)===identity(name))){
            lists[kind].push(attempt(name,row.value,row.car))
          }
        }
      }
    }
  }catch{warning=true;fail()}
  function save(){
    revision++
    try{
      const stops=[...found]
      storage?.setItem(stamps,stops.join(','))
      storage?.setItem(key,JSON.stringify({lists,flight,found:stops}))
    }
    catch{if(!warning)fail();warning=true}
  }
  return {
    mode,adrenaline,get flight(){return flight},get revision(){return revision},found,
    discover(spot){
      if(found.has(spot)||!activities.some(a=>a.id===spot))return false
      found.add(spot)
      save()
      return true
    },
    put(kind,who,value,local=false,car){
      const name=driver(who)
      if(!name||!validScore(kind,value))return false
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
