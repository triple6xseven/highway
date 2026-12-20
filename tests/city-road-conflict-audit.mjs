import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'

// Usage: node tests/city-road-conflict-audit.mjs > before.json
// Then run on next revision: node tests/city-road-conflict-audit.mjs --baseline=before.json
// Optionally require named routes clear: --expect-clear=basilica-ns-360,basilica-ns-600
// --trip=<id> does a focused replay while retaining the static scan.
// --root=/path/to/other/checkout audits it without editing/copying its files.
//
// Independent diagnostic. It does not import a proposed road graph or assume
// the shader lattice is a contract that every centerline is a through-road.
// Conventions and masks mirror current road art, NOT a new routing system.
const flag=k=>process.argv.find(s=>s.startsWith('--'+k+'='))?.slice(k.length+3)
const root=resolve(flag('root')??fileURLToPath(new URL('../',import.meta.url)))
const city=name=>import(pathToFileURL(resolve(root,'src/city/'+name+'.js')).href)
const [{districtName,elevation,block,half,wrap,hairpin,street},{obstacles},{City,floorAt},{walls}]=
  await Promise.all(['atlas','blocks','drive','walls'].map(city))
const wanted=flag('trip')
const angles={N:0,S:Math.PI,E:Math.PI/2,W:-Math.PI/2}
const lanes=[0,-3.3,3.3,-6.6,6.6]
const pitch=1
const viewMasks=(x,z)=>{
  const ax=Math.abs(wrap(x-480)),az=Math.abs(wrap(z-480))
  if(ax<=153&&az<=213)return 'Court paving: no standard lane stripes; bluestone causeway may still read straight'
  if(ax<218&&az<249)return 'Court-to-grid blend: lane guidance depends on position'
  const greek=Math.abs(wrap(x+480))
  if(greek<19&&Math.abs(z)<197)return 'Wide Asterion avenue: no standard lane stripes'
  if(Math.hypot(x,z)<72)return 'Helios Plaza floor: no standard lane stripes'
  return 'Standard grid: contrasting lanes and shoulder lights lead in'
}
const mode=o=>o.kind==='atrium'||o.kind==='roof'?
  'stunt solid (intentional when approached northbound via ramp; questionable for ordinary crossings)':
  o.kind==='keep'?'Basilica scenery (court material must be judged separately)':'ordinary static solid'
const round=(n,p=2)=>Number(n.toFixed(p))
const staticCollisions=[]
const body=new City(1,0,'sport')
// Fit the actual car shape at each candidate rather than considering just the
// center point or a box projection: call the shipping collision solver on one
// known obstacle. Test centre and four plausible lane offsets.
for(const solid of obstacles){
  for(let avenue=-half;avenue<half;avenue+=block)for(const axis of ['NS','EW']){
    const longitudinal=axis==='NS'?solid.z:solid.x
    const extent=.5*(axis==='NS'?solid.d:solid.w)
    const lateral=axis==='NS'?solid.x:solid.z
    const breadth=.5*(axis==='NS'?solid.w:solid.d)
    if(Math.abs(wrap(lateral-avenue))>breadth+12+(axis==='NS'&&avenue===-480?57:0))continue
    const covered=[]
    for(const lane of lanes){
      let first,last
      for(let t=longitudinal-extent-3;t<=longitudinal+extent+3;t+=pitch){
        const center=avenue+(axis==='NS'&&avenue===-480?hairpin(t):0)
        const [x,z]=axis==='NS'?[center+lane,t]:[t,center+lane]
        if(street(x,z)>9)continue
        const base=elevation(x,z)
        const y=floorAt(x,z,base+.24).y
        const heading=axis==='NS'?Math.atan(-.5*(hairpin(t+1)-hairpin(t-1))*(avenue===-480)):Math.PI/2
        Object.assign(body.player,{x,z,altitude:y,azimuth:heading,mx:0,mz:0,airV:0,prototype:0})
        body.player.dynamics.yawRate=0
        walls(body,y,[solid])
        if(Math.hypot(wrap(body.player.x-x),wrap(body.player.z-z))>.00001){
          first??=t
          last=t
        }
      }
      if(first!==undefined)covered.push({lane,from:round(first),to:round(last)})
    }
    if(!covered.length)continue
    staticCollisions.push({district:districtName(solid.x,solid.z),axis,avenue,x:round(solid.x),
      z:round(solid.z),kind:solid.kind,coverage:covered.length,lanes:covered,
      mask:viewMasks(solid.x,solid.z),context:mode(solid)})
  }
}
staticCollisions.sort((a,b)=>b.coverage-a.coverage||a.district.localeCompare(b.district)||a.x-b.x||a.z-b.z)

