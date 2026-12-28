// Real, original JS receive/readPose + immutable ridge geometry. Offline only.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {execFileSync,spawnSync} from 'node:child_process'
import {readFile,writeFile} from 'node:fs/promises'
import {qualifyPoseOracle,requireExactBytes,verifyPinnedBytes} from './compare-pose-oracles.mjs'
import {Duel,pose} from '../../../../../src/duel.js'
import {CityMatch,readPose,snapshot,cityProtocol} from '../../../../../src/city/session.js'
import {climbs,end,approach,crest,sideAt} from '../../../../../src/city/climbs.js'
import {roadData,sampleRoad,ridgePoint,ridgeSurfaceAtPose,validLocation} from '../../../../../src/city/ridge-road.js'
import {mountainSampler} from '../../../../../src/touge-track.js'
import {half,wrap} from '../../../../../src/city/atlas.js'
import {eclipseRidgePoseTolerance} from '../../../../../src/city/eclipse-ridge-topology.js'
import orbital from '../../../../../src/course-design/orbital-descent.js'

const source='2bb35b1ea71b80acae63d5effbf8e616adc08274',id=52
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim()
const manifest=JSON.parse(await readFile(new URL('../PoseSource.json',import.meta.url),'utf8'))
assert.equal(manifest.source,source)
const srcTree=manifest.srcTree
// CI may intentionally fetch only the current native branch tip. Compare
// actual source blobs to the independently pinned manifest without needing
// a network fetch. If the historic Git object is present, also verify it.
const original=spawnSync('git',['cat-file','-t',source],{encoding:'utf8'})
const hasOriginal=original.status===0
if(hasOriginal){assert.equal(original.stdout.trim(),'commit');assert.equal(git('rev-parse',source+':src'),srcTree)}
// These inputs are geometry/codec owners, not the current active route.
// Compare each actual working-file blob against the identified original.
const pinnedPaths=[
  'src/duel.js','src/city/session.js','src/city/ridge-road.js','src/city/climbs.js',
  'src/city/atlas.js','src/city/grid.js','src/city/trails.js','src/city/biomes.js',
  'src/city/keep-plan.js','src/city/gallery-lamps.js','src/city/test-rides.js',
  'src/city/record-format.js','src/city/ridge-surface.js','src/city/eclipse-ridge-topology.js',
  'src/mountain-contract.js','src/touge-track.js',
  ...['saltglass','kestrel','vesper','sunline','lantern-rest','black-sun','orbital-descent','bassline-highway',
    'eclipse-cathedral','eclipse-cathedral-contract'].map(v=>'src/course-design/'+v+'.js')]
