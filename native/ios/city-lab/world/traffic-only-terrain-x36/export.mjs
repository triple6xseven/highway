// Entire original 720x720 periodic Float32 atlas with lossless column identity.
// This archive supplies moving NPC elevation only, never player ground/floor.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {tmpdir} from 'node:os'
const root=fileURLToPath(new URL('../../../../../',import.meta.url))
const fixture=new URL('./traffic-only-elevation.bin',import.meta.url)
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
const [mode,probesPath,trafficOracle,trafficRegistry]=process.argv.slice(2)
assert(['--write','--check'].includes(mode)&&Boolean(trafficOracle)===Boolean(trafficRegistry)&&process.argv.length<=6)
assert.equal(git('rev-parse',pin+':src'),tree,'exact original City tree')
const work=await mkdtemp(join(tmpdir(),'city-traffic-terrain-'))
const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
try{
  const tar=join(work,'source.tar')
  git('archive','-o',tar,pin,...paths)
  execFileSync('tar',['-xf',tar,'-C',work])
  await writeFile(join(work,'package.json'),'{"type":"module"}')
  const load=name=>import(pathToFileURL(join(work,'src','city',name+'.js')).href)
  const [a,t,signals]=await Promise.all(['atlas','traffic','signals'].map(load))
  assert.deepEqual([a.cityVersion,a.size,a.cell,a.tiles,a.heights.length],[4,2160,3,720,518400])
  // Confirm source's actual moving contact query is base atlas elevation, not deck/pool floor.
  const source=await readFile(join(work,'src/city/traffic.js'),'utf8')
  assert(source.includes('ground=elevation(car.x,at)'))
  assert(source.includes('Math.abs(p.altitude-car.y)>1.45'))
  assert(!source.includes('floorAt'))
  const n=a.tiles,raw=Buffer.alloc(n*n*4),unique=[],columnIDs=[],known=new Map()
  // Copy exact Float32 bit patterns including any signed zero. Original
  // typed array is host byte order; encode explicit LE for the wire.
  const words=new Uint32Array(a.heights.buffer,a.heights.byteOffset,n*n)
  for(let i=0;i<words.length;i++)raw.writeUInt32LE(words[i],4*i)
  for(let i=0;i<n;i++){
    const col=Buffer.alloc(4*n)
    for(let j=0;j<n;j++)col.writeUInt32LE(raw.readUInt32LE(4*(j*n+i)),4*j)
    const key=col.toString('base64')
    if(!known.has(key)){known.set(key,unique.length);unique.push(col)}
    columnIDs.push(known.get(key))
  }
  assert.equal(unique.length,364)
  // 144-byte header, 720 little-endian uint16 column IDs, row-major
  // unique-column Float32 words. Shared columns contain identical words.
  const header=144,mapBytes=2*n,pack=Buffer.alloc(header+mapBytes+unique.length*n*4)
  pack.write('HWNTEL1\0',0,'ascii')
  for(const [i,v] of [1,a.cityVersion,n,a.size,a.cell,unique.length].entries())pack.writeUInt32LE(v,8+4*i)
  pack.write(pin,32,'ascii');pack.write(tree,72,'ascii')
  Buffer.from(hash(raw),'hex').copy(pack,112)
  columnIDs.forEach((v,i)=>pack.writeUInt16LE(v,header+2*i))
  for(let j=0;j<n;j++)for(let i=0;i<unique.length;i++)
    pack.writeUInt32LE(unique[i].readUInt32LE(4*j),header+mapBytes+4*(j*unique.length+i))
  assert.equal(pack.length,1049904)
  assert.equal(hash(raw),'d64ddaa4a0bb1c2834066d14fb2199ba98ba154caf54f30e521394f1a144b090')
  assert.equal(hash(pack),'b816980b3d43822ad0bc77ea602dee51ec4dfba28c20e7c28e08018c70eaf3b9')
  // Independent full readback before admission of any fixture.
  const word=(i,j)=>pack.readUInt32LE(header+mapBytes+4*(j*unique.length+pack.readUInt16LE(header+2*i)))
  for(let j=0;j<n;j++)for(let i=0;i<n;i++)assert.equal(word(i,j),raw.readUInt32LE(4*(j*n+i)))
  if(mode==='--write')await writeFile(fixture,pack)
  assert((await readFile(fixture)).equals(pack),'stored atlas must equal pinned bytes')
  // Original elevation at actual moving traffic positions, with both
  // independent dense corpus and the X36 sibling agent's exact traces.
  const probes=[]
  const fbuf=Buffer.alloc(4),flt=(i,j)=>{fbuf.writeUInt32LE(word(i,j));return fbuf.readFloatLE()}
  function probe(x,z){
    const u=(a.wrap(x)+1080)/3,v=(a.wrap(z)+1080)/3,i=Math.floor(u),j=Math.floor(v),fx=u-i,fz=v-j
    const l=i%n,r=(i+1)%n,top=j%n,bottom=(j+1)%n
    const actual=a.elevation(x,z)
    const value=fx+fz<=1?fx*flt(r,top)+fz*flt(l,bottom)+flt(l,top)*(1-fx-fz):
      (1-fz)*flt(r,top)+(1-fx)*flt(l,bottom)+(fx+fz-1)*flt(r,bottom)
    assert(Object.is(actual,value),'triangle operation order differs')
    probes.push([x,z,actual])
  }
  const {fleet}=signals.timetable()
  let moving=0,expanded=0
  for(const car of fleet)for(let k=0;k<64;k++){
    const at=signals.lanePosition(car,k*2.519+car.id*.097)
    // Candidate's actual periodic x and z; evaluate through original visitor.
    t.visitTraffic({x:car.x,z:a.wrap(at)},k*2.519+car.id*.097,16,(npc,z)=>{
      if(npc.id===car.id){probe(npc.x,z);moving++}
    })
  }
  assert.equal(moving,288*64)
  if(trafficOracle){
    const sourceOracle=JSON.parse(await readFile(trafficOracle)),registry=JSON.parse(await readFile(trafficRegistry))
    assert.deepEqual([sourceOracle.pin,sourceOracle.tree],[pin,tree])
    for(const c of registry.fleet)assert.equal(c.x,fleet[c.id].x)
    const sample=row=>{for(const r of row.expected){
      probe(fleet[r.id].x,r.at);expanded++
    }}
    for(const route of sourceOracle.routes)for(const row of route.rows)sample(row)
    for(const row of sourceOracle.probes)sample(row)
  }
  // All 324 tiles; both sides of triangle diagonals and all world seam
  // phases. No synthetic NPC positions claimed for these geometric probes.
  for(let j=0;j<18;j++)for(let i=0;i<18;i++)for(let q=0;q<7;q++){
    const x=-1080+120*i+q*17.073+.25,z=-1080+120*j+q*16.873+.125
    for(const offset of [-.0000001,0,.0000001])probe(x+offset,z-offset)
  }
  const seam=[-1080-1e-7,-1080,-1080+1e-7,1080-1e-7,1080,1080+1e-7]
  for(const x of seam)for(let i=0;i<=720;i++){
    const z=-1080+3*i+.373;probe(x,z);probe(z,x);probe(x+2160*2,z-2160*3)
  }
  for(const v of [-10_000_000,10_000_000])probe(v,v)
  if(probesPath){
    // Float64LE triples preserve exact input and output bits (including -0).
    const b=Buffer.alloc(probes.length*24)
    probes.forEach((p,i)=>p.forEach((v,j)=>b.writeDoubleLE(v,24*i+8*j)))
    await writeFile(probesPath,b)
  }
  console.log('CITY_TRAFFIC_TERRAIN_ORACLE',JSON.stringify({pin,tree,bytes:pack.length,sha256:hash(pack),
    originalBytes:raw.length,originalSHA256:hash(raw),columns:unique.length,fullWords:n*n,probes:probes.length,actualMoving:moving,expandedCandidates:expanded}))
}finally{await rm(work,{recursive:true,force:true})}
