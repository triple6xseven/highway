import {eventById} from '../city/atlas.js'

// Only route names go in the fragment. Following a link never joins a room,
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
  const stop=frame.city&&Object.hasOwn(eventById,frame.lastStop)?'/'+frame.lastStop:''
  url.hash='ride/'+kind+stop
  return url.href
}

export function parseRide(hash){
  if(typeof hash!=='string'||hash.length>64)return null
  const parts=/^#ride\/([a-z]+)(?:\/([a-z][a-z0-9]*(?:-[a-z0-9]+)*))?$/.exec(hash)
  if(!parts||!Object.hasOwn(destinations,parts[1]))return null
  const [,kind,spot]=parts
  if(spot&&(kind!=='city'||!Object.hasOwn(eventById,spot)))return null
  return {id:destinations[kind],spot}
}

export function markRide(){
  const target=parseRide(location.hash)
  if(!target)return ()=>null
  const button=document.getElementById(target.id)
  const parent=button.closest('#eventList')?document.getElementById('events'):null
  const subtitle=button.querySelector('span')
  const original=subtitle.textContent
  let spot=target.spot
  if(spot)subtitle.textContent=eventById[spot].title
  button.classList.add('sharedRide')
  parent?.classList.add('sharedRide')
  button.addEventListener('click',()=>{
    button.classList.remove('sharedRide')
    parent?.classList.remove('sharedRide')
    if(target.spot)subtitle.textContent=original
    try{history.replaceState(history.state,'',location.pathname+location.search)}catch{}
  },{once:true})
  return ()=>{
    const id=spot
    spot=null
    return id
  }
}
