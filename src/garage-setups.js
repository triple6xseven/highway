// Named setups are local snapshots. Their labels and ids must never become
// physics inputs, enter room packets or change the identity of a recorded run.
import {profiles,validateTuning} from './physics/profiles.js'
export const MAX_SAVED_SETUPS=8, MAX_SETUP_NAME=24
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)
const owns=(v,k)=>object(v)&&Object.hasOwn(v,k)
const car=v=>Number.isInteger(v)&&v>=0&&v<profiles.length
const localId=s=>typeof s==='string'&&/^[0-9a-f]{24}$/.test(s)
const dict=()=>Object.create(null)
const fold=name=>name.normalize('NFKC').toLowerCase()
function cleanName(value){
  if(typeof value!=='string'||value.length>100||/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(value))return ''
  const name=value.normalize('NFC').trim().replace(/\s+/gu,' ')
  return [...name].length<=MAX_SETUP_NAME?name:''
}
function checkedRows(raw,variant){
  const rows=dict(),names=new Set()
  if(!object(raw))return rows
  for(const id of Object.keys(raw)){
    const row=raw[id]
    if(!localId(id)||!owns(row,'name')||!owns(row,'tuning'))continue
    const name=cleanName(row.name),key=fold(name),tuning=validateTuning(row.tuning,variant)
    if(!name||!tuning||names.has(key))continue
    rows[id]={name,tuning};names.add(key)
    if(names.size===MAX_SAVED_SETUPS)break
  }
  return rows
}
export function normalizedSetupBook(raw){
  const book=dict()
  // The number of garage models bounds traversal even on malformed imports.
  for(let i=0;i<profiles.length;i++)if(owns(raw,i)){
    const rows=checkedRows(raw[i],i)
    if(Object.keys(rows).length)book[i]=rows
  }
  return book
}
const rowsFor=(saved,v)=>car(v)&&owns(saved?.garageSetups,v)?checkedRows(saved.garageSetups[v],v):dict()
export const listSetups=(saved,v)=>Object.entries(rowsFor(saved,v)).map(([id,row])=>({id,...row}))
export const loadSetup=(saved,v,id)=>localId(id)?rowsFor(saved,v)[id]?.tuning??null:null
function error(rows,variant,name,id){
  if(!car(variant))return 'missing'
  if(!name)return 'name'
  if(id!=null&&(!localId(id)||!owns(rows,id)))return 'missing'
  const entries=Object.entries(rows)
  if(entries.some(([key,r])=>key!==id&&fold(r.name)===fold(name)))return 'duplicate'
  return id==null&&entries.length>=MAX_SAVED_SETUPS?'limit':''
}
export const setupError=(saved,variant,name,id)=>error(rowsFor(saved,variant),variant,cleanName(name),id)
function put(saved,v,rows){
  const book=normalizedSetupBook(saved.garageSetups)
  if(Object.keys(rows).length)book[v]=rows
  else delete book[v]
  if(Object.keys(book).length)saved.garageSetups=book
  else delete saved.garageSetups
}
function newId(){
  // Non-secret local identifier, independent of user input and row order.
  const bytes=new Uint8Array(12)
  if(globalThis.crypto?.getRandomValues)globalThis.crypto.getRandomValues(bytes)
  else for(let j=0;j<bytes.length;j++)bytes[j]=Math.floor(Math.random()*256)
  return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('')
}
export function saveSetup(saved,variant,label,tune,id){
  const name=cleanName(label),rows=rowsFor(saved,variant),tuning=validateTuning(tune,variant)
  if(!object(saved)||!tuning||error(rows,variant,name,id))return null
  if(id==null){id=newId();if(owns(rows,id))return null}
  rows[id]={name,tuning};put(saved,variant,rows)
  return {id,name,tuning}
}
export const renameSetup=(saved,v,id,label)=>localId(id)?saveSetup(saved,v,label,loadSetup(saved,v,id),id):null
export function deleteSetup(saved,v,id){
  const rows=rowsFor(saved,v)
  if(!localId(id)||!owns(rows,id))return false
  delete rows[id];put(saved,v,rows);return true
}

// Rebase by garage id and stable setup id, not by an array index or by the
// editable label. A stale tab editing its own setup cannot restore deletions
// or erase another tab's saved setup. Conflicting edits fail atomically.
const equal=(a,b)=>a===b||JSON.stringify(a)===JSON.stringify(b)
export function mergeSetupBooks(current,previous,after){
  const book=normalizedSetupBook(current),before=normalizedSetupBook(previous),next=normalizedSetupBook(after)
  for(const car of new Set([...Object.keys(before),...Object.keys(next)])){
    const rows=book[car]??dict(),old=before[car]??dict(),fresh=next[car]??dict()
    for(const id of new Set([...Object.keys(old),...Object.keys(fresh)])){
      if(equal(old[id],fresh[id]))continue
      if(!equal(rows[id],old[id])&&!equal(rows[id],fresh[id]))return null
      if(fresh[id])rows[id]=fresh[id];else delete rows[id]
    }
    const names=Object.values(rows).map(row=>fold(row.name))
    if(names.length>MAX_SAVED_SETUPS||new Set(names).size!==names.length)return null
    if(names.length)book[car]=rows;else delete book[car]
  }
  return book
}
