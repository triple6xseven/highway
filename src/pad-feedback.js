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
    // Some browsers expose only Sony's vendor/product pair.
    const name=this.id||''
    this.sense=/dualsense|054c.{0,30}(?:0ce6|0df2)/i.test(name)
    this.ps4=!this.sense&&/dualshock|054c.{0,30}(?:05c4|09cc)|^wireless controller$/i.test(name)
    this.change(this.dual?'dual':this.single?'pulse':'')
  }
  change(mode){
    this.mode=mode
    this.onChange(!this.id&&this.index<0?'Connect a controller':
      mode==='dual'?(this.sense?'DualSense · two motors':this.ps4?'DualShock · two motors':'Dual rumble'):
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
    this.strong=this.weak=this.rebound=0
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
    const d=car.dynamics,air=!!car.airborne||car.airY>.14
    const boost=unit(car.nitro)
    const firing=boost>(this.firing?.24:.58)
    const event=!first&&(land>this.land||hits>this.hits||kerb>this.kerb||
      gear!==this.gear||air!==this.air||firing!==this.firing)
    if(!first&&!event&&now<this.next)return
    const delta=first?1:Math.max(0,now-this.last)
    this.strong=first?0:this.strong*Math.exp(-delta/112)
    this.weak=first?0:this.weak*Math.exp(-delta/72)
    if(first||air)this.rebound=0
    if(event){
      if(gear!==this.gear&&!air&&gear>0&&this.gear>0){
        const up=gear>this.gear
        this.strong=Math.max(this.strong,up?.27+.23*unit(car.boost):.24)
        this.weak=Math.max(this.weak,up?.36:.58)
      }
      if(firing&&!this.firing){
        this.strong=Math.max(this.strong,.37)
        this.weak=Math.max(this.weak,.57)
      }
      if(kerb>this.kerb){
        const step=unit(Math.abs(car.roadKick||0)*.8)
        this.strong=Math.max(this.strong,.16+step*.39)
        this.weak=Math.max(this.weak,.49+.27*step)
      }
      if(land>this.land){
        this.rebound=.13+unit((d?.touchSpeed||4)/10)*.25
        this.landed=now
        this.strong=Math.max(this.strong,.18+this.rebound*2.35)
        this.weak=Math.max(this.weak,.47)
      }
      if(hits>this.hits){
        const hit=unit((car.impactSpeed||8)/13)
        this.strong=Math.max(this.strong,.38+.7*hit)
        this.weak=Math.max(this.weak,.44+.56*hit)
      }
    }
    this.gear=gear
    this.firing=firing
    this.air=air
    this.land=land
    this.hits=hits
    this.kerb=kerb
    this.car=car
    this.last=now
    // At most 18 steady updates/s. A new collision may interrupt the
    // current pulse immediately, without delaying the next animation frame.
    this.next=now+56
    const load=unit(car.boost),speed=unit(Math.abs(car.v)/60)
    const rpm=unit(((car.rpm||0)-900)/6200)
    const onRoad=air?0:unit(speed*4)
    // Weight transfer belongs on the heavy motor. The quicker motor carries
    // individual tread slip, brake chatter and the spring returning after a drop.
    const turn=onRoad*unit(Math.abs(d?.ay||0)/11)
    const slide=onRoad*Math.max(unit(Math.abs(car.slip||0)*2.8),unit(d?.rearSlide))
    const wash=onRoad*unit(d?.frontSlide)
    const brake=onRoad*unit(Math.max(car.brake||0,car.handbrake||0))
    const rough=onRoad*unit(car.loose)
    const t=now*.001
    const roll=.66+.22*Math.sin(29*t)+.12*Math.sin(17*t)
    const chatter=.56+.44*Math.sin(46*t)
    const spring=this.rebound*unit(1-Math.abs(now-this.landed-136)/71)
    const engine=(.095+.12*rpm)*load*(.87+.13*Math.sin(21*t))
    const low=this.strong+spring+(air?.025*load:engine+.12*turn+.21*slide+
      .17*brake+.34*rough*roll+.38*boost+.062*speed*roll)
    const high=this.weak+.16*rpm*load*roll+(air?0:
      .085*speed+.19*boost+.39*slide*roll+.29*wash*chatter+
      brake*(.1+.31*chatter)+rough*(.17+.28*chatter)+(car.scrape>0?.48*roll:0))
    if(Math.max(low,high)<.023)return
    const base=this.ps4?1.43:this.sense?1.29:1.04
    const detail=this.ps4?1.36:this.sense?1.58:1.04
    const level=unit(strength)
    this.send(now,unit(low*base)*level,unit(high*detail)*level,air?64:92)
  }
}
