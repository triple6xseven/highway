import {encode,decode} from './bridge.js'

const text=new TextEncoder(),read=new TextDecoder('utf-8',{fatal:true})
const clean=nick=>Array.from(String(nick||'').normalize('NFC').replace(/[\p{Cc}\p{Cf}]/gu,'').trim()).slice(0,14).join('')
async function hash(value){
  const digest=await crypto.subtle.digest('SHA-256',text.encode(value))
  return Array.from(new Uint8Array(digest,0,16),b=>b.toString(16).padStart(2,'0')).join('')
}

// Group members can read visits. A public group is public and a short group
// name is guessable. The write token is specific to this installation.
export async function visitKey(scope,seed){
  const prefix='highway:visits:1|'+scope.tag
  const token=await hash(prefix+'|'+seed)
  const id=await hash(token)
  const secret=await crypto.subtle.digest('SHA-256',text.encode(prefix))
  const key=await crypto.subtle.importKey('raw',secret,'AES-GCM',false,['encrypt','decrypt'])
  const params=(iv,who)=>({name:'AES-GCM',iv,additionalData:text.encode(who)})
  return {
    id,token,
    async seal(nick){
      const name=clean(nick)
      if(!name)return ''
      const iv=crypto.getRandomValues(new Uint8Array(12))
      const sealed=await crypto.subtle.encrypt(params(iv,id),key,text.encode(name))
      const bytes=new Uint8Array(12+sealed.byteLength)
      bytes.set(iv);bytes.set(new Uint8Array(sealed),12)
      return encode(bytes)
    },
    async open(row){
      if(!Array.isArray(row)||row.length!==3)return
      const [who,value,when]=row
      if(typeof who!=='string'||!/^[a-f0-9]{32}$/.test(who)||typeof value!=='string'||value.length>116||
          !Number.isSafeInteger(when)||when<1||when>8640000000000000)return
      try{
        const bytes=decode(value)
        const plain=await crypto.subtle.decrypt(params(bytes.subarray(0,12),who),key,bytes.subarray(12))
        const name=clean(read.decode(plain))
        if(name)return {name,when,self:who===id}
      }catch{}
    }
  }
}

export function observeVisits(bridge,profile,current){
  let codec,started=false,version=0,cache=new Map()
  bridge.on('count',async(n,supported)=>{
    if(!current()||started||!supported)return
    started=true
    try{
      const {nick,seed}=profile.identity()
      codec=await visitKey(bridge.scope,seed)
      const value=await codec.seal(nick)
      if(current())bridge.visit(codec.token,value)
    }catch{if(current())profile.update(null)}
  })
  bridge.on('recent',async rows=>{
    if(!current()||!codec)return
    const seq=++version,next=new Map()
    const visits=await Promise.all(rows.map(row=>{
      if(!Array.isArray(row))return
      const item=JSON.stringify(row)
      const entry=cache.get(item)??codec.open(row)
      next.set(item,entry)
      return entry
    }))
    if(!current()||seq!==version)return
    cache=next
    profile.update(visits.filter(Boolean))
  })
}
