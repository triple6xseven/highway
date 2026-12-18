// The browser vibrator has one motor and no amplitude control. Vary pulse
// width and rhythm instead. Never start a repeating vibration on the phone.
const crush=[29,24,16],touchdown=[21,27,9],boost=[10,31,16],preview=[13,44,21]
export class PhoneFeedback {
  next=0
  until=0
  priority=0
  live=false
  blocked=false
  constructor(motor,declined){this.motor=motor;this.declined=declined}
  stop(){
    if(this.live){
      try{this.motor(0)}catch{}
    }
    this.live=false
    this.car=null
    this.next=this.until=0
  }
  play(now,pattern,weight,gap){
    if(this.blocked||now<this.next&&this.priority>=weight)return
    let ok=false
    try{ok=this.motor(pattern)!==false}catch{}
    if(!ok){this.blocked=true;this.declined?.();return}
    this.priority=weight
    this.next=now+gap
    this.live=true
    this.until=now+(typeof pattern==='number'?pattern:pattern[0]+pattern[1]+pattern[2])
  }
  sample(now){
    this.stop()
    this.blocked=false
    this.play(now,preview,5,320)
  }
  frame(now,car,warp=0){
    if(this.live&&now>=this.until)this.live=false
    if(!car){
      if(this.car)this.stop()
      return
    }
    const land=car.landings||0,hits=car.hits||0,kerb=car.roadPulse||0,gear=car.gear||0
    const hot=car.nitro>.35,air=car.airborne||car.airY>.14,v=Math.abs(car.v)
    const hard=!air&&v>9&&(car.handbrake>.76||car.brake>.8)
    const drift=!air&&v>8&&Math.abs(car.slip)>.33
    if(!this.blocked&&car===this.car&&warp===this.warp&&now-this.last<325){
      if(hits>this.hits)this.play(now,car.impactSpeed>7?crush:18,5,285)
      else if(land>this.land)this.play(now,car.dynamics?.touchSpeed>4?touchdown:12,4,230)
      else if(kerb>this.kerb){
        const kick=Math.abs(car.roadKick||0)
        if(kick>.22)this.play(now,Math.round(5+11*Math.min(1.7,kick)),kick>1.3?4:2,126)
      }else if(hot&&!this.hot)this.play(now,boost,3,300)
      else if(hard&&!this.hard)this.play(now,12,2,245)
      else if(drift&&!this.drift)this.play(now,11,2,290)
      else if(!air&&gear>0&&this.gear>0&&gear!==this.gear&&v>7)this.play(now,7,1,145)
      else if(!air&&car.loose>.38&&v>9)this.play(now,v>27?8:5,1,230+Math.max(0,40-v)*6)
    }
    this.gear=gear;this.land=land;this.hits=hits;this.kerb=kerb
    this.hot=hot;this.hard=hard;this.drift=drift
    this.warp=warp;this.car=car;this.last=now
  }
}

export function installPhoneFeedback(saved,save){
  const panel=document.getElementById('phonePanel')
  if(!(navigator.maxTouchPoints>0||matchMedia('(pointer:coarse)').matches))return
  panel.hidden=false
  const toggle=document.getElementById('phoneFeel'),test=document.getElementById('phoneTest')
  const note=document.getElementById('phoneNote')
  if(typeof navigator.vibrate!=='function'){
    toggle.parentElement.hidden=true
    note.textContent='Phone vibration is unavailable in this browser.'
    return
  }
  const feedback=new PhoneFeedback(pattern=>navigator.vibrate(pattern),()=>sync())
  const sync=()=>{
    const enabled=saved.phoneVibration!==false
    toggle.setAttribute('aria-pressed',String(enabled))
    toggle.textContent=enabled?'Vibration on':'Vibration off'
    test.disabled=!enabled
    note.textContent=feedback.blocked?'The browser declined vibration. Tap Test to retry.':
      'Short pulses for shifts, slides, boost, kerbs, impacts and landings. A connected gamepad takes priority.'
  }
  toggle.onclick=()=>{
    saved.phoneVibration=saved.phoneVibration===false
    if(saved.phoneVibration)feedback.sample(performance.now())
    else feedback.stop()
    save()
    sync()
  }
  test.onclick=()=>{feedback.sample(performance.now());sync()}
  const stop=()=>feedback.stop()
  window.addEventListener('blur',stop)
  window.addEventListener('pagehide',stop)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
  sync()
  return feedback
}
