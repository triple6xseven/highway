import {passStorageKey} from './mountain-contract.js'
import {emptyTable,forecasts,legacyPassMerger,readTable} from './pass-standings.js'

const LOCAL_SCOPES=['local','saved','layout']
export const usesLocalPassRows=scope=>LOCAL_SCOPES.includes(scope)
export function initialPassScope({localOnly,connected,global}){
  return localOnly||!connected||!global?'local':'all'
}
export function initialPassMetric(key,scope,rows){
  return usesLocalPassRows(scope)&&key==='drift'&&!rows.drift.length&&rows.time.length?'time':key
}

// Match the validator's visible identity, even when a name was composed
// outside the room input or came from a second local driver's profile.
export function passNickname(value){
  if(typeof value!=='string')return 'Driver'
  const clean=value.normalize('NFC').replace(/[\p{Cc}\p{Cf}]/gu,'').trim()
  return Array.from(clean).slice(0,14).join('').trim()||'Driver'
}

export function readLocalPassBoard(table,division,index,previous=false,storage){
  function get(key){
    try{
      const data=(storage??globalThis.localStorage)?.getItem(key)
      return typeof data==='string'&&data.length<=32000?data:null
    }catch{return null}
  }
  const key=passStorageKey(table,'all',division,index,previous)
  const data=get(key)
  let local=emptyTable()
  if(data){
    try{
      const raw=JSON.parse(data)
      local=readTable(raw,division)
      if(Array.isArray(raw?.time)&&Array.isArray(raw?.drift)){
        const hadRows=raw.time.length||raw.drift.length
        if(!hadRows||local.time.length||local.drift.length)return local
      }
    }catch{} // A damaged aggregate must not hide intact per-weather records.
  }
  const merge=legacyPassMerger()
  for(const weather of forecasts){
    const legacy=get(passStorageKey(table,weather,division,index,previous))
    if(legacy)try{local=merge(local,legacy,division)}catch{}
  }
  if(!previous&&(local.time.length||local.drift.length)){
    try{(storage??globalThis.localStorage)?.setItem(key,JSON.stringify(local))}catch{}
  }
  return local
}
