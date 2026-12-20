import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8')
// Exercise the actual user-facing callback with controlled slow subsystems.
// This also catches timing checks accidentally moved across real work.
const animate=main.slice(main.indexOf('function animate(now){'),main.indexOf('\nfunction setTeam('))
function fixture({recording=false,details=recording,gpu=false,capped=false,hidden=false,replay=false,orbit=false,phone=false,ridge=false,fpsMode=undefined,saver=false,drawThrows=false}={}){
  let wall=100,reads=0,from=0,kind,pacing
  const marks=new Map(),events=[]
  const work=(name,ms,output)=>()=>{events.push(name);wall+=ms;return output}
  const record=Object.assign((...args)=>{
    const stage=args.length===1?'entry':args[2]===undefined?'simLog':'drawLog'
    work(stage,{entry:10,simLog:1,drawLog:2}[stage])()
  },{active:recording,wantsGpu:gpu,idle:work('idle',0),skip:work('skippedLog',9),hud:work('finishLog',24)})
  if(details)record.timing={
    begin(now){assert.equal(now,100);from=wall},
    mark(index){marks.set(index,wall-from);from=wall},
    end(value){kind=value;marks.set(11,wall-from)}
  }
  const env={orbitSession:orbit?{frame:work('orbit',6),suspend:work('orbitSuspended',0)}:null,recordRide:record,lost:false,document:{hidden},playing:()=>!replay,split:null,pair:null,
    pollGamepad:work('padAndRadio',20),padMirror:false,radio:{audition:false,menuMusic:false},audioCheck:101,last:0,
    phase:'drive',replay:{active:replay,draw:work('replay',11)},idleTime:0,
    performance:{now(){reads++;return wall}},clock:{ticks:0},scrub:()=>false,run:work('sim',7),phoneFeel:null,
    stats:{simulation:work('simStats',2),gpu:{begin:work('gpuSetup',40,true),end:work('gpuEnd',4)},record:work('drawStats',4)},
    world:{target:30,renderer:{},requestCityVisuals:()=> 'ready',adapt:work('adapt',200,true),warmCockpit:work('warm',25,true),draw:drawThrows?()=>{work('draw',22)();throw Error('draw failed')}:work('draw',22)},
    pacer:{due:(...opts)=>{pacing=opts;return !capped}},dirtyFrame:false,race:{city:true,player:{ridge}},driverPending:()=>true,sync:work('sync',5),
    workshop:{showroom:{}},saved:{graphics:{target:fpsMode,saver}},device:{tier:'standard',ios:phone},driveStats:{hidden:true},wheel:{enabled:false},
    wheelMeter:{hidden:true},visibleView:()=> 'driver',meet:{studio:false},inCabin:()=>false,standings:{pace:()=>null},
    cityMap:{},underwater:()=>false,input:{look:{tick:()=>null}},rev:{preview:()=>null},flow:0,hud:work('hud',2),fps:{draw:work('fps',1)}}
  let error
  try{runInNewContext(`${animate}\nanimate(100)`,env)}catch(e){if(!drawThrows)throw e;error=e.message}
  return {reads,kind,marks,events,pacing,error}
}

test('marks run around actual callback phases and include the FPS strip before done',()=>{
  const run=fixture({recording:true,gpu:true})
  assert.equal(run.kind,1)
  assert.deepEqual([...run.marks],[
    [0,10],[1,20],[2,7],[3,3],[4,200],[5,30],[6,40],[7,26],[8,6],[9,2],[10,24],[11,1]])
  assert.equal(run.reads,6,'only the pre-existing high-resolution clock reads in main')
  assert.deepEqual(run.events,fixture({recording:true,details:false,gpu:true}).events)
})

test('default recording keeps CPU stages without enabling the GPU timer',()=>{
  const run=fixture({recording:true})
  assert.equal(run.kind,1)
  assert.equal(run.marks.get(6),0)
  assert.equal(run.marks.get(7),22)
  assert.equal(run.marks.get(10),24)
  assert.ok(run.events.includes('finishLog')&&!run.events.includes('gpuSetup')&&!run.events.includes('gpuEnd'))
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

test('Orbit owns the existing renderer and never advances the suspended City ride or its recorder',()=>{
  const playing=fixture({recording:true,orbit:true})
  assert.deepEqual(playing.events,['orbit'])
  assert.equal(playing.reads,0)
  assert.equal(playing.marks.size,0)
  const hidden=fixture({recording:true,orbit:true,hidden:true})
  assert.deepEqual(hidden.events,['orbitSuspended'])
})

test('only Auto on a phone pass protects scarce callbacks in the driving loop',()=>{
  assert.equal(fixture({phone:true,ridge:true,fpsMode:'auto'}).pacing[2],true)
  for(const options of [
    {ridge:true,fpsMode:'auto'},{phone:true,fpsMode:'auto'},
    {phone:true,ridge:true,fpsMode:'30'},{phone:true,ridge:true,fpsMode:'auto',saver:true}
  ])assert.equal(fixture(options).pacing[2],false)
})

test('a failed draw still closes its opted-in GPU timer',()=>{
  const run=fixture({recording:true,gpu:true,drawThrows:true})
  assert.equal(run.error,'draw failed')
  assert.equal(run.kind,0)
  assert.equal(run.events.filter(x=>x==='gpuEnd').length,1)
  assert.ok(run.events.indexOf('gpuEnd')>run.events.indexOf('draw'))
  const ordinary=fixture({drawThrows:true})
  assert.ok(!ordinary.events.includes('gpuSetup')&&!ordinary.events.includes('gpuEnd'))
})
