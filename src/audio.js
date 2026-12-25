import {tyreContactFX} from './tyre-contact-fx.js'
import {burnoutScrub} from './physics/burnout.js'
import {makeLandingSound} from './landing-sound.js'
import {makeThunder} from './thunder.js'
import {makePowertrain} from './powertrain-sound.js'
import {trailTyre} from './city/trail-sound.js'
import {nightCircuitStepLength,nightCircuitLoopSteps,playNightCircuit} from './night-circuit-score.js'

// A fixed-size Web Audio graph. The score is sequenced on the audio clock,
// so graphics changes and race restarts don't allocate voices or loop timers.
// Resonant body, decay, impact noise, noise decay, overtone ratio.
const materials={
  tin:[540,.122,1806,.055,2.42],wood:[196,.044,683,.079,1.66],
  stone:[124,.062,1200,.103,3.54],glass:[1738,.084,6470,.109,1.55]
}
const stepLength = { classic: 60 / 100 / 4, afterglow: 60 / 126 / 4, ...nightCircuitStepLength }
const hz = note => 440 * 2 ** ((note - 69) / 12)

// Bass, four sustained voices, and the lead's syncopated sixteenth-note entries.
const score = [
  [33, [52, 56, 61, 71], [[0, 76], [6, 73], [10, 71], [14, 68]]],
  [35, [54, 59, 63, 73], [[2, 66], [8, 71], [11, 73]]],
  [37, [52, 56, 63, 71], [[0, 68], [7, 71], [10, 73]]],
  [28, [52, 59, 64, 66], [[4, 76], [6, 78], [11, 76]]],
  [33, [52, 57, 61, 68], [[0, 73], [6, 71], [9, 68], [14, 64]]],
  [32, [54, 56, 59, 63], [[2, 66], [6, 68], [12, 71]]],
  [30, [52, 57, 61, 68], [[0, 73], [8, 76], [11, 78]]],
  [35, [54, 59, 64, 73], [[0, 71], [6, 68], [10, 66], [14, 71]]]
]

function envelope(param, t, peak, decay, attack = 0.008) {
  param.setTargetAtTime(peak, t, attack / 3)
  param.setTargetAtTime(0, t + attack, decay)
}

// A constant throttle, empty nitro tank, or steady water level needs one
// automation event, even when the game continues to sample at 120 Hz.
const targets = new WeakMap()
function follow(param, value, t, decay, tolerance = .0001) {
  const previous = targets.get(param)
  if (previous === value || (value !== 0 && previous !== undefined && Math.abs(previous - value) <= tolerance)) return
  targets.set(param, value)
  param.setTargetAtTime(value, t, decay)
}

function quiet(param,t){
  targets.delete(param)
  param.cancelScheduledValues(t)
  param.setValueAtTime(0,t)
}

// Preserve the original gain through 100%. The upper half of the dial
// adds headroom for quiet streams and the original synth instruments.
export function musicLevel(percent,stream=false){
  const level=Math.min(2,Math.max(0,percent/100))
  return level*(stream?.32:.85)+Math.max(0,level-1)**2*(stream?.84:1.04)
}

// One memoryless soft knee at the speaker bus keeps simultaneous peaks
// from clipping. Scale before WaveShaper so samples above unity survive.
// The dry recording tap still excludes live internet radio.
function speakerBus(ctx,seat){
  // All output, including decoded live radio, passes this last gain.
  const speaker=ctx.createGain()
  speaker.gain.value=1
  speaker.connect(ctx.destination)
  let out=speaker
  if(seat){
    if(ctx.createStereoPanner){
      out=ctx.createStereoPanner()
      out.pan.value=seat*.6
      out.connect(speaker)
    }
    const balance=ctx.createGain()
    balance.gain.value=.7
    balance.connect(out)
    out=balance
  }
  if(!ctx.createWaveShaper)return {output:out,speaker}
  const master=ctx.createGain(),soft=ctx.createWaveShaper()
  master.gain.value=.25
  const curve=new Float32Array(4097)
  for(let i=0;i<curve.length;i++){
    const x=(i-2048)/512,v=Math.abs(x)
    curve[i]=v<=.66?x:Math.sign(x)*(.66+.326*Math.tanh((v-.66)/.326))
  }
  soft.curve=curve
  master.connect(soft)
  soft.connect(out)
  return {output:master,speaker}
}

