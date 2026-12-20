import {profiles} from './physics/profiles.js'
import {engineVoiceCatalog} from './engine-voice-catalog.js'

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
// Values are indexed by model name so a change of chassis family or
// final drive never quietly replaces a car's exhaust. Pulse spacing is
// in firing intervals, including uneven headers and grouped ignitions.
function voice(name,label,bank,delay,pipe,throat,cutoff,volume,blow,whine,flare,spacing,ratio){
  return {name,voice:label,bank,delay,pipe,throat,cutoff,volume,blow,whine,flare,spacing,ratio}
}
const signatures=[
  voice('Solstice','Spider V10',[1,.74,.98,.69,.65,1,.59,.79,.49,.95],.031,.72,1840,4310,.31,0,.12,.58),
  voice('Mistral','Rally flat 4',[1,.59,.93,.34],.137,1.27,948,3010,.47,.94,0,1.23,[0,-.17,.03,-.21]),
  voice('Nocturne','Velvet V8',[1,.49,.87,.79,.32,.88,.48,.65],.176,2.46,473,1330,.47,0,.19,.52),
  voice('Xiphos','Sprint V12',[1,.86,.51,.92,.76,.62,.94,.85,.39,1,.81,.39],.022,.76,1710,4060,.32,0,.28,1.06),
  voice('Sable','Low V6',[1,.54,.91,.85,.48,.92],.136,1.98,555,1380,.43,.36,.15,.4),
  voice('Koi','Club I4',[1,.82,.41,.88],.039,1.2,1160,3375,.41,.67,0,1.17),
  voice('Caldera','Truck V8',[1,.12,.96,.58,.17,1,.27,.25],.16,2.22,390,1450,.54,0,.43,.89,[0,0,.064,0,-.08,0,0,0],16),
  voice('Alcyon','Flat six',[1,.68,.67,.93,.57,.53],.069,1.31,979,2560,.37,.31,.25,.71,[0,.09,0,0,.07,0],33),
  voice('Cassette','Turbo I5',[1,.47,.88,.76,.57],.088,1.16,1080,2410,.43,1,0,.82),
  voice('Seraph','Long V10',[1,.23,1,.32,.92,.31,.87,.44,.91,.48],.119,1.2,1280,3250,.34,0,.34,1.21),
  voice('Vela','Roadster V6',[1,.88,.44,1,.71,.52],.065,.81,1640,3950,.35,0,0,.72),
  voice('Kestrel','Snow I5',[1,.64,.98,.38,.72],.129,1.59,688,2320,.43,.96,0,1.42,[0,.03,.01,-.06,0]),
  voice('Carmine','Flat-plane V8',[1,.63,.94,.63,.88,.67,.94,.53],.032,1.13,1120,3060,.37,0,.19,1.19),
  voice('Parallax','Hill V12',[1,.47,.92,.77,.41,1,.78,.4,.94,.89,.31,.83],.093,.62,1920,4920,.3,0,.47,1.27,undefined,37),
  voice('Mist','Silk I6',[1,.86,.76,.98,.79,.63],.021,2.07,449,1180,.41,.32,0,.18),
  voice('Tsubaki','Single I6',[1,.65,.35,.93,.5,.61],.136,1.19,935,2790,.4,1.29,0,1.26),
  voice('Dune','Baja V8',[1,.26,.81,.49,.23,.95,.46,.31],.201,1.61,573,2220,.49,.41,0,1.15,[0,-.11,.02,.08,0,-.09,.02,.06]),
  voice('Nacre','Touring V6',[1,.27,.87,.76,.41,.94],.071,1.4,829,2070,.43,.68,.11,.73),
  voice('Prism','Turbo four',[1,.38,.95,.77],.102,.875,1340,3800,.39,1.16,0,1.08,[0,.075,-.015,.08]),
  voice('Requiem','Choir V10',[1,.81,.35,.7,.55,.88,.69,.29,.86,.45],.086,1.61,1210,3710,.38,0,.24,.98,[0,.1,0,.1,0,.1,0,.1,0,.1]),
  voice('Sundial','Oval V8',[1,.16,.9,.71,.12,1,.23,.18],.071,1.01,923,3090,.45,0,0,1.48),
  voice('Skyfin','Boost I6',[1,.58,.8,.41,.9,.44],.044,.91,1250,3480,.39,1.32,.16,1.32,undefined,38),
  voice('Nightclaw','Blower V8',[1,.33,.98,.65,.32,.81,.19,.43],.096,1.67,660,2580,.46,0,1.46,1.24,undefined,32),
  voice('ZXC mobile','Race V8',[1,.3,.81,.24,1,.19,.91,.53],.16,3.95,545,3980,.69,0,.12,1.17,[.04,-.11,.07,-.04,.02,-.05,.08,-.09]),
  voice('Emberjack','Open V8',[1,.11,.98,.59,.18,1,.18,.13],.237,2.32,453,2640,.55,0,.06,1.48,[0,-.08,.08,-.14,.11,-.06,.08,-.19]),
  // Stock fleet straight-six: evenly spaced crank pulses, a quiet
  // collector at cruise and no turbo release or supercharger harmonic.
  voice('RAMANCHIK','Fleet straight-six',[1,.84,.91,.95,.83,.88],.048,1.77,850,1710,.28,0,0,.23)
]
for(const setup of profiles.slice(engines.length)){
  engines.push(signatures.find(spec=>spec.name===setup.name)??engines[0])
}
const cars=engines.length
engines.push(
  voice('Volt','Bike four',[1,.64,.87,.49],.059,.67,2080,4920,.31,0,.29,.79,[0,.43,.04,-.48],18),
  voice('Halcyon','Turboshaft',[1,.73,.96,.67],.044,.52,540,1810,.52,0,.43,0),
  voice('Comet','Aerobatic six',[1,.89,.61,.94,.71,.49],.096,1.59,845,2290,.48,0,.08,0)
)
const testSetup=[null,{idle:1500,redline:14400,torque:110},{idle:2800,redline:5200},{idle:1050,redline:6400}]
const unit=n=>Math.min(1,Math.max(0,n||0))
const tau=Math.PI*2
// A malformed or absent design falls back to the original synthesis. Test rides
// have no road-car entry, even if a future showroom car reuses their names.
const characters=profiles.map(({name})=>{
  const row=engineVoiceCatalog[name]
  if(!Array.isArray(row)||row.length!==6)return null
  const values=[]
  for(const v of row){
    if(!Number.isFinite(v))return null
    values.push(Math.max(.65,Math.min(1.3,v)))
  }
  const [body,intake,edge,air,transients,cruise]=values
  return {body,intake,edge,air,transients,cruise}
})

