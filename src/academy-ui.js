import { lessons,lessonMask,lessonCue } from './academy.js'
import {bindRideTap} from './ride-tap.js'
import './academy.css'

const get=id=>document.getElementById(id)
const text=(el,value)=>{if(el.textContent!==value)el.textContent=value}
const padded=n=>String(n).padStart(2,'0')
const lines=[
  'M4 28C6 16 15 13 29 6','M4 28Q0 3 28 5','M4 27Q4 14 15 14L30 14',
  'M6 29C6 16 29 25 27 13S14 10 14 4','M4 27Q2 4 14 11T28 5',
  'M6 26L26 6M16 27L27 16M5 16L16 5','M16 4C30 4 31 22 17 27S2 23 5 13Q7 4 16 4Z',
  'M2 28Q6 10 24 3M11 30Q16 16 30 12'
]
const icon=(name)=>`<svg aria-hidden="true"><use href="#i-${name}"/></svg>`

export function installAcademy(saved,save,{leave,play,back}) {
  const panel=document.createElement('section')
  panel.className='panel'
  panel.id='academyMenu'
  panel.hidden=true
  panel.setAttribute('role','dialog')
  panel.setAttribute('aria-modal','true')
  panel.setAttribute('aria-labelledby','academyTitle')
  panel.innerHTML=`<div class="heading"><div><small id="academyCount"></small><h2 id="academyTitle">Drift Academy</h2></div>
    <button class="round" id="academyClose" aria-label="Close academy">${icon('close')}</button></div>
    <div id="lessons">${lessons.map(([name,goal],i)=>`<button data-lesson="${i}">
      <svg viewBox="0 0 32 32" aria-hidden="true"><path d="${lines[i]}"/></svg>
      <span><b>${name}</b><em>${goal}</em></span><i>${padded(i+1)}</i></button>`).join('')}</div>
    <footer><span id="academyCar"></span><button id="academyData">Show inputs</button></footer>`
  const result=document.createElement('section')
  result.hidden=true
  result.id='lessonResult'
  result.className='panel'
  result.setAttribute('role','dialog')
  result.setAttribute('aria-labelledby','lessonTitle')
  result.innerHTML=`<small id="lessonName"></small><h2 id="lessonTitle"></h2>
    <p id="lessonFeedback"></p><footer><button id="academyLeave">Lessons</button>
    <button id="practiceAgain">Retry</button><button class="primary" id="academyNext">Next</button></footer>`
  get('veil').append(panel,result)
  const hud=document.createElement('div')
  hud.id='academyHud'
  hud.hidden=true
  hud.innerHTML=`<div><small id="lessonNumber"></small><b id="lessonCue"></b>
     <i><em id="lessonProgress"></em></i><output id="lessonData" hidden></output></div>
     <button id="academyRetry" class="round" aria-label="Retry lesson">
       <svg viewBox="0 0 24 24"><path d="M4 10a8.3 8.3 0 1 1 1 7M3 4v7h7"/></svg>
     </button>`
  get('hud').append(hud)
  const buttons=Array.from(panel.querySelectorAll('[data-lesson]'))
  const progress=get('lessonProgress'),cue=get('lessonCue'),data=get('lessonData')
  const toggle=get('academyData')
  let index=0,readAt=0
  get('academyClose').onclick=leave
  get('academyLeave').onclick=back
  bindRideTap(get('academyRetry'),()=>play(index,true),()=>!get('hud').classList.contains('editing'))
  get('practiceAgain').onclick=()=>play(index)
  get('academyNext').onclick=()=>index<7?play(index+1):back()
  for(const [i,button] of buttons.entries())button.onclick=()=>play(i)
  toggle.onclick=()=>{
    saved.practiceData=!saved.practiceData
    toggle.setAttribute('aria-pressed',String(saved.practiceData))
    save()
  }
  function show(phase,race,model) {
    panel.hidden=phase!=='academy'
    result.hidden=phase!=='lessonResult'
    const l=race.lesson
    hud.hidden=phase!=='drive'||!l
    get('hud').classList.toggle('practice',!!l)
    if(!panel.hidden){
      let completed=0
      for(const [i,b] of buttons.entries()){
        const done=(lessonMask(saved)&1<<i)!==0
        if(done)completed++
        b.classList.toggle('passed',done)
        text(b.lastElementChild,done?'✓':padded(i+1))
        b.setAttribute('aria-label',lessons[i][0]+(done?', completed':'')+'. '+lessons[i][1])
      }
      text(get('academyCount'),padded(completed)+' / 08   ·   Practice')
      text(get('academyCar'),model+'  ·  '+(saved.handling==='pro'?'Pro':saved.handling==='noobies'?'Noobies':'Sport'))
      toggle.setAttribute('aria-pressed',String(!!saved.practiceData))
    }
    if(!l)return
    index=l.index
    if(!result.hidden){
      if(l.complete){
        saved.academy=lessonMask(saved)|1<<index
        save()
      }
      text(get('lessonName'),padded(index+1)+'   /   '+lessons[index][0])
      text(get('lessonTitle'),l.complete?'Lesson clear':lessonCue(race))
      text(get('lessonFeedback'),l.complete?
        (index===6?'Clean lap  ·  '+race.time.toFixed(2)+' s':
          Math.round(l.peak)+'° peak  ·  '+Math.round(l.topSpeed)+' km/h in slide  ·  '+race.score+(race.score===1?' pt':' pts')):
        (race.hits?'Ease off earlier and leave room for the exit.':l.pace?'Follow the ghost’s right slide from the start.':lessons[index][2]))
      get('academyNext').hidden=!l.complete
      text(get('academyNext'),index===7?'Finish':'Next')
      get('practiceAgain').classList.toggle('primary',!l.complete)
    }
    if(!hud.hidden){
      readAt=0
      text(get('lessonNumber'),padded(index+1)+' / 08   ·   '+lessons[index][1])
      data.hidden=!saved.practiceData
    }
  }
  function render(race,thumb) {
    const l=race.lesson
    text(cue,lessonCue(race,thumb))
    progress.style.transform='scaleX('+l.progress+')'
    if(!data.hidden && race.time>=readAt){
      readAt=race.time+.08
      const d=race.player.dynamics
      text(data,'Steer '+Math.round(l.steer*100)+'   Gas '+Math.round(l.throttle*100)+
        '   B '+Math.round(l.brake*100)+'   E '+Math.round(l.handbrake*100)+'   Yaw '+Math.round(d.yawRate*57.296)+'°/s')
    }
  }
  return {show,render}
}
