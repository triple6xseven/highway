import {rideNames,heli,plane} from './test-rides.js'
import bikeArt from './ride-1.webp'
import heliArt from './ride-2.webp'
import planeArt from './ride-3.webp'
import './hangar.css'

const get=id=>document.getElementById(id)
const art=[bikeArt,heliArt,planeArt]
const type=['Street bike','Helicopter','Stunt plane']
const hints=[
  'Lean into turns. Hit nitro on launch for a wheelie.',
  'Gas to lift and fly. Release to hover. Use Climb to go higher and Descend to land.',
  'Hold gas to take off. Coast to level out. Brake to dive. Tap Roll for a barrel roll.'
]

export function installHangar({launch,game,notify}){
  const dialog=document.createElement('dialog')
  dialog.id='hangarPanel'
  dialog.setAttribute('aria-labelledby','flightTitle')
  dialog.innerHTML=`
    <div class="fleetTop">
      <div><small>Chertogi Goroda</small><h2 id="flightTitle">Hangar</h2></div>
      <button class="round" type="button" aria-label="Close hangar" autofocus><svg><use href="#i-close"/></svg></button>
    </div>
    <div class="fleetBays">
      ${type.map((label,i)=>`<button class="fleetBay" type="button" data-ride="${i+1}">
        <div class="fleetPreview"><img alt="" width="700" height="392" loading="lazy" src="${art[i]}"></div>
        <div class="fleetCopy"><small>${label}</small><b>${rideNames[i+1]} <svg><use href="#i-next"/></svg></b>
        <span>${hints[i]}</span></div></button>`).join('')}
    </div>
    <div class="fleetBottom"><span></span><button type="button" data-ride="0">Return to car</button></div>`
  document.body.append(dialog)
  const status=dialog.querySelector('.fleetBottom span')
  const actions=[...dialog.querySelectorAll('[data-ride]')]
  let source='',preparing=null
  const exit=()=>{preparing=null;dialog.close()}
  dialog.querySelector('.round').onclick=exit
  dialog.oncancel=exit
  dialog.onclick=e=>{
    if(e.target!==dialog)return
    const box=dialog.getBoundingClientRect()
    if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)exit()
  }
  function show(where){
    const g=game()
    if(where==='city'){
      if(g.arena.active||g.match?.battle?.current)return notify('Finish the event before changing rides')
      if(g.player.ridge)return notify('Return to the city to visit the hangar')
    }
    source=where
    const kind=where==='city'?g.player.prototype:0
    const online=where==='city'&&(g.match||g.openLAN)
    status.textContent=online?'Same room · Free flight · Records off':'Solo test ride · City map to switch or return'
    for(const action of actions){
      const id=Number(action.dataset.ride)
      action.hidden=!id&&!kind
      action.disabled=id===kind
    }
    dialog.showModal()
  }
  for(const action of actions)action.onclick=()=>{
    if(preparing||!dialog.open)return
    const id=Number(action.dataset.ride)
    const request=preparing={}
    status.textContent='Preparing the runway…'
    launch(id,source,()=>preparing===request&&dialog.open,exit)
  }
  get('cityHangar').onclick=()=>show('city')
  get('garageHangar').onclick=()=>show('garage')
  get('testFleet').onclick=()=>show('events')
  const key=get('handbrake'),foot=get('brake').querySelector('strong')
  function sync(id){
    const action=id===heli?'Climb':id===plane?'Roll':'E-brake'
    if(action!==key.textContent)key.textContent=action
    key.setAttribute('aria-label',id===heli?'Hold to climb':id===plane?'Roll the plane':'Hold handbrake')
    const label=id===heli?'Descend':id===plane?'Dive':'Brake'
    if(label!==foot.textContent)foot.textContent=label
  }
  return {sync,get visible(){return dialog.open},close:exit}
}
