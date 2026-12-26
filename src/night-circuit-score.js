// Night Circuit — original in-game radio scores.
// These are authored note, rhythm and articulation patterns. They are not
// recordings, transcriptions, remixes, or replicas of any outside song.
// A complete arrangement is 48 bars; only the existing reusable voices
// receive events. No files, network source, timers or extra oscillators.

const tempo=Object.freeze({
  'iron-circuit':136,'black-signal':108,'ghost-port':148,
  'sunset-relay':96,'violet-coast':84,'neon-horizon':112,'lunar-drive':78,'afterhours-bay':102,
  'drift-pulse':132,'apex-current':124,'redline-signal':154,'midnight-boost':142,'asphalt-velocity':166
})
export const nightCircuitTrackIds=Object.freeze(Object.keys(tempo))
export const nightCircuitStepLength=Object.freeze(Object.fromEntries(nightCircuitTrackIds.map(id=>[id,60/tempo[id]/4])))
export const nightCircuitLoopSteps=48*16
const hz=note=>440*2**((note-69)/12)

function note(v,pitch,t,amp,decay,attack,envelope){
  v.pitch.setValueAtTime(hz(pitch),t)
  envelope(v.volume,t,amp,decay,attack)
}
function kick(g,t,body,tail,punch,click,power,envelope){
  // Separate sine body & short harmonic attack, already in the graph.
  g.classicKick.pitch.setValueAtTime(body,t)
  g.classicKick.pitch.exponentialRampToValueAtTime(tail,t+.092)
  envelope(g.classicKick.volume,t,power*.59,.068,.003)
  g.kick.pitch.setValueAtTime(punch,t)
  g.kick.pitch.exponentialRampToValueAtTime(click,t+.043)
  envelope(g.kick.volume,t,power*.43,.045,.002)
}
function pads(g,root,voicing,t,amp,hold,release){
  for(let n=0;n<4;n++){
    const v=g.pads[n]
    v.pitch.setValueAtTime(hz(root+voicing[n]),t)
    v.volume.setTargetAtTime(amp,t,.093)
    v.volume.setTargetAtTime(0,t+hold,release)
  }
}
function duck(g,t,returnLevel,hold=.09){
  for(const voice of g.pads){
    voice.volume.setTargetAtTime(returnLevel*.25,t,.011)
    voice.volume.setTargetAtTime(returnLevel,t+hold,.056)
  }
}

// IRON CIRCUIT / 136 bpm / industrial body music.
// An unusual 12-bar harmonic cycle, machine-like kick/bass interlock,
// octave strikes, a clipped brass-like lead and syncopated response stabs.
// The second chorus rewrites the interlock, instead of looping one bar.
const ironRoots=[30,30,33,30,29,33,36,31,30,35,29,30]
const ironVoices=[[24,31,39,44],[24,31,38,42],[24,30,39,43],[24,31,37,46]]
const ironBass=[0,null,0,12,0,null,7,0,0,null,0,12,0,1,7,null]
const ironTurn=[0,12,null,0,0,7,null,6,0,0,null,12,7,6,0,null]
const ironResponse=[null,null,18,null,null,19,null,13,null,null,24,null,null,20,19,null]
function iron(g,bar,i,t,envelope,flow,nitro){
  const root=ironRoots[bar%ironRoots.length],voice=ironVoices[(bar+Math.floor(bar/12))%4]
  const intro=bar<8,breakdown=bar>=24&&bar<32,peak=bar>=32&&bar<44,outro=bar>=44
  const body=!breakdown||bar===31,beat=i%4===0
  if(i===0&&(!intro||bar>=4)){
    pads(g,root,voice,t,breakdown?.066:peak?.045:.036,nightCircuitStepLength['iron-circuit']*13,.16)
  }
  if(body&&(beat||(peak&&bar%4===3&&i===15))){
    kick(g,t,138,39,211,53,beat?.44:.25,envelope)
    if(!intro&&i<=12)duck(g,t,peak?.045:.035)
  }
  if(!breakdown&&i%8===4){
    envelope(g.snare.volume,t,.22,.059,.004)
    if(peak)envelope(g.snare.volume,t+.021,.095,.032,.002)
  }
  if(!outro&&(i%4===2||!intro&&!breakdown&&(i%2===0||peak&&i===15))){
    envelope(g.hat.volume,t,i%4===2?.069:.022,i%4===2?.046:.019,.002)
  }
  const riff=(peak&&bar%2||bar%4===3)?ironTurn:ironBass
  const a=riff[i]
  if(a!==null&&(!breakdown||i%4===0)){
    note(g.bass,root+a,t,(peak?.29:.23)*(beat?.88:1),breakdown?.24:.067,.006,envelope)
  }
  if(!intro&&!outro){
    const answer=ironResponse[(i+(bar%2?0:12))%16]
    if(answer!==null&&(!breakdown||i%4===2)){
      note(g.lead,root+answer+12,t,.073+.022*flow,breakdown?.29:.084,.004,envelope)
    }
    if(peak&&i%4===1)note(g.shimmer,root+voice[(i>>2)%4]+12,t,.038+.026*nitro,.064,.005,envelope)
  }
  if(bar%8===7&&i===14)note(g.chime,root+42,t,.052,.23,.004,envelope)
}

