import test from 'node:test'
import assert from 'node:assert/strict'
import {mountainRoute,passStorageKey,globalPassSuffix,hasPreviousPassLayout,tougeLength} from '../src/mountain-contract.js'
import {ghostHeader,poseSize,readTape,readLocalPassTape,stampTape,markLocalPassTape,storePose} from '../src/world-ghost.js'
import {saveLocalPassGhost,readLocalPassGhost} from '../src/local-pass-ghost.js'
import {readLocalPassBoard} from '../src/local-pass-board.js'
import {eclipseIndex,eclipseForks,eclipseBranchCenter,eclipseBranchBounds,eclipseCorridorBounds,eclipseSeparated} from '../src/course-design/eclipse-cathedral-contract.js'
import {boardKey} from '../bridge/leaderboard.js'
import {Drift} from '../src/drift.js'
import {PassRun} from '../src/pass-run.js'
import {PassRecorder} from '../src/leader-recorder.js'
import {startPass,activatePass,stepPass} from '../src/touge-run.js'
import {stepSeconds} from '../src/physics/version.js'


const row={name:'NOVA',time:32000,drift:100,car:'Kaido',handling:'sport',weather:'clear'}
const L=tougeLength,step=800
const motion={v:75,roll:0,steer:0,brake:0}
const station=(a,d)=>d===1?a:L-a
const kind=d=>d===1?'descent2':'ascent2'
function tape(d,lane=0,edit,index=eclipseIndex){
  const n=1+Math.ceil(row.time/step),bytes=new Uint8Array(ghostHeader+n*poseSize),view=new DataView(bytes.buffer)
  for(let i=0;i<n;i++){
    const a=L*i/(n-1),s=station(a,d)
    const pose={a,b:eclipseBranchCenter(s,lane),cut:false}
    edit?.(pose,s,i)
    storePose(view,ghostHeader+i*poseSize,pose.a,pose.b,0,0,0,motion,pose.cut)
  }
  return stampTape(bytes,{kind:kind(d),index,variant:1,duration:row.time,step,points:row.drift,weather:'clear',handling:'sport'})
}
test('world and local pose validator accept all three physical corridors both directions without drawing through gaps',()=>{
  let checked=0
  for(const direction of [1,-1])for(const lane of [-1,0,1]){
    const bytes=tape(direction,lane),trace=readTape(bytes.buffer,kind(direction),eclipseIndex,row,3)
    assert(trace,'exact current layout and full-displacement branch')
    assert.equal(bytes[24],0x47);assert.equal(bytes[25],3)
    for(let ms=0;ms<=row.time;ms+=25){
      const pose=trace.sample(ms,{}),s=station(pose.a,direction),bounds=eclipseCorridorBounds(s,pose.b)
      assert(pose.b>=bounds.min-.035&&pose.b<=bounds.max+.035,`${direction}/${lane}/${ms}/${pose.b}`)
      if(eclipseSeparated(s)){
        const target=eclipseBranchBounds(s,lane)
        assert(pose.b>=target.min-.035&&pose.b<=target.max+.035,'Branch-relative playback must never shortcut across a canyon')
      }
      checked++
    }
    const local=bytes.slice();assert(markLocalPassTape(local,kind(direction),eclipseIndex))
    assert(readLocalPassTape(local.buffer,kind(direction),eclipseIndex,row))
    assert.equal(readTape(local.buffer,kind(direction),eclipseIndex,row,3),null)
    assert.equal(readTape(bytes.buffer,kind(direction),eclipseIndex,row,2),null)
  }
  assert.equal(checked,7686)
})
test('phase-specific bounds reject canyon, wrong branch jumps and full-width values on a shared approach',()=>{
  const [,,start,end]=eclipseForks[0]
  for(const d of [1,-1]){
    for(const bad of [
      (p,s)=>{if(s<60)p.b=65}, // wide layout does not make start 149m wide
      (p,s)=>{if(s>=start&&s<=end)p.b=32}, // between actual branch and centre
      (p,s)=>{if(s>=start&&s<=end)p.b=75}, // outside actual outer edge
      (p,s,i)=>{if(s>=start&&s<=end&&i%2)p.b=eclipseBranchCenter(s,-1)} // impossible uncut branch transfer
    ])assert.equal(readTape(tape(d,1,bad).buffer,kind(d),eclipseIndex,row,3),null)
    const wrong=tape(d,1,undefined,16)
    assert.equal(readTape(wrong.buffer,kind(d),16,row,2),null,'No broad relaxation for every other route')
  }
})
test('old layout score bucket survives separately; world/local replay bytes cannot be relabelled',()=>{
  const current=mountainRoute(eclipseIndex)
  assert.deepEqual([current.layout,current.previousLayout,hasPreviousPassLayout(eclipseIndex)],[3,2,true])
  assert.equal(globalPassSuffix('descent2',eclipseIndex),'15/layout3')
  assert.equal(boardKey(new URL('https://invalid.test/records-v1/descent2/clear/standard/15/layout2')),null)
  assert.equal(boardKey(new URL('https://invalid.test/records-v1/descent2/clear/standard/15/layout3')).layout,3)
  const before=passStorageKey('descent2','all','standard',eclipseIndex,true),fresh=passStorageKey('descent2','all','standard',eclipseIndex)
  assert.equal(before,'highway.descent2.layout2/all/standard/15')
  assert.equal(fresh,'highway.descent2.layout3/all/standard/15')
  const rows={time:[row],drift:[row]},old=tape(1),map=new Map([[before,JSON.stringify(rows)]])
  const storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)}
  // Layout2 centre film has a plausible position on the new centre route;
  // the source layout mark, not a lane-coordinate heuristic, refuses it.
  old[25]=2
  assert.equal(readTape(old.buffer,kind(1),eclipseIndex,row,3),null)
  assert.equal(markLocalPassTape(old,kind(1),eclipseIndex),false)
  old[24]=0x4c
  assert.equal(readLocalPassTape(old.buffer,kind(1),eclipseIndex,row),null)
  const board={index:eclipseIndex,direction:1,city:false,division:'standard',forecast:'clear'}
  assert.equal(saveLocalPassGhost(board,row,old,['time'],storage),false)
  assert.deepEqual(readLocalPassBoard('descent2','standard',eclipseIndex,false,storage),{time:[],drift:[]})
  const kept=readLocalPassBoard('descent2','standard',eclipseIndex,true,storage)
  assert.equal(kept.time[0].name,row.name)
  assert.equal(map.get(before),JSON.stringify(rows))
  assert.equal(map.has(fresh),false)
  assert(saveLocalPassGhost(board,row,tape(1,-1),['time'],storage))
  assert(readLocalPassGhost(board,row,'time',storage))
  assert.equal(readLocalPassGhost({...board,previous:true},row,'time',storage),null)
  assert.equal(map.get(before),JSON.stringify(rows))
})

