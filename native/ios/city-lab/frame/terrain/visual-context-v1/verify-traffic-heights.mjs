// Test-only independent exact X27 traffic oracle, visual height input only.
// Does not activate native traffic, load vehicles, or assert matrix/display parity.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFile,lstat} from 'node:fs/promises'
import {verifyFolder,elevation,owner} from './terrain-visual-context.mjs'
const [context,oraclePath]=process.argv.slice(2)
assert(process.argv.length===4&&context&&oraclePath)
const st=await lstat(oraclePath);assert(st.isFile()&&!st.isSymbolicLink()&&st.size===2309799)
const oracleBytes=await readFile(oraclePath)
const hash=createHash('sha256').update(oracleBytes).digest('hex')
assert.equal(hash,'773931764b865f2c9b92255ba76a8f6b9ccf7872a9829f5bfa637c8416b18736','exact reviewed X27 original traffic oracle SHA')
const {m,p,regions}=await verifyFolder(context),x=JSON.parse(oracleBytes),height=p['HeightField.r32f']
assert.equal(x.sourceRevision,m.sourceRevision);assert.equal(x.sourceTree,m.sourceTree);assert.equal(x.three,m.profile.three);assert.deepEqual(x.visualTileIDs,[170,171,188,189])
const all=new Set(regions.map(r=>r.owner)),old=new Set(x.visualTileIDs),owners=new Set(),axleOwners=new Set(),witnesses=[]
let rows=0,rendered=0,newHeightCoverage=0,comparisons=0
for(const trace of x.traces)for(const frame of trace.frames)for(const view of frame.views)for(const r of view.rows){
 rows++;if(r.words===null)continue
 assert(r.frustum===true&&r.words.length===16&&r.heights.length===4);rendered++
 const dir=r.cruiseSpeed>0?-1:1,half=(r.truck?2.45:1.92)*.47,front=(r.truck?-3.72:-1.28)*dir,rear=(r.truck?4.01:1.29)*dir
 assert.equal(r.forwardZ,-dir)
 const points=[[r.x-half,r.z+front],[r.x+half,r.z+front],[r.x-half,r.z+rear],[r.x+half,r.z+rear]]
 const actualOwners=points.map(v=>owner(...v));assert.equal(owner(r.x,r.z),r.center);assert.deepEqual(actualOwners,r.axleIDs)
 assert(all.has(r.center)&&actualOwners.every(id=>all.has(id)))
 const heights=points.map(v=>elevation(height,...v));assert.deepEqual(heights,r.heights,'exact source four visual axle samples');assert.equal(elevation(height,r.x,r.z),r.centerY,'exact source visual center')
 comparisons+=5;owners.add(r.center);actualOwners.forEach(id=>axleOwners.add(id))
 if(!old.has(r.center)||actualOwners.some(id=>!old.has(id)))newHeightCoverage++
 if(old.has(r.center)&&actualOwners.some(id=>!old.has(id)))witnesses.push({trace:trace.name,tick:frame.state.ticks,view:view.name,id:r.id,center:r.center,axles:actualOwners,missingPreviously:[...new Set(actualOwners.filter(id=>!old.has(id)))],heights,centerY:r.centerY})
}
assert.deepEqual([rows,rendered,newHeightCoverage,comparisons,owners.size,axleOwners.size],[3757,2678,2397,13390,33,34])
assert.deepEqual(witnesses.map(w=>[w.trace,w.tick,w.view,w.id,w.missingPreviously]),[['west-return',420,'wide',198,[206]],['truck-patch',420,'wide',198,[206]],['parked-hit',136,'wide',180,[152]]])
console.log('CITY_TERRAIN_VISUAL_TRAFFIC_HEIGHTS_PASS',JSON.stringify({oracleSHA256:hash,rows,rendered,newHeightCoverage,exactDoubleHeightComparisons:comparisons,centerOwners:owners.size,axleOwners:axleOwners.size,witnesses,trafficAdmission:false}))
