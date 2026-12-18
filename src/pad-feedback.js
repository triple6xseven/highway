// Keep haptics outside the physics clock. Short overlapping envelopes let the
// driver feel continuous road load without queueing seconds of motor commands.
const unit=x=>Number.isFinite(x)?Math.max(0,Math.min(1,x)):0
const ignore=()=>{}
export class PadFeedback{
  constructor(onChange=ignore){
    this.onChange=onChange
    this.index=-1
    this.mode=''
    this.next=0
    this.until=0
    this.serial=0
    this.envelope={duration:92,startDelay:0,strongMagnitude:0,weakMagnitude:0}
  }
  bind(device){
    const index=device?.index??-1
    if(index===this.index&&this.id===device?.id)return
    this.stop()
    this.index=index
    this.id=device?.id
    const effect=device?.vibrationActuator
    const legacy=device?.hapticActuators?.[0]
    this.dual=typeof effect?.playEffect==='function'?effect:null
    this.single=typeof legacy?.pulse==='function'?legacy:typeof effect?.pulse==='function'?effect:null
    this.ps4=/dualshock|054c.{0,18}(?:05c4|09cc)|wireless controller/i.test(this.id||'')&&!/dualsense/i.test(this.id||'')
    this.change(this.dual?'dual':this.single?'pulse':'')
  }
  change(mode){
    this.mode=mode
    this.onChange(!this.id&&this.index<0?'Connect a controller':
      mode==='dual'?(this.ps4?'DualShock · two motors':'Dual rumble'):
      mode==='pulse'?'Single motor':'Rumble unavailable in this browser',!!mode)
  }
  stop(){
    ++this.serial
    if(this.until){
      try{
        const result=this.mode==='dual'?this.dual?.reset?.():this.single?.pulse(0,1)
        result?.catch?.(ignore)
      }catch{/* Detached between polls. The last pulse expires on its own. */}
    }
    this.last=this.next=this.until=this.testUntil=0
    this.car=null
    this.strong=this.weak=0
  }
  send(now,low,high,duration=92){
    if(!this.mode)return
    const e=this.envelope,serial=++this.serial
    e.strongMagnitude=unit(low)
    e.weakMagnitude=unit(high)
    e.duration=duration
    this.until=now+duration
    const failed=()=>{
      if(serial!==this.serial)return
      if(this.mode==='dual'&&this.single){
        this.change('pulse')
        this.send(now,low,high,duration)
      }else this.change('')
    }
    try{
      const result=this.mode==='dual'?this.dual.playEffect('dual-rumble',e):this.single.pulse(Math.max(e.strongMagnitude,e.weakMagnitude),duration)
      result?.catch?.(failed)
    }catch{failed()}
  }
  test(now,strength){
    this.stop()
    if(!strength||!this.mode)return
    this.testUntil=now+330
    this.send(now,strength,strength*.84,315)
  }
  frame(now,car,strength){
    if(!this.mode)return
    if(!strength){if(this.until)this.stop();return}
    if(now<this.testUntil)return
    if(!car){
      if(this.car||this.until)this.stop()
      return
    }
    const land=car.landings||0,hits=car.hits||0,kerb=car.roadPulse||0,gear=car.gear||0
    const first=this.car!==car||now-this.last>380
    const event=!first&&(land>this.land||hits>this.hits||kerb!==this.kerb||gear!==this.gear)
    if(!first&&!event&&now<this.next)return
    const delta=first?1:Math.max(0,now-this.last)
    this.strong=first?0:this.strong*Math.exp(-delta/112)
    this.weak=first?0:this.weak*Math.exp(-delta/72)
    if(event){
      if(gear!==this.gear){this.strong=Math.max(this.strong,.29);this.weak=Math.max(this.weak,.57)}
      if(kerb!==this.kerb){
        this.strong=Math.max(this.strong,.17+Math.abs(car.roadKick||0)*.33)
        this.weak=Math.max(this.weak,.6)
      }
      if(land>this.land){
        this.strong=Math.max(this.strong,.44+unit((car.dynamics?.touchSpeed||4)/10)*.65)
        this.weak=Math.max(this.weak,.47)
      }
      if(hits>this.hits){
        const hit=unit((car.impactSpeed||8)/13)
        this.strong=Math.max(this.strong,.38+.7*hit)
        this.weak=Math.max(this.weak,.44+.56*hit)
      }
    }
    this.gear=gear
    this.land=land
    this.hits=hits
    this.kerb=kerb
    this.car=car
    this.last=now
    // At most 18 steady updates/s. A new collision may interrupt the
    // current pulse immediately, without delaying the next animation frame.
    this.next=now+56
    const air=car.airborne||car.airY>.14
    const load=unit(car.boost),speed=unit(Math.abs(car.v)/60)
    const rpm=unit(((car.rpm||0)-900)/6200)
    const rough=air?0:unit(car.loose)*unit(speed*3)
    const slide=air?0:unit(Math.abs(car.slip||0)*2.8)*unit(speed*3.5)
    const nitro=unit(car.nitro)
    const brake=air?0:unit(Math.max(car.brake||0,car.handbrake||0))*unit(speed*3)
    const beat=.64+.36*Math.sin(now*.023)
    const drive=air?.04:.15
    const low=this.strong+drive*load*(1+rpm)+.46*nitro+.24*slide+.17*brake+.34*rough*beat
    const high=this.weak+(.09*speed+.2*rpm*load)*(air?.22:beat)+.34*nitro+.44*slide*beat+.25*brake+.38*rough+(car.scrape>0?.48*beat:0)
    if(Math.max(low,high)<.023)return
    const gain=this.ps4?1.42:1.04
    this.send(now,unit(low*gain)*strength,unit(high*gain)*strength)
  }
}
