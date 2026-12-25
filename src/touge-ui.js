import {eclipseIndex} from './course-design/eclipse-cathedral-contract.js'
import {cathedralDiagram} from './eclipse-cathedral-map.js'
import {mountainRoute} from './mountain-contract.js'
import {driveLabel} from './duel.js'
import { handlingFor } from './drive-profile.js'
import { mountainSampler,tougeLength,passIndex } from './touge-track.js'
import { formatTime,events,tougeKey,encodePass,passCheck } from './touge-run.js'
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

function routeMapSvg(name,line,markers,branches=[]){
  return `<svg id="routeMap" viewBox="0 0 480 130" aria-label="${name}" role="img">
    <defs><linearGradient id="passInk"><stop stop-color="#6ffff1"/><stop offset="1" stop-color="#ff78b9"/></linearGradient></defs>
    <polyline stroke="#9464fc" opacity=".17" stroke-width="14" points="${line}"/>
    <polyline stroke="url(#passInk)" stroke-width="3.6" points="${line}"/>
    ${branches.map(({color,points})=>`<polyline fill="none" stroke="${color}" stroke-width="2.4" points="${points}"/>`).join('')}
    ${markers.map((point,i)=>`<circle cx="${point.split(',')[0]}" cy="${point.split(',')[1]}" r="${i%4?3:6}" fill="${i%4?'#faf8ff':i?'#ff8fc4':'#63ffeb'}" stroke="#1b1640" stroke-width="2"/>`).join('')}
  </svg>`
}

export function paintPassMap(index=passIndex){
  if(index===eclipseIndex){
    const {line,branches,markers}=cathedralDiagram()
    return routeMapSvg('Eclipse Cathedral three-path course map',line,markers,branches)
  }
  const track=mountainSampler(index),p={},x=[],z=[]
  for(let i=0;i<=tougeLength;i+=5){
    track.point(i,0,p)
    x.push(p.x)
    z.push(-p.z)
  }
  const low=Math.min(...x),high=Math.max(...x)
  const point=index=>[16+z[index]*448/z.at(-1),17+(high-x[index])*95/Math.max(1e-6,high-low)].map(v=>v.toFixed(2)).join(',')
  return routeMapSvg(mountainRoute(index).name+' course map',x.map((_,i)=>point(i)).join(' '),[0,120,240,360,480].map(point))
}