function waveform(ctx,spec,intake,character){
  const n=spec.bank.length
  const real=new Float32Array(181),imag=new Float32Array(181)
  // Bore and runner length affect harmonic balance and reflection phase,
  // not pitch. Both paths remain locked to the two-turn crank cycle.
  const body=character?.body??1,runner=character?.intake??1,edge=character?.edge??1
  const width=intake ? .155/runner : .31*spec.pipe*body
  const travel=(intake?1.45*runner:2.1*body)*spec.pipe
  const reflection=.46*(intake?runner:body)
  // Form the Fourier series once. Web Audio builds its band-limited
  // wavetable from these coefficients and selects the mip level at runtime.
  for(let k=1;k<real.length;k++){
    const order=k/n
    const pulse=1/(1+(width*order)**2)
    const ring=(intake ? .14+.9*order/(order+1.12):.92+.19*Math.cos(k*.47))
    let x=0,y=0
    for(let i=0;i<n;i++){
      const level=spec.bank[i]
      const offset=spec.delay*(1-level)+.009*Math.sin((i+1)*3.81)
      const phase=tau*order*(i+(spec.spacing?.[i]??0)+(intake?-.26-offset*.57:offset))
      const weight=intake?1.09-level*.57:level
      x+=weight*Math.cos(phase)
      y+=weight*Math.sin(phase)
    }
    const a=ring*pulse*(1+(edge-1)*order/(2+order))/n
    // A pressure pulse and its delayed reflection of opposite polarity.
    const d=order*travel
    const u=1-reflection*Math.cos(d),v=reflection*Math.sin(d)
    real[k]=a*(x*u-y*v)
    imag[k]=a*(x*v+y*u)
  }
  return ctx.createPeriodicWave(real,imag)
}

