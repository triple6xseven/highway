// Presentation only: fuel, force, audio and exhaust keep using the real
// motor output. One cue opens the lens and peripheral trail together.
export class NitroView {
  value=0
  update(power,dt,active,reset=false){
    if(reset||!active)this.value=0
    if(!active)return 0
    const target=Math.max(0,Math.min(1,power||0))
    const rate=target>this.value?10.5:8.25
    const step=Math.max(0,Math.min(.1,dt||0))
    this.value+=(target-this.value)*-Math.expm1(-rate*step)
    return this.value
  }
}
