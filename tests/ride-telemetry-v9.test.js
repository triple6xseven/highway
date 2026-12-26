import test from 'node:test'
import assert from 'node:assert/strict'
import {RideTrace} from '../src/ride-trace.js'
import {RideStages} from '../src/ride-stages.js'
import inbox from '../diagnostics/worker.js'
import {storage} from './ride-fixture.js'
import {columns,spikeColumns,summaryColumns,telemetryColumns,telemetrySpikeColumns,telemetryVersion,version,limit,endpoint,layoutOrientations,actualProfiles,effectiveAA,pcBits,effectBits,timingStages,rideSchema} from '../diagnostics/format.js'
import {summarizeRides} from '../scripts/ride-summary.mjs'

function fixture(t){
  const set=(key,value)=>{const prev=Object.getOwnPropertyDescriptor(globalThis,key);Object.defineProperty(globalThis,key,{configurable:true,writable:true,value});t.after(()=>prev?Object.defineProperty(globalThis,key,prev):Reflect.deleteProperty(globalThis,key))}
  set('innerWidth',1195);set('innerHeight',552);set('devicePixelRatio',3)
  set('screen',{orientation:{type:'landscape-primary'}});set('visualViewport',{width:1195,height:552,scale:1})
  let now=0;t.mock.method(performance,'now',()=>now)
  const on=Object.fromEntries(pcBits.map(k=>[k,true])),effects=Object.fromEntries(effectBits.map((k,i)=>[k,i%2===0]))
  const report={...on,renderViewport:[1195,552],adaptiveQuality:false,graphicsPreset:'pc',effectiveAA:'fxaa',pcTier:'compact',pcExperimental:effects,
    aa:'auto',samples:0,resolution:[3015,1393],cameraFov:80,adaptation:{revision:1,reason:'profile'},renderScale:1}
  const g={city:true,player:{x:1,z:2,v:10,variant:0},weather:{},handling:'classic'}
  const settings={quickMode:'global',graphics:{target:'auto',aa:'auto',resolution:100}}
  const state=['drive','Firefly Fen',1,2,0,36];const times={bins:new Uint32Array(501),add(gap){this.count++;this.ms+=gap;this.peak=Math.max(this.peak,gap)},percentile(){return this.peak}}
  const session={add(){},summary(){return {all:{intervals:2,ms:200,fps:10,p50:100,p95:100,p99:100,peak:100,long50:2},paced30Ms:0}}}
  const read=()=>({state,details:[0,'chase',0,null,'ultra',0,null,0,0],audio:{},transport:{sent:0,skipped:0},extra:{report,g,settings,area:()=>state[1],slide:()=>false,pair:false,pad:false}})
  const trace=new RideTrace(0,read,session,times,[1,1,1195,552,300],false,telemetryVersion)
  const world={renderer:{info:{render:{calls:60,triangles:100000}}},load:0,target:30,passBuilt:0,get rideRenderState(){return report}}
  function draw(stamp,sim=3,submit=7){now=stamp;trace.timing.begin(stamp);trace.callback(stamp,0);trace.timing.mark(0);trace.timing.mark(1)
    now+=sim;trace.simulation(sim,1);trace.timing.mark(2);for(let i=3;i<7;i++)trace.timing.mark(i)
    now+=submit;trace.timing.mark(7);trace.timing.mark(8);trace.timing.mark(9);trace.draw(stamp,submit,0,g,world);trace.timing.mark(10);trace.timing.end(1)}
  return {trace,report,draw,rotate(){innerWidth=552;innerHeight=1195;screen.orientation.type='portrait-primary';visualViewport.width=552;visualViewport.height=1195;report.renderViewport=[552,1195];report.adaptiveQuality=true;trace.viewportEvent()}}
}
const field=(keys,row,k)=>row[keys.indexOf(k)]
const msg=(db,body)=>inbox.fetch(new Request(endpoint,{method:'POST',body,headers:{Origin:'https://triple6xseven.github.io','Content-Type':'application/x-ndjson','Content-Length':String(body.length)}}),{RIDES:db})