assert.deepEqual(Object.keys(manifest.blobs),pinnedPaths)
const blobs=Object.fromEntries(pinnedPaths.map(path=>{
  const hash=manifest.blobs[path]
  assert.match(hash,/^[0-9a-f]{40}$/)
  if(hasOriginal)assert.equal(git('rev-parse',source+':'+path),hash,'historical source pin: '+path)
  assert.equal(git('hash-object',path),hash,'source changed: '+path)
  return [path,hash]
}))
assert.equal(half,1080);assert.equal(end,2566);assert.equal(approach,128);assert.equal(crest,2528)
assert.equal(cityProtocol,'cg4-a41');assert.equal(cityProtocol,manifest.protocol);assert.equal(eclipseRidgePoseTolerance,.035)
const gates=climbs.slice().sort((a,b)=>a.index-b.index),rowCount=end/2+1,stride=5
assert.equal(gates.length,17)
const table=Buffer.alloc(gates.length*rowCount*stride*4)
let offset=0
const routes=gates.map((g,index)=>{
  assert.equal(g.index,index)
  const geometry=roadData(g)
  assert.equal(geometry.data.length,rowCount*7)
  for(let row=0;row<rowCount;row++)for(let field=0;field<stride;field++){
    const value=geometry.data[row*7+field]
    assert(Number.isFinite(value))
    table.writeFloatLE(value,offset);offset+=4
  }
  const banked=mountainSampler(g.index).banked
  assert.equal(banked,g.index===14);assert.equal(!!g.branch,g.index===15)
  return {index,pose:g.pose,dir:g.dir,width:g.roadWidth,anchorY:geometry.Y,banked,branch:!!g.branch}
})
assert.equal(offset,table.length)
const sha=createHash('sha256').update(table).digest('hex')
assert.deepEqual(manifest.geometry,{sha256:sha,byteCount:table.length,routes:routes.length,rowCount,stride},'fixed geometry resource pin')
const number=v=>Number.isInteger(v)?`${v}.0`:String(v),pairs=a=>a.map(row=>'['+row.map(number).join(', ')+']').join(',\n        ')
const generated=`// GENERATED from exact JS ${source}; see tests/generate-pose-vectors.mjs.
// Float32 centre rows in little-endian resource, five channels per row.
import Foundation

enum GeneratedRidgeContract {
    static let version = "${cityProtocol}"
    static let sha256 = "${sha}"
    static let byteCount = ${table.length}
    static let rowCount = ${rowCount}
    static let routes: [RidgeRouteContract] = [
        ${routes.map(r=>`RidgeRouteContract(pose: ${r.pose}, direction: ${r.dir}, width: ${number(r.width)}, anchorY: ${number(r.anchorY)}, banked: ${r.banked}, divided: ${r.branch})`).join(',\n        ')}
    ]
    static let orbitalHeading: [[Double]] = [
        ${pairs(orbital.headings)}
    ]
    static let orbitalBank: [[Double]] = [
        ${pairs(orbital.bank)}
    ]
    static let orbitalDrop: Double = ${number(orbital.vertical.drop)}
    static let orbitalHarmonics: [[Double]] = [
        ${pairs(orbital.vertical.harmonics)}
    ]
    static let orbitalCrests: [[Double]] = [
        ${pairs(orbital.vertical.crests)}
    ]
}
`

// Road pose normalization, including quantization/ties, strict numeric types,
// min vs fallback zero, dynamic strut precedence and arcade flight words.
const road=[]
const keys=['s','x','v','vx','yaw','steer','strut','airY','airPitch','pitch','roll','brake','nitro','invulnerable','lives','impact','slip']
const roadCases=[{},Object.fromEntries(keys.map(k=>[k,null])),Object.fromEntries(keys.map(k=>[k,'1.2'])),
 Object.fromEntries(keys.map(k=>[k,true])),Object.fromEntries(keys.map(k=>[k,9999999999999])),
 Object.fromEntries(keys.map(k=>[k,-9999999999999])),Object.fromEntries(keys.map(k=>[k,.0005])),
 Object.fromEntries(keys.map(k=>[k,-.0005])),Object.fromEntries(keys.map(k=>[k,.0015])),
 Object.fromEntries(keys.map(k=>[k,-.0015])),Object.fromEntries(keys.map(k=>[k,0.49999999999999994])),
 {x:14,s:1e11,airborne:true,airV:99,flightGravity:9.25},{x:-16,airborne:true,airV:-90,dynamics:{flightGravity:40,deflection:.012345}},
 {airborne:true,airV:1,flightGravity:17,dynamics:{flightGravity:null,deflection:null},strut:.0193},
 {airborne:'true',airV:1,flightGravity:0},{airborne:true,airV:'3',flightGravity:19},
 {airborne:true,airV:0,flightGravity:-1,dynamics:{deflection:'0.3'}},
 {airborne:true,airV:1,flightGravity:18,dynamics:{flightGravity:'20'}},
 {tumbleRoll:6,tumblePitch:-6},{tumbleRoll:1e308,tumblePitch:-1e308},{tumbleRoll:.000001,tumblePitch:'0.5'},
 {tumbleRoll:0,tumblePitch:-.0005,airPitch:.6098},
 {v:43.995,s:950.9998,x:-3.6245,roll:.35051,unknownEffect:123},
 {s:1e12,x:15.05,airborne:true,airV:60,flightGravity:27}]
for(const arcade of [false,true])for(const car of roadCases){
  const packet={type:'state',id,time:100,done:false,alive:true,car}
  const duel=new Duel(id,{length:arcade?-2:1000},true,{},0,()=>false,()=>{})
  duel.receive(packet)
  assert.deepEqual(duel.previous.car,pose(car,arcade))
  road.push({arcade,raw:JSON.stringify(packet),expected:duel.previous.car})
}
// Primary pose decoder must leave all side-effect fields unprocessed.
const effectRoad={type:'state',id,time:101,done:false,alive:true,car:pose({s:55}),value:7,travel:9,jumps:2,hits:1,points:100,mate:{who:1},halo:1025,unknownAction:true}
road.push({arcade:true,raw:JSON.stringify(effectRoad),expected:pose(effectRoad.car,true),deferred:['alive','done','halo','hits','jumps','mate','points','travel','unknownAction','value']})