// BLACK SIGNAL / 108 bpm / horror synth.
// Half-time drum grammar, alternating half-step & tritone bass centres,
// detuned night-string dyads, answer phrases with rests, and a largely
// percussion-free third act. The lead intentionally avoids a repeated
// stock four-note film-style ostinato.
const blackRoots=[28,29,25,31,28,30,24,27,28,25,32,30]
const blackVoices=[[24,30,39,42],[24,31,37,46],[24,30,37,43],[24,32,39,45]]
const blackA=[null,39,null,null,42,null,null,37,null,null,null,31,36,null,null,30]
const blackB=[36,null,null,43,null,38,null,null,30,null,35,null,null,42,null,null]
function black(g,bar,i,t,envelope,flow,nitro){
  const root=blackRoots[bar%blackRoots.length],voice=blackVoices[(bar+Math.floor(bar/12))%4]
  const mist=bar<6||bar>=24&&bar<30,outro=bar>=44,peak=bar>=32&&bar<44
  if(!i){pads(g,root,voice,t,mist?.074:peak?.058:.052,nightCircuitStepLength['black-signal']*14,.35)}
  if((i===0||i===7&&bar%2===0||i===10||peak&&i===14)&&(!mist||i===0&&bar%2===0)){
    kick(g,t,117,36,154,42,mist?.25:.37,envelope)
  }
  if(!mist&&(i===8||peak&&i===15)){
    envelope(g.snare.volume,t,i===8?.215:.09,.105,.004)
  }
  if(!mist&&!outro&&(i%4===2||peak&&i%2===0)){
    envelope(g.hat.volume,t,i===14?.049:.028,.058,.004)
  }
  if(i===0||i===6||i===10||!mist&&i===15){
    const a=i===6?(bar%2?6:1):i===15?12:0
    note(g.bass,root+a,t,mist?.123:peak?.25:.2,mist?.45:.16,.011,envelope)
  }
  const tune=(bar%4===2||bar%4===3)?blackB:blackA
  const n=tune[i]
  if(n!==null&&(bar>=3||i%4===0)&&(!outro||i<8)){
    note(g.lead,root+n,t,mist?.044:.077+.016*flow,.23,.025,envelope)
  }
  // Descending metal glissando marks a scene change, never a periodic fake
  // alarm. The quiet answer sits above the moving bass.
  if((bar%4===3&&i===13)||(mist&&i===9)){
    const start=hz(root+(bar%2?44:49))
    g.chime.pitch.setValueAtTime(start,t)
    g.chime.pitch.exponentialRampToValueAtTime(hz(root+35),t+.105)
    envelope(g.chime.volume,t,.047+.009*nitro,.48,.015)
  }
  if(peak&&(i===3||i===11))note(g.shimmer,root+voice[(bar+i)%4]+12,t,.045,.14,.012,envelope)
}

