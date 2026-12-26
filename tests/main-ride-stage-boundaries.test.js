import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {SoloPhonePressure} from '../src/solo-phone-pressure.js'
import {mobileRideDelta,recoveryGap} from '../src/mobile-frame-recovery.js'
import {Pacer,ridePacingGuard} from '../src/graphics.js'
import {titleTapeEnabled} from '../src/title-tape.js'
import {basslineIndex} from '../src/course-design/bassline-highway.js'
import {basslineRide,passRadioOwner} from '../src/pass-audio-route.js'
import {mountainRoute} from '../src/mountain-contract.js'

const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8')
// Exercise the actual user-facing callback with controlled slow subsystems.
// This also catches timing checks accidentally moved across real work.
const animate=main.slice(main.indexOf('function animate(now){'),main.indexOf('\nfunction setTeam('))
function fixture({recording=false,details=recording,gpu=false,capped=false,hidden=false,pageClosed=false,pageFrozen=false,replay=false,phone=false,android=false,city=true,ridge=false,course=null,wide=false,paired=false,target=30,fpsMode=undefined,saver=false,drawThrows=false,frameTimes=[100],beforeFrame}={}){
  let wall=100,reads=0,from=0,kind,pacing,adaptation
  const deltas=[],spectrumCalls=[],radioUpdates=[]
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
  const env={remoteLab:null,ridePacingGuard,recordRide:record,titleTapeEnabled,basslineRide,phonePressure:new SoloPhonePressure(),mobileRideDelta,recoveryGap,rewind:{active:false},lost:false,graphicsPage:{closed:pageClosed,hidden:pageClosed||pageFrozen},document:{hidden},playing:()=>!replay&&env.phase==='drive',split:null,pair:paired?{active:true,cap:30,poll(){},audio(){},draw(){}}:null,
    pollGamepad:work('padAndRadio',20),padMirror:false,radio:{audition:false,menuMusic:false},audioCheck:101,audioGate:{},last:0,
    phase:'drive',replay:{active:replay,draw:work('replay',11)},idleTime:0,
    performance:{now(){reads++;return wall}},clock:{ticks:0},scrub:()=>false,run(dt){deltas.push(dt);work('sim',7)()},phoneFeel:null,
    stats:{simulation:work('simStats',2),gpu:{begin:work('gpuSetup',40,true),end:work('gpuEnd',4)},record:work('drawStats',4)},
    world:{target,widePassPacing:wide,renderer:{},requestCityVisuals:()=> 'ready',markers(){},adapt(...args){adaptation=args;return work('adapt',200,true)()},warmCockpit:work('warm',25,true),draw:drawThrows?()=>{work('draw',22)();throw Error('draw failed')}:work('draw',22)},
    pacer:{due:(...opts)=>{pacing=opts;return !capped}},dirtyFrame:false,race:{city,course,player:{ridge}},localFlight:()=>false,driverPending:()=>true,sync:work('sync',5),
    workshop:{showroom:{}},saved:{graphics:{target:fpsMode,saver}},device:{tier:'standard',ios:phone,android},driveStats:{hidden:true},wheel:{enabled:false},
    wheelMeter:{hidden:true},cameraLab:{id:'off'},visibleView:()=> 'driver',meet:{studio:false},inCabin:()=>false,standings:{pace:()=>null},reflex:{pose:()=>null},
    touchLayout:{},lobbyProfile:{},hangar:{},showAssist:()=>events.push('assistChanged'),notify:()=>events.push('pressureWarning'),
    pause(){events.push('pressurePause');env.phase='pause';env.cityMap.visible=false},
    cityMap:{},streams:{pickerOpen:false,orbital(){},reactive(){},update(phase){radioUpdates.push(phase)},spectrum(now,enabled){spectrumCalls.push([now,enabled]);return {bands:new Float32Array(16),pulse:0,active:false}}},basslineDescentIndex:basslineIndex,label:null,underwater:()=>false,input:{manualDriveActive:()=>false,look:{tick:()=>null}},rev:{preview:()=>null},flow:0,hud:work('hud',2),fps:{draw:work('fps',1)}}
  env.syncPassRadio=passRadioOwner(env.streams)
  env.syncPassRadio(env.race,env.phase)
  let error
  try{
    const frame=runInNewContext(`${animate}\nanimate`,env)
    frameTimes.forEach((now,index)=>{beforeFrame?.(env,index);frame(now)})
  }catch(e){if(!drawThrows)throw e;error=e.message}
  return {reads,kind,marks,events,pacing,adaptation,error,deltas,spectrumCalls,radioUpdates,phase:env.phase,mapOpen:env.cityMap.visible}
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

test('a filming preview borrows chase only on a live compatible seat',()=>{
  function cameraCase(options={},alter=()=>{}){
    const rendered=[]
    fixture({...options,beforeFrame(env){
      env.cameraLab.id='lab-pocket-arc';alter(env)
      const draw=env.world.draw
      env.world.draw=(...args)=>{rendered.push(args[2]);return draw(...args)}
    }})
    return rendered
  }
  assert.deepEqual(cameraCase(),['chase'])
  assert.deepEqual(cameraCase({paired:true}),['driver'])
  for(const key of ['lookBack','worldReplay','cinematic'])assert.deepEqual(cameraCase({},e=>{e.race[key]=true}),['driver'])
  assert.deepEqual(cameraCase({},e=>{e.race.player.prototype=true}),['driver'])
  assert.deepEqual(cameraCase({},e=>{e.meet.studio=true}),['driver'])
})

test('an active device lab owns the callback without running the saved car, HUD or ride recorder',()=>{
  let labCalls=0
  const run=fixture({recording:true,beforeFrame(env){env.remoteLab={frame(){labCalls++;return true}}}})
  assert.equal(labCalls,1);assert.deepEqual(run.events,[]);assert.equal(run.reads,0)
  assert.equal(run.kind,undefined)
})
test('ordinary play has no detailed clock, no timer probe and no new work',()=>{
  const run=fixture()
  assert.equal(run.reads,4,'existing sim and render stopwatches only')
  assert.equal(run.marks.size,0)
  assert.ok(!run.events.includes('gpuSetup')&&!run.events.includes('finishLog'))
  assert.ok(run.events.includes('sim')&&run.events.includes('draw')&&run.events.includes('hud'))
})

test('only an actual Bassline driving submission samples the existing radio spectrum',()=>{
  const route={index:basslineIndex,direction:1}
  assert.deepEqual(fixture({city:false,course:route}).spectrumCalls,[[100,true]])
  assert.deepEqual(fixture({city:false,course:route,capped:true}).spectrumCalls,[])
  assert.deepEqual(fixture({city:false,course:{index:14,direction:1}}).spectrumCalls,[])
  const native=fixture({frameTimes:[100,116,132,148],beforeFrame(e,i){
    e.race.player.ridge=mountainRoute(basslineIndex).pose
    e.race.player.climb=i===0||i===3?40:100
  }})
  assert.deepEqual(native.spectrumCalls,[[116,true],[132,true]])
  assert.deepEqual(native.radioUpdates,['drive','drive'],'only entering and exiting the native mountain refresh the audio state')
})

test('cap skips, replay and hidden callbacks cannot masquerade as submitted driving',()=>{
  const skipped=fixture({recording:true,capped:true})
  assert.equal(skipped.kind,2)
  assert.deepEqual([...skipped.marks],[[0,10],[1,20],[2,7],[3,3],[10,9],[11,0]])
  assert.ok(!skipped.events.includes('adapt')&&!skipped.events.includes('draw'))
  const hidden=fixture({recording:true,hidden:true})
  assert.equal(hidden.kind,undefined)
  assert.deepEqual(hidden.events,[],'A hidden page must not collect even an entry sample')
  assert.deepEqual([...hidden.marks],[])
  const replay=fixture({recording:true,replay:true})
  assert.equal(replay.kind,0)
  assert.ok(replay.events.includes('replay')&&!replay.events.includes('draw'))
})

test('visible result rankings can settle without WebGL, but never while the page is parked',()=>{
  let settled=0
  const beforeFrame=env=>{env.phase='results';env.lost=true;env.settleResults=()=>settled++}
  for(const options of [{hidden:true},{pageFrozen:true},{pageClosed:true}]){
    fixture({...options,beforeFrame})
    assert.equal(settled,0)
  }
  const visible=fixture({beforeFrame})
  assert.equal(settled,1)
  assert(!visible.events.includes('sim')&&!visible.events.includes('draw'))
})

test('Orbital Descent follows the ordinary Downhill simulation, renderer, and recorder',()=>{
  const orbital=fixture({recording:true,city:false,course:{index:14,direction:1}})
  const other=fixture({recording:true,city:false,course:{index:13,direction:1}})
  assert.equal(orbital.adaptation[2],true)
  assert.equal(orbital.kind,1)
  assert(orbital.events.includes('sim')&&orbital.events.includes('draw')&&orbital.events.includes('finishLog'))
  assert.deepEqual(orbital.events,other.events)
  assert.deepEqual(orbital.marks,other.marks)
})

test('single-view phone Auto and Saver protect scarce callbacks in the actual driving loop',()=>{
  for(const options of [
    {phone:true},{android:true},{phone:true,city:false},{android:true,city:false},{phone:true,ridge:true}
  ]){
    const {pacing,adaptation}=fixture({...options,fpsMode:'auto'})
    assert.equal(pacing[2],true)
    assert.equal(adaptation[2],!!options.ridge,'only mountain rides get the mountain budget')
    assert.equal(adaptation[3],true,'flat driving passes the phone cadence policy too')
  }
  assert.equal(fixture({phone:true,ridge:true,wide:true,fpsMode:'auto'}).pacing[2],'wide')
  const uncapped=fixture({phone:true,target:60,fpsMode:'auto'})
  assert.equal(uncapped.pacing[2],false,'the pacer does not intervene without a 30 FPS target')
  assert.equal(uncapped.adaptation[3],true,'budget still measures scarce uncapped arrivals')
  for(const options of [
    {fpsMode:'auto'},{city:false,fpsMode:'auto'},{ridge:true,fpsMode:'auto'},
    {phone:true,ridge:true,fpsMode:'30'},{phone:true,fpsMode:'60',target:60},
    {phone:true,fpsMode:'120',target:120},{fpsMode:'auto',saver:true},
    {phone:true,fpsMode:'auto',saver:true,paired:true},
    {android:true,fpsMode:'auto',paired:true}
  ]){
    const {pacing,adaptation}=fixture(options)
    assert.equal(pacing[2],false)
    assert.equal(adaptation[3],false)
  }
  for(const options of [{phone:true},{android:true}]){
    const {pacing,adaptation}=fixture({...options,saver:true,city:false,course:{index:14}})
    assert.deepEqual(pacing,[100,30,'saver'])
    assert.equal(adaptation[3],false,'Saver does not inherit Auto quality adaptation')
  }
})

test('compact Android Auto spends its 30 Hz slots on uneven browser callbacks without touching fixed caps',()=>{
  const compact={android:true,fpsMode:'auto',beforeFrame(env){
    env.device.tier='compact';env.saved.quality='auto';env.world.requestedTarget=30
  }}
  const mode=fixture(compact).pacing[2]
  assert.equal(mode,'saver','a permanent automatic compact cap needs the bounded slot recovery')
  assert.equal(fixture({...compact,fpsMode:'30'}).pacing[2],false)
  assert.equal(fixture({...compact,paired:true}).pacing[2],false)
  assert.equal(fixture({...compact,wide:true}).pacing[2],'wide')
  const temporary=fixture({...compact,beforeFrame(env){compact.beforeFrame(env);env.world.requestedTarget=60}})
  assert.equal(temporary.pacing[2],true,'a temporary adaptive cap must not change its probe behavior')
  function measure(guard,cycle){
    const pacer=new Pacer(),draws=[]
    let t=1000
    for(let i=0;i<800;i++){
      t+=cycle[i%cycle.length]*1000/60
      if(pacer.due(t,30,guard)&&i>=160)draws.push(t)
    }
    const gaps=draws.slice(1).map((t,i)=>t-draws[i]).sort((a,b)=>a-b)
    return {hz:(draws.length-1)*1000/(draws.at(-1)-draws[0]),p95:gaps[Math.ceil(.95*gaps.length)-1]}
  }
  const cycle=[1,2,1,2,1,3],old=measure(true,cycle),next=measure(mode,cycle)
  assert(old.hz<19&&old.p95>66,'negative control reproduces missed submissions')
  assert(next.hz>29.5&&next.hz<30.1&&next.p95<51)
  for(const regular of [[1],[2]])assert(Math.abs(measure(mode,regular).hz-30)<.12)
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


const slowFrames=count=>Array.from({length:count},(_,i)=>100+i*250)
test('slow phone callbacks never dismiss existing drive overlays',()=>{
  for(const [owner,status] of [['cityMap','visible'],['standings','visible'],['lobbyProfile','visible'],
    ['meet','studio'],['hangar','visible'],['touchLayout','editing'],['streams','pickerOpen']]){
    const covered=fixture({phone:true,frameTimes:slowFrames(26),beforeFrame(env){env[owner][status]=true}})
    assert.equal(covered.phase,'drive',owner+' must retain interaction ownership')
    assert(!covered.events.includes('pressurePause'))
  }
})
test('slow-frame windows never interrupt City; sustained uncovered pressure only warns',()=>{
  const during=fixture({phone:true,frameTimes:slowFrames(36),
    beforeFrame(env,i){env.cityMap.visible=i>=12&&i<24}})
  assert.equal(during.phase,'drive','No immediate auto-pause on closing the map')
  const after=fixture({phone:true,frameTimes:slowFrames(45),
    beforeFrame(env,i){env.cityMap.visible=i>=12&&i<24}})
  assert.equal(after.phase,'drive')
  assert.equal(after.events.filter(x=>x==='pressureWarning').length,1)
  assert(!after.events.includes('pressurePause')&&!after.events.includes('assistChanged'))
  assert.equal(after.mapOpen,false)
})

test('held and released manual controls continue driving under sustained pressure',()=>{
  const during=fixture({phone:true,frameTimes:slowFrames(50),
    beforeFrame(env,i){env.input.manualDriveActive=()=>i>=12&&i<38}})
  assert.equal(during.phase,'drive','No immediate auto-pause on releasing held controls')
  assert(during.events.filter(x=>x==='sim').length>=50,'The held driver retains simulation')
  const after=fixture({phone:true,frameTimes:slowFrames(59),
    beforeFrame(env,i){env.input.manualDriveActive=()=>i>=12&&i<38}})
  assert.equal(after.phase,'drive')
  assert.equal(after.events.filter(x=>x==='pressureWarning').length,1)
  assert(!after.events.includes('pressurePause')&&!after.events.includes('assistChanged'))
})


test('mobile free drive returns from a capture-sized callback gap without replaying missed inputs',()=>{
  const free=fixture({phone:true,frameTimes:[100,410,8500,8516]})
  assert.deepEqual(free.deltas,[1/60,.05,.05,.016])
  assert.equal(free.events.filter(e=>e==='draw').length,4,'The first frame back still presents the road')
  assert.equal(free.events.filter(e=>e==='warm').length,2,'Do not start optional cabin work during recovery')
})
test('phone recovery does not rewrite peer, ranked, or two-seat drive clocks',()=>{
  for(const opts of [{phone:false},{phone:true,paired:true},{phone:true,course:{index:1}}]){
    assert.equal(fixture({...opts,frameTimes:[100,420]}).deltas.at(-1),.32)
  }
  for(const key of ['match','openLAN','trial','lesson','arena','daily']){
    const value=key==='arena'?{active:true}:key==='daily'?{status:'running'}:{}
    assert.equal(mobileRideDelta({[key]:value},.32),.32,key)
  }
})

test('terminal page state cannot submit another frame even before visibility flips',()=>{
  for(const state of [{pageClosed:true},{pageFrozen:true}]){
    const done=fixture({...state,recording:true})
    assert.deepEqual(done.events,[],'A queued callback must do no work before visibility flips')
    assert.deepEqual(done.deltas,[])
    assert.deepEqual([...done.marks],[])
  }
})
