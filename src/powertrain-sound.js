import {collection} from './collection.js'
import {profiles} from './physics/profiles.js'

// Amplitude reaching the listener for each pulse over two crank turns.
// Unequal bank lengths, collector grouping and cam timing give each car a
// distinct spectrum even with the same firing frequency. These are sound
// designs for fictional cars, not measured engine recordings.
const engines=[
  {name:'Veloce',voice:'V12',bank:[1,.34,.92,.4,1,.32,.94,.46,.88,.36,.95,.49],delay:.048,
    pipe:1.04,throat:1140,cutoff:3340,volume:.34,blow:0,whine:0,flare:.83},
  {name:'Kaido',voice:'Twin-turbo I6',bank:[1,.82,.59,1,.74,.46],delay:.029,
    pipe:1.44,throat:830,cutoff:2450,volume:.38,blow:1,whine:0,flare:1.07},
  {name:'Riot',voice:'Cross-plane V8',bank:[1,.28,1,.73,.33,.93,.35,.29],delay:.104,
    pipe:1.92,throat:495,cutoff:1810,volume:.46,blow:0,whine:1,flare:1.36},
  {name:'Orbit',voice:'Twin-turbo V6',bank:[1,.37,.79,.43,.96,.58],delay:.121,
    pipe:1.74,throat:642,cutoff:1490,volume:.45,blow:.72,whine:0,flare:.45},
  {name:'Vesper',voice:'V10',bank:[1,.46,.81,.38,.96,.49,.9,.42,1,.51],delay:.07,
    pipe:.93,throat:1560,cutoff:3750,volume:.31,blow:0,whine:0,flare:1.13},
  {name:'Aurelia',voice:'Touring V8',bank:[1,.34,.94,.76,.31,.89,.41,.39],delay:.131,
    pipe:1.84,throat:620,cutoff:2090,volume:.40,blow:0,whine:.3,flare:1},
  {name:'Ione',voice:'Turbine-assisted V6',bank:[1,.72,.84,.63,.94,.41],delay:.037,
    pipe:.69,throat:1400,cutoff:3680,volume:.32,blow:.5,whine:.92,flare:1.12}
]
for(const {family,name,mass} of collection){
  const base=engines[family]
  engines.push({...base,name,pipe:base.pipe*mass/profiles[family].mass})
}
const unit=n=>Math.min(1,Math.max(0,n||0))
const tau=Math.PI*2

function waveform(ctx,spec,intake){
  const n=spec.bank.length
  const real=new Float32Array(181),imag=new Float32Array(181)
  // Form the Fourier series once. Web Audio builds its band-limited
  // wavetable from these coefficients and selects the mip level at runtime.
  for(let k=1;k<real.length;k++){
    const order=k/n
    const width=intake ? .155 : .31*spec.pipe
    const pulse=1/(1+(width*order)**2)
    const ring=(intake ? .14+.9*order/(order+1.12):.92+.19*Math.cos(k*.47))
    let x=0,y=0
    for(let i=0;i<n;i++){
      const level=spec.bank[i]
      const offset=spec.delay*(1-level)+.009*Math.sin((i+1)*3.81)
      const phase=tau*order*(i+(intake?-.26-offset*.57:offset))
      const weight=intake?1.09-level*.57:level
      x+=weight*Math.cos(phase)
      y+=weight*Math.sin(phase)
    }
    const a=ring*pulse/n
    // A pressure pulse and its delayed reflection of opposite polarity.
    const d=order*(intake?1.45:2.1)*spec.pipe
    const u=1-.46*Math.cos(d),v=.46*Math.sin(d)
    real[k]=a*(x*u-y*v)
    imag[k]=a*(x*v+y*u)
  }
  return ctx.createPeriodicWave(real,imag)
}

