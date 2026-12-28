// Actual pinned V8 Number oracle. The source call census wraps Math.atan2
// and atan only while one original game executes; an unmodified twin proves the
// observer did not change its physical/judge state. No production edits.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdtemp,readFile,rm,writeFile,stat} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
const nodePin='24.24.0',v8Pin='13.6.233.17-node.66'
assert.equal(process.versions.node,nodePin,'diagnostic requires exact Node version')
assert.equal(process.versions.v8,v8Pin,'diagnostic requires exact V8 version')
const sourceRevision='2bb35b1ea71b80acae63d5effbf8e616adc08274',sourceTree='bdbde5d7dbbece7035d350a02891de8e59e17daf'
const root=fileURLToPath(new URL('../../../../../../',import.meta.url))
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim()
let revision=sourceRevision
try{git('cat-file','-e',revision+'^{commit}')}catch{revision='HEAD'}
assert.equal(git('rev-parse',revision+':src'),sourceTree,'exact original src tree required')
assert.equal(process.argv.length,4,'usage: generate-angles.mjs ride-oracle.json angles.tsv')
const input=process.argv[2],output=process.argv[3]
assert((await stat(input)).size<=40_000_000,'ride oracle byte bound')
const v=JSON.parse(await readFile(input,'utf8'))
assert.equal(v.sourceRevision,sourceRevision);assert.equal(v.scenarios.length,9)
const buf=Buffer.alloc(8)
const fromBits=n=>{buf.writeBigUInt64BE(n);return buf.readDoubleBE()}
const toBits=x=>{buf.writeDoubleBE(x);return buf.readBigUInt64BE()}
const hex=x=>toBits(x).toString(16).padStart(16,'0')
const expected=x=>Number.isNaN(x)?'nan':hex(x)
const origAtan=Math.atan,origAtan2=Math.atan2
const rows=[],siteCounts=new Map(),groups=new Map()
function emit(op,group,a,b,r){
  rows.push(`${op}\t${group}\t${hex(a)}\t${hex(b)}\t${expected(r)}\n`)
  groups.set(group,(groups.get(group)||0)+1)
}
const A=(tag,x)=>emit('A',tag,x,0,origAtan(x))
const B=(tag,y,x,r=origAtan2(y,x))=>emit('B',tag,y,x,r)
const around=(x,radius=3)=>{
  const b=toBits(x);return Array.from({length:radius*2+1},(_,i)=>fromBits(b+BigInt(i-radius)))
}
const specials=[0,-0,1,-1,Number.MIN_VALUE,-Number.MIN_VALUE,Number.MAX_VALUE,-Number.MAX_VALUE,
  2**-1022,-(2**-1022),Infinity,-Infinity,NaN,fromBits(0x7ff0000000000001n),fromBits(0xfff8000000000032n),1e-300,-1e-300,1e300,-1e300]
for(const x of specials)A('special',x)
for(const y of specials)for(const x of specials)B('special',y,x)
for(const threshold of [2**-27,7/16,11/16,19/16,39/16,2**66])for(const x of around(threshold,5))for(const sign of [-1,1]){
  A('atan-boundary',sign*x);B('atan-boundary',sign*x,1);B('atan-boundary',sign*x,-1)
  for(const otherSign of [-1,1])B('atan-boundary',sign*x*3,otherSign*3)
}
// Signed high-word difference around the original k >60 / k<-60 gates.
// Neighbours at high-word and low-word boundaries distinguish the exact
// shift rule from simply subtracting independent unbiased exponents.
for(const k of [-62,-61,-60,-59,59,60,61,62])for(const scale of [2**-700,1,2**700]){
  for(const x of [scale,scale*1.25,scale*1.9999999999999998]){
    const y=x*2**k
    for(const delta of [-0x100000001n,-0x100000000n,-1n,0n,1n,0x100000000n,0x100000001n]){
      const neighbour=fromBits(toBits(y)+delta)
      for(const sy of [-1,1])for(const sx of [-1,1])B('ratio-boundary',sy*neighbour,sx*x)
    }
  }
}
// Deterministic complete bit-domain sampling, plus moderate-magnitude
// values that exercise all polynomial ranges instead of mostly extremes.
const mask=(1n<<64n)-1n;let rng=0x9e3779b97f4a7c15n
function next(){rng^=(rng<<13n)&mask;rng^=rng>>7n;rng^=(rng<<17n)&mask;rng&=mask;return rng}
function unit(){return Number(next()>>11n)/2**53}
for(let i=0;i<100_000;i++){
  const x=fromBits(next()),y=fromBits(next())
  A('random-bits',x);B('random-bits',y,x)
  const u=(unit()*2-1)*128,w=(unit()*2-1)*128
  B('random-moderate',u,w)
}
// Exact actual Mac diagnostic operands and bit-level witness.
const wx=fromBits(0x401a45dab1d65c8en),wy=fromBits(0x3f6500be016eb68cn)
assert.equal(hex(origAtan2(wy,wx)),'3f3994cca08d1e21')
assert.equal(hex(origAtan(wy/wx)),'3f3994cca08d1e21')
B('command133',wy,wx);A('command133',wy/wx)
// Fixed synthetic rows identify V8's actual architecture-dependent math
// independently of source trajectories (sin/cos can also differ). Record,
// don't assert, the digest: a different Mac value is diagnostic evidence.
const syntheticRows=rows.length
const syntheticSHA256=createHash('sha256').update(rows.join('')).digest('hex')
// NaN bit payloads are not promised by JS (even when reading input bits).
// Hash fixed *finite* operands separately and then their finite-result rows,
// so a NaN quieting/payload difference can't masquerade as arithmetic drift.
let finiteSyntheticRows=0
const syntheticFiniteInputs=createHash('sha256'),syntheticFiniteResults=createHash('sha256')
const finiteBits=text=>(BigInt('0x'+text)&0x7ff0000000000000n)!==0x7ff0000000000000n
for(const row of rows){
  const fields=row.trimEnd().split('\t')
  if(finiteBits(fields[2])&&finiteBits(fields[3])){
    finiteSyntheticRows++;syntheticFiniteInputs.update(fields.slice(0,4).join('\t')+'\n');syntheticFiniteResults.update(row)
  }
}
const syntheticFiniteInputsSHA256=syntheticFiniteInputs.digest('hex'),syntheticFiniteResultsSHA256=syntheticFiniteResults.digest('hex')
// These inputs were observed to differ under explicit C++ -ffp-contract=fast
// -mfma versus strict upstream source on Linux. They already exist in the
// unchanged corpus; print the actual V8 bits as cross-platform sentinels.
const contractionSentinels=[
  {op:'B',a:'c03349fd74afe4b8',b:'4058433d3b56f38e',separate:'bfc91ceeed1de547',fused:'bfc91ceeed1de548'},
  {op:'B',a:'40432f4e2982a6ac',b:'4057ce78d8e6f298',separate:'3fd883931a133327',fused:'3fd883931a133326'},
  {op:'A',a:'3fd8f394d0483860',b:'0000000000000000',separate:'3fd7ca9948890653',fused:'3fd7ca9948890652'}
].map(s=>({...s,actual:hex(s.op==='A'?origAtan(fromBits(BigInt('0x'+s.a))):origAtan2(fromBits(BigInt('0x'+s.a)),fromBits(BigInt('0x'+s.b))))}))
console.error(JSON.stringify({diagnostic:'fixed-synthetic-v8-bits',arch:process.arch,platform:process.platform,
  syntheticRows,syntheticSHA256,finiteSyntheticRows,syntheticFiniteInputsSHA256,syntheticFiniteResultsSHA256,contractionSentinels}))
