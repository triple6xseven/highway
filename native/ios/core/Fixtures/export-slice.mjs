// Rebuild the native rendering fixture from committed web sources, never from
// uncommitted simulation changes, a public result, or a hand-drawn trajectory.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'

export const sourceRevision='2bb35b1ea71b80acae63d5effbf8e616adc08274'
const sourceTree='bdbde5d7dbbece7035d350a02891de8e59e17daf'
const driverBlob='9cf43266c40ae663d7b4e65364af0e3a212a182d'
const profileBlob='0f04c140a5aa25a31145f4296625cb160c83525d'
const originalSelection='const variant=extra&&index===sharedPassCount&&!slide?3:1'
const zxcSelection='const variant=index===0&&direction===1&&!slide?31:extra&&index===sharedPassCount&&!slide?3:1'
const fixtureFileNames=new Map([[1,['Slice.json','provenance.json']],[31,['ZxcSlice.json','zxc-provenance.json']]])
const here=fileURLToPath(new URL('.',import.meta.url))
const root=resolve(here,'../../../..')
const sha256=bytes=>createHash('sha256').update(bytes).digest('hex')
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim()

// Shallow CI checkouts without the original commit can use their HEAD only
// when both the full src tree and the reference driver's blob are identical.
// For a different checkout, fetch the exact revision instead of relabelling it.
export async function withOracle(run){
  let rev=sourceRevision
  try{git('cat-file','-e',rev+'^{commit}')}catch{rev='HEAD'}
  assert.equal(git('rev-parse',rev+':src'),sourceTree,'Missing pinned web sources; fetch '+sourceRevision)
  assert.equal(git('rev-parse',rev+':scripts/downhill-reference.mjs'),driverBlob)
  assert.equal(git('rev-parse',rev+':src/physics/profiles.js'),profileBlob)
  const dir=await mkdtemp(join(tmpdir(),'highway-slice-oracle-'))
  try{
    const archive=join(dir,'oracle.tar')
    git('archive','--format=tar','-o',archive,rev,'src','scripts/downhill-reference.mjs','scripts/practice-pack.mjs','scripts/orbital-reference-input.js')
    execFileSync('tar',['-xf',archive,'-C',dir])
    await writeFile(join(dir,'package.json'),'{"type":"module"}')
    const module=path=>import(pathToFileURL(join(dir,'src',path)).href)
    const [{Drift},{setWeather},{stepSeconds,ruleset},{startPass,activatePass,passCommand,stepPass},
      {mountainSampler,tougeCourse},{mountainRoute},{profiles}]=await Promise.all(
      ['drift.js','conditions.js','physics/version.js','touge-run.js','touge-track.js','mountain-contract.js','physics/profiles.js'].map(module))
    const runReference=async (vehicleId=1)=>{
      assert(fixtureFileNames.has(vehicleId),'Unsupported reference vehicle')
      let file=join(dir,'scripts/downhill-reference.mjs')
      if(vehicleId===31){
        // Independent source-based test: change ONLY the model choice for the
        // selected practice run, retaining the pinned original input logic.
        const source=await readFile(file,'utf8')
        assert.equal(source.split(originalSelection).length,2,'Unexpected source driver selection')
        file=join(dir,'scripts/downhill-reference-zxc-audit.mjs')
        await writeFile(file,source.replace(originalSelection,zxcSelection))
      }
      return import(pathToFileURL(file).href)
    }
    return await run({runReference,Drift,setWeather,stepSeconds,ruleset,startPass,activatePass,passCommand,stepPass,mountainSampler,tougeCourse,mountainRoute,profiles})
  }finally{await rm(dir,{recursive:true,force:true})}
}

