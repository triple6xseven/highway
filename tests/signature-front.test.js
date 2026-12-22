import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {DoubleSide,Mesh,MeshBasicMaterial,Raycaster,Vector3} from 'three'
import {makeCar,vehicleParts} from '../src/cars.js'
import {frontNames,signatureFront} from '../src/body-front.js'

// Fit to the real body (including the coach-built rod and the damaged taxi),
// not 33 ideal bumper boxes. The sparse rays check both visible projection
// and real attachment; this does not benchmark GPU or iOS performance.
test('each of 33 signature fronts is distinct, mounted and visible without a wheel collision',t=>{
  const {Panels,paint,alloy,black,carbon,silver,trim}=vehicleParts
  const materials={body:paint(.94,.54),edge:paint(1.17,.65),stripe:alloy(.74,.37),shade:trim(0x28213c,.17),black,carbon,silver}
  const look=new MeshBasicMaterial({side:DoubleSide}),ray=new Raycaster(),ahead=new Vector3(0,0,1)
  const signatures=new Set(),a=new Vector3(),b=new Vector3(),c=new Vector3()
  let maxFaces=0,minShown=Infinity,minMounts=Infinity,visibleLampSamples=0
  assert.equal(frontNames.length,33);assert.equal(new Set(frontNames).size,33)
  try{for(let id=0;id<33;id++){
    const car=makeCar(0xf1ad64,'hero',id),base=car.children[0].children[0].geometry
    let extra
    try{
      // Exercise the same mount dimensions as the stock showroom.
      car.userData.customize(0xf1ad64,false,0xffffff,'',1)
      car.userData.customize(0xf1ad64)
      const builder=new Panels();signatureFront(builder,id,base.userData.sills,materials)
      extra=builder.geometry()
      const showroom=new Mesh(base,look),accessory=new Mesh(extra,look),p=extra.attributes.position
      const label=frontNames[id]
      signatures.add(createHash('sha256').update(Buffer.from(p.array.buffer,p.array.byteOffset,p.array.byteLength)).digest('hex'))
      assert(extra.index.count/3<=400,label+' faces '+extra.index.count/3)
      maxFaces=Math.max(maxFaces,extra.index.count/3)
      for(let j=0;j<p.count;j++){
        const x=p.getX(j),y=p.getY(j),z=p.getZ(j)
        assert([x,y,z].every(Number.isFinite),label)
        assert(y>=.09&&y<.49&&Math.abs(x)<1.12,label+' bound')
        assert(z>=-2.55&&z< -1.84,label+' wheel clearance '+z)
      }
      for(let j=0;j<extra.index.count;j+=3){
        a.fromBufferAttribute(p,extra.index.getX(j));b.fromBufferAttribute(p,extra.index.getX(j+1));c.fromBufferAttribute(p,extra.index.getX(j+2))
        assert(b.sub(a).cross(c.sub(a)).lengthSq()>1e-14,label+' zero area face '+j/3)
      }
      // Some thin auxiliary emitters are inside the lower apron. A bounding
      // box check would pass even with the finished skirt hiding the light.
      const bp=base.attributes.position,bf=base.attributes.finish,bi=base.index.array
      const isLamp=idx=>Math.abs(bf.getX(idx)-vehicleParts.lamp[0])<.002&&
        Math.abs(bf.getY(idx)-vehicleParts.lamp[1])<.002&&Math.abs(bf.getZ(idx)-vehicleParts.lamp[2])<.002&&Math.abs(bf.getW(idx))<.002
      const cam=new Vector3()
      for(let j=0;j<bi.length;j+=3){
        if(bp.getZ(bi[j])>-1.42||!isLamp(bi[j]))continue
        a.fromBufferAttribute(bp,bi[j]);b.fromBufferAttribute(bp,bi[j+1]);c.fromBufferAttribute(bp,bi[j+2])
        for(const [w,u] of [[1/3,1/3],[.03,.03],[.94,.03],[.03,.94],[.03,.485],[.485,.03],[.485,.485]]){
          const x=a.x*w+b.x*u+c.x*(1-w-u),y=a.y*w+b.y*u+c.y*(1-w-u)
          ray.set(cam.set(x,y,-4),ahead)
          const target=ray.intersectObject(showroom,false)[0]
          if(!target||!isLamp(bi[target.faceIndex*3]))continue
          visibleLampSamples++
          const obstruction=ray.intersectObject(accessory,false)[0]
          assert(!obstruction||obstruction.distance>=target.distance-.002,
            label+' covers factory lamp at '+x.toFixed(3)+','+y.toFixed(3))
        }
      }
      for(const s of [-1,1]){
        let shown=0,mounts=0
        for(let x=.075;x<1.035;x+=.086)for(let y=.10;y<.47;y+=.033){
          ray.set(new Vector3(s*x,y,-3),ahead)
          const kit=ray.intersectObject(accessory,false)
          if(!kit.length)continue
          const skin=ray.intersectObject(showroom,false)[0]
          if(!skin||kit[0].distance<skin.distance-.001)shown++
          if(skin&&skin.point.z< -1.5&&kit[0].distance<=skin.distance&&kit.at(-1).distance>skin.distance+.003)mounts++
        }
        assert(shown>=8,label+' too few front-facing samples '+shown)
        assert(mounts>=1,label+' detached side '+s)
        minShown=Math.min(minShown,shown);minMounts=Math.min(minMounts,mounts)
      }
    }finally{extra?.dispose();car.userData.release()}
  }}finally{look.dispose()}
  assert.equal(signatures.size,33)
  t.diagnostic(JSON.stringify({distinct:signatures.size,maxFaces,visibleLampSamples,minShownPerSide:minShown,minMountsPerSide:minMounts}))
})
