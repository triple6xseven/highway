import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {Vector3,Ray} from 'three'
import {makeCar} from '../src/cars.js'
import {fitPart} from '../src/body-kit.js'
import {rearNames} from '../src/body-rear.js'

test('each coach rear fits its own production shell, with open factory outlets and no new draw object',t=>{
  const plans=new Set();let min=Infinity,max=0,rays=0
  for(let id=0;id<rearNames.length;id++){
    const car=makeCar(0xcabfd4,'hero',id,{},true)
    try{
      const body=car.children[0].children[0],old=body.geometry,oldP=old.attributes.position.count,oldI=old.index.count
      const meshes=()=>{let n=0;car.traverse(o=>{if(o.isMesh)n++});return n},before=meshes()
      const aim=(v)=>new Vector3(...v)
      const probes=[]
      if(!car.userData.exhaustSide)for(const [x,y,z] of car.userData.exhaust){
        for(const [dx,dy] of [[0,0],[.041,0],[-.041,0],[0,.041],[0,-.041]])
          probes.push(new Ray(aim([x+dx,y+dy,z-.002]),aim([0,0,1])))
      }
      // The factory plate glyph vertices already give their own authored
      // positions; don't infer a plate height for the ZXC or hot rod.
      const stock=old.attributes,pp=stock.position
      for(let j=0;j<oldP;j++)if(stock.finish.getW(j)===4){
        probes.push(new Ray(new Vector3().fromBufferAttribute(pp,j),aim([0,0,1])))
      }
      car.userData.customize(0xcabfd4,false,0xffffff,'COACH',fitPart(0,3,4))
      const geo=body.geometry,indices=geo.index,pos=geo.attributes.position
      assert(geo!==old); assert.equal(meshes(),before)
      const verts=Array.from({length:pos.count-oldP},(_,j)=>new Vector3().fromBufferAttribute(pos,j+oldP))
      const digest=createHash('sha256');for(const v of verts){
        assert(v.toArray().every(Number.isFinite)); assert(v.z>1.8&&v.z<2.56&&v.y>.067&&v.y<.46&&Math.abs(v.x)<1.07,
          'rear envelope for '+rearNames[id]+': '+v.toArray())
        digest.update(Buffer.from(new Float32Array(v.toArray()).buffer))
      }
      plans.add(digest.digest('hex'))
      for(let j=oldI;j<indices.count;j+=3){
        const vi=[0,1,2].map(k=>indices.getX(j+k)-oldP)
        assert(vi.every(k=>k>=0&&k<verts.length))
        const [a,b,c]=vi.map(k=>verts[k])
        for(const r of probes)assert(!r.intersectTriangle(a,b,c,false,new Vector3()),'blocked factory rear detail: '+rearNames[id]+' '+r.origin.toArray())
      }
      rays+=probes.length
      const tris=(indices.count-oldI)/3
      assert(tris>30&&tris<=440)
      min=Math.min(min,tris);max=Math.max(max,tris)
      car.userData.customize(0xcabfd4,false,0xffffff,'COACH',0)
      assert.equal(body.geometry,old)
    }finally{car.userData.release()}
  }
  assert.equal(plans.size,33);assert.equal(new Set(rearNames).size,33)
  t.diagnostic(JSON.stringify({bespokeRears:plans.size,addedTriangles:[min,max],clearRearRays:rays}))
})