function buildGraph(ctx, track, seat=0) {
  function gain(out, volume = 0) {
    const node = ctx.createGain()
    node.gain.value = volume
    node.connect(out)
    return node
  }
  function filter(out, type, hz, q = 0.7) {
    const node = ctx.createBiquadFilter()
    node.type = type
    node.frequency.value = hz
    node.Q.value = q
    node.connect(out)
    return node
  }
  function tone(out, wave = 'sine', volume = 0) {
    const node = ctx.createOscillator()
    if (typeof wave === 'string') node.type = wave
    else node.setPeriodicWave(wave)
    const level = gain(out, volume)
    node.connect(level)
    node.start()
    return { node, pitch: node.frequency, volume: level.gain, detune: node.detune }
  }
  function timbre(harmonics) {
    return ctx.createPeriodicWave(new Float32Array(harmonics.length), Float32Array.from(harmonics))
  }
  // The mix loses high frequencies as the car descends. Reuse this filter
  // across dives, including rapid transitions at the water line.
  const {output,speaker}=speakerBus(ctx,seat)
  const water = filter(output, 'lowpass', 18000, 0.52)
  const master = gain(water, 0.68)
  // The original mix goes straight to the speakers at its original level.
  // Afterglow and the engine both follow the water filter.
  const dry = gain(output, track === 'classic' ? .75 : 0)
  const wet = gain(master, track === 'classic' ? 0 : 1)
  const radio = gain(wet)
  radio.connect(dry)
  const effects = gain(master)
  const motor = gain(effects)
  const engineGate = gain(effects)
  const boostGate = gain(effects)
  const buses={engine:gain(engineGate,1),tyres:gain(motor,1),wind:gain(motor,1),boost:gain(boostGate,1),
    impacts:gain(effects,1),signals:gain(effects,1),horn:gain(effects,1)}
  const noise = ctx.createBufferSource()
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const samples = buffer.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  noise.buffer = buffer
  noise.loop = true
  noise.start()
  function hiss(out, type, hz, q) {
    const level = gain(out)
    const band = filter(level, type, hz, q)
    noise.connect(band)
    return { volume: level.gain, pitch: band.frequency }
  }

  const motorSound=makePowertrain(ctx,buses.engine,{tone,filter,hiss,follow,envelope})
  const wind = hiss(buses.wind, 'lowpass', 480)
  const tyres = hiss(buses.tyres, 'bandpass', 1800, 1.4)
  const jet = hiss(buses.boost, 'bandpass', 1100, 0.64)
  const spool = tone(buses.boost, timbre([0, 1, .14, .11, .13]))
  const ignite = tone(buses.boost, 'triangle')
  const landing = hiss(buses.impacts, 'lowpass', 380, 0.75)
  const splash = hiss(buses.wind, 'bandpass', 900, 0.65)
  const swish = hiss(buses.signals, 'bandpass', 750, 0.8)
  const bell = tone(buses.signals)
  const crash = tone(buses.impacts, timbre([0,1,.28,.16,.07,.075]))
  const crunch = hiss(buses.impacts, 'lowpass', 2000)
  const clack = hiss(buses.impacts, 'bandpass', 540, 1.65)
  const bodyHit = tone(buses.impacts,'triangle')
  const tink = tone(buses.impacts)

  const driving={thunder:makeThunder(ctx,buffer,buses.wind),output,speaker,radio,effects,buses,motor,engineGate,boostGate,
    motorSound,engine:motorSound.engine,wind,tyres,swish,bell,crash,crunch,clack,bodyHit,tink,
    jet,spool,ignite,landing,touchdown:makeLandingSound(ctx,buses.impacts,landing,envelope),water,splash}
  // The main player still owns the station and score. Split views only
  // synthesize vehicle and environment sounds in one temporary context.
  if(seat)return driving
  // Spread the sustained voices and echo the plucked melody to the far side.
  function pan(position) {
    if (!ctx.createStereoPanner) return radio
    const node = ctx.createStereoPanner()
    node.pan.value = position
    node.connect(radio)
    return node
  }
  const velvet = timbre([0, 1, .52, .33, .28, .17, .15, .12, .09, .04, .03])
  const pads = [-0.62, 0.47, -0.32, 0.72].map((p, i) => {
    const voice = tone(filter(pan(p), 'lowpass', 1340), velvet)
    voice.detune.value = [4, -5, 6, -7][i]
    return voice
  })
  const bass = tone(radio, timbre([0, 1, .76, .33, .17, .08, .06, .04]))
  const pluck = gain(pan(-0.2), 1)
  const echo = ctx.createDelay()
  echo.delayTime.value = stepLength[track] * 3
  pluck.connect(echo)
  const tape = filter(gain(pan(0.55), 0.48), 'lowpass', 2200)
  echo.connect(tape)
  tape.connect(gain(echo, 0.38))
  const lead = tone(pluck, timbre([0, 1, .48, .1, .14, .03, .04]))
  const shimmer = tone(pluck, timbre([0, 1, .12, .25, .02]))
  const chime = tone(pluck, timbre([0,1,.028,.23,.09,.38,.01,.05,.1]))
  const kick = tone(radio, timbre([0, 1, .35, .29, .15]))
  const classicKick = tone(radio)
  const snare = hiss(radio, 'bandpass', 1550, 0.65)
  const hat = hiss(radio, 'highpass', 7600)
  const musicVoices = [...pads, bass, lead, kick, classicKick, snare, hat, shimmer, chime]
  return {...driving,dry,wet,echo,classicKick,musicVoices,
    pads,bass,lead,kick,snare,hat,shimmer,chime}
}

