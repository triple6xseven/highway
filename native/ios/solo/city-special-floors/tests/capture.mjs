// Independent fixtures from unchanged executable JS functions. To observe
// pre-finalizer fields on composed floorAt, import an exact instrumented copy
// in a data URL with only the final two calls removed; original files untouched.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
assert.equal(process.argv.length,4,'node capture.mjs <pinned-repo> <new-oracle.json>')
const root=path.resolve(process.argv[2]),dest=process.argv[3]
const hashes={
  'atlas.js':'8f1f2ca732f8d10d860c593c5cedc489fb054803e8ea195053c135ca5981ead2',
  'site-solids.js':'ce61996949807e8a1a3f6dda73674f5a2afc3aeedb09184602e1867120fc40ac',
  'parking.js':'dee9dccb262b63a6cc21da11c7ef7a3de97ab1dc78c1401c8f82d13a51ba930f',
  'drive.js':'b08b25d4bff48f1cce9f7540828c484496f151a34b62f0e989ab242807dc43b7',
  'blocks.js':'555e8bb98b107ae8b3a3dbd708f800567c400983940f7ac34290f0794b37300c',
  'grid.js':'7a09c6a3b356edd5f78479f5f57216dbbaa451d8e4ad659297410563ee13b576'
}
const url=name=>pathToFileURL(path.join(root,'src/city',name)).href
for(const [n,h] of Object.entries(hashes))
  assert.equal(createHash('sha256').update(fs.readFileSync(path.join(root,'src/city',n))).digest('hex'),h,n)
