// Independent original source driver + Three r187 palette on the actual
// Apple frame's genuine current camera/body. Captured command tape alone
// never grants a product route or a draw.
import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {pathToFileURL} from 'node:url';import {createHash} from 'node:crypto'
const [source,td,actual,out]=process.argv.slice(2),only=actual==='--check-source',sha=b=>createHash('sha256').update(b).digest('hex'),file=n=>path.join(source,n),load=n=>import(pathToFileURL(file(n)).href)
assert.equal(process.version,'v24.24.0')
const pins={'src/city/drive.js':'b08b25d4bff48f1cce9f7540828c484496f151a34b62f0e989ab242807dc43b7','src/city/atlas.js':'8f1f2ca732f8d10d860c593c5cedc489fb054803e8ea195053c135ca5981ead2','src/city/blocks.js':'555e8bb98b107ae8b3a3dbd708f800567c400983940f7ac34290f0794b37300c','src/city/air.js':'40acf9c6a2b9cd34ff415e9428f16111c21d87f966b2014b853d906e2565b78e','src/conditions.js':'4b20ec5fa3585d2688df70f67dfe10ba3648294cfced5fcad85fbbabbdcf383f','src/analog.js':'28ec9754d82182052a570700c8474c95c61b81d3bb3641fa841ff3d662af4d2a','node_modules/three/build/three.core.js':'613e370f76638fdef83926642bf256dc9615684922de1ce1f63a8583e5d78578'}
for(const [n,p]of Object.entries(pins))assert.equal(sha(fs.readFileSync(file(n))),p,n)
const [T,C,A,B,W,I,Air,Bio,Pockets]=await Promise.all([load('node_modules/three/build/three.module.js'),load('src/city/drive.js'),load('src/city/atlas.js'),load('src/city/blocks.js'),load('src/conditions.js'),load('src/analog.js'),load('src/city/air.js'),load('src/city/biomes.js'),load('src/city/pockets.js')]);assert.equal(T.REVISION,'187')
const graph='5076d3b8cf1c9e78ee935704730ea43f4e27ddc64b1b9a316b588876428ea1df',tapePins={'north-east':'589b7f0a1a1943eff85d3280482c3baa7de95da4dd283e8887c41eec83fa6c6c','north-west':'98e774b510652a2b66d01289870821a27749ce32ac661b6045bc49d7dbc05c89','north-east-136-refusal':'6430e62ec592d4a07eee4aa4ba236fa7a8b21fbd6b22a5bad484ddf36d2955d7','north-east-137-refusal':'dd8184b80771c98e63204c5f76ae63a5ffd0bc76087f63e0d8e5f4f8d7d86d5a','north-west-137-refusal':'836f19885d53367d3a9d09bd971125441b3b7e72316db370219148b8f9074a01'}
const read=(p,h)=>{const b=fs.readFileSync(p);assert.equal(sha(b),h,p);return JSON.parse(b)}
const recipe=read(path.join(td,'north-metal-recipe.json'),'a92d95b6dd7155e8df1013871bda28f4c37f9e8b3b19836d480ad8fa65be585e')
const state=p=>[p.x,p.z,p.altitude,p.azimuth,p.v,p.s,p.mx,p.mz,p.dynamics.yawRate,p.heading,p.slip],rows=[],tapes={}
function near(a,b,t=2e-10){assert(Math.abs(a-b)<=Math.max(t,Math.abs(b)*2e-12),`source residual ${a} vs ${b}`)}
for(const [name,pin]of Object.entries(tapePins)){
 const t=read(path.join(td,name+'.json'),pin);tapes[name]=t;assert.equal(t.sourceRevision,'9c9b6057e748332cb172de3b7a96a4158debb9c6');assert.equal(t.sourceTree,'b6ee798ba74c022ec92094864d083bbe56fb7cd1')
 const g=new C.City(668,31,'sport');W.setWeather(g,'clear');if(!t.sourceNoTravel){assert.equal(t.typedNamedTravel,'vault');assert(g.travel('vault',0))}
 const p=g.player;assert.deepEqual([p.x,p.z,p.altitude,p.azimuth,p.v,p.s,g.warps],t.sourceNoTravel?[0,127,p.altitude,0,0,0,0]:[0,-684,0,0,0,0,1])
 let words=0,exact=0,maxResidual=0,gestureWords=0,gMax=0,filtered=0,ticks=0,negative=null
 const compare=(a,b)=>{near(a,b);words++;if(a===b)exact++;maxResidual=Math.max(maxResidual,Math.abs(a-b))}
 const analog=I.normalizeAnalog({layout:2,anywherePad:true,driftPull:true,pushNitro:true}),drag={x:500,y:220,burn:false,steer:0,pedal:0,handbrake:0},style={classList:{toggle(){}},style:{setProperty(){}}}
 if(!t.sourceNoTravel)I.startPad(drag,{controlSize:120,analog},null)
 for(const q of t.rows){
  assert.equal(q.callback,ticks+1);assert.equal(q.due,1);const before=state(p)
  for(let i=0;i<6;i++)compare(q.before[i],before[i])
  if(!t.sourceNoTravel){
   I.movePad(drag,...q.touch,analog,style,true);filtered=I.touchRack(drag.steer,filtered,p,analog.steady,q.dt)
   const command={steer:filtered,throttle:Math.max(0,drag.pedal),brake:Math.max(0,-drag.pedal),handbrake:drag.handbrake,nitro:!!drag.nitro}
   for(const k of ['steer','throttle','brake','handbrake']){const d=Math.abs(command[k]-q.command[k]);assert(d<=2e-12);gMax=Math.max(gMax,d);gestureWords++}assert.equal(command.nitro,q.command.nitro)
  }
  g.step(1/120,q.command)
  if(q.committed===0){assert.equal(q.discarded,1);assert.deepEqual(q.state,before);negative={callback:q.callback,originalNext:state(p).slice(0,6)};break}
  assert.equal(q.committed,1);assert.equal(q.discarded,0);ticks++
  const current=state(p);for(let i=0;i<current.length;i++)compare(q.state[i],current[i]);compare(q.groundY,g.ground.y)
  assert.equal(q.owner,B.chunkIndex(p.x,p.z));assert.equal(q.airborne,!!p.airborne);assert.equal(q.hits,g.hits);assert.equal(q.street,g.streets.total);assert.equal(q.traffic,g.trafficFlow.destroyed);assert.equal(q.rampID,g.ground.ramp?A.ramps.indexOf(g.ground.ramp):null);assert(!p.ridge&&!p.loose&&!p.reverse);assert.equal(g.warps,t.sourceNoTravel?0:1)
 }
 assert.equal(ticks,t.ticks);assert.equal(words,18*ticks+(negative?6:0));rows.push({route:name,tapeSHA:pin,ticks,words,exact,maxResidual,gestureWords,gestureMaxResidual:gMax,negative})
}
const positives=rows.slice(0,2);assert.equal(positives.reduce((a,r)=>a+r.ticks,0),14100);assert.equal(positives.reduce((a,r)=>a+r.words,0),253800);assert(positives.every(r=>!r.negative))
if(only){console.log('NORTH_ORIGINAL_SOURCE_REPLAY_PASS',JSON.stringify({routes:rows,actualApple:false}));process.exit(0)}
const receipt=JSON.parse(fs.readFileSync(path.join(actual,'ACTUAL-AGGREGATE-RECEIPT.json')));assert(receipt.actualApple&&!receipt.productActivated&&!receipt.physicalIPhone&&receipt.sourceGraph===graph);assert.equal(receipt.north.actualSharedSceneDraws.length,146)
const paletteRows=[],f32word=n=>{const b=new ArrayBuffer(4);new DataView(b).setFloat32(0,n,true);return new DataView(b).getUint32(0,true)}
for(const name of ['east','west']){
 const nr='north-'+name,r=recipe.routes[name];const chosen=receipt.north.actualSharedSceneDraws.filter(q=>q.route===nr);assert.deepEqual(chosen.map(q=>q.tick),r.frames.map(f=>f.tick))
 const scene=new T.Scene(),u={}
 for(const [key,value]of Object.entries({clock:0,tideTime:0,flow:0,abyss:0,magic:0,submerged:0,groundTint:new T.Vector3(),horizonColor:new T.Vector3(),storm:new T.Vector4(0,0,0,0),squall:new T.Vector4(0,0,0,0)}))u[key]={value}
 const atmosphere=Air.makeAtmosphere(scene,u),camera=new T.PerspectiveCamera()
 for(const [i,q]of chosen.entries()){
  const packet=read(path.join(actual,q.packet),q.packetSHA),f=r.frames[i],x=packet.x,z=packet.z,t=packet.clock
  assert.equal(packet.owner,f.owner);near(x,f.state[0]);near(z,f.state[1]);assert.equal(B.chunkIndex(x,z),f.owner)
  camera.position.fromArray(packet.eye);u.clock.value=t;u.tideTime.value=t*.31
  atmosphere({x,z,airY:packet.motion.airY,nitro:packet.motion.nitro},camera,true)
  const words=[...u.zenith.value.toArray(),...u.haze.value.toArray(),...u.accent.value.toArray(),...u.groundTint.value.toArray(),u.submerged.value,u.abyss.value,u.twilight.value,u.magic.value]
  assert.equal(words[13],A.oceanDepth(x,z));assert.deepEqual(words.map(f32word),packet.palette,`${nr} ${q.tick} actual committed source palette words`)
  const quarter=((Math.round((z+660)/720)%3)+3)%3,masks=[Bio.influence(x,z,900,-660+720*quarter,238,270),...Bio.biomes.map(b=>Bio.influence(x,z,b.x,b.z)),...Pockets.cityPockets.map(b=>Pockets.pocketWeight(x,z,b)),A.oceanDepth(x,z)]
  assert.equal(masks.length,packet.rawMasks.length)
  for(let j=0;j<masks.length;j++)near(packet.rawMasks[j],masks[j],2e-12)
  assert.equal(f.wet.gates.pressureWall,Math.abs(A.reefBoundary(x,z))<182)
  paletteRows.push({route:nr,tick:q.tick,owner:f.owner,exactPaletteWords:16,sourceMasks:9,sourceDepth:words[13]})
 }
}
assert.equal(paletteRows.length,146)
const proof={schema:1,sourceGraph:graph,sourcePins:pins,sourceRouteReplays:rows,positiveTicks:14100,positiveNumericWords:253800,actualSourcePalette:paletteRows,actualPaletteWords:146*16,actualAppleSharedScene:true,sourceOriginalThreeR187:true,physicalIPhone:false,automaticProductFlagGrant:false}
fs.writeFileSync(out,JSON.stringify(proof,null,2)+'\n',{flag:'wx'});console.log('NORTH144_ORIGINAL_SOURCE_REPLAY_AND_ACTUAL_PALETTE_PASS',paletteRows.length)
