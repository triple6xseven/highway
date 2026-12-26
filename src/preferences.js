import {TUNING_VERSION,validateTuning} from './physics/profiles.js'
import {listSetups,mergeSetupBooks,normalizedSetupBook} from './garage-setups.js'
import {listBodyLooks,mergeBodyLooks,normalizedBodyLooks} from './garage-body-looks.js'
import {firstRunTouchOptions,resetThumbGesturesOnce} from './analog.js'
import {retiredRadioMigration} from './radio-preset.js'

export const preferenceKey='highway.afterglow.v1'
export const checkpointKey=preferenceKey+'.checkpoint'

const drafts=new WeakMap()
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value)
const own=(value,key)=>object(value)&&Object.hasOwn(value,key)?value[key]:undefined
const same=(a,b)=>a===b||JSON.stringify(a)===JSON.stringify(b)
const personal=new Set(['best','driftBest','arcadeBest'])
const independentMaps=new Set(['levels','hudLayouts','hudVisibility','nitroLooks','garageSpareKits'])
const validId=value=>typeof value==='string'&&/^[0-9a-f]{32}$/.test(value)

function book(raw){
  const parsed=raw===null?null:JSON.parse(raw)
  return object(parsed)?parsed:null
}

function change(next,key,value){
  if(value===undefined)delete next[key]
  else next[key]=value
}

function edits(next,before,after,apply){
  for(const key of new Set([...Object.keys(before??{}),...Object.keys(after??{})])){
    const value=own(after,key),previous=own(before,key)
    if(!same(value,previous))apply(next,key,value,previous)
  }
}

function score(next,key,value,stat=key){
  const valid=n=>(stat==='best'?Number.isFinite(n):Number.isSafeInteger(n))&&n>=0&&
    (stat!=='tandem'||n<=1e7)
  if(valid(value)&&(!valid(next[key])||value>next[key]))next[key]=value
}

function editMap(next,key,value,previous,apply=change){
  const stored=own(next,key),row={__proto__:null,...(object(stored)?stored:null)}
  edits(row,object(previous)?previous:null,object(value)?value:null,apply)
  if(Object.keys(row).length||object(value))next[key]=row
  else delete next[key]
}

// Garage profiles are edited one field of one car at a time. A stale
// paint or second-car edit must not re-equip a kit just put in storage.
function editFinishes(current,before,after){
  if(!Array.isArray(current)||!Array.isArray(before)||!Array.isArray(after)||before.length!==after.length)return after
  const next=current.slice()
  after.forEach((car,i)=>{
    const prior=before[i]
    if(same(car,prior))return
    if(!object(car)||!object(prior)||!object(next[i])){next[i]=car;return}
    const row={__proto__:null,...next[i]}
    edits(row,prior,car,change)
    next[i]=row
  })
  return next
}

// A tune is one coherent solver input. Merge edits to different vehicles,
// never combine half of one version's parts/custom settings with another.
function storedTune(value){
  // The garage normalizes missing/invalid slots to Street at startup.
  // Never mistake a newer client's unknown format for an empty slot.
  if(value?.version>TUNING_VERSION)return value
  const tune=validateTuning(value)
  if(!tune||tune.preset==='street'&&Object.keys(tune).length===2)return null
  return tune
}
function editTunings(current,before,after){
  if(!Array.isArray(after)||!Array.isArray(before))return after
  const next=Array.isArray(current)?current.slice():[]
  after.forEach((value,i)=>{
    if(same(value,before[i]))return
    const stored=storedTune(next[i])
    if(!same(stored,storedTune(before[i]))&&!same(stored,storedTune(value)))throw Error('Car tune changed in another tab')
    next[i]=value
  })
  return next
}

