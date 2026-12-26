// The camera sits on a soft mount. Road excitation has a long undulation
// and two shorter bands, plus a separate spring for actual wheel impacts.
// Inputs are m/s, seconds and radians. Nothing feeds back into the car.
const unit=x=>Math.max(0,Math.min(1,x))
const ease=x=>x*x*(3-2*x)
const follow=(a,b,k,dt)=>a+(b-a)*-Math.expm1(-k*dt)
function sample(i){
  let h=Math.imul(i,0x68e31da4)
  h=Math.imul(h^(h>>>16),0x1b56c4e9)
  return (h^(h>>>15))/2147483648
}
function noise(t){
  const n=Math.floor(t)
  return sample(n)+(sample(n+1)-sample(n))*ease(t-n)
}

export class DriveCamera {
  phase=0
  displayInterval=1/60
  launch=0
  energy=0
  lift=0
  vertical=0
  sway=0
  lateral=0
  plunge=0
  plungeRate=0
  lean=0
  leanRate=0
  advance(p,dt,active,reset=false,city=false,visualBoost=p.nitro){
    const hits=p.hits||0,land=p.landings||0,contact=p.roadPulse||0
    if(reset||!active){
      this.displayInterval=1/60
      this.energy=this.lift=this.vertical=this.sway=this.lateral=this.launch=0
      this.plunge=this.plungeRate=this.lean=this.leanRate=this.z=0
      this.gear=p.gear
      this.x=this.y=this.pitch=this.roll=0
      this.hits=hits
      this.land=land
      this.contact=contact
      if(!active)return
    }
    const v=Math.abs(p.v)
    const speed=ease(unit((v-12)/56))
    const airborne=p.airborne||p.airY>.14
    const boost=unit(visualBoost||0)
    const step=Math.min(.09,Math.max(0,dt))
    // Below 30 submitted frames/s the short procedural bands alias into
    // apparent chassis kicks. Ease their gain with measured presentation
    // cadence, never the requested cap. Keep the low road swell and every
    // real wheel impulse/load spring; 30+ steady cadence is byte-identical.
    if(step>0)this.displayInterval=follow(this.displayInterval,step,9,step)
    const pressure=ease(unit((this.displayInterval-1/30)/(1/14-1/30)))
    const road=city&&!p.ridge&&!airborne
    const moving=ease(unit(v/4))
    // Eye travel follows tyre load. It stays behind the body on launch
    // and compresses towards the windscreen under braking. Side load
    // reverses through the centre with a small, damped overshoot.
    const load=road&&p.dynamics?moving:0
    const thrust=load*Math.tanh((p.dynamics?.ax||0)*.112)
    const bend=-load*Math.tanh((p.dynamics?.ay||0)*.105)
    if(road&&p.gear>this.gear&&this.gear>0&&v>7)this.plungeRate-=.36*unit(p.boost||0)
    this.gear=p.gear
    const surge=road&&p.dynamics?moving*unit(((p.dynamics.ax||0)-1)/7)*(1-ease(unit((v-8)/17))):0
    this.launch=follow(this.launch,surge,surge>this.launch?10:4.7,step)
    const dirt=road?unit(p.loose||0)*ease(unit(v/26)):0
    const power=airborne?0:Math.min(1.28,speed*(1+.12*boost)+this.launch*.178+dirt*.38)
    this.energy=follow(this.energy,power,airborne?14:power>this.energy?3.2:5.1,step)
    // Integrate frequency, never multiply absolute time by current speed.
    this.phase+=step*(.62+.49*speed+.035*boost)
    if(contact!==this.contact){
      this.vertical+=p.roadKick||0
      this.lateral+=p.roadSide||0
      if(road)this.plungeRate+=Math.min(0,p.roadKick||0)*.49
    }
    if(city&&land>this.land){
      const drop=Math.min(2.4,.26*(p.dynamics?.touchSpeed||4))
      this.vertical-=drop
      if(!p.ridge)this.plungeRate-=drop*.47
    }
    if(city&&hits>this.hits){
      const impulse=unit((p.impactSpeed||0)/16)
      this.lateral-=(p.hitSide||0)*impulse*1.95
      this.vertical-=impulse*1.34
      if(!p.ridge)this.plungeRate-=impulse*(2.5-Math.abs(p.hitSide||0)*1.3)
    }
    this.contact=contact
    this.hits=hits
    this.land=land
    for(let i=Math.ceil(step*120),h=step/Math.max(i,1);i>0;i--){
      this.plungeRate+=h*(162*(thrust*.102-this.plunge)-17.5*this.plungeRate)
      this.leanRate+=h*(94*(bend*.066-this.lean)-13.7*this.leanRate)
      this.plunge=Math.max(-.152,Math.min(.118,this.plunge+h*this.plungeRate))
      this.lean=Math.max(-.079,Math.min(.079,this.lean+h*this.leanRate))
      this.vertical-=h*(20*this.vertical+382*this.lift)
      this.lateral-=h*(17*this.lateral+279*this.sway)
      this.lift=Math.max(-.087,Math.min(.087,this.lift+h*this.vertical))
      this.sway=Math.max(-.071,Math.min(.071,this.sway+h*this.lateral))
    }
    const t=this.phase,e=this.energy
    const swell=noise(t*3.1+27)*(1-.30*pressure),tread=noise(t*9.7+153)*(1-.85*pressure),flutter=noise(t*16.8+58)*(1-pressure)
    const side=noise(t*5.7+17)*(1-.65*pressure),lean=noise(t*2.7+71)*(1-.25*pressure)
    const bob=e*(.54*swell+.38*tread+.18*flutter)
    this.y=this.lift+.031*bob-.017*this.launch
    this.z=this.plunge
    this.x=this.lean+this.sway+.012*e*(.71*side+.29*lean)
    this.pitch=.064*this.plunge+.031*this.lift+.005*this.launch+e*(.00185*swell+.00115*tread+.00036*flutter)
    this.roll=-.105*this.lean-.065*this.sway+.00195*e*(.67*lean+.33*side)
  }
  apply(camera,p,dt,active,reset,close,city=false,visualBoost=p.nitro){
    this.advance(p,dt,active,reset,city,visualBoost)
    if(!active)return
    const gain=close?.54:1
    camera.translateY(this.y*gain)
    camera.translateX(this.x*gain)
    if(city)camera.translateZ(this.z*gain)
    camera.rotateX(gain*this.pitch)
    camera.rotateZ(gain*this.roll)
  }
}
