// Exact original source trajectory and observable tire-stage input/output.
// A temporary source copy has read-only seam taps; the original unchanged
// twin executes every same command and is deep-equal after each step.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {mkdtemp,mkdir,readFile,rm,writeFile,stat} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
const pin='2bb35b1ea71b80acae63d5effbf8e616adc08274',tree='bdbde5d7dbbece7035d350a02891de8e59e17daf'
const root=fileURLToPath(new URL('../../../../../../../',import.meta.url))
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim()
let revision=pin
try{git('cat-file','-e',pin+'^{commit}')}catch{revision='HEAD'}
assert.equal(git('rev-parse',revision+':src'),tree)
assert.equal(process.versions.node,'24.24.0');assert.equal(process.versions.v8,'13.6.233.17-node.66')
assert.equal(process.argv.length,4,'usage: generate-tire-localization.mjs ride-oracle.json tire-localization.json')
assert((await stat(process.argv[2])).size<=40_000_000)
const ride=JSON.parse(await readFile(process.argv[2],'utf8'))
assert.equal(ride.sourceRevision,pin)
const scenario=ride.scenarios.find(s=>s.vehicleID===1&&s.handling==='pro'&&s.kind==='rail-scrapes')
assert.equal(scenario.steps.length,963)
const buf=Buffer.alloc(8),bits=v=>{assert.equal(typeof v,'number');assert(Number.isFinite(v));buf.writeDoubleBE(v);return buf.toString('hex')}
const mapBits=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,bits(v)]))
const markFields=o=>Object.entries(o).map(([name,value])=>({name,bits:bits(value)}))
const axleMemory=(d,a)=>mapBits({wheel:d[a+'Wheel'],flex:d[a+'Flex'],slide:d[a+'Slide']})
const axleForce=(d,a)=>mapBits({fx:d[a+'Fx'],fy:d[a+'Fy'],limit:d[a+'Limit'],slip:d[a+'Slip'],longSlip:d[a+'LongSlip']})
const mem=d=>({front:axleMemory(d,'front'),rear:axleMemory(d,'rear')})
const forces=(d,moment)=>({front:axleForce(d,'front'),rear:axleForce(d,'rear'),...mapBits({ax:d.ax,ay:d.ay,yawMoment:moment})})
const sourceNames=['sqrt','atan2','exp','atan','sin'],original=Object.fromEntries(sourceNames.map(k=>[k,Math[k]]))
const temp=await mkdtemp(join(tmpdir(),'grounded-tire-localization-'))
let row=null,current=null,recorded=[]
const capture={
  begin(d,p,road,setup,u,w,a,b,c,s,side,burn,boostFront){
    assert(row===null&&current===null);assert.equal(burn,0);assert.equal(boostFront,undefined);assert.equal(p.airborne,false)
    assert.equal(road.grip,1);assert.equal(road.preset,'pro');assert.equal(setup.name,'Kaido')
    row={input:{...mapBits({longitudinal:u,lateral:w,yawRate:d.yawRate,wheelAngle:d.wheelAngle,frontLoad:d.frontLoad,rearLoad:d.rearLoad,transfer:d.transfer,axleTorque:d.axleTorque,overrun:d.overrun,boost:p.boost,brake:p.brake,handbrake:p.handbrake,steer:p.steer,grip:road.grip}),airborne:p.airborne},
      initial:mem(d),frame:markFields({a,b,c,s,side}),axles:[]}
  },
  axle(front,u,v){assert(row&&current===null);current={front,u:bits(u),v:bits(v),math:[],marks:[]};row.axles.push(current)},
  mark(label,values){assert(current);current.marks.push({label,fields:markFields(values)})},
  endAxle(){assert(current);current=null},
  finish(d,moment){assert(row&&current===null&&row.axles.length===2);row.expected=mem(d);row.forces=forces(d,moment);recorded.push(row);row=null}
}
try{
  const tar=join(temp,'source.tar');git('archive','--format=tar','-o',tar,revision,'src')
  async function stage(name){const path=join(temp,name);await mkdir(path);execFileSync('tar',['-xf',tar,'-C',path]);await writeFile(join(path,'package.json'),'{"type":"module"}');return path}
  const baseline=await stage('baseline'),observed=await stage('observed')
  const vehiclePath=join(observed,'src/physics/vehicle.js'),tirePath=join(observed,'src/physics/tires.js')
  let vehicle=await readFile(vehiclePath,'utf8'),tire=await readFile(tirePath,'utf8')
  const vehicleSHA=createHash('sha256').update(vehicle).digest('hex'),tireSHA=createHash('sha256').update(tire).digest('hex')
  function insert(text,marker,code,after=false){assert.equal(text.split(marker).length,2,'exact seam '+marker);return text.replace(marker,after?marker+'\n'+code:code+'\n'+marker)}
  // Read only already-computed seam values, no formula replacements.
  vehicle=insert(vehicle,'  tire(d,p,setup,road,true,u*c+side*s,side*c-u*s,dt,boostFront,burn)',
    '  globalThis.__tireLocalization.begin(d,p,road,setup,u,w,a,b,c,s,side,burn,boostFront)')
  vehicle=insert(vehicle,'  const moment=a*frontY-b*d.rearFy+brakeMoment','  globalThis.__tireLocalization.finish(d,moment)',true)
  tire=insert(tire,'export function tire(d,p,setup,road,front,u,v,dt,boostFront,burn=0) {','  globalThis.__tireLocalization.axle(front,u,v)',true)
  tire=insert(tire,'  const alpha=lateralWork?Math.atan2(v,scale):v','  globalThis.__tireLocalization.mark("slip",{load,rest,skew,loadFactor,scale,spinning,alpha})',true)
  tire=insert(tire,'  const drivenBurn=burn&&(front?split>.5:split<=.5)?burn:0','  globalThis.__tireLocalization.mark("flex",{response,recovery,flex:front?d.frontFlex:d.rearFlex,slide:front?d.frontSlide:d.rearSlide})')
  tire=insert(tire,'  const side=lateralWork?-Math.sin(shape*Math.atan(stiffness*response)):-response','  globalThis.__tireLocalization.mark("lateral",{contact,limit,corner,stiffness,shape,side})',true)
  tire=insert(tire,'  if (front) {\n    d.frontFx=fx','  globalThis.__tireLocalization.mark("force",{torque,hydraulic,service,brake,mass,spring,free,stopping,braked,demand,lateral,sideDemand,combined,share,fx,fy,next})')
  assert(tire.endsWith('\n}\n'));tire=tire.slice(0,-3)+'\n  globalThis.__tireLocalization.endAxle()\n}\n'
  await writeFile(vehiclePath,vehicle);await writeFile(tirePath,tire)
  async function game(path){const load=p=>import(pathToFileURL(join(path,'src',p)).href)
    const [{Drift},{startPass,activatePass,passCommand,stepPass},{setWeather},{stepSeconds},{getSetup}]=await Promise.all([
      load('drift.js'),load('touge-run.js'),load('conditions.js'),load('physics/version.js'),load('physics/profiles.js')])
    const g=new Drift(668,1);assert(startPass(g,'practice',1,{index:0,preset:'pro'}));setWeather(g,'clear');assert.deepEqual(g.setup,getSetup(1,null));assert.equal(stepSeconds,1/120)
    return {g,step(command){if(activatePass(g,command)){g.step(stepSeconds,passCommand(g,command));stepPass(g)}}}
  }
  const twin=await game(baseline),probe=await game(observed),rows=[]
  globalThis.__tireLocalization=capture
  for(const [commandIndex,{command}] of scenario.steps.entries()){
    // Record actual primitive calls, not results from an independent fitted
    // expression. The damping helper has its own cache and is not one of
    // the direct tire scalar calls under inspection.
    for(const k of sourceNames)Math[k]=(...args)=>{const result=original[k](...args)
      if(current){const caller=new Error().stack.split('\n')[2]||''
        if(caller.includes('/src/physics/tires.js:'))current.math.push({fn:k,args:args.map(bits),result:bits(result)})}
      return result}
    try{probe.step(command)}finally{for(const k of sourceNames)Math[k]=original[k]}
    twin.step(command)
    assert.deepEqual(probe.g.player,twin.g.player,`unchanged physical twin command ${commandIndex}`)
    for(const key of ['pass','hits','cooldown','impactPeak','time','score','judge'])assert.deepEqual(probe.g[key],twin.g[key],`outer ${key} ${commandIndex}`)
    assert(row===null&&current===null)
    if(recorded.length){assert.equal(recorded.length,1);rows.push({commandIndex,...recorded.pop()})}
  }
  assert.equal(rows.length,960);assert.equal(rows[0].commandIndex,3);assert.equal(rows.at(-1).commandIndex,962)
  for(const x of rows){assert.deepEqual(x.axles.map(a=>a.front),[true,false]);for(const a of x.axles){assert.deepEqual(a.marks.map(m=>m.label),['slip','flex','lateral','force']);assert(a.math.some(m=>m.fn==='sqrt'));}}
  const data={schemaVersion:1,sourceRevision:pin,vehicleSHA,tireSHA,node:process.versions.node,v8:process.versions.v8,platform:process.platform,arch:process.arch,rows}
  const out=JSON.stringify(data)+'\n';assert(Buffer.byteLength(out)<10_000_000);await writeFile(process.argv[3],out)
  console.log(JSON.stringify({sourceRevision:pin,platform:process.platform,arch:process.arch,vehicleSHA,tireSHA,rows:rows.length,mathCalls:rows.reduce((n,r)=>n+r.axles.reduce((n,a)=>n+a.math.length,0),0),command134:rows.find(r=>r.commandIndex===134),sha256:createHash('sha256').update(out).digest('hex')}))
}finally{for(const k of sourceNames)Math[k]=original[k];delete globalThis.__tireLocalization;await rm(temp,{recursive:true,force:true})}
