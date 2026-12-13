import { Drift } from './drift.js'
import { courseLength,curvatureAt } from './drift-track.js'
import { configureDrive } from './physics/session.js'

export const lessons=Object.freeze([
  ['Break traction','Start a controlled slide','Turn right and tap E-brake'],
  ['Find the angle','Hold 12–32° for 0.25 s','Ease off E-brake and feed in gas'],
  ['Catch the rear','Countersteer, then straighten','Turn opposite the slide'],
  ['Switch sides','Link two opposite slides','Cross neutral and slide the other way'],
  ['Connect bends','Link the first two bends','Right bend, then left'],
  ['Carry speed','Slide at 65+ km/h for 0.25 s','Add gas as the rear steps out'],
  ['Perfect lap','Drive 1.68 km without a hit','Brake before the next bend'],
  ['Follow the ghost','Match the lead slide for 0.15 s','Turn right together and tap E-brake']
])

const paceIn=Object.freeze({steer:.6,handbrake:1})
const paceCatch=Object.freeze({steer:-.33,throttle:.4})
const paceOut=Object.freeze({throttle:.2})
const degrees=180/Math.PI

export function lessonMask(saved) {
  return Number.isInteger(saved.academy) && saved.academy>=0 && saved.academy<256?saved.academy:0
}

export function startLesson(race,index) {
  if(!race.judge || !Number.isInteger(index) || !lessons[index] || race.match)return false
  race.lesson={index,started:false,complete:false,failed:false,progress:0,held:0,
    peak:0,topSpeed:0,initiated:false,countered:false,right:false,linked:false,
    steer:0,throttle:0,brake:0,handbrake:0,pace:null}
  if(index===4) {
    // Drop into the end of the opening right-hander close to the left transfer.
    race.judge.s=race.player.s=96
    race.curvature=curvatureAt(96)
  }
  if(index===7) {
    const pace=race.lesson.pace=new Drift(668,1)
    configureDrive(pace,'sport')
    pace.player.s=pace.judge.s=8
    pace.player.x=pace.judge.x=.6
    race.ghost={remote:pace.player,friend:{nick:'Pace',variant:1,paint:2,rim:3,hero:1,stripe:true},rules:{length:0}}
  }
  return true
}

export function activateLesson(race,input) {
  const l=race.lesson
  if(!l.started && (Math.abs(input.steer)>.08 || input.throttle>.05 || input.brake>.05 || input.handbrake>.05))l.started=true
  return l.started
}

function hold(l,condition,dt,goal) {
  l.held=condition?l.held+dt:0
  l.progress=l.held/goal
}

export function judgeLesson(race,dt,input) {
  const l=race.lesson,p=race.player,j=race.judge
  if(l.complete||l.failed||!l.started)return
  l.steer=input.steer||0
  l.throttle=input.throttle||0
  l.brake=input.brake||0
  l.handbrake=input.handbrake||0
  const angle=Math.abs(p.slip)*degrees
  const kmh=p.v*3.6
  if(race.hits>0 || p.dynamics.recovering || j.rejoin) {
    l.failed=true
    return
  }
  if(race.drifting) {
    l.initiated=true
    l.peak=Math.max(l.peak,angle)
    l.topSpeed=Math.max(l.topSpeed,kmh)
    if(input.steer*p.slip<-.018)l.countered=true
  }
  switch(l.index) {
    case 0:
      l.progress=race.drifting?1:race.entry/.13
      break
    case 1:
      hold(l,race.drifting && angle>=12 && angle<=32,dt,.25)
      break
    case 2:
      if(l.initiated && angle>6 && input.steer*p.slip<-.018)l.countered=true
      l.progress=l.countered?.7:l.initiated?.4:0
      if(l.countered && angle<5 && Math.abs(p.heading)<.32 && kmh>36 && race.grace>0)l.progress=1
      if(!race.direction)l.initiated=l.countered=false
      break
    case 3:
      l.progress=race.switches?1:race.direction?.5:0
      break
    case 4:
      if(!race.direction)l.right=l.linked=false
      if(race.drifting && p.slip>0 && race.curvature>.004 && p.s<120)l.right=true
      if(l.right && race.links && race.direction<0)l.linked=true
      l.progress=l.linked?.76:l.right?.45:0
      if(l.linked && race.drifting && p.slip<0 && race.curvature<-.003)l.progress=1
      if(p.s>208 && l.progress<1)l.failed=true
      break
    case 5:
      hold(l,race.drifting && kmh>=65,dt,.25)
      break
    case 6:
      l.progress=p.s/courseLength
      break
    case 7: {
      const leader=l.pace
      leader.step(dt,leader.time<50/120?paceIn:leader.time<117/120?paceCatch:paceOut)
      const other=leader.player
      const gap=other.s-p.s
      const together=race.drifting && leader.drifting && gap>=4.5 && gap<=16 &&
        Math.abs(p.x-other.x)<3.2 && Math.abs(p.slip-other.slip)<.27 &&
        p.slip*other.slip>0 && Math.abs(p.v-other.v)<5
      hold(l,together,dt,.15)
      if(race.time>1.6 && l.progress<1)l.failed=true
    }
  }
  if(l.progress>=1-1e-8 && !l.failed) {
    l.progress=1
    l.complete=true
  }
}

export function lessonCue(race,thumb) {
  const p=race.player,l=race.lesson,i=l.index
  const launch=thumb?'Steer right + pull down firmly':'Steer right + tap E-brake'
  if(l.failed)return race.hits?'Guardrail contact':p.dynamics.recovering?'Slide went too far':'Missed the window'
  if(l.complete)return 'Clean run'
  if(i===6){
    const curve=curvatureAt(p.s+25)
    return Math.floor(p.s)+' / '+courseLength+' m  ·  '+(Math.abs(curve)<.003?'Straight':curve>0?'Right  ›':'‹  Left')
  }
  if(!l.started)return launch
  if(i===7)return !l.initiated?launch:'Match the cyan car'
  if(i===4)return !l.right?launch:'‹  Slide left into the next corner'
  if(i===3 && race.direction)return race.direction===1?'‹  Now slide left':'Now slide right  ›'
  if(i===2 && l.countered)return 'Ease the wheel back to centre'
  if(!l.initiated && !race.drifting)return launch
  if(Math.abs(p.slip)>.57)return 'Countersteer to reduce the angle'
  return lessons[i][2]
}