test('an accepted recovery cut never sweeps its optical car across an empty canyon',()=>{
  const moveAt=10 // station 600: the first authored widened split is fully open
  const bytes=tape(1,-1,(p,s,i)=>{
    if(i>=moveAt)p.b=eclipseBranchCenter(s,1)
    if(i===moveAt)p.cut=true
  })
  const trace=readTape(bytes.buffer,kind(1),15,row,3)
  assert(trace)
  assert(trace.cutAt(moveAt))
  assert(trace.sample(moveAt*step-1,{}).b< -55)
  assert(trace.sample(moveAt*step,{}).b>55)
  for(let ms=(moveAt-1)*step;ms<moveAt*step;ms+=10){
    const pose=trace.sample(ms,{}),bounds=eclipseBranchBounds(pose.a,-1)
    assert(pose.b>=bounds.min-.035&&pose.b<=bounds.max+.035)
  }
})

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const ease=t=>{t=clamp(t,0,1);return t*t*t*(10+t*(-15+6*t))}
const forks=d=>d===1?eclipseForks:[...eclipseForks].reverse().map(f=>[...f].reverse().map(q=>L-q))
function desired(s,d,a,b){
  const stretches=forks(d),merge=stretches[0][4]+15,split=stretches[1][1]-45
  return eclipseBranchCenter(station(s,d),(a+(b-a)*ease((s-merge)/(split-merge)))*ease(s/(stretches[0][1]-40)))
}
function command(g,d,a,b){
  const p=g.player,v=p.dynamics,t=s=>desired(s,d,a,b),s=p.s
  const curvature=g.course.curvature(s+5),factor=Math.max(.5,1-curvature*p.x),along=p.v/factor
  const dx=(t(s+.25)-t(s-.25))/.5,dd=(t(s+.25)-2*t(s)+t(s-.25))/.0625
  const turn=curvature*p.v*p.v/factor+dd*along*along-1.10*(p.x-t(s))-3.4*(p.vx-dx*along)
  const angle=turn*g.setup.wheelbase/Math.max(100,p.v**2),scale=.86*(1-.91*p.v**2/(135+p.v**2))
  return {steer:clamp((angle+(p.slip+.13*v.yawRate)*.65)/(g.setup.lock*scale),-1,1),
    throttle:clamp(.13+.5*(24-p.v),0,1),brake:clamp(.3*(p.v-24-.25),0,.5)}
}
test('real scoring laps can record and replay the new two-fork choices, not just synthetic coordinates',()=>{
  let recordings=0,samples=0
  for(const direction of [1,-1])for(const a of [-1,0,1])for(const b of [-1,0,1]){
    const game=new Drift(668,2)
    assert(startPass(game,'practice',direction,{index:eclipseIndex}))
    let finish,bytes
    const run=new PassRun((r,t)=>{finish=r;bytes=t},new PassRecorder())
    run.bind(game,eclipseIndex)
    assert(activatePass(game,{throttle:.6}))
    for(let i=0;i<20000&&!finish;i++){
      game.step(stepSeconds,command(game,direction,a,b));run.tick(game);stepPass(game)
    }
    const label=[direction,a,b].join('/')
    assert(finish?.valid&&bytes,label+' real finish/film')
    assert.equal(game.hits,0,label)
    const trace=readTape(bytes.buffer,kind(direction),eclipseIndex,{...finish,name:'Actual fixture',weather:'clear'},3)
    assert(trace,label+' physical recorded poses accepted')
    for(let ms=0;ms<=trace.duration;ms+=trace.step){
      const pose=trace.sample(ms,{}),physical=station(pose.a,direction),box=eclipseCorridorBounds(physical,pose.b)
      assert(pose.b>=box.min-.035&&pose.b<=box.max+.035,label)
      for(const [i,f] of forks(direction).entries())if(pose.a>f[2]+10&&pose.a<f[3]-10)
        assert.equal(box.lane,i?b:a,label)
      samples++
    }
    recordings++
  }
  assert.equal(recordings,18)
  assert(samples>35000)
  console.log('Cathedral real world films',JSON.stringify({recordings,samples}))
})