function playClassic(g, step, t, flow) {
  const section = Math.floor(step / 16)
  const [root, chord, tune] = score[section % score.length]
  const i = step % 16
  if (!i) {
    g.pads.forEach((v, j) => {
      v.pitch.setValueAtTime(hz(chord[j]), t)
      v.volume.setTargetAtTime(0.061, t, 0.13)
      v.volume.setTargetAtTime(0, t + 14 * stepLength.classic, 0.07)
    })
  }
  if (i % 4 === 0) {
    g.classicKick.pitch.setValueAtTime(171, t)
    g.classicKick.pitch.exponentialRampToValueAtTime(48, t + 0.083)
    envelope(g.classicKick.volume, t, 0.30, 0.085, 0.003)
  }
  if (i % 8 === 4) {
    envelope(g.snare.volume, t, 0.18, 0.072, 0.004)
  }
  if (i % 2 === 0 || flow > 0.64) {
    envelope(g.hat.volume, t, i % 4 === 2 ? 0.055 : 0.018, i % 8 === 6 ? 0.055 : 0.019, 0.002)
  }
  if (i % 4 === 2 || i === 0 || i === 13) {
    g.bass.pitch.setValueAtTime(hz(root + (i === 13 ? 12 : 0)), t)
    envelope(g.bass.volume, t, i === 0 ? 0.115 : 0.18, 0.13)
  }
  playLead(g, section, tune, i, t, flow, 0)
}

function playAfterglow(g, step, t, flow, nitro, submerged, magic) {
  const section = Math.floor(step / 16)
  const [root, chord, tune] = score[section % score.length]
  const i = step % 16
  if(magic>.025 && (i===0||i===7||i===12)){
    const note=i===0?root+12:chord[i===7?2:1]+12
    g.chime.pitch.setValueAtTime(hz(note)*1.002,t)
    envelope(g.chime.volume,t,(i===0?.146:.076)*magic,.53,.012)
  }
  if (!i) {
    g.pads.forEach((v, j) => v.pitch.setValueAtTime(hz(chord[j]), t))
  }
  if (i % 4 === 0) {
    // Let each kick punch through the sustained chord.
    for (const v of g.pads) {
      v.volume.setTargetAtTime(.017, t, .012)
      v.volume.setTargetAtTime(.062, t + .095, .065)
    }
    g.kick.pitch.setValueAtTime(171, t)
    g.kick.pitch.exponentialRampToValueAtTime(52, t + 0.055)
    envelope(g.kick.volume, t, .4-.14*magic, 0.086, 0.003)
  }
  if (i % 8 === 4 || (i === 15 && section % 4 === 3)) {
    envelope(g.snare.volume, t, i === 15 ? .13 : .21, 0.060, 0.004)
    envelope(g.snare.volume, t + .018, .12, .043, .003)
  }
  if (i % 2 === 0 || flow + nitro > 0.5 || i === 15) {
    envelope(g.hat.volume, t, i % 4 === 2 ? 0.062 : 0.023, i % 8 === 6 ? 0.058 : 0.020, 0.002)
  }
  if (i % 4 !== 0) {
    g.bass.pitch.setValueAtTime(hz(root + (i % 4 === 3 || i === 13 ? 12 : 0)), t)
    envelope(g.bass.volume, t, i % 4 === 2 ? .22 : .15, .076, .006)
  }
  if (i % 2 || nitro > .5) {
    const accent = chord[(Math.floor(i / 2) + section) % 4]
    // A lower, more resonant answering phrase under water.
    g.shimmer.pitch.setValueAtTime(hz(accent + (submerged > .5 ? 0 : 12)), t)
    envelope(g.shimmer.volume, t, .025 + .024 * flow + .042 * nitro + .05 * submerged, .1, .009)
  }
  playLead(g, section, tune, i, t, flow, magic)
}

function playLead(g, section, tune, i, t, flow, magic) {
  for (const [pos, note] of tune) {
    if (pos !== i) continue
    const variation = section >= score.length && i >= 8
    g.lead.pitch.setValueAtTime(hz(note - (variation ? 12 : 0)), t)
    envelope(g.lead.volume, t, 0.085 + 0.028 * flow-.05*magic, 0.20, 0.018)
  }
}

export class Radio {
  track = 'classic'
  music = true
  sfx = true
  driving = false
  menuMusic = false
  step = 0
  next = 0
  updateAt = 0
  burning = false
  landings = 0
  underwater = false
  tread = {pitch:0,volume:0}
  pageOutput=true
  pageEffects=true
  transient=new Set()
  // Safari can return a context to running after an OS interruption without
  // a matching game resume() promise. A silent speaker still owns a live DSP graph.
  parkIfHidden=({currentTarget:ctx})=>{
    if(ctx===this.ctx&&!this.pageOutput&&ctx.state==='running')this.suspendContext(ctx)
  }

