// Look at delivered foreground callbacks, not rendered FPS. A 30 FPS cap, an
// isolated shader compile or one long suspension is not sustained pressure.
export class SoloPhonePressure {
  handled=new WeakSet()
  constructor(){this.reset()}
  reset(){
    this.owner=null
    this.route=null
    this.seconds=this.frames=this.slowWindows=0
  }
  sample(race,dt,excluded=false){
    if(excluded||!race||race.match||race.openLAN||race.trial||race.ghost||
       race.lesson||(race.pass&&race.pass.event!=='practice')||this.handled.has(race)||
       !Number.isFinite(dt)||dt<=0){
      this.reset()
      return false
    }
    const route=race.city?race.player.ridge:race.course?.index
    if(race!==this.owner||route!==this.route){
      this.reset()
      this.owner=race
      this.route=route
      return false
    }
    // One callback cannot count as a whole bad window, even following a
    // long OS suspension. Require four consecutive seconds at ~6 FPS or less.
    this.seconds+=Math.min(.4,dt)
    this.frames++
    if(this.seconds<1-1e-8)return false
    this.slowWindows=this.frames<=this.seconds*6+1e-8?this.slowWindows+1:0
    this.frames=this.seconds=0
    if(this.slowWindows<4)return false
    this.handled.add(race) // honor an explicit Resume, even on a slow phone
    this.reset()
    return true
  }
}