const {elevation}=await import(url('atlas.js'))
const {dawnDialCourt,dawnDialCourtFloor}=await import(url('site-solids.js'))
const {parkingFloor}=await import(url('parking.js'))
const {floorAt}=await import(url('drive.js'))
// Pin transitive imported source too, not only the two handwritten functions.
const sourceRoot=path.join(root,'src'),list=[]
function walk(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){
  const p=path.join(dir,e.name)
  if(e.isDirectory())walk(p);else if(e.isFile()&&e.name.endsWith('.js'))list.push(path.relative(sourceRoot,p).split(path.sep).join('/'))
}}
walk(sourceRoot)
const graph=createHash('sha256')
for(const n of list.sort())graph.update(n+'\t'+createHash('sha256').update(fs.readFileSync(path.join(sourceRoot,n))).digest('hex')+'\n')
assert.equal(list.length,509)
assert.equal(graph.digest('hex'),'adb814dae3af82c73f80482bc7d20df00d3038e4f89b4ee889b8ae8508da2795','exact authored source graph')
const {chunks,chunkIndex}=await import(url('blocks.js'))
assert.equal(chunkIndex(-513,76),166)
for(const [x,z] of [[378,140],[462,220],[386,192],[454,180]])assert.equal(chunkIndex(x,z),192)
const owners={}
for(const id of [166,192]){
  const c=chunks[id], kinds={}
  for(const s of c.nearby)kinds[s.kind]=(kinds[s.kind]??0)+1
  assert.equal(c.floorRamps?.length??0,0,'special floors not ordinary ramps')
  assert.equal(!!c.heliosPool,false)
  owners[id]={nearby:c.nearby.length,solids:c.solids.length,kinds}
}
assert.deepEqual(owners[166],{nearby:6,solids:6,kinds:{marble:2,column:3,sceneProp:1}})
assert.deepEqual(owners[192],{nearby:14,solids:14,kinds:{deck:4,rail:2,support:6,keep:1,sceneProp:1}})
assert.deepEqual(dawnDialCourt.rim,[[8,4],[5,7],[-5,7],[-8,4],[-8,-4],[-5,-7],[5,-7],[8,-4]])
assert.equal(dawnDialCourt.innerScale,.84)
let src=fs.readFileSync(path.join(root,'src/city/drive.js'),'utf8')
const edit=(a,b)=>{assert.equal(src.split(a).length,2,a);src=src.replace(a,b)}
edit('  dawnDialCourtFloor(x,z,altitude,out)\n  parkingFloor(x,z,altitude,out)\n','')
src=src.replace(/from '(\.\.?\/[^']+)'/g,(_,p)=>"from '"+new URL(p,url('drive.js')).href+"'")
const {floorAt:beforeSpecial}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'))
const b=new ArrayBuffer(8),dv=new DataView(b)
const bits=x=>{dv.setFloat64(0,x,false);return dv.getBigUint64(0,false)}
const word=x=>bits(x).toString(16).padStart(16,'0')
const from=n=>{dv.setBigUint64(0,n,false);return dv.getFloat64(0,false)}
const nextUp=x=>x===0?Number.MIN_VALUE:x<0?from(bits(x)-1n):from(bits(x)+1n)
const nextDown=x=>-nextUp(-x)
const around=x=>[nextDown(x),x,nextUp(x)]
assert.equal(word(elevation(-513,76)),'0000000000000000')
const classify=(s,prior)=>{
  if(s===prior)return null
  if(s===dawnDialCourt)return 'dawnDialCourt'
  if(s?.x===386&&s.start===220&&s.end===164&&s.base===0)return 'parkingLower'
  if(s?.x===454&&s.start===162&&s.end===198&&s.base===7)return 'parkingUpper'
  assert.fail('unknown selected structure')
}
const synthetic=[],composed=[]
const counts={dawnDialCourt:0,parkingLower:0,parkingUpper:0,unchanged:0,retainedRamp:0}
function row(x,z,a,prior,out,group) {
  // Structure/ramp may coexist in original out; exact special selection
  // doesn't get to erase either field in the untouched case.
  assert.equal(out.ramp,prior.ramp,'ramp context changed unexpectedly')
  const s=classify(out.structure,prior.structure)
  const v=[out.y,out.gx,out.gz],p=[prior.y,prior.gx,prior.gz]
  if(!s)assert.deepEqual(v,p,'unchanged result changed prior values')
  counts[s??'unchanged']++
  if(s&&prior.ramp)counts.retainedRamp++
  return {x:word(x),z:word(z),altitude:word(a),
    prior:p.map(word),selected:s,result:v.map(word),priorHadRamp:!!prior.ramp,group}
}
const oldStructure={id:'prior-slab'},oldRamp={id:'prior-floor-ramp'}
function probe(x,z,a,p,group) {
  const prior={y:p,gx:-0,gz:.381,structure:oldStructure,ramp:null}
  const out={...prior}
  // Half the synthetic cases retain an independent floor-ramp receipt.
  if((synthetic.length&1)===1)prior.ramp=out.ramp=oldRamp
  dawnDialCourtFloor(x,z,a,out);parkingFloor(x,z,a,out)
  synthetic.push(row(x,z,a,prior,out,group))
}
function full(x,z,a,group) {
  const prior=beforeSpecial(x,z,a,{}),actual=floorAt(x,z,a,{})
  composed.push(row(x,z,a,prior,actual,group))
}
const sites=[]
// Clipped corners, all exact/adjacent Double boundaries, both inner and
// outer rings, axes and full diagonal; never reconstruct an expected box.
for(const u of [0,2,4,5,6,6.6,6.72,7.99,8,8.01])for(const v of [0,2,4,4.99,5,5.88,6,7,7.01]){
  for(const sx of [-1,1])for(const sz of [-1,1])sites.push([-513+sx*u,76+sz*v,'court-grid'])
}
for(const radius of [1,.84])for(const s of [-1,1])for(const t of [-1,1]){
  for(const u of [5*radius,6*radius,7*radius,8*radius]){
    const v=12*radius-u
    for(const x of around(-513+s*u))for(const z of around(76+t*v))sites.push([x,z,'court-diagonal-ulp'])
  }
  for(const x of around(-513+s*8*radius))for(const z of around(76+t*3*radius))sites.push([x,z,'court-x-edge-ulp'])
  for(const x of around(-513+s*4*radius))for(const z of around(76+t*7*radius))sites.push([x,z,'court-z-edge-ulp'])
}
for(const [x,a,b,base] of [[386,220,164,0],[454,162,198,7]]){
  for(const sx of [-8,-7.99,-4,0,4,7.99,8]){
    for(const xx of around(x+sx)){
      for(const z of [a,b,(a+b)/2,a+(b-a)*.125,a+(b-a)*.875])
        for(const zz of around(z))sites.push([xx,zz,'parking-ulp'])
    }
  }
}
for(const x of [378,394,400,420,446,462])for(const z of [140,145,162,164,180,198,220])sites.push([x,z,'deck-or-climb'])
for(const [x,z] of [[-513,76],[386,192],[454,180]]){
  for(const dx of [-2160,0,2160])for(const dz of [-2160,0,2160])
    if(dx||dz)sites.push([x+dx,z+dz,'no-periodic-floor'])
}
// Sample original routine at high altitude to extract its candidate height.
// For gaps/outside points use site-family heights to probe prior/refusal.
for(const [x,z,group] of sites){
  const high={y:-100,gx:0,gz:0}
  dawnDialCourtFloor(x,z,100,high);parkingFloor(x,z,100,high)
  const y=high.structure?high.y:group.startsWith('court')?.23:7
  const gap=group.startsWith('court')?.44:.65
  for(const p of [-100,y-.1,...around(y),y+.1,100])
    for(const a of [-100,y-1,...around(y-gap),y,y+.1,100])
      probe(x,z,a,p,group)
}
// Actual floorAt includes original slab/roof/ramp/pool/gradient decision
// before both special functions. Verify this composition independently at
// representative points of every group, also whenever no selection occurs.
for(let i=0;i<sites.length;i++){
  const [x,z,g]=sites[i]
  for(const a of [-1,0,.25,.5,3.5,6.99,7,7.3,10.5,13.8,14,20])full(x,z,a,g)
}
const oracle={version:1,source:hashes,owners,dawnBase:word(elevation(-513,76)),synthetic,composed,counts}
fs.writeFileSync(dest,JSON.stringify(oracle),{flag:'wx'})
console.log(JSON.stringify({synthetic:synthetic.length,composed:composed.length,counts},null,2))
