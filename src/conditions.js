import {versions} from './physics/version.js'

// The session clock and seed are the whole forecast. No random numbers per
// frame or unverified grip values cross the wire.
export const weatherVersion=versions.conditions
export const skies=['cycle','clear','rain','mist']
export const weatherName=mode=>({cycle:'Cycle',clear:'Clear',rain:'Rain',mist:'Mist'})[mode]??'Clear'
export const nextWeather=mode=>skies[(skies.indexOf(mode)+1)%skies.length]
export const conditionKey=mode=>mode&&mode!=='clear'?'-w'+weatherVersion+'-'+mode:''

const ease=u=>{
  const t=Math.max(0,Math.min(1,u))
  return t*t*(3-2*t)
}
export function sampleWeather(w,time){
  let rain=0,fog=0,dusk=0,wet=0
  if(w.mode==='cycle'){
    // A clear departure, a violet squall, mist over the wet road and sunrise.
    // The profile is periodic and has a flat dry section across the seam.
    const t=((time+w.offset)%w.period)/w.period
    dusk=ease((t-.12)/.27)*(1-ease((t-.55)/.37))
    fog=.81*ease((t-.29)/.35)*(1-ease((t-.68)/.19))
    rain=w.strength*ease((t-.21)/.15)*(1-ease((t-.415)/.16))
    wet=w.strength*ease((t-.22)/.17)*(1-ease((t-.56)/.29))
  }else if(w.mode==='rain'){
    wet=rain=1
    dusk=.88
    fog=.32
  }else if(w.mode==='mist'){
    wet=.22
    dusk=.42
    fog=.9
  }
  w.rain=rain
  w.wet=wet
  w.dusk=dusk
  w.fog=fog
  w.grip=1-wet*.205
  return w.grip
}
export function setWeather(game,mode){
  if(!skies.includes(mode)||mode==='clear'){
    delete game.weather
    if(game.surface)game.surface.grip=1
    return
  }
  const seed=Math.imul(game.seed^0xb1a55,0x9e3779b1)>>>0
  const w={mode,version:weatherVersion,offset:0,period:152+(seed%73),strength:.73+.27*((seed>>>9)%4096)/4095}
  Object.defineProperty(game,'weather',{value:w,configurable:true})
  const grip=sampleWeather(w,game.time)
  if(game.surface)game.surface.grip=grip
}
export function stepWeather(game){
  if(!game.weather)return 1
  const grip=sampleWeather(game.weather,game.time)
  if(game.surface)game.surface.grip=grip
  return grip
}
export function alignWeather(game,time,age,dt){
  const w=game.weather
  if(!w||w.mode!=='cycle'||!Number.isFinite(time)||time<0||time>1e7||age<0||age>.32)return
  const error=time+age-game.time-w.offset
  if(!Number.isFinite(error))return
  // In free rides, slew the sky independently. Corrections can never add to
  // the odometer, affect a checkpoint, or move an opponent.
  w.offset+=Math.max(-dt*.5,Math.min(dt*.5,.16*error))
}