  static splitEffects(levels,enabled){
    const voices=[new Radio(),new Radio()]
    let ctx
    if(enabled)try{
      ctx=new (window.AudioContext||window.webkitAudioContext)()
      for(const [index,v] of voices.entries()){
        v.set(false,true)
        v.ctx=ctx
        v.g=buildGraph(ctx,'classic',index?1:-1)
        v.setMix(levels)
      }
      ctx.addEventListener?.('statechange',voices[0].parkIfHidden)
    }catch{
      ctx?.close().catch(()=>{})
      ctx=null
      for(const v of voices)v.g=v.ctx=null
    }
    return {voices,resume(){
      if(!ctx||globalThis.document?.hidden)return
      for(const voice of voices)voice.setPageSound(true,true,false)
      voices[0].resumeContext(ctx,true)
    },suspend(){
      if(!ctx)return
      for(const voice of voices)voice.setPageSound(false,false,false)
      voices[0].suspendContext(ctx)
    },close(){
      if(!ctx)return
      const closing=ctx
      ctx=null
      // Retire both seat graphs before closing their one shared context.
      // A late input, focus event or resume promise must not reach it.
      try{voices[0].detachGraph()}finally{
        try{voices[1].detachGraph()}finally{
          if(closing.state!=='closed')closing.close().catch(()=>{})
        }
      }
    }}
  }
  unlock(stream=false,gesture=false) {
    if (!this.pageOutput||(!stream && !this.music && !this.sfx)) return
    const Audio = window.AudioContext || window.webkitAudioContext
    if (!Audio) return
    try {
      if (!this.ctx) {
        this.ctx = new Audio()
        this.g = buildGraph(this.ctx, this.track)
        this.mix()
        this.ctx.addEventListener?.('statechange',this.parkIfHidden)
      }
      this.resumeContext(this.ctx,gesture)
    } catch {
      this.ctx?.close().catch(() => {})
      this.ctx = this.g = null
    }
  }

  resumeContext(ctx,gesture=false){
    if(!ctx||ctx.state==='closed'||ctx.state==='running'||!this.pageOutput)return
    const now=performance.now(),previous=this.resuming
    // Safari can leave a resume promise pending through an interruption.
    // Do not queue one request for every compatibility event in a tap.
    // A real gesture may still supersede an earlier automatic attempt.
    if(previous?.ctx===ctx&&(!gesture||previous.gesture&&now-previous.at<750))return
    const request=this.resuming={ctx,gesture,at:now}
    const settled=()=>{if(this.resuming===request)this.resuming=null}
    // A prior gesture may resolve after pagehide. It can never reopen the
    // output gain, and its context should not be left running in silence.
    ctx.resume().then(()=>{
      settled()
      if(this.ctx===ctx&&!this.pageOutput)this.suspendContext(ctx)
    },settled)
  }

  suspendContext(ctx){
    if(!ctx||ctx.state==='closed'||ctx.state==='suspended'||this.suspending===ctx)return
    this.suspending=ctx
    const settled=()=>{if(this.suspending===ctx)this.suspending=null}
    ctx.suspend().then(()=>{
      settled()
      if(this.ctx===ctx&&this.pageOutput)this.resumeContext(ctx)
    },settled)
  }

  setPageSound(output,effects,controlContext=true){
    const changed=this.pageOutput!==output,effectsChanged=this.pageEffects!==effects
    const stopEffects=effectsChanged&&!effects
    this.pageOutput=output
    this.pageEffects=effects
    if(changed&&!output)this.resuming=null
    const g=this.g
    if(g&&(changed||effectsChanged)){
      const t=this.ctx.currentTime
      if(!output&&changed){
        // Mute before WebKit can freeze the audio and JavaScript clocks.
        // An automation ramp immediately followed by suspend can strand
        // audible buffers mid-fade and play them against the new frame.
        quiet(g.speaker.gain,t)
        quiet(g.radio.gain,t)
        for(const v of g.musicVoices??[]){
          v.pitch.cancelScheduledValues(t)
          quiet(v.volume,t)
        }
        this.next=0
      }
      if(stopEffects){
        // Reset the three subordinate gates synchronously as well. A
        // resumed context must not briefly expose the last driving mix.
        for(const gate of [g.effects,g.motor,g.engineGate,g.boostGate])quiet(gate.gain,t)
        this.previewing=this.previewBoost=this.driving=this.audition=false
        this.updateAt=0
        g.motorSound.silence(t,quiet)
        for(const v of [g.wind,g.tyres,g.splash,g.landing,g.swish,g.bell,g.crash,g.crunch,g.clack,
          g.bodyHit,g.tink,g.jet,g.spool,g.ignite])quiet(v.volume,t)
        for(const stop of this.transient)stop()
        g.thunder.cancel()
        g.touchdown.stop()
      }
      if(output&&changed)g.speaker.gain.setTargetAtTime(1,t,.012)
      this.mix()
    }
    if(!output&&controlContext)this.suspendContext(this.ctx)
  }

