// node tests/bench-city-ramp-floor.mjs /path/to/old/checkout "$PWD"
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
const [old,now]=process.argv.slice(2)
const load=(root,file)=>import(pathToFileURL(root+'/src/city/'+file+'.js'))
const [{floorAt:a},{floorAt:b},{ramps,elevation},{chunks,chunkIndex}]=await Promise.all([
  load(old,'drive'),load(now,'drive'),load(now,'atlas'),load(now,'blocks')])
let seed=2417
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32)
const samples=[]
for(let i=0;i<32000;i++){
  const cx=Math.floor(rand()*18)*120-1080,cz=Math.floor(rand()*18)*120-1080
  const side=i&1,x=side?cx+240*(rand()-.5):cx+32*(rand()-.5),
    z=side?cz+32*(rand()-.5):cz+240*(rand()-.5)
  samples.push([x,z,elevation(x,z)+3*rand()])
}
for(const r of ramps)for(let i=0;i<420;i++){
  const x=r.x+r.w*(1.9*rand()-.95),z=r.z+(r.dir??1)*r.d*(1.24*rand()-.12)
  samples.push([x,z,elevation(x,z)+18*rand()])
}
const encode=r=>[r.y,r.gx,r.gz,r.ramp?.name,r.ramp?.x,r.ramp?.z,r.structure?.x,r.structure?.z,
  r.structure?.kind,r.structure?.y,r.structure?.top]
const A={},B={}
let visited=0,hits=0
for(const [x,z,y] of samples){
  const before=a(x,z,y,A),after=b(x,z,y,B)
  assert.deepEqual(encode(before),encode(after))
  visited+=chunks[chunkIndex(x,z)].floorRamps?.length??0
  if(after.ramp)hits++
}
const cycle=(fn,out)=>{
  let sum=0
  const t=performance.now()
  for(let i=0;i<4;i++)for(let j=0;j<samples.length;j++){
    const [x,z,y]=samples[j]
    sum+=fn(x,z,y,out).y
  }
  return [performance.now()-t,sum]
}
for(let i=0;i<5;i++){cycle(a,A);cycle(b,B)}
const paired=[]
for(let i=0;i<19;i++){const m=i%2;let first=cycle(m?b:a,m?B:A),second=cycle(m?a:b,m?A:B);assert.equal(first[1],second[1]);paired.push(m?[second[0],first[0]]:[first[0],second[0]])}
const median=q=>q.toSorted((x,y)=>x-y)[Math.floor(q.length/2)]
console.log(JSON.stringify({samples:samples.length,previousCandidates:samples.length*ramps.length,visited,actualRampContacts:hits,median:[median(paired.map(p=>p[0])),median(paired.map(p=>p[1]))],wins:paired.filter(p=>p[1]<p[0]).length,pairs:paired.length}))
