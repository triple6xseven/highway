// Actual original tire span, actual source-seeded command134. Demonstrate
// sensitivity to a *single* observed front slip angle ULP without changing
// production or pretending this is a Darwin/native result.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtemp,readFile,rm,writeFile,stat} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
const pin='2bb35b1ea71b80acae63d5effbf8e616adc08274',tree='bdbde5d7dbbece7035d350a02891de8e59e17daf'
const root=fileURLToPath(new URL('../../../../../../../',import.meta.url))
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim()
let revision=pin
try{git('cat-file','-e',pin+'^{commit}')}catch{revision='HEAD'}
assert.equal(git('rev-parse',revision+':src'),tree)
assert.equal(process.argv.length,3,'usage: probe-one-ulp-force.mjs tire-localization.json')
assert((await stat(process.argv[2])).size<=10_000_000)
const data=JSON.parse(await readFile(process.argv[2],'utf8'));assert.equal(data.sourceRevision,pin)
const row=data.rows.find(r=>r.commandIndex===134);assert(row)
const buf=Buffer.alloc(8),from=s=>{buf.writeBigUInt64BE(BigInt('0x'+s));return buf.readDoubleBE()},bits=n=>{buf.writeDoubleBE(n);return buf.toString('hex')}
const input=Object.fromEntries(Object.entries(row.input).map(([k,v])=>[k,k==='airborne'?v:from(v)]))
const oldAtan2=Math.atan2,temp=await mkdtemp(join(tmpdir(),'grounded-one-ulp-force-'))
try{
  const archive=join(temp,'source.tar');git('archive','--format=tar','-o',archive,revision,'src');execFileSync('tar',['-xf',archive,'-C',temp]);await writeFile(join(temp,'package.json'),'{"type":"module"}')
  const load=p=>import(pathToFileURL(join(temp,'src/physics',p)).href)
  const [{tire},{getSetup},{stepSeconds}]=await Promise.all([load('tires.js'),load('profiles.js'),load('version.js')])
  const source=await readFile(join(temp,'src/physics/vehicle.js'),'utf8'),begin='  const b=setup.wheelbase*setup.frontWeight\n',end='  const moment=a*frontY-b*d.rearFy+brakeMoment\n'
  assert.equal(source.split(begin).length,2);assert.equal(source.split(end).length,2)
  const forceSpan=source.slice(source.indexOf(begin),source.indexOf(end)+end.length)
  const runForces=new Function('tire','d','p','setup','road','u','w','dt','boostFront','burn','holdAxle',forceSpan+'\nreturn moment;')
  const frame=row.axles[0].math.find(m=>m.fn==='atan2');assert(frame);assert.equal(frame.args.length,2)
  const encode=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,bits(v)]))
  const setup=getSetup(1,null);assert.equal(setup.name,'Kaido')
  function run(override){
    const p={boost:input.boost,brake:input.brake,handbrake:input.handbrake,steer:input.steer,airborne:input.airborne},road={preset:'pro',grip:input.grip}
    const d={frontLoad:input.frontLoad,rearLoad:input.rearLoad,transfer:input.transfer,axleTorque:input.axleTorque,overrun:input.overrun,yawRate:input.yawRate,wheelAngle:input.wheelAngle,deflection:0,wheelImpulse:0,
      frontWheel:from(row.initial.front.wheel),rearWheel:from(row.initial.rear.wheel),frontFlex:from(row.initial.front.flex),rearFlex:from(row.initial.rear.flex),frontSlide:from(row.initial.front.slide),rearSlide:from(row.initial.rear.slide)}
    let used=0
    if(override)Math.atan2=(y,x)=>{const actual=oldAtan2(y,x);if(bits(y)===frame.args[0]&&bits(x)===frame.args[1]&&used===0){assert.equal(bits(actual),frame.result);used++;return from(override)}return actual}
    let moment
    try{moment=runForces(tire,d,p,setup,road,input.longitudinal,input.lateral,stepSeconds,undefined,0,()=>assert.fail('burn path'))}finally{Math.atan2=oldAtan2}
    assert.equal(used,override?1:0)
    const memory=a=>encode({wheel:d[a+'Wheel'],flex:d[a+'Flex'],slide:d[a+'Slide']})
    const force=a=>encode({fx:d[a+'Fx'],fy:d[a+'Fy'],limit:d[a+'Limit'],slip:d[a+'Slip'],longSlip:d[a+'LongSlip']})
    return {expected:{front:memory('front'),rear:memory('rear')},forces:{front:force('front'),rear:force('rear'),...encode({ax:d.ax,ay:d.ay,yawMoment:moment})}}
  }
  const baseline=run(null);assert.deepEqual(baseline.expected,row.expected);assert.deepEqual(baseline.forces,row.forces)
  const changes=[]
  for(const delta of [-1n,1n]){
    const override=(BigInt('0x'+frame.result)+delta).toString(16).padStart(16,'0'),candidate=run(override),differences=[]
    const walk=(path,a,b)=>{if(typeof a==='string'){if(a!==b)differences.push({path,source:a,perturbed:b,delta:from(b)-from(a)});return}for(const key of Object.keys(a))walk(path+'.'+key,a[key],b[key])}
    walk('',baseline,candidate);changes.push({override,bitDelta:Number(delta),differences})
  }
  console.log(JSON.stringify({diagnostic:'original-one-ulp-force',platform:data.platform,arch:data.arch,command:134,frontSlip:frame,sourceSeededExact:true,changes},null,2))
}finally{Math.atan2=oldAtan2;await rm(temp,{recursive:true,force:true})}
