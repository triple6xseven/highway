// Named looks are local snapshots of a cosmetic code, not tuning profiles,
// spare Stock kits, garage variants, or part of a replay/network payload.
import {kitValue} from './body-kit-code.js'
import {profiles} from './physics/profiles.js'

export const MAX_BODY_LOOKS=6, MAX_BODY_LOOK_NAME=24
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)
const owns=(v,k)=>object(v)&&Object.hasOwn(v,k)
const car=v=>Number.isInteger(v)&&v>=0&&v<profiles.length
const localId=v=>typeof v==='string'&&/^[0-9a-f]{24}$/.test(v)
const validKit=v=>Number.isInteger(v)&&kitValue(v)===v
const fold=s=>s.normalize('NFKC').toLowerCase()
function cleanName(value){
  if(typeof value!=='string'||value.length>100||/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(value))return ''
  const label=value.normalize('NFC').trim().replace(/\s+/gu,' ')
  return [...label].length<=MAX_BODY_LOOK_NAME?label:''
}
function checkedRows(raw){
  const rows=[]
  if(!Array.isArray(raw))return rows
  // Valid shelves are dense arrays of at most six. Bound scanning too, even
  // if an imported or malformed array is very large/sparse.
  for(let i=0;i<Math.min(raw.length,MAX_BODY_LOOKS*4)&&rows.length<MAX_BODY_LOOKS;i++){
    if(!Object.hasOwn(raw,i))continue
    const row=raw[i]
    if(!owns(row,'id')||!localId(row.id)||!owns(row,'kit')||!validKit(row.kit)||!owns(row,'name'))continue
    const name=cleanName(row.name)
    if(name&&!rows.some(r=>r.id===row.id||fold(r.name)===fold(name)))rows.push({id:row.id,name,kit:row.kit})
  }
  return rows
}
export function normalizedBodyLooks(raw){
  const book=Object.create(null)
  for(let v=0;v<profiles.length;v++)if(owns(raw,v)){
    const rows=checkedRows(raw[v])
    if(rows.length)book[v]=rows
  }
  return book
}
export const listBodyLooks=(saved,v)=>car(v)&&owns(saved?.garageBodyLooks,v)?checkedRows(saved.garageBodyLooks[v]):[]
function error(rows,label,kit){
  if(!label)return 'name'
  if(!validKit(kit))return 'kit'
  if(rows.some(r=>fold(r.name)===fold(label)))return 'duplicate'
  return rows.length>=MAX_BODY_LOOKS?'limit':''
}
export function bodyLookError(saved,v,label,kit){
  return object(saved)&&car(v)?error(listBodyLooks(saved,v),cleanName(label),kit):'missing'
}
function newId(){
  const bytes=new Uint8Array(12)
  if(globalThis.crypto?.getRandomValues)globalThis.crypto.getRandomValues(bytes)
  else for(let i=0;i<bytes.length;i++)bytes[i]=Math.floor(Math.random()*256)
  return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('')
}
export function makeBodyLook(saved,v,label,kit){
  if(!object(saved)||!car(v))return null
  const name=cleanName(label),rows=listBodyLooks(saved,v)
  if(error(rows,name,kit))return null
  const id=newId()
  return rows.some(r=>r.id===id)?null:{id,name,kit}
}
function writeRows(saved,v,rows){
  const book=normalizedBodyLooks(saved.garageBodyLooks)
  if(rows.length)book[v]=rows
  else delete book[v]
  if(Object.keys(book).length)saved.garageBodyLooks=book
  else delete saved.garageBodyLooks
}
export function putBodyLook(saved,v,row){
  if(!object(saved)||!car(v)||!owns(row,'id')||!localId(row.id)||!owns(row,'name')||!owns(row,'kit'))return false
  const rows=listBodyLooks(saved,v),name=cleanName(row.name)
  if(error(rows,name,row.kit)||rows.some(r=>r.id===row.id))return false
  rows.push({id:row.id,name,kit:row.kit})
  writeRows(saved,v,rows)
  return true
}
export function deleteBodyLook(saved,v,id){
  if(!object(saved)||!car(v)||!localId(id))return false
  const rows=listBodyLooks(saved,v),index=rows.findIndex(r=>r.id===id)
  if(index<0)return false
  rows.splice(index,1)
  writeRows(saved,v,rows)
  return true
}

const same=(a,b)=>a===b||Boolean(a&&b&&a.id===b.id&&a.name===b.name&&a.kit===b.kit)
const byId=rows=>new Map(rows?.map(row=>[row.id,row]))
// Apply only the previous -> proposed edits over the currently persisted
// rows. Row identity survives deletion/reordering: do not resurrect another
// tab's removed look. Conflicting edits abort the whole write.
export function mergeBodyLooks(previous,current,after){
  const before=normalizedBodyLooks(previous),book=normalizedBodyLooks(current),next=normalizedBodyLooks(after)
  for(const key of new Set([...Object.keys(before),...Object.keys(next)])){
    const old=byId(before[key]),fresh=byId(next[key]),rows=byId(book[key])
    for(const id of new Set([...old.keys(),...fresh.keys()])){
      const a=old.get(id),b=fresh.get(id),c=rows.get(id)
      if(same(a,b))continue
      if(!same(a,c)&&!same(b,c))return null
      if(b)rows.set(id,b);else rows.delete(id)
    }
    const merged=[...rows.values()]
    if(merged.length>MAX_BODY_LOOKS||new Set(merged.map(r=>fold(r.name))).size!==merged.length)return null
    if(merged.length)book[key]=merged;else delete book[key]
  }
  return book
}