export function makePowertrain(ctx,bus,{tone,filter,hiss,follow,envelope}){
  const waves=new Map()
  const muffler=filter(bus,'lowpass',700,.56)
  const throat=filter(bus,'bandpass',900,.79)
  const engine=tone(muffler),inlet=tone(throat)
  const hissLoad=hiss(throat,'bandpass',1240,1.07)
  const wastegate=hiss(bus,'bandpass',2400,1.15)
  const whine=tone(bus)
  const rattle=tone(engine.detune,'sine')
  const flutter=hiss(engine.detune,'lowpass',92,.46)
  const crack=hiss(bus,'lowpass',440,.6)
  const thud=tone(bus,'sine')
  let spec,variant=-1,armed=false,previousLoad=0,previousGear=-1,shift=false,pressure=0,last=0,nextBurst=0
  function select(index){
    variant=index
    spec=engines[index]
    let pair=waves.get(index)
    if(!pair){
      pair=[waveform(ctx,spec,false),waveform(ctx,spec,true)]
      waves.set(index,pair)
    }
    engine.node.setPeriodicWave(pair[0])
    inlet.node.setPeriodicWave(pair[1])
    reset()
  }
  function reset(){
    armed=false
    previousLoad=pressure=0
    previousGear=-1
    shift=false
    last=0
    nextBurst=0
  }
  function burst(now,amp,lifting){
    const t=now+(lifting ? .024 : 0)
    thud.pitch.setValueAtTime(lifting?195:123,t)
    thud.pitch.exponentialRampToValueAtTime(47,t+.071)
    envelope(thud.volume,t,.132*amp,.039,.004)
    crack.pitch.setValueAtTime(lifting?3100:1470,t)
    crack.pitch.exponentialRampToValueAtTime(260,t+.065)
    envelope(crack.volume,t,.34*amp,.029,.002)
    if(lifting&&amp>.66)envelope(crack.volume,t+.106,.13*amp,.033,.004)
  }
  function play(p,t){
    const index=engines[p.variant]?p.variant:0
    if(variant!==index)select(index)
    const setup=profiles[index]
    const rpm=Math.max(500,Math.min(11200,p.rpm||setup.idle))
    const cycle=rpm/120,rev=unit((rpm-setup.idle)/(setup.redline-setup.idle))
    const load=unit(p.boost??p.throttle??(p.v>7 ? .44 : 0))*(1-unit(p.brake))
    const hot=p.adrenaline===true
    const gearChange=previousGear>0&&p.gear>previousGear
    const cut=p.shift>0||gearChange
    // Hysteresis follows sustained throttle changes at both 30 and 120 Hz.
    if(load>.54)armed=true
    const lifting=armed&&load<.31&&rev>.33
    if(load<.31)armed=false
    const inGear=gearChange||(cut&&!shift)
    const dt=Math.max(.001,Math.min(.11,t-last))
    const spool=unit(p.dynamics?.turbo??load)
    pressure+=(spool-pressure)*(1-Math.exp(-dt*7))
    if(t>=nextBurst&&!p.airborne&&(inGear&&Math.max(previousLoad,load)>.38||lifting)){
      const air=spec.blow*Math.max(pressure,previousLoad)*(.25+.75*rev)
      if(air>.09){
        wastegate.pitch.setValueAtTime(1800+air*2950,t)
        wastegate.pitch.exponentialRampToValueAtTime(495,t+.19)
        envelope(wastegate.volume,t,.31*air,.088+.05*air,.009)
        if(lifting)envelope(wastegate.volume,t+.083,.14*air,.095,.006)
      }
      burst(t,spec.flare*(.29+.57*rev)*(hot?1.19:1),lifting)
      nextBurst=t+(hot ? .083 : .16)
    }
    shift=cut
    previousLoad=load
    previousGear=p.gear
    last=t
    // A shifting engine still turns. Its exhaust loses energy while the
    // clutch unloads, then the new gear pulls the pitch down naturally.
    const limit=rpm>=setup.redline*.996&&load>.65&&Math.sin(t*84)<-.08
    const drive=cut ? .15 : limit ? .32 : 1
    const torque=(.66+.34*unit((p.dynamics?.torque??setup.torque)/setup.torque))*load
    const power=drive*(.44*load+.56*torque)
    const idle=(1-rev)**4
    const boost=unit(p.nitro)
    const gain=spec.volume*(hot?1.09:1)
    follow(engine.pitch,cycle,t,.014,.025)
    follow(inlet.pitch,cycle,t,.019,.028)
    follow(rattle.pitch,4.7+1.3*rev,t,.072,.15)
    follow(rattle.volume,3+idle*24+power*4,t,.075,.22)
    follow(flutter.volume,62+idle*128+48*power,t,.043,.9)
    follow(muffler.frequency,340+spec.cutoff*(.17+.18*rev+power*(.35+.47*rev)),t,.048,4)
    follow(throat.frequency,spec.throat*(.78+.29*rev+.34*power),t,.034,3)
    follow(engine.volume,gain*(.28+.18*rev+power*(.41+.34*rev)+boost*.14),t,cut ? .009 : .026,.001)
    follow(inlet.volume,gain*(.035+.13*rev+power*(.22+.46*rev)),t,.025,.001)
    follow(hissLoad.pitch,560+rev*1840+power*520,t,.048,5)
    follow(hissLoad.volume,.028+rev*.047+power*(.115+.084*rev),t,.038,.002)
    follow(whine.pitch,spec.whine?cycle*24:550+pressure*rev*2170,t,spec.whine ? .035 : .114,2)
    follow(whine.volume,spec.whine*power*(.003+.021*rev)+spec.blow*pressure*rev*.013,t,.067,.0002)
  }
  return {engine,inlet,play,reset}
}

export const voiceFor=i=>engines[i]?.voice||engines[0].voice