// GHOST PORT / 148 bpm / packet-stutter techno & futuristic electro.
// Broken kick pattern and shuffling counter-rhythm meet a data-like pair
// of original, offset arpeggio phrases. The 48-bar arrangement alternates
// different subdivisions and a short low-density "link lost" bridge.
const ghostRoots=[36,38,33,35,37,34,32,39,36,35,33,38]
const ghostVoices=[[12,19,27,34],[12,18,26,31],[12,19,25,33],[12,20,29,35]]
const ghostBass=[0,null,12,0,null,7,0,null,0,1,null,7,null,0,12,6]
const ghostAlt=[0,0,null,12,7,null,0,6,null,0,1,null,12,0,7,null]
const dataA=[0,null,7,13,16,null,5,20,null,10,7,null,15,2,null,12]
const dataB=[7,12,null,2,null,14,9,16,5,null,21,13,null,8,2,null]
function ghost(g,bar,i,t,envelope,flow,nitro){
  const root=ghostRoots[bar%ghostRoots.length],voice=ghostVoices[(bar+Math.floor(bar/12))%4]
  const intro=bar<6,link=bar>=24&&bar<30,peak=bar>=32&&bar<44,outro=bar>=44
  const down=i===0||i===4||i===8||i===12
  const sync=i===0||i===3||i===6||i===10||i===12
  if(!i&&bar>=3)pads(g,root,voice,t,link?.051:.022,nightCircuitStepLength['ghost-port']*12,.09)
  if((peak?down:sync)&&!link){
    kick(g,t,151,46,242,65,i===0?.45:i%4===0?.4:.33,envelope)
    if(!intro&&!outro)duck(g,t,.023,.065)
  }
  if(!link&&(i===4||i===12||peak&&i===15)){
    envelope(g.snare.volume,t,i===15?.096:.19,.048,.002)
  }
  if(!outro&&(i%4===2||(!link&&!intro&&i%2)||peak&&i===15)){
    envelope(g.hat.volume,t,i%4===2?.066:.025,i%4===2?.038:.015,.002)
  }
  const bass=(bar%4<2?ghostBass:ghostAlt)[i]
  if(bass!==null&&(!link||i%4===0))note(g.bass,root+bass-7,t,peak?.26:.21,link?.20:.052,.004,envelope)
  const packet=(bar%4<2?dataA:dataB)[i]
  if(packet!==null&&(!intro||bar>=3)&&(!outro||i<8)&&(!link||i%2===0)){
    note(g.lead,root+24+packet,t,.055+.017*flow,link?.17:.047,.003,envelope)
  }
  if(!intro&&!link&&i%4===1){
    const d=(i>>2)%4
    note(g.shimmer,root+voice[d]+19,t,.026+.036*nitro,peak?.057:.082,.004,envelope)
  }
  if(bar%4===3&&(i===7||i===15)){
    const start=hz(root+40+(i===15?7:0))
    g.chime.pitch.setValueAtTime(start,t)
    g.chime.pitch.exponentialRampToValueAtTime(start*(i===15?.749:1.2599),t+.045)
    envelope(g.chime.volume,t,.040,.085,.003)
  }
}
// The next ten stations are scores, not new synth engines. Every station has
// its own eight-bar harmony, two written bass and melody phrases, alternate
// drum groove, counter-rhythm, dynamics, articulation and 48-bar form. Pitches
// in the phrases are chord-scale degrees (seven or more means another octave).
// All of these tables are prepared once; the sequencer visits one slot at a time.
const colors={
  maj7:{voice:[24,31,40,47],scale:[0,2,4,5,7,9,11]},
  add9:{voice:[24,31,40,50],scale:[0,2,4,6,7,9,11]},
  min7:{voice:[24,31,39,46],scale:[0,2,3,5,7,9,10]},
  min9:{voice:[27,31,38,46],scale:[0,2,3,5,7,8,10]},
  dom7:{voice:[24,34,40,43],scale:[0,2,4,5,7,9,10]},
  sus2:{voice:[24,31,38,45],scale:[0,2,5,7,9,10,12]},
  sus4:{voice:[24,31,41,46],scale:[0,2,5,7,9,10,12]},
  halfdim:{voice:[24,30,39,46],scale:[0,1,3,5,6,8,10]}
}
const chart=(...rows)=>rows.map(([root,color])=>({root,...colors[color]}))
const phrase=notes=>Object.assign(new Array(16).fill(null),notes)
const hits=(...indices)=>indices.reduce((mask,i)=>mask|(1<<i),0)
const on=(mask,i)=>(mask&(1<<i))!==0
const degree=(scale,n)=>scale[(n%7+7)%7]+12*Math.floor(n/7)