  detachGraph(){
    const ctx=this.ctx
    try{this.setPageSound(false,false,false)}finally{
      ctx?.removeEventListener?.('statechange',this.parkIfHidden)
      this.ctx=this.g=this.resuming=this.suspending=null
      this.transient.clear()
      this.stopRecovery=null
    }
  }

  close(){
    const ctx=this.ctx
    try{this.detachGraph()}finally{
      if(ctx&&ctx.state!=='closed')ctx.close().catch(()=>{})
    }
  }

  oneShot(source,cleanup){
    const finish=()=>{
      if(!this.transient.delete(stop))return
      source.onended=null
      cleanup()
    }
    const stop=()=>{
      source.onended=null
      try{source.stop()}catch{}
      finish()
    }
    this.transient.add(stop)
    source.onended=finish
  }

  // Duplicate the two final game outputs only while encoding a replay.
  // No microphone, speaker-loopback permission or live capture is required.
  clipAudio(){
    if(!this.g||(!this.music&&!this.sfx)||!this.ctx?.createMediaStreamDestination)return null
    const {dry,water}=this.g
    const dest=this.ctx.createMediaStreamDestination()
    const close=()=>{
      try{water.disconnect(dest)}catch{}
      try{dry.disconnect(dest)}catch{}
      for(const track of dest.stream.getTracks())track.stop()
    }
    try{
      dry.connect(dest)
      water.connect(dest)
      return {track:dest.stream.getAudioTracks()[0],close}
    }catch{close();return null}
  }

  volumes={}
  setMix(volumes){
    if(volumes.signals===0)this.stopRecovery?.()
    this.volumes=volumes
    this.mix()
  }
  set(music, sfx) {
    if (this.music === music && this.sfx === sfx) return
    if (this.sfx && !sfx && this.g) {
      this.stopRecovery?.()
      this.releaseBoost(this.ctx.currentTime)
      this.g.motorSound.reset()
      this.g.touchdown.stop()
      quiet(this.g.landing.volume,this.ctx.currentTime)
    }
    this.music = music
    this.sfx = sfx
    this.mix()
  }

  releaseBoost(t) {
    const {ignite,jet,spool}=this.g
    const {volume}=ignite
    if(typeof volume.cancelAndHoldAtTime==='function')volume.cancelAndHoldAtTime(t)
    else volume.cancelScheduledValues(t)
    volume.setTargetAtTime(0,t,.024)
    follow(jet.volume,0,t,.042)
    follow(spool.volume,0,t,.052)
  }

  setMenuMusic(active){
    if(this.menuMusic===active)return
    this.menuMusic=active
    this.mix()
  }

  setTrack(track, restart=false) {
    if (!Object.hasOwn(stepLength,track)) track = 'classic'
    if (track === this.track && !restart) return
    this.track = track
    this.step = this.next = 0
    if (!this.g) return
    const t = this.ctx.currentTime
    const { musicVoices, echo, dry, wet } = this.g
    // Cancel old lookahead notes and the long pad releases before reusing
    // the same voices. Keep the motor and one-shot effects uninterrupted.
    for (const {pitch, volume} of musicVoices) {
      pitch.cancelScheduledValues(t)
      volume.cancelScheduledValues(t)
      volume.setTargetAtTime(0, t, .015)
    }
    dry.gain.setTargetAtTime(track === 'classic' ? .75 : 0, t, .025)
    wet.gain.setTargetAtTime(track === 'classic' ? 0 : 1, t, .025)
    echo.delayTime.setTargetAtTime(stepLength[track] * 3, t, .025)
    this.next = t + .09
  }

  mix() {
    if (!this.g) return
    const t = this.ctx.currentTime
    for(const [name,bus] of Object.entries(this.g.buses)){
      bus.gain.setTargetAtTime((this.volumes[name]??100)/100,t,.024)
    }
    this.g.radio.gain.setTargetAtTime(this.pageOutput&&this.music && (this.driving || this.audition || this.menuMusic) ? musicLevel(this.volumes.music??100) : 0, t, 0.06)
    this.g.effects.gain.setTargetAtTime(this.pageEffects&&this.sfx ? 1 : 0, t, 0.025)
    this.g.motor.gain.setTargetAtTime(this.driving ? 1 : 0, t, 0.06)
    this.g.boostGate.gain.setTargetAtTime(this.driving||this.previewBoost?1:0,t,.06)
    this.g.engineGate.gain.setTargetAtTime(this.driving || this.previewing ? 1 : 0, t, .026)
  }

  listen(active) {
    if(active && (!this.g || this.driving || !this.music))return
    if(!active && !this.audition)return
    this.audition=active
    this.setTrack(this.track,true)
    if(active)follow(this.g.water.frequency,18000,this.ctx.currentTime,.02,1)
    this.mix()
  }

