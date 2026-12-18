import {downhillTable,forecasts,validFinish,recordFinish,emptyTable} from '../src/pass-standings.js'
import {eventById} from '../src/city/atlas.js'
import {boardIds, identity, validCar, validScore} from '../src/city/records.js'

const origin='https://triple6xseven.github.io'
const headers={'Access-Control-Allow-Origin':origin,'Cache-Control':'no-store'}
const reply=(body,status=200)=>Response.json(body,{status,headers})
const today=()=>Math.floor(Date.now()/86400000)

export function boardKey(url){
  const [,kind,weather,physics,day]=url.pathname.split('/').slice(1)
  if(!forecasts.includes(weather)||!['standard','adrenaline'].includes(physics)||weather==='mix'&&kind!==downhillTable)return null
  if(kind===downhillTable){
    if(!/^[0-7]$/.test(day))return null
  }else if(kind==='daily'){
    if(day!==String(today())&&day!==String(today()-1))return null
  }else if(!boardIds.includes(kind)||(day!==undefined&&(!Object.hasOwn(eventById,day)||eventById[day].card!==kind)))return null
  if(url.pathname!==['','records-v1',kind,weather,physics,...(day===undefined?[]:[day])].join('/'))return null
  return {kind,key:url.pathname}
}

const kindPhysics=request=>new URL(request.url).pathname.split('/')[4]

export async function records(storage,request,kind){
  const mountain=kind===downhillTable
  if(request.method==='GET')return reply({rows:await storage.get('rows')??(mountain?emptyTable():[])})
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
  if(mountain){
    const run=validFinish(score,kindPhysics(request))
    if(!run)return reply({error:'Invalid descent'},400)
    const rows=await storage.transaction(async tx=>{
      const current=await tx.get('rows')??emptyTable()
      const next=recordFinish(current,run)
      if(next!==current)await tx.put('rows',next)
      return next
    })
    return reply({rows})
  }
  const {name,value,handling,car}=score??{}
  const nick=typeof name==='string'&&name.length<=32?name.normalize('NFC').replace(/[\p{Cc}\p{Cf}]/gu,'').trim():''
  const valid=kind==='daily'?Number.isSafeInteger(value)&&value>500&&value<=55000:validScore(kind,value)
  if(!nick||Array.from(nick).length>14||!valid)return reply({error:'Invalid record'},400)
  const faster=['daily','pulse','slalom'].includes(kind)
  const compare=(a,b)=>faster?a.value-b.value:b.value-a.value
  const rows=await storage.transaction(async tx=>{
    const current=await tx.get('rows')??[]
    const existing=current.find(row=>identity(row.name)===identity(nick))
    const entry={name:nick,value}
    const modes=kindPhysics(request)==='adrenaline'?['adrenaline']:['sport','pro']
    if(modes.includes(handling))entry.handling=handling
    if(validCar(car))entry.car=car
    if(existing){
      const delta=compare(entry,existing)
      if(delta>0)return current
      // Only enrich a matching legacy result. An equal time in a second
      // car must never reassign the model that set the original record.
      if(delta===0){
        if(existing.car||existing.handling&&existing.handling!==entry.handling||
            !entry.car&&(existing.handling||!entry.handling))return current
        if(existing.handling)entry.handling=existing.handling
      }
    }
    if(!existing&&current.length>=50&&compare(entry,current.at(-1))>=0)return current
    const next=current.filter(row=>row!==existing).concat(entry).sort(compare).slice(0,50)
    await tx.put('rows',next)
    return next
  })
  return reply({rows})
}

export function recordsRoute(request,namespace,url){
  const board=boardKey(url)
  if(!board)return reply({error:'Unknown board'},404)
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers:{
    ...headers,'Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type',
    'Access-Control-Max-Age':'86400'
  }})
  if(request.method!=='GET'&&(request.method!=='POST'||request.headers.get('Origin')!==origin))
    return reply({error:'Method or origin denied'},403)
  return namespace.getByName(board.key).fetch(request)
}