// Mix: kick, snare, hat, bass, pad, lead.
// Shape: bass decay, lead decay/attack, pad release, odd-step swing in seconds.
// Kick: low body's sweep endpoints, then the harmonic attack's endpoints.
const editions={
  // Long melodic sighs rising from a warm six/major-nine coast at dusk.
  'sunset-relay':{
    chords:chart([30,'min9'],[38,'maj7'],[33,'add9'],[28,'sus2'],[35,'min7'],[38,'maj7'],[37,'sus4'],[30,'min9']),
    bass:[phrase({0:0,5:4,8:0,11:7,14:4}),phrase({0:0,3:2,6:4,10:7,13:4})],
    lead:[phrase({1:2,4:4,8:6,11:5,14:3}),phrase({0:7,5:5,8:4,13:2,15:1})],
    kick:[hits(0,8),hits(0,6,8,12)],snare:hits(4,12),hat:hits(2,6,10,14),counter:hits(3,9,15),
    form:['mist','groove','theme','theme','lift','lift','bridge','groove','theme','peak','theme','outro'],
    mix:[.30,.145,.04,.173,.055,.092],shape:[.20,.31,.024,.24,.012],tone:[126,42,183,48],duck:false
  },
  // Half-time lo-fi groove: descending bass, triplet-feeling 3-3-2 motifs,
  // dark minor voicings and a deliberately sparse, moonlit second verse.
  'violet-coast':{
    chords:chart([38,'min7'],[34,'maj7'],[29,'add9'],[36,'sus4'],[33,'min9'],[34,'maj7'],[31,'min7'],[33,'dom7']),
    bass:[phrase({0:0,6:4,11:0,14:-1}),phrase({0:0,3:7,8:4,12:2})],
    lead:[phrase({0:6,3:4,6:2,9:1,12:-1}),phrase({2:3,7:4,10:6,14:4})],
    kick:[hits(0,3,10),hits(0,7,11,14)],snare:hits(8),hat:hits(3,6,10,13,15),counter:hits(2,7,12),
    form:['mist','mist','groove','theme','theme','bridge','bridge','theme','lift','theme','groove','outro'],
    mix:[.265,.17,.037,.19,.063,.078],shape:[.26,.38,.034,.32,.022],tone:[107,37,156,45],duck:false
  },
  // Lydian add-nine neon: optimistic octave jumps, straight disco bass,
  // bell-like answer arpeggios and a bright rising chorus.
  'neon-horizon':{
    chords:chart([33,'maj7'],[35,'min7'],[42,'min7'],[40,'add9'],[38,'add9'],[37,'min7'],[35,'min9'],[40,'sus4']),
    bass:[phrase({0:0,2:7,4:0,6:4,8:0,10:7,12:0,14:4}),phrase({0:0,2:4,5:7,7:6,8:4,10:7,13:2,15:4})],
    lead:[phrase({0:0,2:4,5:7,7:6,10:9,14:7}),phrase({1:5,4:9,6:8,8:7,11:4,13:6})],
    kick:[hits(0,4,8,12),hits(0,4,8,11,12)],snare:hits(4,12),hat:hits(2,6,8,10,14,15),counter:hits(1,3,9,13),
    form:['groove','groove','theme','lift','theme','lift','bridge','build','peak','peak','theme','outro'],
    mix:[.33,.16,.053,.20,.052,.086],shape:[.116,.18,.011,.16,.006],tone:[149,42,213,50],duck:true
  },
  // Slow drifting field recordings in spirit, but entirely synth voices:
  // suspended chords, low tonic blooms and a four-note call across the stereo delay.
  'lunar-drive':{
    chords:chart([28,'min9'],[31,'maj7'],[35,'min7'],[33,'sus2'],[36,'maj7'],[34,'add9'],[30,'halfdim'],[35,'min7']),
    bass:[phrase({0:0,8:0,13:4}),phrase({0:0,6:2,12:4})],
    lead:[phrase({0:4,5:9,10:8,15:6}),phrase({2:2,6:5,11:7,14:3})],
    kick:[hits(0,10),hits(0,6)],snare:hits(12),hat:hits(5,11,15),counter:hits(3,13),
    form:['mist','mist','theme','groove','bridge','theme','mist','groove','theme','lift','theme','outro'],
    mix:[.235,.108,.027,.154,.073,.089],shape:[.36,.42,.048,.42,.018],tone:[101,37,139,39],duck:false
  },
  // Blue-hour electric lounge: jazzy dominant chords, elastic bass walks,
  // delayed backbeat and gently shuffled upper-register replies.
  'afterhours-bay':{
    chords:chart([37,'min7'],[40,'maj7'],[33,'maj7'],[35,'dom7'],[30,'min7'],[35,'sus4'],[32,'dom7'],[37,'min9']),
    bass:[phrase({0:0,3:2,5:4,8:5,10:4,13:3,15:1}),phrase({0:0,4:7,7:4,9:3,12:2,14:1})],
    lead:[phrase({1:4,3:7,7:10,10:8,12:9,15:6}),phrase({0:5,4:4,6:2,9:3,11:5,14:2})],
    kick:[hits(0,3,8,11),hits(0,6,8,14)],snare:hits(4,12),hat:hits(2,5,6,10,13,14),counter:hits(5,8,15),
    form:['groove','theme','theme','lift','theme','bridge','groove','theme','peak','theme','lift','outro'],
    mix:[.288,.158,.043,.20,.052,.083],shape:[.16,.22,.016,.23,.019],tone:[132,40,192,55],duck:false
  },
  // DRIVING / displaced kick-bass interaction in a punchy electro groove.
  'drift-pulse':{
    chords:chart([38,'min7'],[38,'min7'],[36,'dom7'],[34,'maj7'],[38,'min9'],[41,'min7'],[36,'sus2'],[33,'dom7']),
    bass:[phrase({0:0,2:0,5:7,6:4,9:0,11:2,14:7,15:4}),phrase({0:0,1:7,4:0,7:4,8:2,10:7,13:0,15:5})],
    lead:[phrase({0:2,3:2,6:5,8:4,11:7,14:5}),phrase({1:7,5:4,7:8,10:6,12:2,15:1})],
    kick:[hits(0,3,8,11,14),hits(0,4,7,10,12)],snare:hits(4,12),hat:hits(2,5,6,10,13,14),counter:hits(1,5,9,15),
    form:['groove','groove','theme','lift','lift','peak','bridge','build','peak','peak','lift','outro'],
    mix:[.43,.205,.068,.252,.04,.083],shape:[.079,.115,.008,.13,.009],tone:[157,41,224,55],duck:true
  },
  // A low rolling four-on-the-floor with a three-note echo phrase in
  // counterpoint to the bass. The displaced hats move against the kick.
  'apex-current':{
    chords:chart([33,'min7'],[33,'min7'],[31,'add9'],[30,'min7'],[33,'min9'],[36,'maj7'],[35,'sus2'],[35,'dom7']),
    bass:[phrase({0:0,2:0,3:4,5:0,6:7,9:0,10:4,11:7,13:0,14:2}),phrase({0:0,1:4,3:0,5:7,7:4,9:0,10:7,12:0,14:4,15:1})],
    lead:[phrase({0:4,5:6,10:8,15:4}),phrase({2:7,7:2,9:4,12:1})],
    kick:[hits(0,4,8,12),hits(0,4,8,12,15)],snare:hits(4,12),hat:hits(1,2,6,7,10,11,14,15),counter:hits(3,6,9,12,15),
    form:['groove','theme','theme','lift','peak','bridge','build','theme','peak','lift','peak','outro'],
    mix:[.405,.18,.073,.225,.04,.069],shape:[.092,.19,.008,.16,.011],tone:[142,38,197,47],duck:true
  },
  // Hard-edged, clipped industrial chords and angular semitone walks.
  // The accent group runs 5+3+5+3, with a tighter four-beat chorus.
  'redline-signal':{
    chords:chart([31,'min7'],[31,'min7'],[32,'add9'],[31,'min7'],[29,'min9'],[34,'sus2'],[36,'halfdim'],[31,'min7']),
    bass:[phrase({0:0,1:0,3:1,5:7,6:0,8:0,9:4,11:1,13:7,14:2}),phrase({0:0,2:7,3:0,5:1,7:0,8:4,10:1,12:7,13:0,15:4})],
    lead:[phrase({0:1,1:6,5:2,8:1,10:7,13:6}),phrase({2:8,3:6,6:1,7:4,11:2,14:1})],
    kick:[hits(0,5,8,13),hits(0,4,8,12,15)],snare:hits(5,13),hat:hits(1,2,4,6,9,10,12,14),counter:hits(3,7,11,15),
    form:['groove','groove','lift','peak','theme','peak','bridge','build','peak','peak','peak','outro'],
    mix:[.455,.216,.072,.264,.039,.08],shape:[.06,.075,.004,.12,0],tone:[176,44,255,64],duck:true
  },
  // Expansive melodic trance: offbeat bass and a longer arpeggiated hook,
  // a genuinely quiet break, then a patient build into the last chorus.
  'midnight-boost':{
    chords:chart([35,'min9'],[31,'maj7'],[38,'add9'],[33,'sus4'],[40,'min7'],[31,'maj7'],[37,'min7'],[30,'dom7']),
    bass:[phrase({2:0,3:0,6:0,7:4,10:0,11:0,14:0,15:7}),phrase({2:0,3:7,6:0,7:4,10:0,11:2,14:7,15:5})],
    lead:[phrase({0:0,2:4,3:7,6:9,8:7,9:5,12:4,14:6}),phrase({0:4,1:7,4:10,5:9,7:7,10:5,12:9,15:8})],
    kick:[hits(0,4,8,12),hits(0,4,8,12,14)],snare:hits(4,12),hat:hits(2,3,6,7,10,11,14,15),counter:hits(1,5,9,13),
    form:['mist','groove','theme','lift','peak','lift','bridge','build','peak','peak','theme','outro'],
    mix:[.42,.19,.069,.235,.056,.087],shape:[.083,.16,.009,.21,.002],tone:[154,43,222,58],duck:true
  },
  // Fast broken-beat bass music: long sub answers, displaced snares and
  // tight percussion, leaving gaps in the lead rather than filling everything.
  'asphalt-velocity':{
    chords:chart([28,'min7'],[28,'min9'],[31,'min7'],[30,'sus2'],[33,'min7'],[32,'add9'],[35,'halfdim'],[28,'min7']),
    bass:[phrase({0:0,3:4,7:7,8:0,11:2,14:4}),phrase({0:0,2:7,5:4,8:0,10:7,13:2,15:5})],
    lead:[phrase({2:5,5:8,9:4,11:2,15:7}),phrase({0:8,3:5,6:2,10:4,12:1,14:3})],
    kick:[hits(0,6,10),hits(0,3,8,11,14)],snare:hits(4,12),hat:hits(1,2,3,6,7,9,10,11,14,15),counter:hits(2,7,13),
    form:['groove','theme','lift','peak','bridge','build','peak','theme','lift','peak','peak','outro'],
    mix:[.44,.22,.073,.245,.04,.08],shape:[.14,.095,.006,.12,.005],tone:[164,43,232,61],duck:true
  }
}