const dir=await mkdtemp(join(tmpdir(),'grounded-angle-oracle-'))
let commandCount=0,sourceCalls=0
try{
  const tar=join(dir,'oracle.tar');git('archive','--format=tar','-o',tar,revision,'src')
  execFileSync('tar',['-xf',tar,'-C',dir]);await writeFile(join(dir,'package.json'),'{"type":"module"}')
  const load=path=>import(pathToFileURL(join(dir,'src',path)))
  const [{Drift},{startPass,activatePass,passCommand,stepPass},{setWeather},{stepSeconds},{getSetup}]=await Promise.all([
    load('drift.js'),load('touge-run.js'),load('conditions.js'),load('physics/version.js'),load('physics/profiles.js')])
  function make(id,preset){
    const g=new Drift(668,id)
    assert(startPass(g,'practice',1,{index:0,preset}));setWeather(g,'clear')
    assert.deepEqual(g.setup,getSetup(id,null));assert.equal(g.handling,preset);return g
  }
  function step(g,command){if(activatePass(g,command)){g.step(stepSeconds,passCommand(g,command));stepPass(g)}}
  for(const scenario of v.scenarios){
    const {vehicleID:id,handling:preset,steps}=scenario,g=make(id,preset),twin=make(id,preset)
    for(const [n,{command}] of steps.entries()){
      Math.atan2=(y,x)=>{
        const r=origAtan2(y,x)
        const site=new Error().stack.split('\n')[2]?.match(/\/src\/([\w./-]+\.js):(\d+):\d+/)
        assert(site,'unattributed original source call')
        const label=`src/${site[1]}:${site[2]}`
        siteCounts.set(label,(siteCounts.get(label)||0)+1);sourceCalls++
        B('source/'+label,y,x,r)
        return r
      }
      Math.atan=x=>{
        const r=origAtan(x)
        const site=new Error().stack.split('\n')[2]?.match(/\/src\/([\w./-]+\.js):(\d+):\d+/)
        assert(site,'unattributed original unary source call')
        const label=`src/${site[1]}:${site[2]}`
        siteCounts.set(label,(siteCounts.get(label)||0)+1);sourceCalls++
        emit('A','source/'+label,x,0,r)
        return r
      }
      try{step(g,command)}finally{Math.atan2=origAtan2;Math.atan=origAtan}
      step(twin,command)
      // Actual complete player/dynamics plus other outer physical and judge
      // values: an observer-induced branch or accumulated drift fails.
      assert.deepEqual(g.player,twin.player,`observed original ${id}/${preset}/${n}`)
      for(const key of ['pass','hits','cooldown','impactPeak','time','score','judge'])assert.deepEqual(g[key],twin[key],key)
      commandCount++
    }
  }
}finally{Math.atan2=origAtan2;Math.atan=origAtan;await rm(dir,{recursive:true,force:true})}
assert.equal(commandCount,7005);assert.equal(sourceCalls,35176);assert.equal(rows.length,338234)
assert(siteCounts.has('src/physics/vehicle.js:182'));assert(siteCounts.has('src/physics/tires.js:30'));assert(siteCounts.has('src/physics/tires.js:94'))
assert(siteCounts.has('src/physics/collision.js:123'));assert(siteCounts.has('src/physics/collision.js:124'))
const summary={node:nodePin,v8:v8Pin,sourceRevision,rows:rows.length,commandCount,sourceCalls,sites:Object.fromEntries([...siteCounts].sort())}
const content=`# pinned-v8-angles-v1 ${JSON.stringify(summary)}\n`+rows.join('')
assert(Buffer.byteLength(content)<=40_000_000,'angle vectors byte bound')
await writeFile(output,content)
console.log(JSON.stringify(summary,null,2))
