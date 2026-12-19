import {versions} from './physics/version.js'

// The session clock and seed are the whole forecast. No random numbers per
// frame or unverified grip values cross the wire.
// Forecast revisions are independent of vehicle save compatibility.
export const weatherVersion=versions.conditions+1
export const skies=['cycle','clear','rain','mist']
export const forecasts=['clear','rain','cycle','mist','mix']
export const weatherName=mode=>({cycle:'Cycle',clear:'Clear',rain:'Rain',mist:'Mist',mix:'Custom'})[mode]??'Clear'
export const nextWeather=mode=>skies[(skies.indexOf(mode)+1)%skies.length]
export const conditionKey=mode=>mode&&mode!=='clear'?'-w'+weatherVersion+'-'+mode:''

const ease=u=>{
  const t=Math.max(0,Math.min(1,u))
  return t*t*(3-2*t)
}
// Lightning is a pure function of the published room clock. Cache the
// current cell so normal 120 Hz physics ticks do no event allocation.
function stormCell(w,t){
  const cell=Math.floor(Math.max(0,t)/10)
  if(cell!==w.nextStrike){
    w.nextStrike=cell
    let bits=Math.imul(w.seed^Math.imul(w.revision+cell,0x45d9f3b),0x27d4eb2d)
    bits=Math.imul(bits^(bits>>>16),0x45d9f3b)>>>0
    w.bolt=bits||1
    w.at=(cell?1.5+(bits&255)*.019:1.75+(bits&255)*.002)+10*cell
    w.delay=.54+((bits>>>8)&255)*.0061
    w.direction=(bits>>>16)*.0000958738
    w.weight=.66+.34*(bits&127)/127
  }
  w.boltAge=t-w.at
  const age=w.boltAge
  w.flash=age<0||age>.85?0:w.thunder*w.weight*Math.min(1,age*28)*
    (.75*Math.exp(-age*5.7)+.4*Math.exp(-Math.abs(age-.19)*17))
}

export function sampleWeather(w,time){
  let rain=0,fog=0,dusk=0,wet=0
  if(w.mode==='cycle'){
    // Each front has its own onset, intensity and drying time. Sampling
    // stays stateless so a late join or replay seeks to the same shower.
    const phase=Math.max(0,time+w.offset)/w.period
    const front=Math.floor(phase),t=phase-front
    let bits=Math.imul(w.seed+front,0x45d9f3b)
    bits=Math.imul(bits^(bits>>>16),0x45d9f3b)
    const start=.04+.37*(bits&255)/255
    const duration=.12+.24*((bits>>>8)&255)/255
    const peak=.28+.72*((bits>>>16)&255)/255
    const end=start+duration
    rain=peak*ease((t-start)/.065)*(1-ease((t-end)/.08))
    wet=peak*ease((t-start)/.11)*(1-ease((t-end)/.22))
    dusk=ease((t-start+.04)/.16)*(1-ease((t-end)/.21))
    fog=(.22+.62*(bits>>>24)/255)*ease((t-start)/duration)*(1-ease((t-end)/.19))
  }else if(w.mode==='rain'){
    wet=rain=1
    dusk=.88
    fog=.32
  }else if(w.mode==='mist'){
    wet=.22
    dusk=.42
    fog=.9
  }
  let snow=0,thunder=0
  if(w.front){
    const t=time+w.offset-w.start
    const a=w.front.from,b=w.front.target
    if(b.length){
      rain=b[0]*.01
      snow=b[1]*.01
      thunder=b[2]*.01
      fog=b[3]*.01
      wet=Math.min(1,rain+.52*snow+.08*fog)
      dusk=Math.min(1,.69*rain+.14*snow+.68*thunder+.27*fog)
    }
    if(t<4.2){
      const blend=ease(t/1.65),slick=ease(t/4.2)
      const held=(1-blend)*.001
      rain=a[0]*held+rain*blend
      snow=a[1]*held+snow*blend
      thunder=a[2]*held+thunder*blend
      fog=a[3]*held+fog*blend
      wet=a[4]*(1-slick)*.001+wet*slick
      dusk=a[5]*held+dusk*blend
    }
    w.thunder=thunder
    if(thunder>.001)stormCell(w,t)
    else w.flash=0
    w.snow=snow
  }
  w.rain=rain
  w.wet=wet
  w.dusk=dusk
  w.fog=fog
  w.grip=1-wet*.205-snow*.104
  return w.grip
}
export function setWeather(game,mode){
  if(!skies.includes(mode)||mode==='clear'){
    delete game.weather
    if(game.surface)game.surface.grip=1
    return
  }
  const seed=Math.imul(game.seed^0xb1a55,0x9e3779b1)>>>0
  const w={mode,version:weatherVersion,offset:0,seed,period:121+(seed%67)}
  Object.defineProperty(game,'weather',{value:w,configurable:true})
  const grip=sampleWeather(w,game.time)
  if(game.surface)game.surface.grip=grip
}
export function stepWeather(game){
  if(!game.weather)return 1
  if(game.weather.front)game.weather.offset=game.trafficOffset||0
  const grip=sampleWeather(game.weather,game.time)
  if(game.surface)game.surface.grip=grip
  return grip
}
export function alignWeather(game,time,age,dt){
  const w=game.weather
  if(!w||w.front||w.mode!=='cycle'||!Number.isFinite(time)||time<0||time>1e7||age<0||age>.32)return
  const error=time+age-game.time-w.offset
  if(!Number.isFinite(error))return
  // In free rides, slew the sky independently. Corrections can never add to
  // the odometer, affect a checkpoint, or move an opponent.
  w.offset+=Math.max(-dt*.5,Math.min(dt*.5,.16*error))
}