// Explicit primary word boundary tests against the actual readPose.
const city=[],zero=snapshot({})
function probe(label,words,extra={}){
  const packet={type:'cityPose',id,version:cityProtocol,seq:1,warp:0,car:words,...extra}
  const expected=readPose(words)
  let location
  if(expected?.ridge){
    const g=gates.find(g=>g.pose===expected.ridge),p=sampleRoad(g,expected.climb,{})
    const dx=wrap(expected.x-p.x),dz=wrap(expected.z-p.z),along=dx*p.fx+dz*p.fz
    const q=ridgeSurfaceAtPose(expected,{})
    const corridor=g.branch?.bounds(expected.climb,q.side,{})
    location={along,side:q.side,floor:q.y,bank:expected.banked?expected.bank:null,
      corridor:corridor?{min:corridor.min,max:corridor.max,splitID:corridor.splitId,lane:corridor.lane}:null}
  }
  city.push({label,raw:JSON.stringify(packet),expected:expected??null,...location?{location}:null})
  return expected
}
probe('zero',zero)
const bounds=[[-1080000,1080000],[-1080000,1080000],[-15000,205000],[-3150,3150],[-145000,145000],[-145000,145000],[-3150,3150],[-1000,1000],[-800,800],[-800,800],[-1000,1000],[0,140000],[-140,90],[-110000,110000],[0,1000],[0,1000],[0,1000],[0,1000]]
for(let i=0;i<bounds.length;i++)for(const n of [bounds[i][0]-1,bounds[i][0],bounds[i][1],bounds[i][1]+1,true,'0',null,.5,9007199254740992]){
  const words=zero.slice();words[i+1]=n;probe('word '+i+': '+String(n),words)
}
for(const flag of [-1,0,1,2,3,4,5,6,7,8,true,'0',.5]){
  const words=zero.slice();words[0]=flag
  if(Number.isInteger(flag)&&flag>=0&&flag<=7){if(flag&2)words.push(-3142);if(flag&4)words.push(3142)}
  probe('flag '+String(flag),words)
}
for(const words of [[],zero.slice(1),[...zero,1],[...zero,0,1],[...zero,0,4,0],[...zero,1,2,0],[...zero,0,0,0],[...zero,0,1,3143],[...zero,0,2,true],
  [2,...zero.slice(1),0,1,0,7],[2,...zero.slice(1),3143],[4,...zero.slice(1),-3143],[6,...zero.slice(1),1,-1]])probe('shape/tumble',words)
for(const proto of [1,2,3])for(const roll of [-1.061,-1.06,-.801,.8,1.06,1.061])probe('prototype '+proto+' roll '+roll,snapshot({prototype:proto,bank:3.142,roll}))
for(const poseId of [0,18,22,-1,true,1.5,'1',null])probe('route identity '+String(poseId),[...zero,poseId,128000])
for(const mm of [-1,0,2566000,2566001,true,'0',.5])probe('station '+String(mm),[...zero,1,mm])