test('v9 captures actual orientation, PC/adaptive state and previous/current stages at the real spike',async t=>{
  const {trace,draw,rotate}=fixture(t);draw(100,3,7);draw(300,4,8);trace.countEvent(0);trace.countEvent(2);rotate();draw(350,2,5)
  const body=trace.finish(1000,'0'.repeat(32),'abcd1234'),[meta,rows,spikes]=body.split('\n').map(JSON.parse)
  assert.equal(meta[0],telemetryVersion);assert.equal(rows[0].length,telemetryColumns.length);assert.equal(spikes[0].length,telemetrySpikeColumns.length)
  const w=k=>field(telemetryColumns,rows[0],k),p=k=>field(telemetrySpikeColumns,spikes[0],k)
  assert.equal(w('layoutOrientation'),layoutOrientations.indexOf('portrait'));assert.equal(p('layoutOrientation'),layoutOrientations.indexOf('landscape'))
  assert.equal(w('adaptiveEnabled'),1);assert.equal(p('adaptiveEnabled'),0)
  assert.equal(w('actualProfile'),actualProfiles.indexOf('pc'));assert.equal(p('actualProfile'),actualProfiles.indexOf('pc'))
  assert.equal(w('effectiveAA'),effectiveAA.indexOf('fxaa'));assert.equal(w('orientationChanges'),1);assert.equal(w('resizeEvents'),1)
  assert.equal(w('renderViewportW'),552);assert.equal(p('renderViewportW'),1195);assert.equal(w('dprNow100'),300)
  assert.equal(w('pointerDown'),1);assert.equal(w('pointerCancel'),1);assert.equal(w('pointerUp'),0)
  assert.equal(w('timedDraws'),3);assert.equal(w('simulationTotal10'),90);assert.equal(w('simulationMax10'),40)
  assert.equal(w('renderSubmitTotal10'),200);assert.equal(p('previous_renderSubmit10'),70);assert.equal(p('current_renderSubmit10'),80)
  assert.equal(p('skipped_renderSubmit10'),null)
  assert.equal(w('pcBits'),2**pcBits.length-1);assert(w('effectBits')>0)
  const [decoded]=summarizeRides(body)
  assert.equal(decoded.groups[0].atEnd.telemetry.actualProfile,'pc');assert.equal(decoded.groups[0].atEnd.telemetry.adaptiveQuality,true)
  assert.equal(decoded.telemetry.stages.renderSubmit.totalMs,20)
  assert.equal(decoded.largest[0].drawTelemetry.orientation,'landscape')
  assert.equal(decoded.largest[0].drawTelemetry.stages.previous.renderSubmit,7)
  const db=storage();t.after(db.close)
  assert.equal((await msg(db,body)).status,200)
  const legacy=[JSON.stringify([version,'1'.repeat(32),'abcd1234',meta[3]]),JSON.stringify(rows.map(r=>r.slice(0,columns.length))),JSON.stringify(spikes.map(r=>r.slice(0,spikeColumns.length)))].join('\n')
  assert.equal((await msg(db,legacy)).status,200,'old PWA can send v8 after worker upgrade')
  assert.equal((await msg(db,body.replace('[9,','[8,'))).status,400,'reject mismatched shape, never relabel v9 as v8')
  assert.deepEqual(db.keys(),[0,parseInt('1'.repeat(32),16)])
})

test('v9 carries bounded per-window stage totals and peaks without per-frame history',t=>{
  let now=0;t.mock.method(performance,'now',()=>now)
  const trace=new RideStages(0,true)
  for(let i=0;i<12000;i++){
    now=i*17;trace.begin(now);for(let k=0;k<=10;k++){now+=k===7?2:0;trace.mark(k)}trace.end(i%5===0?2:1)
  }
  assert.equal(trace.windowCounts[0],9600);assert.equal(trace.windowCounts[1],2400)
  assert.equal(trace.windowTotals[timingStages.indexOf('renderSubmit')],24000)
  assert.equal(trace.slots.length,32*(12+3*(2+timingStages.length)))
  const values=trace.drainWindow();assert.equal(values.length,9+2*timingStages.length)
  assert.equal(trace.windowCounts[0],0);assert.equal(trace.windowTotals[7],0)
  assert.equal(new RideStages(0).windowTotals,undefined,'legacy/nonextended accounting not affected')
})

test('v9 auto stops before the existing D1 payload limit, including worst-case spike reserve',t=>{
  const {trace,draw}=fixture(t)
  draw(100);draw(500)
  let full=false,now=1000
  while(!full&&trace.rows.length<3600){full=trace.sample(now);now+=1000}
  assert(full);const data=trace.finish(trace.at,'2'.repeat(32),'abcd1234')
  assert(data.length<limit);assert(rideSchema(9));assert(!rideSchema(7))
  // No raw device identifiers, UA, names or input text are serialized.
  const [meta,rows,spikes]=data.split('\n').map(JSON.parse)
  assert.equal(meta[3].length,summaryColumns.length)
  assert(rows.every(r=>r.length===telemetryColumns.length&&r.every(x=>x===null||Number.isSafeInteger(x))))
  assert(spikes.every(r=>r.length===telemetrySpikeColumns.length))
})
