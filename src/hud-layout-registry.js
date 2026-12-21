import {cleanLayoutSizes} from './hud-layout-scale.js'

/** The live driving HUD, not the controls inside the dialogs it opens.
 * Keep variants here so a preview does not need to start a ride or a room.
 */
export const hudLayoutLayers=Object.freeze([
  'highway','city','downhill','city-pass',
  'online-highway','online-city','online-downhill','online-city-pass',
  'academy','city-light'
])

export function hudLayoutLayer({city,course,connected,lesson,cityLight,ridge}={}){
  if(lesson)return 'academy'
  if(city&&cityLight)return 'city-light'
  const road=city?(ridge?'city-pass':'city'):course?'downhill':'highway'
  return (connected?'online-':'')+road
}

const cities=['city','city-pass','online-city','online-city-pass','city-light']
const passes=['downhill','city-pass','online-downhill','online-city-pass']
const highway=['highway','online-highway']
const online=hudLayoutLayers.filter(l=>l.startsWith('online-'))
const cityOnline=['online-city','online-city-pass']
const controls={
  relic:['Instruments',null,'desktop'], // Existing optional dashboard widget.
  thumbGuide:['Fixed thumb',null,'thumb'],
  left:['Steer left',null,'touch'],right:['Steer right',null,'touch'],
  gas:['Gas',null,'pedals'],brake:['Brake',null,'pedals'],
  nitro:['Nitro',null,'mobile'],handbrake:['E-brake',null,'mobile'],
  autoDrive:['Gas lock',null,'gasLock'],driveHorn:['Horn',null,'mobile'],
  driveRewind:['Rewind',[...highway,'city','city-pass','downhill',...cityOnline]],
  radioGesture:['Radio stations'],
  recoverCity:['Recover car',[...cities,...passes].filter(l=>l!=='city-light')],
  rear:['Rear view',[...cities,'online-highway']],
  switchView:['Camera'],pause:['Pause'],
  cityStop:['City map',cities],cityRadar:['Radar',cities.filter(l=>l!=='city-light')],
  rideSocial:['Connection',online],quickChat:['Quick chat',cityOnline],
  warp:['Catch up',['online-highway']],meet:['Meet / Park',highway],
  descentChip:['Pass timing card',passes],passRanks:['Pass standings',passes],
  passGhost:['Pass ghosts',passes],restartClimb:['Restart pass',passes],
  streetDuel:['Street duel invitation',cityOnline], // Keep the text, Accept and Decline together.
  academyRetry:['Retry lesson',['academy']],
  lightJoin:['Join Last Light',['city-light']],lightMinimap:['Last Light map',['city-light']],
  rosterToggle:['Race standings',[...highway,'online-downhill']]
}

export const hudLayoutControls=Object.freeze(Object.keys(controls))
export const hudLayoutLabel=id=>controls[id]?.[0]??''
const supports=(type,device)=>type==='desktop'?device==='desktop':device!=='desktop'&&(
  type==='mobile'||type==='pedals'&&device!=='thumb'||type==='gasLock'&&device!=='wheel'||type===device
)

// Visibility is a single explicit user choice across rides and orientations.
// Never let a stored position imply opt-in, or a corrupt save hide a core control.
export const optionalHudItems=Object.freeze([
  'autoDrive','nitro','handbrake','driveHorn','driveRewind','radioGesture','rear','switchView',
  'recoverCity','cityStop','cityRadar','rideSocial','quickChat','warp','meet',
  'descentChip','passRanks','passGhost','restartClimb','rosterToggle','relic'
])
export function hudItemVisible(visibility,id){
  if(!optionalHudItems.includes(id))return true
  if(isRow(visibility)&&Object.hasOwn(visibility,id)&&typeof visibility[id]==='boolean')return visibility[id]
  return id!=='autoDrive'
}
export function hudLayerChoices(current){
  const prefix=current?.startsWith('online-')?'online-':''
  const choices=['highway','city','downhill','city-pass'].map(id=>prefix+id)
  return hudLayoutLayers.includes(current)&&!choices.includes(current)?[current,...choices]:choices
}

export function hudLayoutItems(layer,device){
  return hudLayoutControls.filter(id=>{
    const [,layers,type]=controls[id]
    return (!layers||layers.includes(layer))&&(!type||supports(type,device))
  })
}

const isRow=value=>!!value&&typeof value==='object'&&!Array.isArray(value)
const isPoint=value=>Array.isArray(value)&&value.length===2&&Number.isFinite(value[0])&&Number.isFinite(value[1])
const normal=n=>Math.min(1,Math.max(0,n))
export const layoutRowKey=(layer,device,orientation)=>layer+'/'+device+'-'+orientation
export function cleanHudLayout(row,layer,device){
  const clean={}
  if(isRow(row)){
    const allowed=hudLayoutItems(layer,device)
    for(const id of allowed)if(Object.hasOwn(row,id)&&isPoint(row[id]))clean[id]=row[id].map(normal)
    const sizes=cleanLayoutSizes(row,allowed)
    if(Object.keys(sizes).length)clean._sizes=sizes
  }
  return clean
}
export function legacyHudLayout(saved,layer,device,orientation){
  const legacy=saved.touchLayouts?.[device+'-'+orientation]
  const row=cleanHudLayout(legacy,layer,device)
  if(device!=='desktop'&&!row.radioGesture){
    // Earlier releases shared the station dial between touch control modes.
    const dock=saved.radioDock?.[orientation]??Object.entries(saved.touchLayouts??{})
      .find(([key,value])=>!key.startsWith('desktop-')&&key.endsWith('-'+orientation)&&isPoint(value?.radioGesture))?.[1].radioGesture
    if(isPoint(dock))row.radioGesture=dock.map(normal)
  }
  return row
}
export function readHudLayout(saved,layer,device,orientation){
  const key=layoutRowKey(layer,device,orientation)
  const stored=saved.hudLayouts?.[key]
  // Empty saved rows are intentional resets, not a cue to restore the old HUD.
  if(isRow(stored))return cleanHudLayout(stored,layer,device)
  return legacyHudLayout(saved,layer,device,orientation)
}

export function saveHudLayoutRow(saved,key,row){
  if(!isRow(saved.hudLayouts))saved.hudLayouts={}
  saved.hudLayouts[key]=row
}

export function fixedThumbFromLayout(analog){
  analog.anywherePad=false
  analog.fixedPad=true
}

// All pointer, keys and pad moves use one rectangle and one safety margin.
export function fitHudCenter(x,y,box,limit){
  const clamp=(n,lo,hi)=>lo>hi?(lo+hi)/2:Math.min(hi,Math.max(lo,n))
  const padX=box.width/2,padY=box.height/2
  return [
    clamp(x,limit.left+padX,limit.right-padX),
    clamp(y,limit.top+padY,limit.bottom-padY)
  ]
}
export function overlapsHud(a,b,gap=0){
  return a.left<b.right+gap&&a.right>b.left-gap&&a.top<b.bottom+gap&&a.bottom>b.top-gap
}