// Exact table sample exercise on *every* route, endpoints, torus seam,
// authored width, near bounds, high/low altitude and banked profile.
let routeProbes=0,wrapped=0,seamProbes=0
function ridgeProbe(g,station,side,dy=0,along=0,label='ridge'){
  const p=ridgePoint(g,station,side,{})
  // Use the source contact basis after sampling. Only the fixture constructs
  // positions; the decoder validates its rounded packet independently.
  const q=ridgeSurfaceAtPose(p,{})
  const x=p.x+along*q.fx,z=p.z+along*q.fz
  const centre=sampleRoad(g,station,{})
  if(centre.x>half||centre.x< -half||centre.z>half||centre.z< -half)wrapped++
  p.x=wrap(x);p.z=wrap(z);p.altitude+=dy
  const words=snapshot(p)
  const expected=probe(label+' '+g.pose+' '+station+' '+side+' '+dy+' '+along,words)
  routeProbes++
  if(expected)assert(validLocation(expected,eclipseRidgePoseTolerance))
  return words
}
for(const g of gates){
  for(const d of [0,15.999,16.001,88,97.999,98.001,127.999,128,128.001,181.234,251.999,600.001,1100.125,1647.999,1980.234,2400.999,2480.999,2527.999,2528,2528.001,2540.5,2566]){
    ridgeProbe(g,d,0)
    ridgeProbe(g,d,2.4)
    ridgeProbe(g,d,-2.4)
  }
  // Find exact centreline crossings of torus seam in the actual F32 rows,
  // including passes whose native gate direction is reversed.
  const data=roadData(g).data
  for(let i=0;i<rowCount-1;i++)for(const axis of [0,2]){
    const a=data[i*7+axis],b=data[(i+1)*7+axis]
    const aCell=Math.floor((a+half)/(2*half)),bCell=Math.floor((b+half)/(2*half))
    if(aCell===bCell)continue
    const seam=(Math.max(aCell,bCell)*2-1)*half
    const d=(i+(seam-a)/(b-a))*2
    for(const delta of [-.002,.002])for(const side of [-2.4,0,2.4]){
      ridgeProbe(g,d+delta,side,0,0,'torus seam');seamProbes++
    }
  }
  for(const d of [128,220.321,923.123,1760.999,2450.645]){
    if(g.branch)continue
    const width=sideAt(d,g)
    for(const sign of [-1,1]){
      ridgeProbe(g,d,sign*(width+.548))
      ridgeProbe(g,d,sign*(width+.552))
    }
    for(const y of [-1.002,-.998,64.998,65.002])ridgeProbe(g,d,0,y)
    for(const along of [-3.102,-3.098,3.098,3.102])ridgeProbe(g,d,0,0,along)
  }
}
const eclipse=gates.find(g=>g.branch)
for(const station of [40,80,199.999,200,200.001,220,459.999,460,760,1019.999,1020,1020.001,1120,1200,1220,1360.001,1500,1620,1900,2159.999,2160,2280,2399.999]){
  const d=crest-station
  for(const lane of [-1,0,1]){
    const range=eclipse.branch.strip(d,lane,{})
    ridgeProbe(eclipse,d,(range.min+range.max)/2,0,0,'Cathedral lane')
    if(range.gap>1){
      for(const side of [range.min-.038,range.min-.032,range.max+.032,range.max+.038])ridgeProbe(eclipse,d,side,0,0,'Cathedral edge')
    }
  }
  const a=eclipse.branch.strip(d,-1,{}),b=eclipse.branch.strip(d,0,{})
  if(a.gap>1)ridgeProbe(eclipse,d,(a.max+b.min)/2,0,0,'Cathedral void')
}
// Direct packet forms, no hidden remote terrain authority. City source
// readPose only bounds the unmarked street, and accepts airborne rides.
const deferred={type:'cityPose',id,version:cityProtocol,seq:1,warp:0,car:zero,street:{fake:true},mate:{who:1},halo:1025,tread:42,clock:50,dest:{x:1},unknownAction:1}
city.push({label:'primary-only effect envelope',raw:JSON.stringify(deferred),expected:readPose(zero),deferred:['clock','dest','halo','mate','street','tread','unknownAction']})
city.push({label:'explicit null or false ancillary fields remain deferred',raw:JSON.stringify({type:'cityPose',id,version:cityProtocol,seq:1,warp:0,car:zero,street:null,mate:false,halo:0}),expected:readPose(zero),deferred:['halo','mate','street']})

