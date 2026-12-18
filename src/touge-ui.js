import { handlingFor } from './drive-profile.js'
import { routePoint,tougeLength } from './touge-track.js'
import { formatTime,events,tougeKey,encodePass,decodePass,verifyPass } from './touge-run.js'
import './touge.css'

const get=id=>document.getElementById(id)
const text=(el,value)=>{if(el.textContent!==value)el.textContent=value}
const labels=['Free practice','Time attack','Drift challenge']
const tips=[
  'Solo · Hold brake at rest to reverse. Pause to turn around.',
  'Beat your best descent or climb. Race your saved ghost. Every rail hit adds 2 s.',
  'Link clean slides on the way to the finish. Hits break your chain.'
]
const help='Stock Sport · Fixed assists · 6 min record limit'
function stored(key){
  try{return localStorage.getItem(key)}catch{return null}
}

export function paintPassMap(){
  const p={},x=[],z=[]
  for(let i=0;i<=tougeLength;i+=5){
    routePoint(i,0,p)
    x.push(p.x)
    z.push(-p.z)
  }
  const low=Math.min(...x),high=Math.max(...x)
  const point=index=>[16+z[index]*448/z.at(-1),17+(high-x[index])*95/(high-low)].map(v=>v.toFixed(2)).join(',')
  return `<svg id="routeMap" viewBox="0 0 480 130" aria-label="Midnight Touge course map" role="img">
    <defs><linearGradient id="passInk"><stop stop-color="#6ffff1"/><stop offset="1" stop-color="#ff78b9"/></linearGradient></defs>
    <polyline stroke="#9464fc" opacity=".17" stroke-width="14" points="${x.map((_,i)=>point(i)).join(' ')}"/>
    <polyline stroke="url(#passInk)" stroke-width="3.6" points="${x.map((_,i)=>point(i)).join(' ')}"/>
    ${[0,120,240,360,480].map((j,i)=>`<circle cx="${point(j).split(',')[0]}" cy="${point(j).split(',')[1]}" r="${i%4?3:6}" fill="${i%4?'#faf8ff':i?'#ff8fc4':'#63ffeb'}" stroke="#1b1640" stroke-width="2"/>`).join('')}
  </svg>`
}

function writeBest(race,style){
  const r=race.pass, key=tougeKey(r.event,r.direction)
  if(r.invalid)return 'Practice only · Invalid run'
  const value=r.event==='attack'?r.ticks+240*race.hits:race.score
  try{
    if(r.event==='attack'){
      const json=encodePass(race,style)
      if(!verifyPass(json,r.direction))return 'Could not verify this run'
      if(r.target && r.target.ticks+240*r.target.expectedHits<=value)return 'Best  ·  '+formatTime(r.target.ticks+240*r.target.expectedHits)
      localStorage.setItem(key,json)
      return 'New best  ·  Ghost saved'
    }
    const best=Number(stored(key))
    if(Number.isSafeInteger(best)&&best>=value&&best<=1e8)return 'Best  ·  '+best+' pts'
    localStorage.setItem(key,String(value))
    return 'New drift record'
  }catch{return 'Storage full · Run not saved'}
}

