import {filmMax,packGhostFilm,unpackGhostFilm} from '../src/ghost-finish.js'
import {ghostMax,readTape} from '../src/world-ghost.js'
import {isMountainBoard} from '../src/pass-standings.js'

const slots=kind=>isMountainBoard(kind)?['time','drift']:['value']
const first=(table,key)=>key==='value'?table?.[0]:table?.[key]?.[0]
const same=(a,b)=>a?.name===b?.name&&a?.car===b?.car&&a?.handling===b?.handling&&
  a?.time===b?.time&&a?.drift===b?.drift&&a?.value===b?.value&&
  a?.weather===b?.weather&&a?.division===b?.division

// Called inside the ranking transaction, including scores from legacy
// clients. Offers are private, short lived and independent for both titles.
// The small index is separate so fetching standings never reads the film.
export async function updateFilms(tx,board,old,next,offered){
  const keys=slots(board.kind)
  const index=await tx.get('filmIndex')??{ids:{},offers:{}}
  const discard=new Set()
  let changed=false,grant
  for(const key of keys){
    const winner=first(next,key)
    if(!same(first(old,key),winner)){
      if(index.ids[key])discard.add(index.ids[key])
      if(index.ids[key]||index.offers[key])changed=true
      delete index.ids[key]
      delete index.offers[key]
    }
    if(!offered||!winner?.car||!winner.handling||index.ids[key]||!same(winner,offered)||
      index.offers[key]?.until>Date.now())continue
    grant??=crypto.randomUUID()
    index.offers[key]={grant,until:Date.now()+90000}
    changed=true
  }
  for(const id of discard)if(!Object.values(index.ids).includes(id)){
    await tx.delete('film:'+id)
    await tx.delete('look:'+id)
  }
  if(changed)await tx.put('filmIndex',index)
  return {ghosts:index.ids,grant,...(grant&&{appearanceFormat:1})}
}

async function body(request,limit){
  if(Number(request.headers.get('Content-Length'))>limit)return
  const reader=request.body?.getReader()
  if(!reader)return
  const bytes=new Uint8Array(limit)
  let length=0
  try{
    for(;;){
      const {value,done}=await reader.read()
      if(done)return bytes.buffer.slice(0,length)
      if(length+value.length>limit){await reader.cancel();return}
      bytes.set(value,length)
      length+=value.length
    }
  }finally{reader.releaseLock()}
}

export async function recording(storage,request,board,params,headers){
  const keys=slots(board.kind),slot=params.get('ghost'),withLook=params.get('appearance')==='1'
  const fail=status=>new Response(null,{status,headers})
  if(request.method==='GET'){
    const id=params.get('id')
    if(!keys.includes(slot)||!id||id.length!==36)return fail(404)
    const index=await storage.get('filmIndex')
    if(index?.ids[slot]!==id)return fail(404)
    const bytes=await storage.get('film:'+id)
    if(!bytes)return fail(404)
    const look=withLook?await storage.get('look:'+id):null
    const film=look&&packGhostFilm(new Uint8Array(bytes),look)
    return new Response(film||bytes,{headers:{...headers,'Content-Type':'application/octet-stream'}})
  }
  const grant=request.headers.get('X-Run')
  if(slot!=='put'||grant?.length!==36)return fail(403)
  const admitted=(offers,k)=>offers?.[k]?.grant===grant&&offers[k].until>Date.now()
  const pending=await storage.get('filmIndex')
  if(!keys.some(k=>admitted(pending?.offers,k)))return fail(409)
  let buffer
  // A phone can disconnect mid-upload. Leave its existing finish and offer
  // untouched; only a complete, validated recording consumes the offer.
  try{buffer=await body(request,withLook?filmMax:ghostMax)}catch{return fail(400)}
  if(!buffer)return fail(413)
  const packet=withLook?unpackGhostFilm(buffer):{bytes:buffer,appearance:null}
  if(!packet||withLook&&!packet.appearance)return fail(400)
  const {bytes,appearance}=packet
  const course=isMountainBoard(board.kind)?Number(board.suffix.split('/')[1]):null
  const result=await storage.transaction(async tx=>{
    const index=await tx.get('filmIndex')
    const eligible=keys.filter(k=>admitted(index?.offers,k))
    if(!eligible.length)return 409
    const rank=await tx.get('overall')
    const winner=first(rank,eligible[0])
    if(!winner||winner.weather!==board.weather||winner.division!==board.physics||
      !eligible.every(k=>same(first(rank,k),winner))||!readTape(bytes,board.kind,course,winner,board.layout))return 400
    const id=crypto.randomUUID()
    for(const k of eligible){
      index.ids[k]=id
      delete index.offers[k]
    }
    await tx.put('film:'+id,bytes)
    if(appearance)await tx.put('look:'+id,appearance)
    await tx.put('filmIndex',index)
    return {ghosts:index.ids}
  })
  return typeof result==='number'?fail(result):Response.json(result,{headers})
}