function rebase(current,before,after){
  const next={__proto__:null,...current}
  edits(next,before,after,(into,key,value,previous)=>{
    if(personal.has(key))score(into,key,value)
    else if(key==='records')editMap(into,key,value,previous,(rows,group,entry,old)=>{
      if(object(entry)){
        editMap(rows,group,entry,old,(row,stat,result)=>{
          if(personal.has(stat))score(row,stat,result)
          else change(row,stat,result)
        })
      }else change(rows,group,entry)
    })
    else if(key==='tandem')editMap(into,key,value,previous,(rows,group,result)=>score(rows,group,result,'tandem'))
    // Graphics options have distinct owners: changing an optical effect
    // must not write back a stale resolution, FPS cap or PC selection.
    else if(key==='graphics')editMap(into,key,value,previous,(row,option,setting,old)=>{
      if(option==='experimental')editMap(row,option,setting,old)
      else change(row,option,setting)
    })
    else if(independentMaps.has(key))editMap(into,key,value,previous)
    else if(key==='garageSetups'){
      const book=mergeSetupBooks(into[key],previous,value)
      if(!book)throw Error('Garage setup changed in another tab')
      change(into,key,Object.keys(book).length?book:undefined)
    }
    else if(key==='garageBodyLooks'){
      const book=mergeBodyLooks(previous,into[key],value)
      if(!book)throw Error('Garage body look changed in another tab')
      change(into,key,Object.keys(book).length?book:undefined)
    }
    else if(key==='tuning')change(into,key,editTunings(into[key],previous,value))
    else if(key==='tunes')change(into,key,editFinishes(into[key],previous,value))
    // Two newly opened empty profiles should adopt the identity that won
    // the first write, rather than orphaning its friends and duo history.
    else if(key!=='driverId'||validId(previous)||!validId(into.driverId))change(into,key,value)
  })
  if(!same(before.quality,after.quality)&&object(after.graphics)){
    const graphics={__proto__:null,...next.graphics}
    for(const key of ['target','aa','effects','reflections','shadows','resolution','saver','pc'])
      change(graphics,key,own(after.graphics,key))
    next.graphics=graphics
  }else if(!same(own(before.graphics,'pc'),own(after.graphics,'pc'))&&object(after.graphics)){
    // Selecting PC (or explicitly leaving it) also selects the non-saver
    // surface. A separate Saver-only change still overlays the stored PC.
    const graphics={__proto__:null,...next.graphics}
    change(graphics,'saver',own(after.graphics,'saver'))
    next.graphics=graphics
  }
  // The advanced mount and its conventional fallback are one camera
  // selection. Independent edits must not combine half of two camera IDs.
  if(!same(before.view,after.view)||!same(before.advancedCamera,after.advancedCamera)){
    change(next,'view',own(after,'view'))
    change(next,'advancedCamera',own(after,'advancedCamera'))
  }
  // These two flags model one choice, not independent boolean switches.
  if(!same(before.adrenaline,after.adrenaline)||!same(before.cityDownhill,after.cityDownhill)){
    change(next,'adrenaline',own(after,'adrenaline'))
    change(next,'cityDownhill',own(after,'cityDownhill'))
  }
  return next
}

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
  let saved=defaults(reducedMotion)
  let storage,existing,raw
  try{
    storage=getStorage()
    raw=storage.getItem(preferenceKey)
    existing=book(raw)
    if(existing){
      saved={...saved,...existing}
      if(Object.hasOwn(existing,'garageBodyLooks'))saved.garageBodyLooks=normalizedBodyLooks(existing.garageBodyLooks)
      if(Object.hasOwn(existing,'garageSetups'))saved.garageSetups=normalizedSetupBook(existing.garageSetups)
    }
    else if(raw===null){
      const checkpoint=storage.getItem(checkpointKey)
      if(checkpoint===null)saved.quickMode='solo'
      if(touchOnly){
        if(checkpoint===null)saved.stationLabel=false
        const first=firstRunTouchOptions(null,checkpoint,true)
        Object.assign(saved,first)
      }
    }
    const migration={...resetThumbGesturesOnce(existing??saved),...retiredRadioMigration(existing??saved)}
    Object.assign(saved,migration)
    if(existing&&Object.keys(migration).length){
      // Another tab may already have migrated this profile and edited it.
      if(storage.getItem(preferenceKey)===raw){
        const updated=JSON.stringify({...existing,...migration})
        storage.setItem(preferenceKey,updated)
        raw=updated
      }
    }
  }catch{}
  drafts.set(saved,{raw,hadProfile:raw!=null})
  rememberPreferenceDefaults(saved)
  return saved
}

// Runtime defaults/aliases are not user edits. Mark them after synchronous
// setup, without writing or adopting other tabs' settings in the live ride.
export function rememberPreferenceDefaults(saved){
  const draft=drafts.get(saved)
  if(draft&&!draft.failed)draft.before=JSON.parse(JSON.stringify(saved))
}

// A selected snapshot is a read dependency as well as edited data. Checking
// the same disk image that will be rebased also covers zero-delta UI actions.
function bodyPair(saved,car){
  // Absent legacy slots are Stock. Do not equate an unknown newer code
  // with Stock: a client that cannot display it must not overwrite it.
  return [saved?.tunes?.[car]?.kit??0,own(saved?.garageSpareKits,car)??0]
}
function ownsSetupAction(current,before,after,{domain,car,row,apply}){
  if(domain==='body'){
    if(!row||!listBodyLooks(current,car).some(r=>r.id===row.id&&r.name===row.name&&r.kit===row.kit))return false
    if(!apply)return true
    const fitted=bodyPair(current,car),desired=bodyPair(after,car)
    // Fit may clear the reversible Stock spare. Guard the pair as one state,
    // but independent paint/vinyl/HUD edits must still merge normally.
    return desired[0]===row.kit&&(same(fitted,bodyPair(before,car))||same(fitted,desired))
  }
  if(!same(listSetups(current,car).find(s=>s.id===row.id),row))return false
  if(!apply)return true
  const fitted=storedTune(current?.tuning?.[car])
  return same(fitted,storedTune(before.tuning?.[car]))||same(fitted,storedTune(after.tuning?.[car]))
}

export function writePreferences(getStorage,saved,setupAction){
  const draft=drafts.get(saved)
  const failed=()=>{if(draft)draft.failed=true;return false}
  try{
    const storage=getStorage()
    const json=JSON.stringify(saved)
    if(!draft){if(setupAction)return false;storage.setItem(preferenceKey,json);return true}
    const after=JSON.parse(json),raw=storage.getItem(preferenceKey)
    let current
    try{current=book(raw)}catch{if(raw!==draft.raw)return failed()}
    if(raw!==null&&!current&&raw!==draft.raw)return failed()
    if(setupAction&&!ownsSetupAction(current,draft.before,after,setupAction))return false
    // localStorage has no compare-and-swap. This rebases sequential writes
    // from stale tabs, not simultaneous writes from separate processes.
    const cleared=raw===null&&draft.hadProfile
    const next=current||cleared
      ? rebase(current,draft.before,after) : after
    const updated=next===after?json:JSON.stringify(next)
    if(cleared&&updated==='{}')return true
    if(updated!==raw)storage.setItem(preferenceKey,updated)
    if(!draft.failed&&validId(next.driverId)&&!validId(draft.before.driverId)&&validId(after.driverId)){
      saved.driverId=after.driverId=next.driverId
    }
    // Retain a baseline of this tab, not the merged disk state. Untouched
    // settings in this still-stale UI must not look edited next time.
    draft.before=after
    draft.raw=updated
    draft.hadProfile=true
    draft.failed=false
    return true
  }catch{return failed()}
}