export function installTouge(saved,{launch,close,school,menu,online}) {
  const panel=document.createElement('section')
  panel.id='tougeMenu'
  panel.className='panel'
  panel.setAttribute('role','dialog')
  panel.setAttribute('aria-labelledby','passTitle')
  panel.hidden=true
  panel.innerHTML=`<div class="heading"><div><small>2.40 km · 139 m elevation</small><h2 id="passTitle">Midnight Touge</h2></div>
    <button id="leavePass" class="round" aria-label="Close Touge"><svg><use href="#i-close"/></svg></button></div>
    <div class="passBody">
    <div id="routeArt"><div id="passLabels"><span>Moon Gate</span><span>Lower Shrine</span></div>
      ${paintPassMap()}<div id="passDirection"><button data-side="1">Downhill</button><button data-side="-1">Uphill</button></div>
    </div>
    <div id="passEvents">${events.map((name,i)=>`<button data-event="${name}">${labels[i]}<strong></strong></button>`).join('')}
    <p id="passHint"></p><small id="passConfig"></small></div></div>
    <footer><button id="passOnline">Online</button><button id="goSchool">Academy</button><button class="primary" id="startPass">Drive</button></footer>`
  const result=document.createElement('section')
  result.id='passResult'
  result.className='panel'
  result.hidden=true
  result.setAttribute('role','dialog')
  result.setAttribute('aria-labelledby','passTotal')
  result.innerHTML=`<small id="passGoal"></small><h2 id="passTotal"></h2><p id="passStats"></p><b id="passBest"></b>
    <footer><button id="passBack">Touge</button><button id="passRetry" class="primary">Retry</button></footer>`
  get('veil').append(panel,result)
  const access=document.createElement('button')
  access.id='choosePass'
  access.innerHTML=`<svg viewBox="0 0 24 24"><path d="M1 19l7-12 5 7 3-10 7 15zM5 13l3 1 2-3"/></svg>Touge`
  get('academyMenu').querySelector('.heading').insertBefore(access,get('academyClose'))
  let event='practice',direction=1,cache=null
  const modes=[...panel.querySelectorAll('[data-event]')]
  const sides=[...panel.querySelectorAll('[data-side]')]
  const partner=document.createElement('b')
  partner.id='partnerAngle'
  get('angleMeter').querySelector('i').append(partner)
  function refresh(read=false){
    if(read){
      const time=stored(tougeKey('attack',direction))
      const previous=decodePass(time,direction)
      const valid=previous&&verifyPass(time,direction)
      cache=valid?time:null
      const slide=Number(stored(tougeKey('slide',direction)))
      text(modes[1].lastElementChild,valid?formatTime(previous.ticks+240*previous.expectedHits):'—')
      text(modes[2].lastElementChild,Number.isSafeInteger(slide)&&slide>0&&slide<=1e8?slide+' pts':'—')
    }
    for(const button of sides)button.setAttribute('aria-pressed',String(direction===+button.dataset.side))
    for(const button of modes)button.setAttribute('aria-pressed',String(event===button.dataset.event))
    get('routeArt').classList.toggle('ascent',direction<0)
    text(modes[0].lastElementChild,handlingFor(saved,-4)==='pro'?'Pro':'Sport')
    text(get('passHint'),tips[events.indexOf(event)])
    text(get('passConfig'),event==='practice'?'Your tune · Time & drift boards':help)
    text(get('startPass'),direction===1?'Start descent':'Start climb')
  }
  for(const button of sides)button.onclick=()=>{direction=+button.dataset.side;refresh(true)}
  for(const button of modes)button.onclick=()=>{event=button.dataset.event;refresh()}
  get('leavePass').onclick=close
  get('goSchool').onclick=school
  get('passOnline').onclick=()=>online(direction)
  get('choosePass').onclick=get('passBack').onclick=menu
  const start=()=>launch(event,direction,cache)
  get('startPass').onclick=get('passRetry').onclick=start
  function show(phase,race) {
    panel.hidden=phase!=='touge'
    result.hidden=phase!=='passResult'
    get('hud').classList.toggle('passRoad',!!race.course)
    get('hud').classList.toggle('timed',race.pass?.event==='attack'||!!race.match?.versus&&!race.match.practice)
    get('hud').classList.toggle('formation',!!race.match?.mountain)
    partner.hidden=!race.match?.tandem
    if(!panel.hidden)refresh(true)
    if(!result.hidden) {
      const r=race.pass
      const time=r.event==='attack'
      text(get('passGoal'),labels[events.indexOf(r.event)]+' · '+(r.direction===1?'Downhill':'Uphill'))
      text(get('passTotal'),time?formatTime(r.ticks+240*race.hits):race.score+' pts')
      text(get('passStats'),formatTime(r.ticks)+'  ·  '+race.hits+' hits  ·  '+(time?'+'+race.hits*2+' s penalty':race.bestChain+' best chain'))
      text(get('passBest'),writeBest(race,saved.tunes[saved.variant]))
      refresh(true)
    }
  }
  function render(race) {
    if(race.match?.tandem)partner.style.left=(50+Math.max(-48,Math.min(48,64*race.match.remote.slip)))+'%'
  }
  return {show,render,start,free(side=1){direction=side;event='practice'}}
}
