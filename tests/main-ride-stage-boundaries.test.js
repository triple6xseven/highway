import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8')
// Exercise the actual user-facing callback with controlled slow subsystems.
// This also catches timing checks accidentally moved across real work.
const animate=main.slice(main.indexOf('function animate(now){'),main.indexOf('\nfunction setTeam('))
function fixture({recording=false,details=recording,capped=false,hidden=false,replay=false,overloadPause=false,guard=false,ride={}}={}){
  let wall=100,reads=0,from=0,kind
  const marks=new Map(),events=[]
  const work=(name,ms,output)=>()=>{events.push(name);wall+=ms;return output}
  const record=Object.assign((...args)=>{
    const stage=args.length===1?'entry':args[2]===undefined?'simLog':'drawLog'
    work(stage,{entry:10,simLog:1,drawLog:2}[stage])()
  },{active:recording,idle:work('idle',0),skip:work('skippedLog',9),hud:work('finishLog',24)})
  if(details)record.timing={
    begin(now){assert.equal(now,100);from=wall},
    mark(index){marks.set(index,wall-from);from=wall},
    end(value){kind=value;marks.set(11,wall-from)}
  }
  const iosOverload=guard?{sample:work('guard',0,true),reset:work('resetGuard',0)}:null
  const env={recordRide:record,lost:false,document:{hidden},playing:()=>!replay&&!overloadPause,split:null,pair:null,iosOverload,overloadPause,
    pollGamepad:work('padAndRadio',20),padMirror:false,radio:{audition:false,menuMusic:false},audioCheck:101,last:0,
    phase:overloadPause?'pause':'drive',replay:{active:replay,draw:work('replay',11)},idleTime:0,
    performance:{now(){reads++;return wall}},clock:{ticks:0},scrub:()=>false,run:work('sim',7),phoneFeel:null,
    stats:{simulation:work('simStats',2),gpu:{begin:work('gpuSetup',40,true),end:work('gpuEnd',4)},record:work('drawStats',4)},
    world:{target:30,renderer:{},markers:work('markers',0),adapt:work('adapt',200,true),warmCockpit:work('warm',25,true),draw:work('draw',22)},
    pacer:{due:()=>!capped},dirtyFrame:overloadPause,race:{city:true,player:{},...ride},pause:work('pause',0),driverPending:()=>true,sync:work('sync',5),
    workshop:{showroom:{}},saved:{graphics:{}},device:{tier:'standard'},driveStats:{hidden:true},wheel:{enabled:false},
    wheelMeter:{hidden:true},visibleView:()=> 'driver',meet:{studio:false},inCabin:()=>false,standings:{pace:()=>null},
    cityMap:{},lobbyProfile:{},rewind:{},touchLayout:{},underwater:()=>false,label:null,input:{look:{tick:()=>null}},rev:{},flow:0,hud:work('hud',2),fps:{draw:work('fps',1)}}
  runInNewContext(`${animate}\nanimate(100)`,env)
  return {reads,kind,marks,events}
}

test('marks run around actual callback phases and include the FPS strip before done',()=>{
  const run=fixture({recording:true})
  assert.equal(run.kind,1)
  assert.deepEqual([...run.marks],[
    [0,10],[1,20],[2,7],[3,3],[4,200],[5,30],[6,40],[7,26],[8,6],[9,2],[10,24],[11,1]])
  assert.equal(run.reads,6,'only the pre-existing high-resolution clock reads in main')
  assert.deepEqual(run.events,fixture({recording:true,details:false}).events)
})

test('ordinary play has no detailed clock, no timer probe and no new work',()=>{
  const run=fixture()
  assert.equal(run.reads,4,'existing sim and render stopwatches only')
  assert.equal(run.marks.size,0)
  assert.ok(!run.events.includes('gpuSetup')&&!run.events.includes('finishLog'))
  assert.ok(run.events.includes('sim')&&run.events.includes('draw')&&run.events.includes('hud'))
})

test('cap skips, replay and hidden callbacks cannot masquerade as submitted driving',()=>{
  const skipped=fixture({recording:true,capped:true})
  assert.equal(skipped.kind,2)
  assert.deepEqual([...skipped.marks],[[0,10],[1,20],[2,7],[3,3],[10,9],[11,0]])
  assert.ok(!skipped.events.includes('adapt')&&!skipped.events.includes('draw'))
  const hidden=fixture({recording:true,hidden:true})
  assert.equal(hidden.kind,0)
  assert.deepEqual(hidden.events,['entry'])
  const replay=fixture({recording:true,replay:true})
  assert.equal(replay.kind,0)
  assert.ok(replay.events.includes('replay')&&!replay.events.includes('draw'))
})

test('protective pause keeps diagnostics and input but never submits a dirty scene',()=>{
  const paused=fixture({recording:true,overloadPause:true})
  assert.equal(paused.kind,0)
  assert.deepEqual(paused.events,['entry','idle','padAndRadio'])
})

test('guard stops an overloaded solo City frame before sim and draw but stays out of race modes',()=>{
  const solo=fixture({guard:true})
  assert.deepEqual(solo.events,['entry','padAndRadio','guard','pause'])
  const excluded=[{city:false},{player:{ridge:true}},{player:{airborne:true}},{course:{},pass:{}},
    {match:{online:true}},{openLAN:{}},{arena:{active:true}},{events:{pulse:1}},{daily:{}}]
  for(const ride of excluded){
    const sample=fixture({guard:true,ride})
    assert.ok(sample.events.includes('resetGuard')&&sample.events.includes('draw'))
    assert.ok(!sample.events.includes('pause'))
  }
})