function writeSlideBest(race){
  const key=tougeKey('slide',race.pass.direction,race.course.index),value=race.score
  try{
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
  panel.innerHTML=`<div class="heading"><div><small id="passElevation">2.40 km · 139 m elevation</small><h2 id="passTitle">Midnight Touge</h2></div>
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
  let event='practice',direction=1,cache=null,reading=null,finishJob=null,parked=document.hidden
  let pageAway=false,departed=false,mapIndex=-1
  const receipts=new WeakMap()
  const modes=[...panel.querySelectorAll('[data-event]')]
  const sides=[...panel.querySelectorAll('[data-side]')]
  const partner=document.createElement('b')
  partner.id='partnerAngle'
  get('angleMeter').querySelector('i').append(partner)
  function refresh(read=false){
    if(mapIndex!==passIndex){
      mapIndex=passIndex
      const track=mountainSampler(mapIndex)
      get('routeMap').outerHTML=paintPassMap(mapIndex)
      text(get('passTitle'),mountainRoute(mapIndex).name)
      text(get('passElevation'),'2.40 km · '+Math.round(track.height(0)-track.height(tougeLength))+' m elevation')
      const ends=get('passLabels').children
      text(ends[0],track.section(0).name)
      text(ends[1],track.section(tougeLength-.001).name)
    }
    if(read&&!parked){
      const side=direction,index=passIndex,time=stored(tougeKey('attack',side,index))
      const owner={}
      reading=time?owner:null
      cache=null
      text(modes[1].lastElementChild,time?'Checking…':'—')
      if(time){
        const current=()=>reading===owner,check=passCheck(time,side,index)
        check.read(current).then(ticks=>{
          if(!current())return
          reading=null
          cache=check.replay
          text(modes[1].lastElementChild,ticks===null?'—':formatTime(ticks))
          lockStart()
        })
      }
      const slide=Number(stored(tougeKey('slide',direction)))
      text(modes[2].lastElementChild,Number.isSafeInteger(slide)&&slide>0&&slide<=1e8?slide+' pts':'—')
    }
    lockStart()
    for(const button of sides)button.setAttribute('aria-pressed',String(direction===+button.dataset.side))
    for(const button of modes)button.setAttribute('aria-pressed',String(event===button.dataset.event))
    get('routeArt').classList.toggle('ascent',direction<0)
    text(modes[0].lastElementChild,driveLabel(handlingFor(saved,-4)))
    text(get('passHint'),passIndex===eclipseIndex?'Choose Gothic, Neon or Astral before the fork. Rejoin before the finish. '+tips[events.indexOf(event)]:tips[events.indexOf(event)])
    text(get('passConfig'),event==='practice'?'Your tune · Time & drift boards':help)
  }
  for(const button of sides)button.onclick=()=>{direction=+button.dataset.side;refresh(true)}
  for(const button of modes)button.onclick=()=>{event=button.dataset.event;refresh()}
  get('leavePass').onclick=close
  get('goSchool').onclick=school
  get('passOnline').onclick=()=>online(direction)
  get('choosePass').onclick=get('passBack').onclick=menu
  function blocked(){return event==='attack'&&!!(reading||finishJob)}
  function lockStart(){
    const wait=blocked(),drive=get('startPass'),retry=get('passRetry')
    drive.disabled=retry.disabled=wait
    text(drive,wait?'Checking ghost…':direction===1?'Start descent':'Start climb')
    text(retry,wait?'Checking ghost…':'Retry')
  }
  const start=()=>{if(!blocked())launch(event,direction,cache)}
  // A new finish is checked off the animation callback in bounded tasks.
  // Keep the durable save if the driver leaves during verification. Only
  // a background/terminal flush completes remaining work synchronously.
  function settle(job,valid){
    if(finishJob!==job)return
    finishJob=null
    let label='Could not verify this run'
    if(valid){
      if(job.oldTime<=job.time)label='Best  ·  '+formatTime(job.oldTime)
      else try{
        if(stored(job.key)!==job.prior)label='Best changed in another tab'
        else{localStorage.setItem(job.key,job.json);label='New best  ·  Ghost saved'}
      }catch{label='Storage full · Run not saved'}
    }
    receipts.set(job.run,label)
    if(!result.hidden)text(get('passBest'),label)
    if(!parked&&(!result.hidden||!panel.hidden))refresh(true)
    else lockStart()
  }
  function flush(){
    const job=finishJob
    if(job)settle(job,job.check.flush()!==null)
  }
  function park(){
    parked=true
    reading=null
    flush()
  }
  function wake(){
    if(!parked||document.hidden||pageAway||departed)return
    parked=false
    if(!result.hidden||!panel.hidden)refresh(true)
  }
  // Visibility can return before the cached page is restored. Starting a
  // saved ghost read on that edge can simulate a whole drive in a parked tab.
  window.addEventListener('pagehide',event=>{
    if(!event.persisted)departed=true
    pageAway=true
    park()
  })
  window.addEventListener('pageshow',event=>{
    if(!event.persisted||departed)return
    pageAway=false
    wake()
  })
  document.addEventListener('visibilitychange',()=>{if(document.hidden)park();else wake()})
  function checkFinish(race){
    const r=race.pass,old=receipts.get(r)
    if(old){text(get('passBest'),old);refresh(true);return}
    if(r.invalid||r.event!=='attack'){
      const label=r.invalid?'Practice only · Invalid run':writeSlideBest(race)
      receipts.set(r,label)
      text(get('passBest'),label);refresh(true)
      return
    }
    text(get('passBest'),'Checking run…')
    if(finishJob?.run===r)return
    flush()
    const index=race.course.index,side=r.direction,key=tougeKey(r.event,side,index)
    const job=finishJob={run:r,key,prior:stored(key),time:r.ticks+240*race.hits,
      oldTime:r.target?r.target.ticks+240*r.target.expectedHits:Infinity,json:encodePass(race,saved.tunes[saved.variant])}
    job.check=passCheck(job.json,side,index)
    lockStart()
    job.check.read(()=>finishJob===job).then(ticks=>settle(job,ticks!==null))
  }
  get('startPass').onclick=get('passRetry').onclick=start
  function show(phase,race) {
    reading=null // An obsolete direction or closed chooser cannot publish a ghost.
    lockStart()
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
      checkFinish(race)
    }
  }
  function render(race) {
    if(race.match?.tandem)partner.style.left=(50+Math.max(-48,Math.min(48,64*race.match.remote.slip)))+'%'
  }
  return {show,render,start,free(side=1){direction=side;event='practice'}}
}