function edition(g,id,s,bar,i,t,envelope,flow,nitro){
  const {root,voice,scale}=s.chords[bar%s.chords.length],stage=s.form[bar>>2]
  const mist=stage==='mist',bridge=stage==='bridge',build=stage==='build',
    groove=stage==='groove',peak=stage==='peak',lift=stage==='lift',outro=stage==='outro'
  const sparse=mist||bridge,full=!sparse&&!build&&!outro,dynamic=full&&(peak||lift)
  const alternate=bar%4>=2,section=bar>>2
  const [kickLevel,snareLevel,hatLevel,bassLevel,padLevel,leadLevel]=s.mix
  const [bassDecay,leadDecay,leadAttack,padRelease,swing]=s.shape
  const [body,tail,punch,click]=s.tone
  const dt=nightCircuitStepLength[id],relative=t+(i%2?swing:0)
  const fade=outro?Math.max(.18,1-(bar-44)*.24):1
  const padAmp=padLevel*(sparse?1.12:peak?1.05:build?.84:1)*fade
  if(i===0)pads(g,root,voice,t,padAmp,dt*(outro?10:14),padRelease)
  const kickMask=s.kick[(alternate||peak)?1:0]
  if((sparse?i===0&&bar%2===0:outro?i<8&&bar<46&&on(kickMask,i):build?i%8===0||bar%4===3&&i%4===0:on(kickMask,i))){
    kick(g,t,body,tail,punch,click,kickLevel*(sparse?.60:build?.82:peak?1:.91)*fade,envelope)
    if(s.duck&&full&&i<=10)duck(g,t,padAmp,Math.min(.075,dt*.7))
  }
  if(!sparse&&(!outro||bar<46&&i<12)&&on(s.snare,i)){
    envelope(g.snare.volume,relative,snareLevel*(peak?1:.86)*fade,peak?.055:.081,.003)
    if(dynamic&&bar%4===3)envelope(g.snare.volume,relative+.019,snareLevel*.31,.038,.002)
  }
  if(!sparse&&!outro&&(on(s.hat,i)||(dynamic&&bar%2===1&&i===15))){
    envelope(g.hat.volume,relative,hatLevel*(i%4===2?1:.42)*(build?.7:1),i%4===2?.067:.026,.002)
  }
  // In the bridge, thin the bass line to its harmony roots and let the
  // pads breathe. Build to the same bass phrase at a higher density later.
  const bass=sparse?(i===0||i===10&&bar%2===1?0:null):s.bass[alternate?1:0][i]
  if(bass!==null&&(!outro||i<12)&&(!build||bar%4>=2||i%4===0||i===2||i===10)){
    note(g.bass,root+degree(scale,bass),relative,bassLevel*(sparse?.65:peak?1:.90)*fade,sparse?.33:bassDecay,.007,envelope)
  }
  const melody=s.lead[(alternate!==Boolean(section%2))?1:0][i]
  if(melody!==null&&(!groove||bar%4>=2)&&(!outro||i<9)&&(!sparse||i<7||bar%2===1&&i>=12)){
    note(g.lead,root+36+degree(scale,melody),relative,leadLevel*(sparse?.75:1)*(build?.82:1)*fade+flow*.012*fade,
      sparse?Math.min(.5,leadDecay*1.35):leadDecay,leadAttack,envelope)
  }
  if((full&&!groove||build&&bar%4>=2)&&on(s.counter,i)){
    // The counterline uses chord tones rather than doubling the motif.
    const v=voice[((i>>1)+bar)%4]
    note(g.shimmer,root+v+(peak?12:0),relative,.025+(dynamic?.016:0)+nitro*.018,peak?.09:.14,.008,envelope)
  }
  if((bar%4===3&&i===13)||(sparse&&bar%2===1&&i===11)){
    note(g.chime,root+48+degree(scale,bar%8===7?4:2),relative,.046*fade,sparse?.46:.24,.012,envelope)
  }
}
const schedulers=Object.freeze({'iron-circuit':iron,'black-signal':black,'ghost-port':ghost})
export function playNightCircuit(g,track,step,t,flow,nitro,envelope){
  // The caller validated the track and owns the looping audio clock.
  const bar=Math.floor(step/16),i=step%16
  if(Object.hasOwn(schedulers,track))schedulers[track](g,bar,i,t,envelope,flow,nitro)
  else edition(g,track,editions[track],bar,i,t,envelope,flow,nitro)
}
