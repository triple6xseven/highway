// A fixed-size Web Audio graph. The score is sequenced on the audio clock,
// so graphics changes and race restarts don't allocate voices or loop timers.
const stepLength = { classic: 60 / 100 / 4, afterglow: 60 / 126 / 4 }
const enginePitches = [1, 1.24, .78, .92, 1.42]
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

function buildGraph(ctx, track) {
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
    return { pitch: node.frequency, volume: level.gain, detune: node.detune }
  }
  function timbre(harmonics) {
    return ctx.createPeriodicWave(new Float32Array(harmonics.length), Float32Array.from(harmonics))
  }
  // The mix loses high frequencies as the car descends. Reuse this filter
  // across dives, including rapid transitions at the water line.
  const water = filter(ctx.destination, 'lowpass', 18000, 0.52)
  const master = gain(water, 0.68)
  // The original mix goes straight to the speakers at its original level.
  // Afterglow and the engine both follow the water filter.
  const dry = gain(ctx.destination, track === 'classic' ? .75 : 0)
  const wet = gain(master, track === 'afterglow' ? 1 : 0)
  const radio = gain(wet)
  radio.connect(dry)
  const effects = gain(master)
  const motor = gain(effects)
  const buses={engine:gain(motor,1),tyres:gain(motor,1),wind:gain(motor,1),boost:gain(motor,1),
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

  // Engine cycle at half crank speed, with a pronounced firing harmonic.
  const engine = tone(buses.engine, timbre([0, .48, 1, .2, .65, .11, .13, .08, .27, .05, .06, .04, .08]))
  const overtone = tone(buses.engine, timbre([0, .35, 1, .32, .76, .2, .08, .11, .38, .14]))
  const wastegate = hiss(buses.engine, 'bandpass', 2400, 1.15)
  const drift = tone(engine.detune, 'sine', 4)
  drift.pitch.value = 6.25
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
  return { radio, effects, buses, motor, engine, overtone, wastegate, wind, tyres, swish, bell, crash, crunch,
    dry, wet, echo, classicKick, musicVoices,
    pads, bass, lead, kick, snare, hat, jet, spool, ignite, landing, water, splash, shimmer, chime }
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
  step = 0
  next = 0
  updateAt = 0
  burning = false
  landings = 0
  underwater = false

  unlock() {
    if (!this.music && !this.sfx) return
    const Audio = window.AudioContext || window.webkitAudioContext
    if (!Audio) return
    try {
      if (!this.ctx) {
        this.ctx = new Audio()
        this.g = buildGraph(this.ctx, this.track)
        this.mix()
      }
      if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {})
    } catch {
      this.ctx?.close().catch(() => {})
      this.ctx = this.g = null
    }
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
    this.volumes=volumes
    this.mix()
  }
  set(music, sfx) {
    if (this.music === music && this.sfx === sfx) return
    this.music = music
    this.sfx = sfx
    this.mix()
  }

  setTrack(track) {
    if (track !== 'afterglow') track = 'classic'
    if (track === this.track) return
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
    wet.gain.setTargetAtTime(track === 'afterglow' ? 1 : 0, t, .025)
    echo.delayTime.setTargetAtTime(stepLength[track] * 3, t, .025)
    this.next = t + .09
  }

  mix() {
    if (!this.g) return
    const t = this.ctx.currentTime
    for(const [name,bus] of Object.entries(this.g.buses)){
      bus.gain.setTargetAtTime((this.volumes[name]??100)/100,t,.024)
    }
    this.g.radio.gain.setTargetAtTime(this.music && this.driving ? .85*(this.volumes.music??100)/100 : 0, t, 0.06)
    this.g.effects.gain.setTargetAtTime(this.sfx ? 1 : 0, t, 0.025)
    this.g.motor.gain.setTargetAtTime(this.driving ? 1 : 0, t, 0.06)
  }

  tick(dt, player, flow = 0, driving, submerged = 0, magic = 0, rain = 0) {
    if (!this.g) return
    if (this.driving !== driving) {
      this.driving = driving
      this.burning = this.shifting = false
      this.landings = player.landings || 0
      this.underwater = false
      this.mix()
    }
    if (!driving || this.ctx.state !== 'running') return
    const t = this.ctx.currentTime
    const nitro = player.nitro || 0
    const rush = player.adrenaline===true
    const water = Math.min(1, Math.max(0, submerged))
    if (this.music) {
      // Discard missed beats after a pause instead of replaying them in a burst.
      if (this.next < t) this.next = t + 0.02
      while (this.next < t + 0.32) {
        if (this.track === 'classic') playClassic(this.g, this.step, this.next, flow)
        else playAfterglow(this.g, this.step, this.next, flow, nitro, water, magic)
        this.step = (this.step + 1) % (score.length * 32)
        this.next += stepLength[this.track]
      }
    }
    if (t < this.updateAt) return
    this.updateAt = t + 0.025
    follow(this.g.water.frequency, 18000 * Math.pow(.078, water), t, .085, 1)
    if (!this.sfx) return
    const { engine, wind, tyres, jet, spool, ignite, landing, splash } = this.g
    if (water > .38 && !this.underwater) {
      this.underwater = true
      splash.pitch.setValueAtTime(3100, t)
      splash.pitch.exponentialRampToValueAtTime(220, t + .6)
      envelope(splash.volume, t, .48, .38, .025)
    } else if (water < .15) this.underwater = false
    if (nitro > .2 && !this.burning) {
      this.burning = true
      ignite.pitch.setValueAtTime(rush?285:196, t)
      ignite.pitch.exponentialRampToValueAtTime(53, t + .24)
      envelope(ignite.volume, t, rush?.43:.28, rush?.28:.15, .006)
    } else if (nitro < .07) this.burning = false
    if (player.landings > this.landings) {
      landing.pitch.setValueAtTime(1100, t)
      landing.pitch.exponentialRampToValueAtTime(145, t + .17)
      envelope(landing.volume, t, .65, .12, .003)
    }
    this.landings = player.landings
    const speed = Math.min(1, player.v / 81)
    follow(jet.pitch, 540 + speed * 2850, t, .085, 1)
    follow(jet.volume, (rush?.39:.28) * nitro, t, .043)
    follow(spool.pitch, 180 + (rush?910:480) * speed + 210 * nitro, t, rush?.075:.16, .15)
    follow(spool.volume, .043 * nitro, t, .055)
    const load = (1 - player.brake) * (player.shift ? 0.12 : 1)
    const enginePitch = enginePitches[player.variant] || 1
    follow(engine.pitch, (player.rpm / 120 + (player.airborne ? 7 : 0)) * enginePitch, t, .037, .02)
    follow(engine.volume, .06 + load * (.076 + .053 * (player.boost || 0)), t, .04)
    const rev = Math.min(1,player.rpm/8100)
    const push = player.boost||0
    // Separate intake harmonics and a brief pressure release on loaded shifts.
    // The existing engine and nitro sliders own both layers in live and replay.
    const {overtone,wastegate}=this.g
    const engineOrder=[4,2,3.98,2.52,3][player.variant]??3
    follow(overtone.pitch,player.rpm/60*engineOrder,t,.027,.05)
    follow(overtone.volume,player.dynamics?load*(.012+push*rev*(rush?.089:.056)):0,t,.035)
    if(player.dynamics&&player.shift>0&&!this.shifting&&push>.46&&!player.airborne){
      wastegate.pitch.setValueAtTime(rush?4100:2820,t)
      wastegate.pitch.exponentialRampToValueAtTime(415,t+.17)
      envelope(wastegate.volume,t,rush?.19:.115,.14,.006)
    }
    this.shifting=player.shift>0
    const rainLevel=rain*(1-.82*water)
    follow(wind.pitch, 240 + 1130 * speed + 1100 * nitro + 2450*rainLevel, t, .15, .5)
    follow(wind.volume, .093*rainLevel + .18 * speed + (player.airborne ? .12 : 0), t, .13)
    const slip = player.slip != null
      ? Math.min(1.65, (2.9*Math.abs(player.slip)+.48*player.handbrake)*Math.min(1,player.v/17))
      : player.airborne ? 0 : player.steer ** 2 * speed + player.brake
    follow(tyres.pitch, 1250 + (player.slip != null ? 780 : 500) * slip, t, .09, .5)
    follow(tyres.volume, .095 * slip, t, .07)
  }

  pass(prism = 0) {
    if (!this.g || !this.sfx) return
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
    if(!this.g||!this.sfx)return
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
      voice.onended=()=>{voice.disconnect();gain.disconnect()}
      voice.start(start)
      voice.stop(start+1.2)
    })
  }

  horn(level=1) {
    if(!this.g||!this.sfx)return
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
      tone.onended=()=>{tone.disconnect();gain.disconnect()}
    }
    for(const start of [t,t+.2]){
      gain.gain.setValueAtTime(0,start)
      gain.gain.linearRampToValueAtTime(.148*level,start+.012)
      gain.gain.setValueAtTime(.137*level,start+.094)
      gain.gain.linearRampToValueAtTime(0,start+.128)
    }
  }

  crash(force=1) {
    if (!this.g || !this.sfx) return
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

  suspend() {
    this.driving = false
    this.mix()
    this.ctx?.suspend().catch(() => {})
  }
}
