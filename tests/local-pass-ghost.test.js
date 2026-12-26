import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {Drift} from '../src/drift.js'
import {stepSeconds} from '../src/physics/version.js'
import {profiles} from '../src/physics/profiles.js'
import {startPass,activatePass,stepPass} from '../src/touge-run.js'
import {PassRun,passEnabled,passForecast,passDivision} from '../src/pass-run.js'
import {PassRecorder} from '../src/leader-recorder.js'
import {readTape,readLocalPassTape,markLocalPassTape} from '../src/world-ghost.js'
import {saveLocalPassGhost,readLocalPassGhost,readLocalPassPair} from '../src/local-pass-ghost.js'
import {PassGhosts} from '../src/pass-ghosts.js'
import {followRoad} from './pilot.js'
import {globalPassSuffix,hasPreviousPassLayout,isSharedPass,mountainRoute,passIndexFromPose,passStorageKey} from '../src/mountain-contract.js'
import {readLocalPassBoard} from '../src/local-pass-board.js'
import {identity} from '../src/city/record-identity.js'
import {categories,emptyTable,passTable,readTable,recordFinish,validFinish} from '../src/pass-standings.js'

const board={index:14,direction:1,city:false,division:'standard',forecast:'clear'}
const memory=()=>{
  const values=new Map()
  return {values,getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)}
}
let actual
function lap(){
  if(actual)return actual
  let receipt,tape
  const g=new Drift(668,1)
  assert(startPass(g,'practice',board.direction,{index:board.index}))
  const run=new PassRun((r,b)=>{if(!receipt){receipt=r;tape=b}},new PassRecorder())
  run.bind(g,board.index)
  assert(activatePass(g,{throttle:.6}))
  for(let n=0;n<17000&&!receipt;n++){
    g.step(stepSeconds,followRoad(g,g.course.curvature,22))
    run.tick(g)
    stepPass(g)
  }
  assert(receipt?.valid&&tape,'Real Orbital physics must cross the actual timing lines')
  assert.equal(g.hits,0)
  return actual={receipt,tape,row:{...receipt,name:'Orbital Driver'}}
}

test('a real Orbital Descent finish can be restored as a personal ghost on the same road',()=>{
  const {tape,row}=lap(),storage=memory()
  assert.equal(tape[24],0x47,'fresh extra-course finish belongs to its versioned world layout')
  assert.equal(saveLocalPassGhost(board,row,tape,['time'],storage),true)
  assert.equal(tape[24],0x47,'saving a local copy does not mutate a potential Global upload')
  assert(readTape(tape.buffer,'descent2',14,{...row,weather:'clear'},2))
  // Load into a fresh Ghost pack as a new launch or a page reload would.
  const clip=readLocalPassGhost(board,row,'time',storage)
  assert.equal(clip.personal,true)
  assert.equal(clip.reference,undefined)
  assert.equal(clip.index,14)
  assert.equal(clip.direction,1)
  assert.equal(clip.duration,row.time)
  assert.equal(clip.leader.name,'Orbital Driver')
  assert.equal(clip.leader.car,row.car)
  const target=clip.sample(23000,{}),g={player:{x:target.b}}
  const pack=new PassGhosts()
  pack.local({time:clip},true,true)
  const run={index:14,direction:1,active:true,elapsed:23000,lap:0,previous:target.a+1}
  const ghost=pack.pace(g,run)
  assert.equal(ghost.metric,'time')
  assert.equal(ghost.s,target.a)
  assert.equal(ghost.variant,clip.variant)
  assert.equal(ghost.tape.leader.name,row.name)
  assert.equal(ghost.other,null)
  assert.equal(pack.pace(g,{...run,direction:-1}),undefined)
  assert.equal(pack.pace(g,{...run,index:13}),undefined)
  const differentCar=profiles.find(p=>p.name!==row.car).name
  assert.equal(readLocalPassGhost(board,{...row,car:differentCar},'time',storage),null)
  assert.equal(readLocalPassGhost({...board,forecast:'mist'},row,'time',storage).weather,'clear',
    'Replaying a local best does not mislabel the conditions in which it was recorded')
  for(const [b,r] of [
    [{...board,index:13},row],[{...board,direction:-1},row],[{...board,city:true},row],
    [{...board,previous:true},row],[{...board,archive:true},row],
    [board,{...row,time:row.time-1}],[board,{...row,name:'Unrelated Driver'}]
  ])assert.equal(readLocalPassGhost(b,r,'time',storage),null)
})

