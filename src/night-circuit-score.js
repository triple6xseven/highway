// Night Circuit — three original in-game radio scores.
// These are authored note, rhythm and articulation patterns. They are not
// recordings, transcriptions, remixes, or replicas of any outside song.
// A complete arrangement is 48 bars; only the existing reusable voices
// receive events. No files, network source, timers or extra oscillators.

export const nightCircuitTrackIds=Object.freeze(['iron-circuit','black-signal','ghost-port'])
const tempo=Object.freeze({'iron-circuit':136,'black-signal':108,'ghost-port':148})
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
const schedulers=Object.freeze({'iron-circuit':iron,'black-signal':black,'ghost-port':ghost})
export function playNightCircuit(g,track,step,t,flow,nitro,envelope){
  // The caller validated the track and owns the looping audio clock.
  schedulers[track](g,Math.floor(step/16),step%16,t,envelope,flow,nitro)
}