  sequence(t,flow=0,nitro=0,water=0,magic=0,ahead=.32) {
    if(!this.pageOutput||!this.music || this.ctx.state!=='running')return
    if(this.next<t)this.next=t+.02
    const night=Object.hasOwn(nightCircuitStepLength,this.track)
    // Keep the new channels within the existing background lookahead. No
    // extra scheduler, unbounded event queue or work dependent on song age.
    const horizon=night?Math.min(2.4,Math.max(0,Number.isFinite(ahead)?ahead:0)):ahead
    const loop=night?nightCircuitLoopSteps:score.length*32
    while(this.next<t+horizon){
      if(this.track==='classic')playClassic(this.g,this.step,this.next,flow)
      else if(night)playNightCircuit(this.g,this.track,this.step,this.next,flow,nitro,envelope)
      else playAfterglow(this.g,this.step,this.next,flow,nitro,water,magic)
      this.step=(this.step+1)%loop
      this.next+=stepLength[this.track]
    }
  }

  preview(car) {
    if (!this.g || this.driving || !this.pageEffects) return
    const t=this.ctx.currentTime
    const previewBoost=car?.nitroDemo===true
    if(previewBoost!==!!this.previewBoost){
      this.previewBoost=previewBoost
      this.demoIgnited=false
      if(!previewBoost)this.releaseBoost(t)
      this.mix()
    }
    if (!!car!==!!this.previewing) {
      this.previewing=!!car
      this.g.motorSound.reset()
      this.mix()
      this.updateAt=0
      if(car) follow(this.g.water.frequency,18000,t,.02,1)
    }
    if (!car || !this.sfx || this.ctx.state!=='running' || t<this.updateAt) return
    this.updateAt=t+.014
    this.g.motorSound.play(car,t)
    if(previewBoost){
      const {ignite,jet,spool}=this.g
      const power=car.nitro
      if(!this.demoIgnited&&power>.2){
        this.demoIgnited=true
        ignite.pitch.setValueAtTime(94,t)
        ignite.pitch.exponentialRampToValueAtTime(154,t+.085)
        envelope(ignite.volume,t,.098,.073,.024)
      }
      follow(jet.pitch,655,t,.085,1)
      follow(jet.volume,.14*power,t,.068)
      follow(spool.pitch,224+126*power,t,.16,.15)
      follow(spool.volume,.035*power,t,.062)
    }
  }