// Original receive routines exercise actual previous accepted pose. No
// contact/teleport/score or external transport. Same-split Cathedral lane
// change must reject without consuming sequence; new warp may change lane.
function orderedCity(name,raws,host=true){
  const seat=host?1:0,peer={multi:false,send:()=>false,seat:1,primary:1}
  const match=new CityMatch(id,{},host,{},0,peer,new Map(),true)
  const rows=[]
  for(const packet of raws){
    const before=match.previous
    match.receiveCity(packet,seat,{city:true,time:0})
    const accepted=match.previous!==before
    rows.push({raw:JSON.stringify(packet),accepted,previousSeq:match.previous?.seq??0,
      expected:accepted?match.previous.car:null})
  }
  return {name,host,seat,rows}
}
function onEclipse(s,lane){
  const d=crest-s,range=eclipse.branch.strip(d,lane,{})
  return snapshot(ridgePoint(eclipse,d,(range.min+range.max)*.5,{}))
}
const packet=(seq,warp,car=zero,extra={})=>({type:'cityPose',id,version:cityProtocol,seq,warp,car,...extra})
const cityOrder=[orderedCity('same split/recovery/shared',[
  packet(1,0,onEclipse(500,-1)),packet(2,0,onEclipse(510,1)),packet(2,0,onEclipse(510,-1)),packet(2,0,onEclipse(510,-1)),
  packet(3,1,onEclipse(520,1)),packet(4,1,onEclipse(530,0)),packet(4,1,onEclipse(1150,0)),
  packet(5,1,onEclipse(1500,-1)),packet(6,1,onEclipse(1510,0)),packet(6,0,onEclipse(1510,0)),
  packet(7,0,[]),packet(7,0,zero),packet(8,0,zero,{version:'other'}),packet(8,0,zero,{id:id+1}),packet(8,0,zero)
]),orderedCity('guest seat and sequence',[
  packet(1,0,zero,{via:3}),packet(1,0),packet(2,0,zero,{via:0}),packet(3,0,zero,{via:null}),packet(4,0,zero,{via:false}),packet(4,0)
],false)]
assert.deepEqual(cityOrder[0].rows.map(r=>r.accepted),[true,false,true,false,true,false,true,true,false,true,false,true,false,false,true])
assert.deepEqual(cityOrder[1].rows.map(r=>r.accepted),[false,true,true,true,false,true])
const byRoute=Object.fromEntries(gates.map(g=>[g.pose,0]));for(const row of city){if(row.expected?.ridge)byRoute[row.expected.ridge]++}
assert(wrapped>0&&seamProbes>0);assert(Object.values(byRoute).every(n=>n>0));assert(city.some(r=>r.expected?.banked===true));assert(city.some(r=>r.label.includes('Cathedral void')&&r.expected===null))
const vectors={source,srcTree,blobs,sha256:sha,byteCount:table.length,geometry:{routes:routes.length,rowCount,stride,routeProbes,wrapped,seamProbes,validByRoute:byRoute},road,city,cityOrder}
const fixture=Buffer.from(JSON.stringify(vectors)+'\n')
const outputs=[['../RidgeRows.f32',table],['../GeneratedRidgeContract.swift',Buffer.from(generated)]]
const args=process.argv.slice(2),check=args.includes('--check'),at=args.indexOf('--candidate')
assert(args.length===0||args.join(' ')==='--check'||(args.length===3&&args[0]==='--check'&&at===1&&args[2]),'usage: [--check [--candidate NEW_TEMP_FILE]]')
if(check){
  for(const [path,data] of outputs)requireExactBytes(await readFile(new URL(path,import.meta.url)),data,path)
  const pinned=await readFile(new URL('./PoseVectors.json',import.meta.url))
  const receipt=qualifyPoseOracle(pinned,fixture,manifest.fixture)
  console.log('Pose oracle comparison '+JSON.stringify(receipt))
  if(at!==-1)await writeFile(args[at+1],fixture,{flag:'wx'}) // never overwrite canonical or any pre-existing file
}else{
  // Re-generation may recreate only the immutable reference bytes on the
  // reference host; updating a source/fixture pin requires deliberate review.
  const ref=manifest.fixture.referenceHost
  assert(process.platform===ref.platform&&process.arch===ref.arch&&process.version===ref.node,'reference regeneration is Linux x64 Node24.24.0 only')
  verifyPinnedBytes(fixture,manifest.fixture)
  for(const [path,data] of outputs)await writeFile(new URL(path,import.meta.url),data)
  await writeFile(new URL('./PoseVectors.json',import.meta.url),fixture)
}
console.log(`Pinned ${Object.keys(blobs).length} JS blobs; ${table.length} bytes / ${routes.length} routes; ${road.length} road, ${city.length} City primary (${routeProbes} ridge, ${wrapped} wrapped-centre proposals, ${seamProbes} seam-neighbour probes), ${cityOrder.reduce((n,r)=>n+r.rows.length,0)} ordered cases; ${sha}`)
