// The menu route starts at rest, uses ribbon physics and needs its own
// input trace. Replay every drive from scratch before writing any poses.
import assert from 'node:assert/strict'
import {Drift} from '../src/drift.js'
import {setWeather} from '../src/conditions.js'
import {stepSeconds} from '../src/physics/version.js'
import {passes} from '../src/touge-track.js'
import {startPass,activatePass,passCommand,stepPass} from '../src/touge-run.js'
import {PassRun} from '../src/pass-run.js'
import {passTable,validFinish} from '../src/pass-standings.js'
import {PassRecorder} from '../src/leader-recorder.js'
import {markLocalPassTape,readLocalPassTape,readTape} from '../src/world-ghost.js'
import {sharedPassCount} from '../src/mountain-contract.js'
import {orbitalReferenceInput} from './orbital-reference-input.js'
import {writePractice,writeExtraPractice} from './practice-pack.mjs'

const weather='clear',cards=[]
const extra=process.argv.includes('--local-extra')
function drive(index,direction,slide,commands=[]){
  // Saltglass's time lines use the stock Orbit rather than relabelling a Kaido trace.
  const variant=extra&&index===sharedPassCount&&!slide?3:1
  const game=new Drift(668,variant),p=game.player
  assert(startPass(game,'practice',direction,{index,preset:'sport'}))
  setWeather(game,weather)
  const {curvature}=game.course
  let finish,tape,sign=0,release=0,cool=0
  const orbital=index===14?orbitalReferenceInput(direction,slide):null
  const run=new PassRun((r,b)=>{finish=r;tape=b},new PassRecorder())
  run.bind(game,index)
  for(let i=0;i<32000&&!finish;i++){
    if(i===commands.length&&orbital)commands.push(orbital(game))
    else if(i===commands.length){
      let target=slide?25:28
      for(let d=0;d<=68;d+=4){
        const bend=Math.abs(curvature(p.s+d))
        target=Math.min(target,Math.sqrt((slide?7.25:8.1)/(bend+.00005)+Math.max(d-7,0)*12))
      }
      const input={
        throttle:Math.min(1,Math.max(0,.13+.5*(target-p.v))),
        brake:Math.min(.5,Math.max(0,.3*(p.v-target-.25)))
      }
      // Line control from road-relative lateral offset, heading and yaw.
      const speed=Math.max(9,p.v)
      const rate=(curvature(p.s+5)*speed*speed-1.6*p.x-2.85*p.vx)/speed
      const angle=rate*(game.setup.wheelbase/speed+.067)+.115*(rate-p.dynamics.yawRate)-.16*p.slip
      const rack=game.setup.lock*.86*(1-.91*speed*speed/(135+speed*speed))
      input.steer=Math.min(1,Math.max(-1,angle/rack))
      if(slide&&game.time>=cool&&p.v>14&&Math.abs(curvature(p.s+5))>.004&&Math.abs(p.x)<1.7){
        release=game.time+.207
        cool=game.time+3.8
        sign=Math.sign(curvature(p.s+5))
      }
      if(game.time<release){
        input.handbrake=1
        input.steer=.79*sign
      }
      commands.push(input)
    }
    const input=commands[i]
    if(activatePass(game,input)){
      game.step(stepSeconds,passCommand(game,input))
      stepPass(game)
      run.tick(game)
    }
  }
  const label=[index,direction,slide?'drift':'time'].join(' ')
  assert.equal(game.hits,0,label+' contact')
  assert(finish?.valid&&finish.forecast===weather&&tape,label+' incomplete')
  if(slide)assert(finish.drift>0,label+' did not slide')
  const entry=validFinish({...finish,name:'ReflexCore'},'standard')
  const kind=passTable(direction)
  if(extra)assert(markLocalPassTape(tape,kind,index),label+' local layout')
  const decode=extra?readLocalPassTape:readTape
  assert(entry&&decode(tape.buffer,kind,index,{...entry,weather}),label+' recording')
  return {board:[kind,weather,'standard',index].join('/'),course:passes[index][0],entry,tape:Buffer.from(tape).toString('base64')}
}
const start=extra?sharedPassCount:0,end=extra?sharedPassCount+7:sharedPassCount
for(let i=start;i<end;i++){
  for(const slide of [false,true])for(const direction of [-1,1]){
    const commands=[]
    const first=drive(i,direction,slide,commands)
    const second=drive(i,direction,slide,Object.freeze(commands))
    assert.deepEqual(first,second)
    cards.push(first)
  }
}
if(extra)writeExtraPractice(cards)
else writePractice(cards,false)
console.log(JSON.stringify(cards.map(({tape,...card})=>card),null,2))