test('personal tapes require a matching layout and cannot be accepted by the wire reader',()=>{
  const {tape,row}=lap(),leader={...row,weather:'clear'}
  const local=new Uint8Array(tape)
  assert.equal(readLocalPassTape(local.buffer,'descent2',14,leader),null)
  assert(markLocalPassTape(local,'descent2',14))
  assert(readLocalPassTape(local.buffer,'descent2',14,leader))
  assert.equal(readTape(local.buffer,'descent2',14,leader),null)
  // Even the shared pass server reader must reject a local-marked trace.
  const shared=new Uint8Array(tape)
  shared[5]=0
  assert(markLocalPassTape(shared,'descent2',0))
  assert(readLocalPassTape(shared.buffer,'descent2',0,leader))
  assert.equal(readTape(shared.buffer,'descent2',0,leader),null)
  const nativeMismatch=local.slice()
  assert.equal(markLocalPassTape(nativeMismatch,'ridgeDown2',14),false)
  assert.deepEqual(nativeMismatch,local,'a rejected native/standalone kind must not mutate the tape')
  local[25]=1
  assert.equal(readLocalPassTape(local.buffer,'descent2',14,leader),null)
  assert.equal(markLocalPassTape(local,'ridgeDown2',14),false)
})

test('one local drive cannot replace the other metric unless it won it',()=>{
  // These copied finish cards exercise storage relationships, not driving.
  // They are never published or offered as authored practice assets.
  const {tape,row}=lap(),storage=memory()
  const a=new Uint8Array(tape),b=new Uint8Array(tape)
  const first={...row,drift:100},second={...row,drift:200}
  new DataView(a.buffer).setUint32(12,first.drift)
  new DataView(b.buffer).setUint32(12,second.drift)
  assert(saveLocalPassGhost(board,first,a,['time','drift'],storage))
  const [stored]=storage.values.values()
  assert.equal(JSON.parse(stored).films.length,1,'One finish owning two metrics stores one binary')
  assert(saveLocalPassGhost(board,second,b,['drift'],storage))
  const time=readLocalPassGhost(board,first,'time',storage)
  const drift=readLocalPassGhost(board,second,'drift',storage)
  assert.equal(time.points,100)
  assert.equal(drift.points,200)
  assert.equal(readLocalPassGhost(board,second,'time',storage),null)
  assert.equal(readLocalPassGhost(board,first,'drift',storage),null)
  assert(!saveLocalPassGhost(board,first,b,['time'],storage),'A mismatched finish cannot poison the time slot')
  assert.equal(readLocalPassGhost(board,first,'time',storage).id,time.id)
  const pack=new PassGhosts()
  pack.local({time,drift},true,true)
  pack.time={...time,id:'server-copy',personal:false}
  pack.local({time,drift:time},true,true)
  const run={index:14,direction:1,active:true,elapsed:20000,lap:0,previous:time.sample(20000,{}).a}
  assert.equal(pack.pace({player:{x:0}},run).metric,'both')
  assert.equal(pack.pace({player:{x:0}},run).other,null)
  pack.clear()
  assert.equal(pack.pace({player:{x:0}},run),undefined)
})


// Exercise the same shipping callbacks used by the board, not a second
// implementation of when to record/save/read. Only DOM/network are faked.
const boardsSource=readFileSync(new URL('../src/pass-boards.js',import.meta.url),'utf8')
function component(from,to){
  const a=boardsSource.indexOf(from),b=boardsSource.indexOf(to,a+from.length)
  assert(a>=0&&b>a,'Downhill board test anchors changed')
  return boardsSource.slice(a,b)
}
const openBoard=runInNewContext(`
({storage,mode,PassRun,PassRecorder,PassGhosts,passEnabled,passForecast,passDivision,mountainRoute,passIndexFromPose,isSharedPass,globalPassSuffix,hasPreviousPassLayout,readLocalPassBoard,passStorageKey,
   identity,categories,emptyTable,passTable,readTable,recordFinish,validFinish,readLocalPassGhost,readLocalPassPair,saveLocalPassGhost})=>{
  const saved={quickMode:mode},leaders=new PassGhosts(),panel={open:false},chip={hidden:false},cache=new Map(),network=[]
  const ghostFinishSource=()=>variant=>({v:1,variant,color:0x112233,rims:0xffbe5c,stripe:false,kit:3,plate:'NIGHT',art:'',nitroLook:null})
  const navigator={onLine:true}
  const localStorage=storage,passIndex=14,nickname=()=>'Fresh Driver',passNickname=name=>name
  const isSoloNitroPractice=()=>false,foxfire=()=>false,enabled=()=>true
  let run,owner,active,detail,generation=0,pending=null,watchRequest=null,prior=null,current,referenceChecks=0
  const game=()=>current,draw=()=>{}
  ${component('  const shareRuns=', '  const enabled=')}
  const fetchBoard=(b,entry,reload,pilot,tape)=>network.push({id:b.id,entry,tape})
  const fillPractice=()=>referenceChecks++
  ${component('  function book(', '  function refresh(')}
  ${component('  function fillPersonal(','  function reflect(')}
  ${component('  async function autoPace(','  watch.onclick')}
  ${component('  function finish(','  function personal(')}
  ${component('  function attach(g)','  function hide()')}
  return {
    select(g){current=g;attach(g);active=book(run.index,g,run.direction);return autoPace()},
    tick,local:()=>leaders.timeLocal,pace:g=>leaders.pace(g,run),referenceChecks:()=>referenceChecks,
    row:()=>active.local.time[0],finish,network
  }
}
`)
function localBoard(storage,mode='solo'){
  return openBoard({storage,mode,PassRun,PassRecorder,PassGhosts,passEnabled,passForecast,passDivision,mountainRoute,passIndexFromPose,isSharedPass,globalPassSuffix,hasPreviousPassLayout,
    readLocalPassBoard:(...args)=>readLocalPassBoard(...args,storage),
    passStorageKey,identity,categories,emptyTable,passTable,readTable,recordFinish,validFinish,
    readLocalPassPair:(b,t,d)=>readLocalPassPair(b,t,d,storage),
    readLocalPassGhost:(b,r,k)=>readLocalPassGhost(b,r,k,storage),
    saveLocalPassGhost:(b,r,t,k)=>saveLocalPassGhost(b,r,t,k,storage)})
}