const index=0,direction=1,seed=668
const routeStepMetres=2,seconds=45,sampleHz=30
// Fixed rounding makes fixtures text-reviewable and bounds each authored
// position to 0.0000005 m per axis. The simulation always uses full doubles.
const number=n=>{
  assert(Number.isFinite(n),'Non-finite reference value')
  return Number(n.toFixed(6))||0
}
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))
// The stock "time" input from scripts/downhill-reference.mjs. This driver
// controls the original solver; it does not calculate the vehicle trajectory.
function referenceCommand(game){
  const p=game.player,{curvature}=game.course
  let target=28
  for(let d=0;d<=68;d+=4){
    const bend=Math.abs(curvature(p.s+d))
    target=Math.min(target,Math.sqrt(8.1/(bend+.00005)+Math.max(d-7,0)*12))
  }
  const speed=Math.max(9,p.v)
  const rate=(curvature(p.s+5)*speed*speed-1.6*p.x-2.85*p.vx)/speed
  const angle=rate*(game.setup.wheelbase/speed+.067)+.115*(rate-p.dynamics.yawRate)-.16*p.slip
  const rack=game.setup.lock*.86*(1-.91*speed*speed/(135+speed*speed))
  return {throttle:clamp(.13+.5*(target-p.v),0,1),brake:clamp(.3*(p.v-target-.25),0,.5),steer:clamp(angle/rack,-1,1)}
}
const list=rows=>rows.map(row=>JSON.stringify(row)).join(',\n')
export function serialize(slice){
  const {samples,...route}=slice.route
  return '{"schemaVersion":1,"sourceRevision":'+JSON.stringify(slice.sourceRevision)+',\n"route":'+
    JSON.stringify(route).slice(0,-1)+',"samples":[\n'+list(samples)+'\n]},\n"vehicle":'+
    JSON.stringify(slice.vehicle)+',\n"frames":[\n'+list(slice.frames)+'\n]}\n'
}
export function generate(o,vehicleId=1){
  assert(fixtureFileNames.has(vehicleId),'Unsupported reference vehicle')
  const {Drift,setWeather,stepSeconds,ruleset,startPass,activatePass,passCommand,stepPass,mountainSampler,tougeCourse,mountainRoute,profiles}=o
  assert.equal(stepSeconds,1/120)
  const sampler=mountainSampler(index),course=tougeCourse(direction,index)
  const {id,name,layout}=mountainRoute(index)
  const {wheelbase,track,mass,name:carName}=profiles[vehicleId]
  const car={id:vehicleId,name:carName,wheelbase,track,mass}
  const route={id,name,index,layout,direction,length:course.length,halfWidth:course.halfWidth,samples:[]}
  for(let s=0;s<=course.length;s+=routeStepMetres){
    const {x,y,z}=sampler.point(s,0,{})
    route.samples.push({s,x:number(x),y:number(y),z:number(z),heading:number(sampler.heading(s)),bank:number(sampler.bank(s))})
  }
  const game=new Drift(seed,vehicleId),p=game.player
  assert(startPass(game,'practice',direction,{index,preset:'sport'}))
  assert.equal(p.variant,vehicleId)
  assert.deepEqual(game.setup,profiles[vehicleId],'Expected complete stock profile with no tune')
  setWeather(game,'clear')
  const frames=[],steps=seconds/stepSeconds,stepsPerSample=1/stepSeconds/sampleHz
  let maxLateral=0,maxAirY=0,lastS=-Infinity
  const frame=tick=>{
    const station=course.station(p.s)
    const center=sampler.point(station,p.x*direction,{})
    const yaw=course.heading(p.s)+p.yaw
    frames.push({t:number(tick*stepSeconds),s:number(p.s),x:number(center.x),y:number(center.y+p.airY),
      z:number(center.z),yaw:number(Math.atan2(Math.sin(yaw),Math.cos(yaw))),speed:number(Math.hypot(p.v,p.vx))})
  }
  frame(0)
  for(let tick=1;tick<=steps;tick++){
    const input=referenceCommand(game)
    assert(activatePass(game,input))
    game.step(stepSeconds,passCommand(game,input))
    stepPass(game)
    assert(p.s>=lastS&&p.s<=route.length,'Reference left route or reversed');lastS=p.s
    maxLateral=Math.max(maxLateral,Math.abs(p.x));maxAirY=Math.max(maxAirY,p.airY)
    if(tick%stepsPerSample===0)frame(tick)
  }
  assert.equal(game.hits,0,'Unexpected reference collision')
  assert.equal(game.pass.ticks,steps)
  assert.equal(frames.at(-1).t,seconds)
  const slice={schemaVersion:1,sourceRevision,route,vehicle:car,frames}
  const bytes=serialize(slice)
  const provenance={schemaVersion:1,sourceRevision,sourceTree,referenceDriverBlob:driverBlob,
    fixture:fixtureFileNames.get(vehicleId)[0],sha256:sha256(bytes),bytes:Buffer.byteLength(bytes),
    mode:'standalone-downhill-reference-playback',ruleset,weather:'clear',preset:'sport',seed,vehicleId,index,direction,
    physicsHz:1/stepSeconds,physicsTicks:steps,sampleHz,durationSeconds:seconds,routeStepMetres,routeSamples:route.samples.length,
    poseFrames:frames.length,lastStationMetres:frames.at(-1).s,peakSpeedMetresPerSecond:Math.max(...frames.map(x=>x.speed)),
    maxAbsLateralMetres:number(maxLateral),maxAirHeightMetres:number(maxAirY),railContacts:game.hits,
    kernel:'Existing startPass/Drift.step/stepPass; driver adapted from downhill-reference time line',
    purpose:'Offline, unranked, partial drive. Native player interpolates recorded poses; it does not re-simulate input.'}
  if(vehicleId===31){
    provenance.stockProfileBlob=profileBlob
    provenance.inputDifferences='Only registry vehicle ID 31 instead of 1; unchanged stock time-line controller coefficients and Sport practice options. Each tick recomputes commands from the selected car state, not a transplanted Kaido input tape.'
    provenance.independentReferenceAudit={originalSelection,zxcSelection}
  }
  return {slice,bytes,provenance}
}
export const provenanceText=data=>JSON.stringify(data,null,2)+'\n'

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  assert(['--write','--check'].includes(process.argv[2])&&process.argv.length===3,'Use --check or --write')
  const variants=await withOracle(o=>Array.from(fixtureFileNames.keys(),vehicleId=>generate(o,vehicleId)))
  for(const {bytes,provenance} of variants){
    const [fixture,meta]=fixtureFileNames.get(provenance.vehicleId)
    for(const [name,text] of [[fixture,bytes],[meta,provenanceText(provenance)]]){
      const path=join(here,name)
      if(process.argv[2]==='--write')await writeFile(path,text)
      else assert.equal(sha256(await readFile(path)),sha256(text),name+' is stale; inspect source and regenerate explicitly')
    }
    console.log(JSON.stringify(provenance))
  }
}
