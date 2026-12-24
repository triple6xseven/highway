import test from 'node:test'
import assert from 'node:assert/strict'
import {vehicleParts,makeCar} from '../src/cars.js'
import {gtrSkin,gtrEnd,gtrBlue} from '../src/zxc-livery.js'
import {stockFinish,garageFinish} from '../src/garage.js'

const {Panels,paint}=vehicleParts
const base=paint(1)
function testPanel(s,mode){
  const p=new Panels()
  if(mode==='side'){
    const rows=[-2.2,-1.8,-1.31,-.88,-.54,-.22,.184,.39,.61,.8,1.02,1.42,1.84,2.2]
      .map(z=>[[s,.97,z],[s,.15,z]])
    gtrSkin(p,s,rows,[base],0)
  }else if(mode==='upper'){
    const rows=[-2.2,-1.7,-1.0,0,.9,1.4,2.2].map(z=>[[0,.95,z],[s,.95,z]])
    gtrSkin(p,s,rows,[base],1)
  }else{
    const rows=[0,.22,.46,.74,1].map(x=>[[s*x,.96,2.2],[s*x,.14,2.2]])
    gtrEnd(p,s,mode==='nose'?-1:1,rows,[base])
  }
  return p.geometry()
}

function coverage(g,s,mode,x,y){
  const pos=g.attributes.position,finish=g.attributes.finish,idx=g.index.array
  const hits=[]
  for(let i=0;i<idx.length;i+=3){
    const verts=idx.slice(i,i+3)
    const tri=Array.from(verts,k=>mode==='side'?[pos.getZ(k),pos.getY(k)]:mode==='upper'?
      [pos.getZ(k),s*pos.getX(k)]:[s*pos.getX(k),pos.getY(k)])
    const edges=tri.map(([a,b],n)=>{
      const [u,v]=tri[(n+1)%3]
      return (u-a)*(y-b)-(v-b)*(x-a)
    })
    if(edges.every(v=>v>0)||edges.every(v=>v<0)){
      const k=idx[i],factory=finish.getW(k)===6
      hits.push(!factory?'owner':finish.getX(k)<.1?'blue':'piping')
    }
  }
  return hits
}
test('panel cuts tile both sides once, with owner silver, cobalt and a thin contrasting door edge',()=>{
  const checks={
    side:[[-1.435,.83,'blue'],[-.488,.865,'blue'],[.274,.68,'owner'],
      [.375,.445,'blue'],[-.414,.220,'blue'],[.265,.220,'owner'],[.415,.712,'owner'],[.935,.51,'owner'],[1.639,.59,'blue']],
    upper:[[-2.115,.123,'blue'],[-1.916,.132,'owner'],[-1.851,.219,'owner'],
      [-1.851,.251,'blue'],[-1.151,.103,'owner'],[-1.47,.461,'blue'],
      [-1.47,.71,'owner'],[-1.47,.908,'blue'],[1.953,.251,'owner'],[1.951,.793,'blue']],
    nose:[[.113,.681,'blue'],[.614,.669,'owner'],[.44,.399,'owner'],[.921,.334,'blue'],
      [.913,.526,'owner'],[.906,.606,'blue']],
    tail:[[.303,.35,'blue'],[.216,.709,'owner'],[.808,.797,'blue']]
  }
  for(const s of [-1,1])for(const [mode,points] of Object.entries(checks)){
    const g=testPanel(s,mode)
    for(const [x,y,want] of points)assert.deepEqual(coverage(g,s,mode,x,y),[want],mode+' '+x+','+y)
    if(mode==='side'){
      // Sample away from triangle diagonals and pattern boundaries.
      for(let z=0;z<37;z++)for(let y=0;y<13;y++)
        assert.equal(coverage(g,s,mode,-2.163+z*.117,.168+y*.0627).length,1)
      assert.ok(g.attributes.finish.getW(0)<0)
      assert.ok([...g.attributes.finish.array].some(v=>v===0x4600)) // factory tag 6
      assert.deepEqual(coverage(g,s,mode,.736,.705),['piping'])
    }
    g.dispose()
  }
})
test('E46 wheels, side exhausts and owner paint use the standard garage car',()=>{
  assert.equal(stockFinish(31).coat,0xc2cbd8)
  const car=makeCar(0xc2cbd8,'hero',31,{},true)
  try{
    const body=car.children[0].children[0],wheels=car.children.find(o=>o.isInstancedMesh)
    const chosen=garageFinish(31,{paint:0,rim:2,coat:0x85223f})
    car.userData.customize(chosen.coat,true,0xffbe5c,'RING')
    assert.equal(body.material.uniforms.paintColor.value.getHex(),0x85223f)
    assert.equal(wheels.material.uniforms.rimColor.value.getHex(),0xffbe5c)
    assert.equal(wheels.count,4)
    assert.equal(car.userData.exhaustSide,1)
    assert.equal(car.userData.exhaust.length,2)
    for(const [x,y,z] of car.userData.exhaust)assert.ok(x>1&&y<.3&&z>.45&&z<.77)
    const finish=wheels.geometry.attributes.finish
    for(let i=0;i<finish.count;i++){
      if(finish.getW(i)>2)continue // alloy takes the selected rim colour
      assert.ok(!(finish.getZ(i)>.40&&finish.getX(i)<.03&&finish.getY(i)<.11),'no blue decorative inserts')
    }
    assert.equal(gtrBlue[3],6)
  }finally{car.userData.release()}
})

test('the neutral period clearcoat is scoped to ZXC and survives a visibility fade',()=>{
  const shell=car=>car.children[0].children[0]
  const zxc=makeCar(0xc2cbd8,'hero',31,{},true),other=makeCar(0xc2cbd8,'hero',28,{},true)
  try{
    assert.equal(shell(zxc).material.defines.PERIOD_COAT,1)
    assert.equal(shell(other).material.defines.PERIOD_COAT,undefined)
    zxc.userData.coverage.set(.1,.8)
    zxc.userData.drive()
    assert.equal(shell(zxc).material.defines.SOLID_COAT,undefined)
    assert.equal(shell(zxc).material.defines.PERIOD_COAT,1)
    zxc.userData.coverage.set(0,1)
    zxc.userData.drive()
    assert.equal(shell(zxc).material.defines.SOLID_COAT,1)
  }finally{zxc.userData.release();other.userData.release()}
})