const trips=[
  ['glass-ew-0-west','glass',362,0,'E',108,'Painted Glassline arterial from west; no perpendicular stunt ramp'],
  ['glass-ew-0-east','roofs',710,0,'W',137,'Painted Glassline arterial from east; approaching Roof Runner perpendicular'],
  ['glass-ew-minus120','roofs',505,-120,'E',118,'Roof 2 side wall on painted cross street'],
  ['glass-ew-minus240','roofs',505,-240,'E',118,'Roof 3 side wall on painted cross street'],
  ['glass-skyglass-intent','glass',480,225,'N',238,'Official Through the glass activity, ramp/air requirement; intentional'],
  ['glass-roofrunner-intent','roofs',600,225,'N',238,'Official Roof runner activity, ramp/air requirement; intentional'],
  ['basilica-ew-600-west','keep',342,600,'E',150,'Causeway heading east toward gallery, not centre procession'],
  ['basilica-ew-600-east','keep',615,600,'W',148,'Causeway heading west toward gallery, not centre procession'],
  ['basilica-ns-360','keep',360,620,'N',332,'West causeway into tower, shaded court'],
  ['basilica-ns-600','keep',600,620,'N',332,'East causeway into tower, shaded court'],
  ['basilica-ew-360','keep',319,360,'E',174,'Cross alley toward vault piers below main approach'],
  ['basilica-ew-240-edge','keep',393,243,'E',145,'Interrupted southern-edge lane near narrow statues'],
  ['basilica-center-open','keep',480,707,'N',490,'Official Drowned Court central causeway; is not a dead end'],
  ['asterion-boulevard-open','drift',-480,220,'N',410,'Temple avenue normal-drive control'],
  ['grid-world-seam-open','orbital',1029,0,'E',180,'World wrapping is a through-road, not a physical edge']
]
const results=[]
for(const [id,spot,x,z,bearing,meters,context] of trips){
  if(wanted&&id!==wanted)continue
  const heading=angles[bearing],sn=Math.sin(heading),cs=Math.cos(heading)
  const run=new City(47427,0,'sport')
  run.travel(spot,0,{x,z,azimuth:heading,altitude:elevation(x,z)})
  const p=run.player
  let first=null,near=null,peak=0,airborne=0,maxAdvance=0,maxCross=0
  // Start at rest through the shipping travel + physics path, then hold
  // ordinary gas. No hand-set position, speed, collision or exit state.
  for(let i=0;i<30*120&&!first&&maxAdvance<meters;i++){
    const dx=wrap(p.x-x),dz=wrap(p.z-z)
    const prev={x:p.x,z:p.z,v:p.v,azimuth:p.azimuth,hits:run.hits}
    run.step(1/120,{throttle:1})
    peak=Math.max(peak,p.v)
    maxAdvance=Math.max(maxAdvance,dx*sn-dz*cs)
    maxCross=Math.max(maxCross,Math.abs(dx*cs+dz*sn))
    if(p.airborne)airborne++
    if(run.hits>prev.hits){
      first={x:round(p.x),z:round(p.z),speedBefore:round(prev.v),distance:round(p.s),
        dh:round(p.azimuth-heading),impactSpeed:round(p.impactSpeed),airborne:p.airborne}
      near=obstacles.filter(b=>p.altitude<b.top&&p.altitude+1.35>b.y&&
        Math.abs(wrap(p.x-b.x))<b.w*.5+3&&Math.abs(wrap(p.z-b.z))<b.d*.5+3)
        .map(b=>[b.kind,round(b.x),round(b.z)])
    }
  }
  results.push({id,start:{x,z,bearing},context,peak:round(peak),advance:round(maxAdvance),cross:round(maxCross),
    airborneSeconds:round(airborne/120),target:meters,goalMet:maxAdvance>=meters&&!first,first,near})
}
assert(!wanted||results.length,'Unknown trip: '+wanted)
// Assert the intended positive controls, never assert a known bad collision.
// This lets the report work before and after a geometry/route fix.
const controls=new Set([
  'glass-skyglass-intent','glass-roofrunner-intent','basilica-center-open',
  'asterion-boulevard-open','grid-world-seam-open'
])
for(const value of (flag('expect-clear')??'').split(',').filter(Boolean)){
  assert(results.some(x=>x.id===value),'Unknown or unevaluated --expect-clear trip '+value)
  controls.add(value)
}
for(const run of results)if(controls.has(run.id)){
  assert(run.goalMet,run.id+' did not reach '+run.target+' m without an impact')
  if(run.id.startsWith('glass-'))assert(run.airborneSeconds>=.5,'Official stunt should still launch via the ramp')
}
let comparison
if(flag('baseline')){
  const baseline=JSON.parse(await readFile(flag('baseline'),'utf8'))
  comparison=results.filter(a=>baseline.results.some(b=>b.id===a.id)).map(after=>{
    const before=baseline.results.find(b=>b.id===after.id)
    const describe=r=>r.first?'impact':r.goalMet?'clear':'stalled/left path'
    return {id:after.id,before:describe(before),after:describe(after),advanceDelta:round(after.advance-before.advance),
      impactBefore:before.first,impactAfter:after.first}
  })
}
console.log(JSON.stringify({staticCollisions,results,comparison},null,2))
