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
  const guide=document.createElement('div')
  guide.id='passGuide'
  guide.hidden=true
  guide.innerHTML=`<div><b id="passTurn"></b><span id="passSection"></span></div>
    <i><em id="passProgress"></em></i><small id="passLead"></small>`
  get('hud').append(guide)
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
  const turn=get('passTurn'),section=get('passSection'),progress=get('passProgress'),lead=get('passLead')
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
    text(get('passConfig'),event==='practice'?'Your tune · No records':help)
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
    guide.hidden=phase!=='drive'||!race.course
    get('hud').classList.toggle('passRoad',!!race.course)
    get('hud').classList.toggle('timed',race.pass?.event==='attack'||!!race.match?.versus&&!race.match.practice)
    get('hud').classList.toggle('formation',!!race.match?.mountain)
    partner.hidden=!race.match?.tandem
    guide.classList.remove('synced')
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
    const p=race.player,c=race.course,run=race.pass
    const trip=race.match?.trip
    const here=trip?Math.min(p.s,c.length):p.s%c.length
    let best=0
    for(let d=5;d<=Math.max(28,p.v*2);d+=5){
      const bend=c.curvature(p.s+d)
      if(Math.abs(bend)>Math.abs(best))best=bend
    }
    const side=best>0?'Right':'Left'
    text(turn,p.reverseSpeed>0?'Reverse · '+Math.round(p.reverseSpeed*3.6)+' km/h':Math.abs(best)<.003?'Straight':side+(Math.abs(best)>.026?' hairpin':Math.abs(best)>.015?' bend':' sweep'))
    const end=race.match?.mine?.done && p.s>=c.length-.05
    text(section,end?'Finish':c.section(p.s).name+' · '+Math.floor(here)+' m')
    progress.style.transform='scaleX('+(end?1:here/c.length)+')'
    if(trip){
      const gap=race.match.remoteDistance-p.s
      const waiting=race.match.drivers.filter(d=>d.previous?.car.s!==c.length).length
      text(lead,trip.arrived?'Waiting · '+waiting+' left':(trip.direction<0?'Climb':'Descent')+' · '+race.match.friend.nick+' '+(gap>=0?'+':'')+Math.round(gap)+' m')
      return
    }
    if(race.match?.versus){
      const m=race.match,gap=m.remote.s-p.s
      text(lead,m.waiting?'Syncing…':m.mine.done?'Waiting for '+m.friend.nick:
        m.theirs.done?'Partner finished':Math.abs(gap)<1?'Side by side':
        Math.round(Math.abs(gap))+' m '+(gap<0?'ahead':'behind'))
      return
    }
    if(race.match?.tandem){
      const m=race.match,t=m.team
      partner.style.left=(50+Math.max(-48,Math.min(48,64*m.remote.slip)))+'%'
      guide.classList.toggle('synced',t.streak>.06)
      text(lead,m.waiting?'Syncing with partner…':m.mine.done?'Waiting for '+m.friend.nick:
        m.theirs.done?'Partner finished':t.reason+'  ·  '+Math.round(Math.abs(t.gap))+' m'+
          (t.streak>.1?'  ·  '+Math.round(t.quality*100)+'%':''))
      return
    }
    const gap=run?.lead
    text(lead,run&&!run.started?'Gas to start':run?.invalid?'Unranked · Practice only':gap!=null?(gap>=0?'+':'')+Math.round(gap)+' m vs ghost':run?.event==='attack'?'Penalty +'+2*race.hits+' s':'')
  }
  return {show,render,start,descent(){direction=1;event='practice'}}
}
