import test from 'node:test'
import assert from 'node:assert/strict'
import {makeCar} from '../src/cars.js'
import {models} from '../src/garage.js'
import {bodyViews,difference} from './bench-fleet-identity.mjs'

const body=car=>car.children[0].children[0].geometry
const retooled=[[17,'Vela'],[18,'Kestrel'],[19,'Carmine'],[20,'Parallax'],[22,'Tsubaki'],[24,'Nacre'],[26,'Requiem']]

test('neutral paint cannot hide the retooled race, hatch and estate body shapes',()=>{
  // The two prototypes used to differ from their sisters in only ~4.7% of the outline.
  // Compare visible areas with generous margins, not hashes tied to an index order.
  for(const [a,b,minOutline,minVisible] of [[10,20,.07,.19],[16,26,.07,.19],[8,18,.05,.165],[14,24,.075,.235]]){
    const first=makeCar(0x808080,'hero',a),second=makeCar(0x808080,'hero',b)
    try{
      const {outline,visible}=difference(bodyViews(body(first)),bodyViews(body(second)))
      const pair=models[a][0]+' / '+models[b][0]
      assert.ok(outline>minOutline,pair+': a change of paint or lamp alone is not a new silhouette')
      assert.ok(visible>minVisible,pair+': shell and fascia must read differently')
    }finally{first.userData.release();second.userData.release()}
  }
})

test('retooled garage IDs keep stock envelopes and share one bounded shell between local and peer',()=>{
  let total=0
  for(const [id,name] of retooled){
    assert.equal(models[id][0],name,'existing saves select by garage ID')
    const local=makeCar(0x807045,'hero',id,{closeCarDetail:true},true)
    const peer=makeCar(0xddccbb,'hero',id,{},true)
    try{
      const g=body(local)
      g.computeBoundingBox()
      const {min,max}=g.boundingBox
      assert.equal(body(peer),g)
      assert.ok(-min.x>1&&max.x>1&&min.x>=-1.15&&max.x<=1.15,name+': stock width including mirrors')
      assert.ok(min.z>=-2.38&&min.z< -2.2&&max.z>2.25&&max.z<=2.36,name+': overhangs')
      assert.ok(min.y>=.06&&min.y<.15&&max.y>1&&max.y<=1.58,name+': mounted body height')
      assert.equal(g.groups.length,0,name+': packed, single-draw coachwork')
      assert.ok(g.index.count/3<=4000,name+': drive-time triangle budget for these bodies')
      total+=g.index.count/3
    }finally{peer.userData.release();local.userData.release()}
  }
  // Old shells totalled 27,770 triangles, including duplicated round optics and boxes.
  assert.ok(total<=25800,'detail must not spend back the fleet-wide saving')
})

test('traffic and rival silhouettes stay lightweight instead of instantiating the garage geometry',()=>{
  for(const [detail,variant,maxTris,maxBytes] of [
    ['traffic',0,600,25000],['traffic',1,600,25000],['traffic',2,600,25000],['rival',0,700,30000]
  ]){
    const car=makeCar(0xffffff,detail,variant),g=body(car)
    const streams=[g.index,...Object.values(g.attributes)]
    assert.ok(g.index.count/3<=maxTris)
    assert.ok(streams.reduce((sum,a)=>sum+a.array.byteLength,0)<=maxBytes)
    assert.equal(g.groups.length,0)
    assert.equal(car.userData.wheels.length,0,'wheels are baked into the distant body')
  }
})
