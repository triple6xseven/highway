// A fixed-size Web Audio graph. The score is sequenced on the audio clock,
// so graphics changes and race restarts don't allocate voices or loop timers.
const stepLength = 60 / 126 / 4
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

function buildGraph(ctx) {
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
  const radio = gain(master)
  const effects = gain(master)
  const motor = gain(effects)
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
  const engine = tone(motor, timbre([0, .48, 1, .2, .65, .11, .13, .08, .27, .05, .06, .04, .08]))
  const drift = tone(engine.detune, 'sine', 4)
  drift.pitch.value = 6.25
  const wind = hiss(motor, 'lowpass', 480)
  const tyres = hiss(motor, 'bandpass', 1800, 1.4)
  const jet = hiss(motor, 'bandpass', 1100, 0.64)
  const spool = tone(motor, timbre([0, 1, .14, .11, .13]))
  const ignite = tone(motor, 'triangle')
  const landing = hiss(motor, 'lowpass', 380, 0.75)
  const splash = hiss(motor, 'bandpass', 900, 0.65)
  const swish = hiss(effects, 'bandpass', 750, 0.8)
  const bell = tone(effects)
  const crash = tone(effects, 'triangle')
  const crunch = hiss(effects, 'lowpass', 2000)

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
  echo.delayTime.value = stepLength * 3
  pluck.connect(echo)
  const tape = filter(gain(pan(0.55), 0.48), 'lowpass', 2200)
  echo.connect(tape)
  tape.connect(gain(echo, 0.38))
  const lead = tone(pluck, timbre([0, 1, .48, .1, .14, .03, .04]))
  const shimmer = tone(pluck, timbre([0, 1, .12, .25, .02]))
  const chime = tone(pluck, timbre([0,1,.028,.23,.09,.38,.01,.05,.1]))
  const kick = tone(radio, timbre([0, 1, .35, .29, .15]))
  const snare = hiss(radio, 'bandpass', 1550, 0.65)
  const hat = hiss(radio, 'highpass', 7600)
  return { radio, effects, motor, engine, wind, tyres, swish, bell, crash, crunch,
    pads, bass, lead, kick, snare, hat, jet, spool, ignite, landing, water, splash, shimmer, chime }
}

function playStep(g, step, t, flow, nitro, submerged, magic) {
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
  for (const [pos, note] of tune) {
    if (pos !== i) continue
    const variation = section >= score.length && i >= 8
    g.lead.pitch.setValueAtTime(hz(note - (variation ? 12 : 0)), t)
    envelope(g.lead.volume, t, 0.085 + 0.028 * flow-.05*magic, 0.20, 0.018)
  }
}

export class Radio {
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
        this.g = buildGraph(this.ctx)
        this.mix()
      }
      if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {})
    } catch {
      this.ctx?.close().catch(() => {})
      this.ctx = this.g = null
    }
  }

  set(music, sfx) {
    if (this.music === music && this.sfx === sfx) return
    this.music = music
    this.sfx = sfx
    this.mix()
  }

  mix() {
    if (!this.g) return
    const t = this.ctx.currentTime
    this.g.radio.gain.setTargetAtTime(this.music && this.driving ? 0.85 : 0, t, 0.09)
    this.g.effects.gain.setTargetAtTime(this.sfx ? 1 : 0, t, 0.025)
    this.g.motor.gain.setTargetAtTime(this.driving ? 1 : 0, t, 0.06)
  }

  tick(dt, player, flow = 0, driving, submerged = 0, magic = 0) {
    if (!this.g) return
    if (this.driving !== driving) {
      this.driving = driving
      this.burning = false
      this.landings = player.landings || 0
      this.underwater = false
      this.mix()
    }
    if (!driving || this.ctx.state !== 'running') return
    const t = this.ctx.currentTime
    const nitro = player.nitro || 0
    const water = Math.min(1, Math.max(0, submerged))
    if (this.music) {
      // Discard missed beats after a pause instead of replaying them in a burst.
      if (this.next < t) this.next = t + 0.02
      while (this.next < t + 0.32) {
        playStep(this.g, this.step, this.next, flow, nitro, water, magic)
        this.step = (this.step + 1) % (score.length * 32)
        this.next += stepLength
      }
    }
    if (t < this.updateAt) return
    this.updateAt = t + 0.025
    this.g.water.frequency.setTargetAtTime(18000 * Math.pow(.078, water), t, .085)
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
      ignite.pitch.setValueAtTime(196, t)
      ignite.pitch.exponentialRampToValueAtTime(53, t + .24)
      envelope(ignite.volume, t, .28, .15, .006)
    } else if (nitro < .07) this.burning = false
    if (player.landings > this.landings) {
      landing.pitch.setValueAtTime(1100, t)
      landing.pitch.exponentialRampToValueAtTime(145, t + .17)
      envelope(landing.volume, t, .65, .12, .003)
    }
    this.landings = player.landings
    const speed = Math.min(1, player.v / 81)
    jet.pitch.setTargetAtTime(540 + speed * 2850, t, .085)
    jet.volume.setTargetAtTime(.28 * nitro, t, .043)
    spool.pitch.setTargetAtTime(180 + 480 * speed + 210 * nitro, t, .16)
    spool.volume.setTargetAtTime(.043 * nitro, t, .055)
    const load = (1 - player.brake) * (player.shift ? 0.12 : 1)
    const enginePitch = [1, 1.24, .78][player.variant] || 1
    engine.pitch.setTargetAtTime((player.rpm / 120 + (player.airborne ? 7 : 0)) * enginePitch, t, 0.037)
    engine.volume.setTargetAtTime(0.06 + load * (0.076 + 0.053 * (player.boost || 0)), t, 0.04)
    wind.pitch.setTargetAtTime(240 + 1130 * speed + 1100 * nitro, t, 0.15)
    wind.volume.setTargetAtTime(0.18 * speed + (player.airborne ? .12 : 0), t, 0.13)
    const slip = player.slip != null
      ? Math.min(1.65, (2.9*Math.abs(player.slip)+.48*player.handbrake)*Math.min(1,player.v/17))
      : player.airborne ? 0 : player.steer ** 2 * speed + player.brake
    tyres.pitch.setTargetAtTime(1250 + (player.slip != null ? 780 : 500) * slip, t, 0.09)
    tyres.volume.setTargetAtTime(0.095 * slip, t, 0.07)
  }

  pass() {
    if (!this.g || !this.sfx) return
    const t = this.ctx.currentTime
    const { swish, bell } = this.g
    swish.pitch.setValueAtTime(1400, t)
    swish.pitch.exponentialRampToValueAtTime(265, t + 0.32)
    envelope(swish.volume, t, 0.26, 0.11, 0.05)
    bell.pitch.setValueAtTime(hz(76), t)
    bell.pitch.setValueAtTime(hz(83), t + 0.10)
    envelope(bell.volume, t, 0.05, 0.04)
    envelope(bell.volume, t + 0.10, 0.038, 0.14)
  }

  crash() {
    if (!this.g || !this.sfx) return
    const t = this.ctx.currentTime
    const { crash, crunch } = this.g
    crash.pitch.setValueAtTime(149, t)
    crash.pitch.exponentialRampToValueAtTime(31, t + 0.29)
    envelope(crash.volume, t, 0.41, 0.18, 0.002)
    crunch.pitch.setValueAtTime(5400, t)
    crunch.pitch.exponentialRampToValueAtTime(300, t + 0.45)
    envelope(crunch.volume, t, 0.49, 0.23, 0.004)
  }

  suspend() {
    this.driving = false
    this.mix()
    this.ctx?.suspend().catch(() => {})
  }
}
