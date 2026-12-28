// Use the original pinned analytical sampler and its actual integration table.
// No new geometry, player saves, external dependencies or render fixture.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'

const sourceRevision='2bb35b1ea71b80acae63d5effbf8e616adc08274'
const sourceTree='bdbde5d7dbbece7035d350a02891de8e59e17daf'
const root=fileURLToPath(new URL('../../../../../../',import.meta.url))
const generated=new URL('../CanyonRouteData.generated.swift',import.meta.url)
const lockFile=new URL('route-oracle-lock.json',import.meta.url)
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim()
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const action=process.argv[2],output=process.argv[3]
assert(['--check','--write'].includes(action)&&process.argv.length<5,'Use --check or --write [output.json]')
let revision=sourceRevision
try{git('cat-file','-e',revision+'^{commit}')}catch{revision='HEAD'}
assert.equal(git('rev-parse',revision+':src'),sourceTree,'Missing exact pinned source tree; fetch '+sourceRevision)
const dir=await mkdtemp(join(tmpdir(),'canyon-route-oracle-'))
try{
  const archive=join(dir,'oracle.tar')
  git('archive','--format=tar','-o',archive,revision,'src')
  execFileSync('tar',['-xf',archive,'-C',dir])
  await writeFile(join(dir,'package.json'),'{"type":"module"}')
  const load=path=>import(pathToFileURL(join(dir,'src',path)).href)
  const [{mountainSampler,tougeCourse,tougeKnots},{mountainRoute},{ruleset}]=await Promise.all([
    load('touge-track.js'),load('mountain-contract.js'),load('physics/version.js')])
  const route=mountainRoute(0),sampler=mountainSampler(0),course=tougeCourse(1,0)
  assert.deepEqual([route.id,route.name,route.index,route.layout,course.direction,course.version,course.length,course.halfWidth,course.banked,course.divided],
    ['canyon','Midnight Touge',0,1,1,4,2400,6.4,false,false])
  const knots=tougeKnots(0),step=.5,tableCount=course.length/step+1
  assert.equal(knots.length,25)
  // The actual authored crest list is module-private. Extract exactly the
  // pinned literal, not a guessed profile or fit to 2 m render samples.
  const track=await readFile(join(dir,'src/touge-track.js'),'utf8')
  const crestMatch=track.match(/^const swells=(\[.*\])$/m)
  assert(crestMatch,'Missing authored crest literal')
  const crests=JSON.parse(crestMatch[1].replace(/(?<=[,\[])\./g,'0.'))
  assert.equal(crests.length,5)
  // Every original half-metre centreline knot. The last uses the exact
  // translated lap endpoint, which equals the original integrated final row.
  const table=Buffer.alloc(tableCount*16),tableRows=[]
  for(let i=0;i<tableCount;i++){
    const s=i*step,{x,z}=sampler.point(s,0,{})
    assert(Number.isFinite(x)&&Number.isFinite(z))
    table.writeDoubleLE(x,i*16);table.writeDoubleLE(z,i*16+8)
    tableRows.push({station:s,xBits:table.readBigUInt64LE(i*16).toString(16),zBits:table.readBigUInt64LE(i*16+8).toString(16)})
  }
  assert.equal(tableCount,4801)
  const tuple=(rows,n)=>rows.map(row=>{assert.equal(row.length,n);assert(row.every(Number.isFinite));return `(${row.join(', ')})`}).join(', ')
  const lines=table.toString('base64').match(/.{1,100}/g).map(s=>'        '+s).join('\n')
  const swift='// Generated from the pinned original Canyon sampler. Do not edit.\n'+
    'enum CanyonRouteData {\n'+
    `    static let sourceRevision = "${sourceRevision}"\n    static let ruleset = "${ruleset}"\n`+
    `    static let version = ${course.version}\n    static let length = ${course.length}.0\n    static let halfWidth = ${course.halfWidth}\n    static let step = ${step}\n`+
    `    static let knots: [(Double, Double)] = [${tuple(knots,2)}]\n`+
    `    static let crests: [(Double, Double, Double)] = [${tuple(crests,3)}]\n`+
    '    static let centerlineBase64 = """\n'+lines+'\n        """\n}\n'
  const lock=JSON.stringify({schemaVersion:1,sourceRevision,sourceTree,ruleset,sourceBlobs:Object.fromEntries(
    ['src/touge-track.js','src/mountain-contract.js','src/physics/version.js'].map(path=>[path,git('rev-parse',revision+':'+path)])),
    route:{id:route.id,name:route.name,index:0,layout:1,direction:1,courseVersion:course.version,length:course.length,halfWidth:course.halfWidth},
    knots:knots.length,crests:crests.length,tableStep:step,tableRows:tableCount,tableBytes:table.length,tableSHA256:sha(table),
    generatedSwiftSHA256:sha(swift)},null,2)+'\n'
  if(action==='--write'){
    await writeFile(generated,swift)
    await writeFile(lockFile,lock)
  }else{
    // JS engines can differ by one last bit in sin/cos, so the exact
    // committed table remains authoritative wherever the pin is identical.
    // First prove that authored constants/metadata are still the same by
    // replacing only the generated base64 span in the expected text.
    const committed=await readFile(generated,'utf8')
    const span=/    static let centerlineBase64 = """\n([\s\S]*?)\n        """\n/
    const committedSpan=committed.match(span)
    assert(committedSpan,'Missing original table')
    const originalTable=Buffer.from(committedSpan[1].replace(/\s/g,''),'base64')
    assert.equal(originalTable.length,table.length)
    const expected=JSON.parse(await readFile(lockFile,'utf8'))
    assert.equal(sha(originalTable),expected.tableSHA256,'Exact table bytes changed')
    assert.equal(sha(committed),expected.generatedSwiftSHA256,'Generated Swift bytes changed')
    assert.equal(committed.replace(span,''),swift.replace(span,''),'Authored route constants changed')
    const own=JSON.parse(lock)
    assert.deepEqual({...own,tableSHA256:expected.tableSHA256,generatedSwiftSHA256:expected.generatedSwiftSHA256},expected,'Source pin/route metadata changed')
    // Require numerical agreement of every regenerated original row with
    // the committed Float64 values (cross-platform libm tolerance only).
    let maxError=0
    for(let i=0;i<table.length;i+=8){
      const x=table.readDoubleLE(i),y=originalTable.readDoubleLE(i)
      assert(Number.isFinite(x)&&Number.isFinite(y))
      maxError=Math.max(maxError,Math.abs(x-y))
      assert(Math.abs(x-y)<=1e-9,`Original table mismatch at ${i/8}: ${x} vs ${y}`)
    }
    console.log(JSON.stringify({exactTableMatch:table.equals(originalTable),maxTableRegenerationErrorMetres:maxError,committedTableSHA256:expected.tableSHA256}))
    for(let i=0;i<tableRows.length;i++){
      tableRows[i].xBits=originalTable.readBigUInt64LE(i*16).toString(16)
      tableRows[i].zBits=originalTable.readBigUInt64LE(i*16+8).toString(16)
    }
  }
  // Sample actual exported course fields and independent direct sampler.
  // For this fixed direction the two interfaces must agree, not a fitted
  // interpolation of analytic road heading/elevation derivatives.
  const context=s=>({heading:course.heading(s),curvature:course.curvature(s),height:course.height(s),grade:course.grade(s),
    vertical:course.vertical(s),bank:course.bank(s),crossSlope:course.surface(s,0,{}).crossSlope})
  const probes=[]
  const probe=(kind,s,x)=>{
    const road=context(s),point=course.point(course.station(s),x,{}),surface=course.surface(s,x,{}),corridor=course.corridorBounds(s,x)
    assert.equal(course.station(s),s)
    assert.deepEqual(road,{heading:sampler.heading(s),curvature:sampler.curvature(s),height:sampler.height(s),grade:sampler.grade(s),
      vertical:sampler.vertical(s),bank:sampler.bank(s),crossSlope:0})
    assert.deepEqual(point,sampler.point(s,x,{}))
    assert.deepEqual(surface,sampler.surface(s,x,{},1))
    assert.deepEqual(corridor,{min:-course.halfWidth,max:course.halfWidth,lane:0,minSlope:0,maxSlope:0})
    assert(Object.values(road).every(Number.isFinite)&&Object.values(point).every(Number.isFinite)&&Object.values(surface).every(Number.isFinite))
    probes.push({kind,s,x,road,point,surface,corridor})
  }
  // Exact integration knots and in-between points, including edges. Road
  // height/grade/vertical and bearing remain analytical at all stations.
  for(let i=0;i<tableCount;i++)probe('half-metre-knot',i*step,0)
  for(let i=0;i<tableCount-1;i+=3){
    for(const x of [-course.halfWidth,0,course.halfWidth])probe('interior-edge',i*step+.125,x)
  }
  const eps=1e-7
  for(const [s] of knots)for(const d of [-eps,0,eps])for(const x of [-6.4,6.4])probe('bearing-knot',s+d,x)
  for(const [center,width] of crests)for(const s of [center-width,center,center+width])for(const d of [-eps,0,eps])probe('crest',s+d,2.1)
  // Preserving floor-based phase for negative distances, not remainder or
  // clipping. Exact near-zero/finish and lap boundaries are critical.
  for(const lap of [-3,-2,-1,0,1,2,3])for(const d of [-.5,-eps,-1e-14,0,1e-14,eps,.5])for(const x of [-8.4,0,8.4])probe('lap-boundary',lap*course.length+d,x)
  for(const s of [-1e7,-1e7+0.125,1e7-0.125,1e7])probe('domain-edge',s,1e4)
  let seed=0x65b3f4ae
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  for(let i=0;i<512;i++)probe('seeded',course.length*(rnd()*6-3),(rnd()*2-1)*12)
  // Physical road remains unbanked and nondivided. Negative counterexample:
  // index 14's bank and layout are not accidentally accepted as Canyon.
  const other=tougeCourse(1,14)
  assert(other.banked&&other.layout!==course.layout)
  assert.notEqual(other.point(1010,0,{}).x,course.point(1010,0,{}).x)
  const result={schemaVersion:1,sourceRevision,ruleset,tableRows,probes}
  const bytes=JSON.stringify(result)
  if(output)await writeFile(output,bytes)
  const counts=Object.fromEntries([...new Set(probes.map(p=>p.kind))].map(kind=>[kind,probes.filter(p=>p.kind===kind).length]))
  console.log(JSON.stringify({tableRows:tableRows.length,probes:probes.length,counts,bytes:Buffer.byteLength(bytes),localSHA256:sha(bytes)}))
}finally{await rm(dir,{recursive:true,force:true})}
