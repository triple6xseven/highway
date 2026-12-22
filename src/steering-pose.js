// One visual steering rack per driver. Cameras and dashboards share its state.
// Never advance it from a camera draw or write it back to the simulation.
const tau=2*Math.PI

export class SteeringPose {
  angle=0
  rate=0
  frontSpin=0
  rearSpin=0
  time=0
  frontExcess=0
  rearExcess=0

  update(car,dt,reset,reduced,time,radius=.345,remoteTread=0) {
    // A validated playback pose has already reconstructed the measured
    // rack. Live visual countersteer and time accumulation would alter it.
    if(car.recordedRack){
      const rack=car.recordedRack
      this.angle=rack.angle;this.rate=0
      this.frontSpin=rack.frontSpin;this.rearSpin=rack.rearSpin
      this.time=time
      return
    }
    const d=car.dynamics
    const slip=car.slip||0
    const breakaway=Math.min(1,Math.abs(slip)*2.8)
    // Classic transmits normalised rack position. Sport and Pro provide
    // wheel radians, including the actual assisted or manual countersteer.
    const delta=d ? d.wheelAngle : (car.steer||0)*(.48+.15*breakaway)
    const catching=delta*slip<0
    const extra=catching&&!reduced ? .18*breakaway*Math.max(0,1-Math.abs(delta)/.78) : 0
    const target=delta*(1+extra)
    if (reset || reduced) {
      this.angle=target
      this.rate=0
    } else if (dt>0) {
      // Exact critically damped response over one presentation interval.
      // Let the rack reverse a little faster when catching a sliding rear.
      const frequency=catching?49:38
      const decay=Math.exp(-frequency*dt)
      const error=this.angle-target
      const transient=(this.rate+frequency*error)*dt
      this.angle=target+(error+transient)*decay
      this.rate=(this.rate-frequency*transient)*decay
    }
    if (reset){this.frontExcess=this.rearExcess=0}
    if (reset || !d) {
      // A ground pose still supplies ordinary travel. Only integrate the
      // extra rotation of a measured spinning axle, and retain its phase
      // on release instead of snapping the rim back to the parked angle.
      if(remoteTread&&!reset&&dt>0&&time>this.time){
        const excess=Math.max(0,Math.abs(remoteTread)-(car.v||0))*Math.min(.1,time-this.time)/radius
        if(remoteTread<0)this.frontExcess=(this.frontExcess+excess)%tau
        else this.rearExcess=(this.rearExcess+excess)%tau
      }
      const base=car.s/radius%tau
      this.frontSpin=this.frontExcess?(base+this.frontExcess)%tau:base
      this.rearSpin=this.rearExcess?(base+this.rearExcess)%tau:base
    } else if (time>this.time) {
      // A spinning driven axle and a locked handbrake can have very
      // different tread speeds even when the car slides at constant speed.
      const elapsed=(time-this.time)/radius
      this.frontSpin=(this.frontSpin+d.frontWheel*elapsed)%tau
      this.rearSpin=(this.rearSpin+d.rearWheel*elapsed)%tau
    }
    this.time=time
  }
}

// A progressive column ratio makes fine steering visible and keeps the
// speed display in the opening of the shorter Emerald yoke.
export const columnAngle=(angle,emerald)=>Math.atan(5*angle)*(emerald?.60:.89)