export function makePowertrain(ctx,bus,{tone,filter,hiss,follow,envelope}){
  // PeriodicWave retains browser-side antialiased tables. Keep the last
  // few pairs, even after a lap through the whole garage on a phone.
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
  const oneShots=[thud,crack,wastegate]
  let hasBurst=false
  let spec,character,variant=-1,armed=false,previousLoad=0,previousGear=-1,shift=false,pressure=0,last=0,nextBurst=0
  function select(index,t){
    variant=index
    spec=engines[index]
    character=characters[index]
    let pair=waves.get(index)
    if(!pair){
      pair=[waveform(ctx,spec,false,character),waveform(ctx,spec,true,character)]
      if(waves.size>=5)waves.delete(waves.keys().next().value)
      waves.set(index,pair)
    }
    engine.node.setPeriodicWave(pair[0])
    inlet.node.setPeriodicWave(pair[1])
    reset(t)
  }
  function stopTransient(param,t){
    if(typeof param.cancelAndHoldAtTime==='function')param.cancelAndHoldAtTime(t)
    else param.cancelScheduledValues(t)
  }
  function reset(t=ctx.currentTime){
    // Lifts can queue a second hit after the driver has already changed car
    // or closed the garage. Cancel only this motor's one-shots; let an
    // already-audible tail fade over a few milliseconds instead of clicking.
    if(hasBurst){
      for(const {pitch,volume} of oneShots){
        stopTransient(pitch,t)
        stopTransient(volume,t)
        volume.setTargetAtTime(0,t,.005)
      }
      hasBurst=false
    }
    armed=false
    previousLoad=pressure=0
    previousGear=-1
    shift=false
    last=0
    nextBurst=0
  }
  function burst(now,amp,lifting){
    const t=now+(lifting ? .024 : 0)
    const snap=character?.transients??1
    // A tighter collector gives a shorter, brighter tick, not a louder bang.
    thud.pitch.setValueAtTime((lifting?195:123)*(.6+.4*snap),t)
    thud.pitch.exponentialRampToValueAtTime(47,t+.071/snap)
    envelope(thud.volume,t,.132*amp,.039/snap,.004)
    crack.pitch.setValueAtTime((lifting?3100:1470)*(.65+.35*snap),t)
    crack.pitch.exponentialRampToValueAtTime(260,t+.065/snap)
    envelope(crack.volume,t,.34*amp,.029/snap,.002)
    if(lifting&&amp>.66)envelope(crack.volume,t+.106,.13*amp,.033,.004)
  }
  function play(p,t){
    const test=testSetup[p.prototype]?p.prototype:0
    const index=test?cars+test-1:profiles[p.variant]?p.variant:0
    if(variant!==index)select(index,t)
    const setup=test?testSetup[test]:profiles[index]
    const rpm=Math.max(500,Math.min(test===1?14500:11200,p.rpm||setup.idle))
    const cycle=rpm/120,rev=unit((rpm-setup.idle)/(setup.redline-setup.idle))
    const load=unit(p.boost??p.throttle??(p.v>7 ? .44 : 0))*(1-unit(p.brake))
    if(test>1){
      // A rotor beats at the blade-pass rate. Drive the induction layer
      // separately to hear the turbine at hover and the prop under load.
      const heli=test===2,collective=Math.max(load,unit(p.handbrake),unit(p.brake)*.57)
      const blade=heli?4.65+.95*rev:cycle*.76
      const bank=unit(Math.abs(p.bank))
      const pull=.34+.59*collective+.07*bank
      follow(engine.pitch,blade,t,.078,.005)
      follow(inlet.pitch,heli?cycle*1.72:cycle*.49,t,.061,.022)
      follow(rattle.pitch,heli?blade*4:blade*3,t,.064,.11)
      follow(rattle.volume,heli?36:14,t,.078,.24)
      follow(flutter.volume,heli?82:40,t,.046,.8)
      follow(muffler.frequency,spec.cutoff*(.58+.42*pull),t,.055,4)
      follow(throat.frequency,spec.throat*(.78+rev*.45),t,.048,2)
      follow(engine.volume,spec.volume*(.49+.46*pull),t,.062,.001)
      follow(inlet.volume,spec.volume*(.21+.46*pull),t,.057,.001)
      follow(whine.pitch,heli?812+rev*830:420+rev*865,t,.088,1)
      follow(whine.volume,(heli?.019:.005)*(.65+.4*pull),t,.06,.0002)
      follow(hissLoad.pitch,heli?807+rev*440:1230+rev*901,t,.079,4)
      follow(hissLoad.volume,.094+pull*.173,t,.055,.001)
      last=t
      return
    }
    const hot=p.adrenaline===true&&!test
    const gearChange=previousGear>0&&p.gear>previousGear
    const cut=p.shift>0||gearChange
    // Hysteresis follows sustained throttle changes at both 30 and 120 Hz.
    if(load>.54)armed=true
    const lifting=armed&&load<.31&&rev>.33
    if(load<.31)armed=false
    const inGear=gearChange||(cut&&!shift)
    const dt=Math.max(.001,Math.min(.11,t-last))
    const spool=spec.blow?unit(Math.max(load*.55,p.dynamics?.turbo??load)):0
    pressure+=(spool-pressure)*(1-Math.exp(-dt*7))
    if(t>=nextBurst&&!p.airborne&&(inGear&&Math.max(previousLoad,load)>.38||lifting)){
      const air=spec.blow*Math.max(pressure,previousLoad)*(.25+.75*rev)
      if(air>.09){
        const release=character?.transients??1
        const breath=character?Math.min(1,character.air):1
        // Cap the sharp upper sweep on road cars, independent of boost level.
        wastegate.pitch.setValueAtTime(character?Math.min(4400,(1800+air*2950)*(.88+.12*breath)):1800+air*2950,t)
        wastegate.pitch.exponentialRampToValueAtTime(495,t+.19/release)
        envelope(wastegate.volume,t,.31*air*breath,(.088+.05*air)/release,.009)
        if(lifting)envelope(wastegate.volume,t+.083,.14*air*breath,.095/release,.006)
      }
      hasBurst=true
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
    // The intake runner fills more slowly than the direct exhaust. Blend the
    // two phase-distinct paths as the pedal opens and dump runner pressure on
    // a shift. AudioParam time constants run on the audio clock: no per-frame
    // waves, retriggers or additional automation while cruising or idling.
    const valve=character?power*power*(2-power):power
    const light=character?(1-power)*(1-power):0
    const shade=character?1-light*(.34+.42*(1-character.cruise)):1
    const cutoff=(340+spec.cutoff*(.17+.18*rev+power*(.35+.47*rev)))*shade
    const inletLevel=.035+.13*rev+valve*(.22+.46*rev)
    const breath=character?Math.min(1.05,character.air)*(.78+.18*power)*shade:1
    const whineLevel=spec.whine*power*(.003+.021*rev)+spec.blow*pressure*rev*.013
    follow(engine.pitch,cycle,t,.014,.025)
    follow(inlet.pitch,cycle,t,.019,.028)
    follow(rattle.pitch,3.8+1.1/spec.pipe+1.3*rev,t,.072,.15)
    follow(rattle.volume,3+idle*(9+spec.delay*180)+power*4,t,.075,.22)
    follow(flutter.volume,62+idle*128+48*power,t,.043,.9)
    follow(muffler.frequency,character?Math.min(4900,cutoff):cutoff,t,.048,4)
    follow(throat.frequency,spec.throat*(.78+.29*rev+.34*valve)*(character?.intake??1),t,.034,3)
    follow(engine.volume,gain*(.28+.18*rev+power*(.41+.34*rev)+boost*.14),t,cut ? .009 : .026,.001)
    follow(inlet.volume,gain*inletLevel*shade,t,character?(cut?.012:.073*character.body/character.intake):.025,.001)
    follow(hissLoad.pitch,(560+rev*1840+valve*520)*shade,t,.048,5)
    follow(hissLoad.volume,(.028+rev*.047+valve*(.115+.084*rev))*breath,t,.038,.002)
    follow(whine.pitch,spec.whine?cycle*(spec.ratio||24):550+pressure*rev*2170,t,spec.whine ? .035 : .114,2)
    follow(whine.volume,character?Math.min(.030,whineLevel)*(.77+.17*power)*shade:whineLevel,t,.067,.0002)
  }
  return {engine,inlet,play,reset}
}

export const voiceFor=i=>engines[i]?.voice||engines[0].voice
