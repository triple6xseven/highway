// Independent original body mesh witness. Prior coverage proved triangle multisets,
// not coplanar drawing order. Verify exact ordered position+normal+finish corners.
import assert from 'node:assert/strict'
import {writeFileSync,mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {dirname,resolve,join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {Matrix4,REVISION} from 'three'
import {makeCar} from '../../../../../src/cars.js'
import {fitPart,signaturePart} from '../../../../../src/body-kit.js'
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../../../../..')
assert.equal(execFileSync('git',['rev-parse','HEAD:src'],{cwd:root}).toString().trim(),'bdbde5d7dbbece7035d350a02891de8e59e17daf')
const car=makeCar(0xc2cbd8,'hero',31,{},true), body=()=>car.children[0].children[0].geometry
assert.equal(REVISION,'187')
const wheels=[]
car.traverse(o=>{if(o.isInstancedMesh&&o.geometry.attributes.finish)wheels.push(o)})
assert.equal(wheels.length,1);assert.equal(wheels[0].count,4)
function matrices(){
  return Array.from({length:4},(_,i)=>{const a=new Matrix4();wheels[0].getMatrixAt(i,a);return a})
}
car.userData.drive(0,0,0,0,0,0)
const inverse=matrices().map(m=>m.invert())
const base=body(), nv=base.attributes.position.count, ni=base.index.count, max=[5,4,4,5,5]
const catalog=new Map(), samples=new Map(), split=[[],[],[],[]]
const getters=['getX','getY','getZ','getW']
function model(v,save=false){
  const k=v.reduce((c,p,i)=>fitPart(c,i,p),0);car.userData.customize(0xc2cbd8,false,0xffffff,'',k)
  const g=body(),ix=Array.from(g.index.array.subarray(ni-(v[4]?348:0)),x=>x-nv),data=[],points=[]
  for(let i=nv;i<g.attributes.position.count;i++){
    const vals=Object.values({position:g.attributes.position,normal:g.attributes.normal,finish:g.attributes.finish}).flatMap(a=>getters.slice(0,a.itemSize).map(f=>Math.fround(a[f](i))))
    assert(vals.length===10&&vals.every(Number.isFinite))
    const key=vals.join(','),id=catalog.get(key)??catalog.size
    if(!catalog.has(key)){assert(save,'unexpected combined vertex');catalog.set(key,id)}
    data.push(id);points.push(vals)
  }
  for(const i of ix)assert(i>=0&&i<data.length)
  return {ordered:ix.map(i=>data[i]),k,ix,points}
}
const witnesses=[[0,0,0,0,0],[0,0,0,0,1],[2,3,1,3,2],[5,4,3,5,5],[4,4,4,4,5]]
const out=process.argv[2];if(out)mkdirSync(out,{recursive:true})
try {
 for(let n=0;n<5;n++)for(let p=1;p<=max[n];p++){
  let v=[0,0,0,0,0];v[n]=p
  const {ordered,ix,points}=model(v,true);samples.set(n+':'+p,ordered)
  if(n<4&&p<=3){
    let pivot=-1
    for(let i=0;i<ix.length;i+=3){
      const x=ix.slice(i,i+3).reduce((sum,j)=>sum+points[j][0],0)
      if(x>0&&pivot<0)pivot=i
      if(pivot>=0)assert(x>=0);else assert(x<=0)
    }
    assert(pivot>0&&pivot<ix.length&&pivot%3===0&&pivot%2===0)
    split[n][p-1]=pivot
  }
 }
 const limit=process.argv[3]==='--sample'?witnesses:null
 let count=0,corners=0,spans=0,maxSpans=0,naiveMismatch=0; const recipes=[]
 function verify(v){
    const s=[],push=(slot,a,b)=>{
      if(b<=a)return
      const old=s.at(-1);if(old&&old.slot===slot&&old.b===a)old.b=b;else s.push({slot,a,b})
    }
    const row=n=>samples.get(n+':'+v[n])??[]
    for(let n=0;n<5;n++)if(v[n]===signaturePart(n))push(n,0,row(n).length)
    for(const n of [0,3])if(v[n]===5)push(n,0,row(n).length)
    for(let side=0;side<2;side++)for(let n=0;n<4;n++)if(v[n]>0&&v[n]<4){
      const cut=split[n][v[n]-1];push(n,side?cut:0,side?row(n).length:cut)
    }
    if(v[4]>=2&&v[4]<5)push(4,0,row(4).length)
    const observed=model(v),expected=s.flatMap(({slot,a,b})=>row(slot).slice(a,b))
    assert.deepEqual(expected,observed.ordered,'order '+observed.k)
    const slots=v.map((p,n)=>row(n).length ? n:-1).filter(n=>n>=0)
    if(row(0).concat(...[1,2,3,4].map(row)).some((q,i)=>q!==observed.ordered[i]))naiveMismatch++
    if(out) recipes.push([observed.k,slots.map(n=>row(n).length),s.map(({slot,a,b})=>[slots.indexOf(slot),a,b])])
    if(out&&witnesses.some(w=>w.every((q,i)=>v[i]===q))){
      const wheelPoses=[[0.13,0.57,-0.88],[-0.37,1.75,2.49]].map(([rack,front,rear])=>{
        car.userData.drive(rack,front,0,0,0,rear)
        return matrices().map((m,i)=>m.multiply(inverse[i]).toArray())
      })
      writeFileSync(join(out,observed.k+'.json'),JSON.stringify({code:observed.k,points:observed.points,indices:observed.ix,spans:s.length,wheelPoses}))
    }
    count++;corners+=expected.length;spans+=s.length;maxSpans=Math.max(maxSpans,s.length)
 }
 if(limit)limit.forEach(verify)
 else for(let f=0;f<=5;f++)for(let sk=0;sk<=4;sk++)for(let a=0;a<=4;a++)for(let r=0;r<=5;r++)for(let w=0;w<=5;w++)verify([f,sk,a,r,w])
 if(out)writeFileSync(join(out,'order.json'),JSON.stringify(recipes))
 if(out)writeFileSync(join(out,'codes.json'),JSON.stringify(witnesses.map(v=>v.reduce((k,p,i)=>fitPart(k,i,p),0))))
 console.log('ASHLEY_X34_JS_ORDER_PASS',JSON.stringify({count,corners,spans,maxSpans,naiveMismatch,split}))
}finally{car.userData.release()}
