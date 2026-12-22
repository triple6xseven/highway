import test from 'node:test'
import assert from 'node:assert/strict'
import {Raycaster,Vector3} from 'three'
import {makeCar} from '../src/cars.js'
import {collection} from '../src/collection.js'
import atlas from '../src/coachwork-stampings.json' with {type:'json'}

test('pressed-panel atlas has complete streams, valid indices and finite unit normals',()=>{
  assert.deepEqual(Object.keys(atlas).sort(),['Caldera','Cassette'])
  for(const payload of Object.values(atlas)){
    const bytes=Buffer.from(payload,'base64'),ints=Array.from({length:bytes.length/2},(_,i)=>bytes.readInt16LE(i*2))
    const [np,nn,nr,nk,ni]=ints
    assert.equal(ints.length,5+np+nn+nr+nk+ni)
    assert.equal(np%3+nn%3+nr%2+nk%2+ni%3,0)
    const normals=ints.slice(5+np,5+np+nn)
    for(let i=0;i<nn;i+=3)assert(Math.abs(Math.hypot(...normals.slice(i,i+3))/32767-1)<.0001)
    const r=ints.slice(5+np+nn,5+np+nn+nr),k=ints.slice(5+np+nn+nr,-ni)
    assert.equal(r.filter((x,i)=>i%2===1).reduce((a,b)=>a+b),nk/2)
    for(let j=0;j<r.length;j+=2)assert(r[j]>=0&&r[j]<17&&r[j+1]>0)
    for(let j=0;j<k.length;j+=2)assert(k[j]>=0&&k[j]<np/3&&k[j+1]>=0&&k[j+1]<nn/3)
    for(const v of ints.slice(-ni))assert(v>=0&&v<nk/2)
  }
})
function withBody(name,fn){
  const id=7+collection.findIndex(c=>c.name===name)
  const car=makeCar(0x888888,'hero',id,{closeCarDetail:true},true)
  try{
    car.userData.drive();car.updateMatrixWorld(true)
    const mesh=car.children[0].children[0]
    const cast=(pt,dir)=>new Raycaster(new Vector3(...pt),new Vector3(...dir)).intersectObject(mesh,false)[0]?.point
    fn(cast,mesh,car)
  }finally{car.userData.release()}
}
test('Caldera has an open low load floor, wheel tubs, sport hoop and fitted gate at real surface heights',()=>withBody('Caldera',(cast,m)=>{
  const at=(x,z)=>cast([x,2,z],[0,-1,0])?.y
  for(const s of [-1,1]){
    assert(Math.abs(at(s*.035,1.42)-.737)<.004,'usable lower bed floor')
    assert(at(s*.704,1.42)>.912&&at(s*.704,1.42)<.940,'inner stamped wheel tub')
    assert(at(s*.49,.881)>1.445,'cab protection tube')
    assert(at(s*.54,2.095)>1.116,'gate supports the original customizable wing')
    const gate=y=>cast([s*.25,y,3],[0,0,-1])?.z
    assert(gate(.601)-gate(.70)>.009&&gate(.780)-gate(.70)>.009,'tailgate has a pressed, fully enclosed recess')
  }
  assert(m.geometry.index.count/3<=4600)
}))
test('Cassette sealed-beam faces stand above the factory hood, with rear louvers, while retaining a packed hero mesh',()=>withBody('Cassette',(cast,m,car)=>{
  for(const s of [-1,1]){
    assert(cast([s*.581,.807,-2.5],[0,0,1])?.z< -1.96,'front beam')
    assert(cast([s*.70,.710,2.6],[0,0,-1])?.z>2.238,'laminated rear lens')
    assert(cast([s*.28,2,1.262],[0,-1,0])?.y>1.003,'louver sits above the hatch glass')
    const at=(x,z)=>cast([s*x,2,z],[0,-1,0])?.y
    assert(at(.57,1.245)-at(.03,1.245)>.020&&at(.03,1.330)-at(.57,1.330)>.045,
      'louver feet and centre cross the hatch at different stations, forming a visible chevron')
  }
  let draws=0;car.traverse(o=>{if(o.isMesh)draws++})
  assert.equal(draws,4);assert(m.geometry.index.count/3<=3750)
}))
