import {eventById} from '../city/atlas.js'
import {orbitGate} from '../city/orbit-gate.js'
import {mountainRoute,mountainRoutes} from '../mountain-contract.js'

// Only public route IDs and a direction go in the fragment. Opening a link never joins a room,
// imports scores or changes a driver's saved choices.
const destinations={
  highway:'arcade',city:'city',downhill:'downhill',
  trial:'tougeEvents',drift:'drift',academy:'explore',race:'start'
}

export function linkToRide(frame,base){
  const url=new URL('.',base)
  const kind=frame.city?'city':frame.course?
    frame.trialRoute?'trial':'downhill':frame.freeway?'highway':
    frame.lesson?'academy':frame.bestChain!=null?'drift':'race'
  const mountain=kind==='downhill'&&mountainRoute(frame.course.index)
  const detail=mountain?'/'+mountain.id+'/'+(frame.course.direction===-1?'uphill':'downhill'):
    frame.city&&Object.hasOwn(eventById,frame.lastStop)?'/'+frame.lastStop:''
  url.hash='ride/'+kind+detail
  return url.href
}

export function parseRide(hash){
  if(typeof hash!=='string'||hash.length>64)return null
  const parts=/^#ride\/([a-z]+)(?:\/([a-z][a-z0-9]*(?:-[a-z0-9]+)*)(?:\/(uphill|downhill))?)?$/.exec(hash)
  if(!parts||!Object.hasOwn(destinations,parts[1]))return null
  const [,kind,spot,direction]=parts
  if(direction){
    if(kind!=='downhill')return null
    const route=mountainRoutes.find(route=>route.id===spot)
    return route?{id:destinations[kind],mountain:{index:route.index,name:route.name,direction:direction==='uphill'?-1:1}}:null
  }
  if(kind==='downhill'&&spot===orbitGate.id)return {id:destinations.downhill,orbit:true}
  if(spot&&(kind!=='city'||!Object.hasOwn(eventById,spot)))return null
  return {id:destinations[kind],spot}
}

export function markRide(){
  const target=parseRide(location.hash)
  if(!target)return {spot:()=>null,mountain:()=>null,orbit:()=>false}
  const button=document.getElementById(target.id)
  const parent=button.closest('#eventList')?document.getElementById('events'):null
  const subtitle=button.querySelector('span')
  const original=subtitle.textContent
  let spot=target.spot,mountain=target.mountain,orbit=!!target.orbit
  if(spot)subtitle.textContent=eventById[spot].title
  else if(mountain)subtitle.textContent=mountain.name+(mountain.direction===-1?' ↑':' ↓')
  else if(orbit)subtitle.textContent=orbitGate.name
  button.classList.add('sharedRide')
  parent?.classList.add('sharedRide')
  button.addEventListener('click',()=>{
    button.classList.remove('sharedRide')
    parent?.classList.remove('sharedRide')
    if(target.spot||target.mountain||target.orbit)subtitle.textContent=original
    try{history.replaceState(history.state,'',location.pathname+location.search)}catch{}
  },{once:true})
  return {
    spot(){const id=spot;spot=null;return id},
    mountain(){const selection=mountain;mountain=null;return selection},
    orbit(){const selection=orbit;orbit=false;return selection}
  }
}