  tick(dt, player, flow = 0, driving, submerged = 0, magic = 0, rain = 0, forecast = null) {
    if (!this.g || !this.pageEffects) return
    if (this.driving !== driving) {
      this.driving = driving
      // The physics value is still high at the instant a drive is paused.
      // Let that release rearm the cue instead of firing it again on resume.
      if(!driving){
        this.g.touchdown.stop()
        quiet(this.g.landing.volume,this.ctx.currentTime)
        this.burning=(player.nitro||0)>=.07
        this.releaseBoost(this.ctx.currentTime)
      }else if((player.nitro||0)<.07)this.burning=false
      this.g.motorSound.reset()
      this.landings = player.landings || 0
      this.contactQuietUntil=-Infinity
      if(driving){
        // A restored pose isn't a new kerb hit or a dive. A pause carries
        // no depth sample, so leave the hysteresis alone until resuming.
        this.roadPulse=player.roadPulse
        if(submerged>.38||submerged<.15)this.underwater=submerged>.38
      }
      this.mix()
    }
    if (!driving || this.ctx.state !== 'running') return
    const t = this.ctx.currentTime
    const nitro = player.nitro || 0
    const rush = player.adrenaline===true
    const water = Math.min(1, Math.max(0, submerged))
    this.sequence(t,flow,nitro,water,magic)
    // Muted physics still crosses edges between audio samples. Consume them
    // without touching the graph so unmuting can't replay an old impact.
    if (t < this.updateAt) {
      if (this.sfx) return
    } else {
      this.updateAt = t + 0.025
      follow(this.g.water.frequency, 18000 * Math.pow(.078, water), t, .085, 1)
    }
    const landed=player.landings>this.landings
    const kerb=player.roadSound&&player.roadPulse!==this.roadPulse&&!landed
    this.roadPulse=player.roadPulse
    this.landings=player.landings
    const enteredWater=water>.38&&!this.underwater
    if(enteredWater)this.underwater=true
    else if(water<.15)this.underwater=false
    const boostStart=nitro>.2&&!this.burning
    if(boostStart)this.burning=true
    else if(nitro<.07)this.burning=false
    if (!this.sfx) return
    if(forecast?.thunder)this.g.thunder(forecast)
    const { wind, tyres, jet, spool, ignite, landing, splash } = this.g
    if (enteredWater) {
      splash.pitch.setValueAtTime(3100, t)
      splash.pitch.exponentialRampToValueAtTime(220, t + .6)
      envelope(splash.volume, t, .48, .38, .025)
    }
    if (boostStart) {
      // A low rising pulse reads as thrust engaging rather than a motor
      // winding down. Ease into the continuous air instead of barking.
      ignite.pitch.setValueAtTime(rush?113:94,t)
      ignite.pitch.exponentialRampToValueAtTime(rush?186:154,t+.085)
      envelope(ignite.volume,t,rush?.158:.125,rush?.087:.073,.024)
    }
    if(landed&&(this.volumes.impacts??100)>0&&this.g.touchdown.play(t,player,rain))this.contactQuietUntil=t+.085
    if(kerb&&t>=this.contactQuietUntil){
      landing.pitch.setValueAtTime(460,t)
      landing.pitch.exponentialRampToValueAtTime(102,t+.085)
      envelope(landing.volume,t,Math.min(.33,Math.abs(player.roadKick)*.28),.056,.003)
    }
    const speed = Math.min(1, player.v / 81)
    follow(jet.pitch, 520 + speed * 1040, t, .085, 1)
    follow(jet.volume, (rush?.245:.195) * nitro, t, .068)
    follow(spool.pitch, 156 + (rush?630:442) * speed + 126 * nitro, t, rush?.075:.16, .15)
    follow(spool.volume, .046 * nitro, t, .062)
    this.g.motorSound.play(player,t)
    const rainLevel=rain*(1-.82*water)
    // Acceleration still opens the wind naturally with road speed; boost
    // colours it slightly rather than adding a second hiss to the jet.
    follow(wind.pitch, 240 + 1130 * speed + 220 * nitro + 2450*rainLevel, t, .15, .5)
    follow(wind.volume, .093*rainLevel + .18 * speed + (player.airborne ? .12 : 0), t, .13)
    const slip = player.prototype>1?0:player.slip != null
      ? Math.min(1.65, (2.9*Math.abs(player.slip)+.48*player.handbrake)*Math.min(1,player.v/17))
      : player.airborne ? 0 : player.steer ** 2 * speed + player.brake
    const contact=tyreContactFX(player)
    const tyre=contact?Math.max(slip,Math.abs(burnoutScrub(player))):0
    const tyrePitch=1250+(player.slip!=null?780:500)*tyre,tyreVolume=.095*tyre
    const gravel=contact&&trailTyre(player,tyrePitch,tyreVolume,this.tread)
    follow(tyres.pitch,gravel?this.tread.pitch:tyrePitch,t,.09,.5)
    follow(tyres.volume,gravel?this.tread.volume:tyreVolume,t,.07)
  }

  pass(prism = 0) {
    if (!this.g || !this.sfx || !this.pageEffects) return
    const t = this.ctx.currentTime
    const { swish, bell } = this.g
    swish.pitch.setValueAtTime(1400, t)
    swish.pitch.exponentialRampToValueAtTime(265, t + 0.32)
    envelope(swish.volume, t, 0.26, 0.11, 0.05)
    const note = [76, 76, 79, 83][prism] ?? 76
    bell.pitch.setValueAtTime(hz(note), t)
    bell.pitch.setValueAtTime(hz(note + (prism === 3 ? 12 : 7)), t + 0.10)
    envelope(bell.volume, t, 0.05, 0.04)
    envelope(bell.volume, t + 0.10, 0.038, 0.14)
  }

  // Short, pitched replies to road and exploration events. No streaming
  // assets or permanent oscillators. Each note owns its decay.
  chord(notes,level=.079,step=.115){
    if(!this.g||!this.sfx||!this.pageEffects)return
    const t=this.ctx.currentTime
    notes.forEach((note,i)=>{
      const start=t+i*step
      const voice=this.ctx.createOscillator(),gain=this.ctx.createGain()
      voice.type=i===0?'triangle':'sine'
      voice.frequency.value=hz(note)
      gain.gain.setValueAtTime(0,start)
      gain.gain.linearRampToValueAtTime(level,start+.012)
      gain.gain.exponentialRampToValueAtTime(.0001,start+1.18)
      voice.connect(gain)
      gain.connect(this.g.buses.signals)
      this.oneShot(voice,()=>{voice.disconnect();gain.disconnect()})
      voice.start(start)
      voice.stop(start+1.2)
    })
  }

