import {isMountainBoard,forecasts,validFinish,recordFinish,emptyTable} from '../src/pass-standings.js'
import {recording,updateFilms} from './recording.js'
import {boardIds,cityBoardFor,validScore} from '../src/city/record-format.js'
import {identity,validCar} from '../src/city/record-identity.js'
import {globalPassSuffix,passCourseLayout} from '../src/mountain-contract.js'
import {withOfficialStandings} from './official-standings.js'

import {allowedGameOrigin,gameCors} from '../src/link/origins.js'
const today=()=>Math.floor(Date.now()/86400000)

export function boardKey(url){
  const [,kind,weather,physics,day]=url.pathname.split('/').slice(1)
  if(!forecasts.includes(weather)||!['standard','adrenaline'].includes(physics))return null
  let suffix=day===undefined?'':'/'+day,layout
  if(isMountainBoard(kind)){
    if(!/^(?:0|[1-9][0-9]*)$/.test(day))return null
    const index=Number(day),course=globalPassSuffix(kind,index)
    if(course===null)return null
    suffix='/'+course
    if(course!==day)layout=passCourseLayout(kind,index)
  }else if(kind==='daily'){
    if(day!==String(today())&&day!==String(today()-1))return null
  }else if(!boardIds.includes(kind)||(day!==undefined&&cityBoardFor(day)!==kind))return null
  if(url.pathname!==['','records-v1',kind,weather,physics].join('/')+suffix)return null
  return {kind,key:url.pathname,weather,physics,suffix,group:'/overall-v1/'+kind+suffix,...layout&&{layout}}
}

const lowerWins=kind=>['daily','pulse','slalom'].includes(kind)
const slot=(weather,physics)=>weather+'/'+physics
const empty=kind=>isMountainBoard(kind)?emptyTable():[]

// Preserve the class boards (including old clients). A single object owns all
// ten classes for one course, checkpoint or UTC daily, so the two writes commit
// together. Raw records never choose a group or supply their own conditions.
function overall(kind,old,rows,weather,division){
  const merge=(a,b,key,low)=>{
    const seen=new Map()
    const delta=low?(x,y)=>x[key]-y[key]:(x,y)=>y[key]-x[key]
    for(const entry of a)seen.set(identity(entry.name),entry)
    for(const entry of b){
      const name=identity(entry.name),prior=seen.get(name)
      const tie=prior&&entry[key]===prior[key]
      const enrich=tie&&prior.weather===weather&&prior.division===division&&
        (!prior.car&&entry.car||!prior.handling&&entry.handling)
      if(!prior||delta(entry,prior)<0||enrich)seen.set(name,{...entry,weather,division})
    }
    const next=Array.from(seen.values()).sort(delta).slice(0,50)
    return next.length===a.length&&next.every((v,i)=>v===a[i])?a:next
  }
  if(!isMountainBoard(kind))return merge(old,rows,'value',lowerWins(kind))
  // Time and drift are independently ranked. The fastest run may set no drift.
  const time=merge(old.time,rows.time,'time',true)
  const drift=merge(old.drift,rows.drift,'drift',false)
  return time===old.time&&drift===old.drift?old:{time,drift}
}

// Read the old paths once. Do all RPC outside the transaction, then publish
// every class and the new index atomically. Partial imports fail closed.
export async function importBoards(storage,namespace,{kind,suffix}){
  // Split launch boards have never written to forecast-specific rooms.
  // Avoid waking ten empty Durable Objects on every new pass.
  if(isMountainBoard(kind)&&kind.endsWith('2'))return
  if(await storage.get('overall')!==undefined)return
  const sets=await Promise.all(forecasts.flatMap(weather=>['standard','adrenaline'].map(async physics=>{
    const key=slot(weather,physics)
    const source=namespace.getByName('/records-v1/'+kind+'/'+key+suffix)
    return {key,weather,physics,rows:await source.rankHistory()}
  })))
  const data={overall:empty(kind)}
  for(const {key,weather,physics,rows} of sets)if(rows){
    data[key]=rows
    data.overall=overall(kind,data.overall,rows,weather,physics)
  }
  await storage.transaction(async tx=>{
    if(await tx.get('overall')===undefined)await tx.put(data)
  })
}

// The first handling-only read imports the five historical forecast
// buckets for this class. Later writes from either client version advance
// the shared class index atomically with the world table and its film IDs.
async function handlingTable(tx,kind,division,key){
  const current=await tx.get(key)
  if(current)return current
  const previous=await tx.get(forecasts.map(weather=>slot(weather,division)))
  let table=empty(kind)
  for(const weather of forecasts){
    const rows=previous.get(slot(weather,division))
    if(rows)table=overall(kind,table,rows,weather,division)
  }
  await tx.put(key,table)
  return table
}

