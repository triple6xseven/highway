import {firstRunTouchOptions,resetThumbGesturesOnce} from './analog.js'

export const preferenceKey='highway.afterglow.v1'
export const checkpointKey=preferenceKey+'.checkpoint'

function defaults(reducedMotion){
  return {
    best:0,driftBest:0,arcadeBest:0,track:'classic',dashboard:'classic',controlSize:120,
    cityCameraShake:true,passCamera:false,backgroundMusic:false,quality:'auto',view:'chase',
    smooth:reducedMotion,variant:0,abyss:false,control:'touch',meter:false,music:true,
    effects:true,sensitivity:100
  }
}

// getStorage is lazy because even reading window.localStorage can throw.
// An unavailable or malformed store must not be overwritten at startup.
export function loadPreferences(getStorage,{touchOnly=false,reducedMotion=false}={}){
  const saved=defaults(reducedMotion)
  let storage,existing,raw
  try{
    storage=getStorage()
    raw=storage.getItem(preferenceKey)
    const parsed=raw===null?null:JSON.parse(raw)
    existing=parsed&&typeof parsed==='object'&&!Array.isArray(parsed)?parsed:null
    if(existing)Object.assign(saved,existing)
    else if(raw===null&&touchOnly)
      Object.assign(saved,firstRunTouchOptions(null,storage.getItem(checkpointKey),touchOnly))
  }catch{return saved}
  const migration=resetThumbGesturesOnce(existing)
  Object.assign(saved,migration)
  if(existing&&migration.thumbDefaultsRevision!==undefined)
    writePreferences(()=>storage,{...existing,...migration})
  return saved
}

export function writePreferences(getStorage,saved){
  try{
    getStorage().setItem(preferenceKey,JSON.stringify(saved))
    return true
  }catch{return false}
}