  // An original, clocked two-voice chip signature. A soft, band-limited
  // pulse climbs in three steps; a triangle answers on the open fifth.
  // Never unlock a muted/suspended context or attach a permanent oscillator.
  recoveryChime(){
    const ctx=this.ctx
    if(!this.g||!this.sfx||!this.pageOutput||!this.pageEffects||ctx?.state!=='running'||
        (this.volumes.signals??100)<=0||this.stopRecovery)return
    const t=ctx.currentTime,voices=[],bus=this.g.buses.signals
    const finish=()=>{
      if(this.stopRecovery!==finish)return
      this.stopRecovery=null
      this.transient.delete(finish)
      for(const [voice,gain] of voices){
        voice.onended=null
        try{voice.stop()}catch{}
        voice.disconnect();gain.disconnect()
      }
    }
    const add=(lead,notes,end)=>{
      const voice=ctx.createOscillator(),gain=ctx.createGain(),v=gain.gain
      if(lead){
        this.g.recoveryWave??=ctx.createPeriodicWave(new Float32Array(6),Float32Array.of(0,1,.29,.12,0,.045))
        voice.setPeriodicWave(this.g.recoveryWave)
      }else voice.type='triangle'
      v.value=0
      for(const [at,note,level,release] of notes){
        const beat=t+at
        voice.frequency.setValueAtTime(hz(note),beat)
        v.setValueAtTime(0,beat)
        v.linearRampToValueAtTime(level,beat+.007)
        v.exponentialRampToValueAtTime(.00012,beat+release-.002)
        v.linearRampToValueAtTime(0,beat+release)
      }
      voice.connect(gain);gain.connect(bus)
      voices.push([voice,gain])
      if(!lead)voice.onended=finish
      voice.start(t+notes[0][0]);voice.stop(t+end)
    }
    this.transient.add(finish)
    this.stopRecovery=finish
    add(true,[[0,64,.082,.065],[.071,71,.091,.073],[.152,73,.108,.234]],.390)
    add(false,[[.034,57,.048,.095],[.168,64,.071,.255]],.427)
    return finish
  }

  horn(level=1) {
    if(!this.g||!this.sfx||!this.pageEffects)return
    const t=this.ctx.currentTime
    const gain=this.ctx.createGain()
    gain.gain.value=0
    gain.connect(this.g.buses.horn)
    for(const f of [390,489]){
      const tone=this.ctx.createOscillator()
      tone.type='triangle'
      tone.frequency.setValueAtTime(f,t)
      tone.frequency.exponentialRampToValueAtTime(f*.982,t+.43)
      tone.connect(gain)
      tone.start(t)
      tone.stop(t+.54)
      this.oneShot(tone,()=>{tone.disconnect();gain.disconnect()})
    }
    for(const start of [t,t+.2]){
      gain.gain.setValueAtTime(0,start)
      gain.gain.linearRampToValueAtTime(.148*level,start+.012)
      gain.gain.setValueAtTime(.137*level,start+.094)
      gain.gain.linearRampToValueAtTime(0,start+.128)
    }
  }

  debris(hit) {
    if(!this.g||!this.sfx||!this.pageEffects||!hit?.sound)return
    const t=this.ctx.currentTime
    if(t<this.debrisAt)return
    this.debrisAt=t+.045
    const {clack,bodyHit,tink}=this.g
    const [pitch,decay,noise,tail,ratio]=materials[hit.sound]
    const amplitude=Math.min(1,.17+Math.hypot(hit.vx,hit.vz)*.034)
    const tune=pitch*(.89+.027*(hit.id%9))
    for(const voice of [clack,bodyHit,tink]){
      voice.pitch.cancelScheduledValues(t)
      voice.volume.cancelScheduledValues(t)
    }
    bodyHit.pitch.setValueAtTime(tune,t)
    bodyHit.pitch.exponentialRampToValueAtTime(tune*(pitch>500 ? .92:.52),t+.091)
    envelope(bodyHit.volume,t,(pitch>500 ? .079:.18)*amplitude,decay,.002)
    clack.pitch.setValueAtTime(noise,t)
    clack.pitch.exponentialRampToValueAtTime(noise*.47,t+.133)
    envelope(clack.volume,t,.48*amplitude,tail,.004)
    tink.pitch.setValueAtTime(tune*ratio,t+.027)
    envelope(tink.volume,t+.027,.047*amplitude,decay*1.14,.001)
    if(pitch>=500){
      tink.pitch.setValueAtTime(tune*1.27,t+.088)
      envelope(tink.volume,t+.088,.032*amplitude,decay*.68,.003)
    }
  }

  crash(force=1) {
    if (!this.g || !this.sfx || !this.pageEffects) return
    const t = this.ctx.currentTime
    const { crash, crunch } = this.g
    const power=Math.min(1,Math.max(.06,force))
    for(const voice of [crash,crunch]){
      voice.pitch.cancelScheduledValues(t)
      voice.volume.cancelScheduledValues(t)
    }
    crash.pitch.setValueAtTime(84+45*power, t)
    crash.pitch.exponentialRampToValueAtTime(35, t+.18+power*.13)
    envelope(crash.volume,t,.48*power,.13+.08*power,.004)
    crunch.pitch.setValueAtTime(1280+1330*power,t)
    crunch.pitch.exponentialRampToValueAtTime(227,t+.4)
    envelope(crunch.volume,t,.31*power,.16+.10*power,.009)
  }

}