export async function records(storage,request,kind,board){
  const headers=gameCors(request)
  const reply=(body,status=200)=>Response.json(body,{status,headers})
  const url=new URL(request.url)
  const key=board?slot(board.weather,board.physics):'rows'
  const division=board?.physics??url.pathname.split('/')[4]
  const combined=board&&url.searchParams.get('scope')==='all'
  const unified=combined&&url.searchParams.get('group')==='handling'
  const official=board&&isMountainBoard(kind)&&url.searchParams.get('official')==='1'
  const standings=body=>reply(official?withOfficialStandings(board,body,unified):body)
  const classKey='handling/'+division
  if(board&&url.searchParams.has('ghost'))return recording(storage,request,board,url.searchParams,headers)
  if(request.method==='GET'){
    if(!combined)return standings({rows:await storage.get(key)??empty(kind)})
    const source=unified?classKey:key
    const data=await storage.get([source,'overall','filmIndex'])
    const snapshot=(rows,data)=>({rows,overall:data.get('overall')??empty(kind),ghosts:data.get('filmIndex')?.ids??{}})
    if(unified&&data.get(source)===undefined){
      // Another finish may commit after the first read. Do not mix a newer
      // handling table with the previous winner or its now-retired film.
      return standings(await storage.transaction(async tx=>snapshot(
        await handlingTable(tx,kind,division,classKey),await tx.get(['overall','filmIndex'])
      )))
    }
    return standings(snapshot(data.get(source)??empty(kind),data))
  }
  async function save(change,card){
    const body=await storage.transaction(async tx=>{
      const current=await tx.get(key)??empty(kind)
      const rows=change(current)
      const changed=rows!==current
      if(changed)await tx.put(key,rows)
      if(!board||!combined&&!changed)return {rows}
      let grouped
      if(changed||unified){
        const prior=await handlingTable(tx,kind,division,classKey)
        grouped=changed?overall(kind,prior,rows,board.weather,division):prior
        if(grouped!==prior)await tx.put(classKey,grouped)
      }
      const all=await tx.get('overall')??empty(kind)
      const next=changed?overall(kind,all,rows,board.weather,division):all
      if(next!==all)await tx.put('overall',next)
      const offered=combined&&url.searchParams.get('capture')==='1'&&card?
        {...card,weather:board.weather,division}:null
      const films=await updateFilms(tx,board,all,next,offered)
      return combined?{rows:unified?grouped:rows,overall:next,...films}:{rows}
    })
    return standings(body)
  }
  let score
  try{
    const reader=request.body?.getReader()
    if(!reader)return reply({error:'Invalid body'},400)
    const decoder=new TextDecoder()
    let bytes=0,raw=''
    for(;;){
      const {done,value}=await reader.read()
      if(done)break
      bytes+=value.byteLength
      if(bytes>512){await reader.cancel();return reply({error:'Body too large'},413)}
      raw+=decoder.decode(value,{stream:true})
    }
    score=JSON.parse(raw+decoder.decode())
  }catch{return reply({error:'Invalid body'},400)}
  if(isMountainBoard(kind)){
    if(score?.handling==='downhill'&&kind!=='ridgeUp2'&&kind!=='ridgeDown2')return reply({error:'Wrong start'},400)
    const run=validFinish(score,division)
    if(!run)return reply({error:'Invalid pass record'},400)
    return save(current=>recordFinish(current,run),run)
  }
  const {name,value,handling,car}=score??{}
  const nick=typeof name==='string'&&name.length<=32?name.normalize('NFC').replace(/[\p{Cc}\p{Cf}]/gu,'').trim():''
  const valid=kind==='daily'?Number.isSafeInteger(value)&&value>500&&value<=55000:validScore(kind,value)
  if(!nick||Array.from(nick).length>14||!valid)return reply({error:'Invalid record'},400)
  const faster=lowerWins(kind)
  const compare=(a,b)=>faster?a.value-b.value:b.value-a.value
  const card={name:nick,value,handling,car}
  return save(current=>{
    const id=identity(nick)
    const index=current.findIndex(row=>identity(row.name)===id)
    const existing=current[index]
    const entry={name:nick,value}
    const modes=division==='adrenaline'?['adrenaline']:['sport','pro','downhill']
    if(modes.includes(handling))entry.handling=handling
    if(validCar(car))entry.car=car
    if(existing){
      const delta=compare(entry,existing)
      if(delta>0)return current
      // Only enrich a matching legacy result. An equal time in a second
      // car must never reassign the model that set the original record.
      if(delta===0){
        const adds=!existing.car&&entry.car||!existing.handling&&entry.handling
        if(existing.car&&existing.car!==entry.car||existing.handling&&existing.handling!==entry.handling||
            !adds)return current
        // The score didn't move. Preserve both the original spelling and
        // the first finisher's place amongst equally ranked drivers.
        const next=current.slice()
        next[index]={...existing,...entry,name:existing.name}
        return next
      }
    }
    if(!existing&&current.length>=50&&compare(entry,current.at(-1))>=0)return current
    return current.filter(row=>row!==existing).concat(entry).sort(compare).slice(0,50)
  },card)
}

export function recordsRoute(request,namespace,url){
  const headers=gameCors(request)
  const reply=(body,status=200)=>Response.json(body,{status,headers})
  const allowed=allowedGameOrigin(request.headers.get('Origin'))
  const board=boardKey(url)
  if(!board)return reply({error:'Unknown board'},404)
  if(request.method==='OPTIONS')return !allowed?reply({error:'Origin denied'},403):new Response(null,{status:204,headers:{
    ...headers,'Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type, X-Run',
    'Access-Control-Max-Age':'86400'
  }})
  if(request.method!=='GET'&&(request.method!=='POST'||!allowed))
    return reply({error:'Method or origin denied'},403)
  return namespace.getByName(board.group).fetch(request)
}