test('shipping local board callbacks record a fresh run and reload its linked Ghost on the next launch',async()=>{
  const storage=memory(),first=localBoard(storage),g=new Drift(668,1)
  assert(startPass(g,'practice',1,{index:14}))
  assert(activatePass(g,{throttle:.6}))
  await first.select(g)
  assert.equal(first.local(),null,'an unplayed route has no personal recording')
  for(let n=0;n<17000&&!first.row();n++){
    g.step(stepSeconds,followRoad(g,g.course.curvature,22))
    first.tick(g)
    stepPass(g)
  }
  assert(first.row(),'production board callback did not save a real elapsed time')
  assert.equal(first.local().duration,first.row().time)
  assert.equal(first.local().appearance.color,0x112233)
  assert(first.referenceChecks()>0,'Local boards may still try the separate practice fallback')

  const restarted=localBoard(storage),next=new Drift(668,1)
  assert(startPass(next,'practice',1,{index:14}))
  await restarted.select(next)
  const ghost=restarted.pace(next)
  assert.equal(ghost.tape.leader.name,'Fresh Driver')
  assert.equal(ghost.tape.personal,true)
  assert.equal(ghost.tape.index,14)
  assert.equal(ghost.s,0)
})

test('a solo-drive Orbital finish uses the layout-bound Global board only in Global mode',async()=>{
  const {receipt,tape}=lap()
  for(const mode of ['global','solo','lan']){
    const storage=memory(),app=localBoard(storage,mode),g=new Drift(668,1)
    assert(startPass(g,'practice',1,{index:14}))
    assert.equal(!!g.match,false,'unpaired downhill never relies on a multiplayer room')
    await app.select(g)
    app.finish({...receipt,valid:false},tape,g,'Fresh Driver')
    assert.equal(app.network.length,0)
    assert.equal(app.row(),undefined)
    app.finish({...receipt},tape,g,'Fresh Driver')
    assert.equal(app.row().time,receipt.time)
    assert.equal(app.local().personal,true)
    assert.equal(app.local().duration,receipt.time)
    assert.equal(app.network.length,mode==='global'?1:0,mode)
    if(mode==='global'){
      const [post]=app.network
      assert.equal(post.id,'descent2/clear/standard/14/layout2')
      assert.equal(post.entry.name,'Fresh Driver')
      assert.equal(post.entry.time,receipt.time)
      assert.equal(post.tape,tape,'submit the recorded drive, not a local clone or bundled film')
      assert(readTape(tape.buffer,'descent2',14,{...post.entry,weather:'clear'},2))
    }
  }
})

test('reading both personal HUD slots shares only a verified finish for this entry',()=>{
  const {tape,row}=lap(),storage=memory(),first={...row,drift:100},second={...row,drift:200}
  function store(r,metrics){
    const film=new Uint8Array(tape)
    new DataView(film.buffer).setUint32(12,r.drift)
    assert(saveLocalPassGhost(board,r,film,metrics,storage))
  }
  let reads=0
  const source={getItem:key=>{reads++;return storage.getItem(key)}}
  const pair=(a,b)=>{reads=0;return readLocalPassPair(board,a,b,source)}
  store(first,['time','drift'])
  const {time,drift}=pair(first,{...first,name:first.name.toUpperCase()})
  assert.equal(reads,1);assert.equal(time.sample,drift.sample);assert.equal(time.id,drift.id)
  assert.equal(time.key,'time');assert.equal(drift.key,'drift')
  assert.equal(drift.leader.name,first.name.toUpperCase());assert.notEqual(time.leader,drift.leader)
  assert.equal(pair(first,second).drift,null);assert.equal(reads,1)
  assert.equal(pair({...first,name:'Another driver'},first).time,null);assert.equal(reads,2)
  assert.deepEqual(pair(null,null),{time:null,drift:null});assert.equal(reads,0)
  store(second,['drift'])
  const two=pair(first,second)
  assert.equal(reads,1);assert.notEqual(two.time.sample,two.drift.sample);assert.notEqual(two.time.id,two.drift.id)
  assert.equal(two.drift.points,200)
  const [key]=storage.values.keys(),bag=JSON.parse(storage.getItem(key))
  bag.films[bag.time].data='invalid *'
  storage.setItem(key,JSON.stringify(bag))
  const corrupt=pair(first,second)
  assert.equal(reads,1);assert.equal(corrupt.time,null);assert.equal(corrupt.drift.id,two.drift.id)
})
