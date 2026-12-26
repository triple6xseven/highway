import test from 'node:test'
import assert from 'node:assert/strict'
import {makeLens} from '../src/lens.js'
import {wideFisheyeFov,wideBarrelCoefficient,normalizeWideFisheye} from '../src/lens-optics.js'

test('OG fisheye widens the volume once and does not magnify the driving line',()=>{
  const lens=makeLens({getContext:()=>({}),setRenderTarget(){},info:{},capabilities:{maxSamples:4}})
  const half=f=>Math.tan(f*Math.PI/360)
  for(const base of [37,53,64,78,94]){
    lens.setOptics({aces:true,fisheyeOG:false,aberration:true})
    assert.equal(lens.framedFov(base),base)
    lens.setOptics({fisheyeOG:true})
    const wide=lens.framedFov(base)
    assert(wide>base&&wide<140)
    // Inverse mapping has 2/3 centre slope. Combined with the actual
    // rectilinear capture, centre angular scale is that of the stock camera.
    assert(Math.abs(half(wide)*(2/3)-half(base))<1e-12)
  }
  assert.equal(lens.framedFov(119),125)
  lens.setOptics({fisheyeOG:false})
  assert.equal(lens.framedFov(119),119)
  lens.releaseGPU()
})

test('projected labels undo the shader lookup in portrait, landscape and outside the frustum',()=>{
  const lens=makeLens({getContext:()=>({}),setRenderTarget(){},info:{},capabilities:{maxSamples:4}})
  for(const [w,h] of [[320,180],[141,285],[111,111],[419,91]]){
    lens.resize(w,h,'auto','none',false)
    for(const [x,y] of [[0,0],[.02,-.015],[.4,.75],[-1,-1],[.98,-.3],[-1.2,.4],[-8,4]]){
      const p={x,y,z:.54}
      for(const fisheye of [false,true]){
        lens.setOptics({fisheyeOG:fisheye,aberration:true})
        assert.equal(lens.projectOptics(p),p)
        const r2=(p.x*p.x*w*w+p.y*p.y*h*h)/(w*w+h*h)
        const scale=fisheye?(1+.5*r2)/1.5:1
        assert(Math.abs(p.x*scale-x)<1e-10&&Math.abs(p.y*scale-y)<1e-10)
        assert.equal(p.z,.54)
      }
    }
  }
  const clipped={x:NaN,y:.6,z:0}
  lens.projectOptics(clipped)
  assert(Number.isNaN(clipped.x));assert.equal(clipped.y,.6)
  lens.releaseGPU()
})

test('signed maximum lens preserves monotone finite mappings and title context never leaks',()=>{
  const lens=makeLens({getContext:()=>({}),setRenderTarget(){},info:{},capabilities:{maxSamples:4}})
  for(const [w,h] of [[320,180],[141,285],[111,111]]){
    lens.resize(w,h,'auto','none',false)
    for(const k of [-16,-4,-.5,0,.5,4,16]){
      lens.setOptics({fisheyeOG:true,fisheyeStrength:k})
      assert.equal(lens.activeFisheye(),k)
      const f=lens.framedFov(54)
      assert(f>=8&&f<=125)
      for(let x=-1;x<=1;x+=.05)for(let y=-1;y<=1;y+=.05){
        const p={x,y};lens.projectOptics(p)
        const r2=(p.x*p.x*w*w+p.y*p.y*h*h)/(w*w+h*h)
        const edge=Math.max(Math.abs(p.x),Math.abs(p.y))
        const s=k>=0?(1+k*r2)/(1+k):(1-k)/(1-k*edge)
        assert(Math.abs(p.x*s-x)<1e-8&&Math.abs(p.y*s-y)<1e-8,JSON.stringify({k,x,y,p}))
      }
      lens.setOpticsContext(false)
      assert.equal(lens.activeFisheye(),0);assert.equal(lens.framedFov(54),54)
      const p={x:.64,y:-.3};lens.projectOptics(p);assert.deepEqual(p,{x:.64,y:-.3})
      lens.setOpticsContext(true);assert.equal(lens.activeFisheye(),k)
    }
  }
  lens.releaseGPU()
})

test('wide camera changes real FOV and grows the field from centre to edges monotonically',()=>{
  const lens=makeLens({getContext:()=>({}),setRenderTarget(){},info:{},capabilities:{maxSamples:4}})
  const tangent=f=>Math.tan(f*Math.PI/360)
  for(const [w,h] of [[1194,552],[896,414],[390,844],[320,320]]){
    lens.resize(w,h,'auto','none',false)
    const diagonal=Math.hypot(w,h),sx=w/diagonal,sy=h/diagonal
    for(const base of [37,53,64,78,94,119]){
      const radii=[0,.05,.25,.5,.75,sx,sy,1]
      const history=radii.map(()=>-Infinity)
      let previous=base
      for(let tick=0;tick<=20;tick++){
        const strength=tick/20
        lens.setOptics({fisheye:true,fisheyeOG:false,fisheyeWideStrength:strength})
        const actual=lens.framedFov(base),k=wideBarrelCoefficient(base,actual,strength)
        assert.equal(actual,wideFisheyeFov(base,strength));assert(actual>=previous-1e-10&&actual<=132+1e-10)
        previous=actual
        const angular=tangent(actual)/sy
        for(const [i,r] of radii.entries()){
          const slope=(1-k)/(1-k*r*r)
          const ray=angular*slope*(r||1)
          assert(ray>=history[i]-1e-9,JSON.stringify({base,strength,r,ray,prior:history[i]}))
          history[i]=ray
        }
        // Verify exact inverse of the GPU sample for points on and outside
        // the frustum, including diagonal corners and shifted nameplates.
        for(const [x,y] of [[0,0],[.2,.3],[.99,0],[0,.99],[-1,-1],[1.2,-.4],[-8,4]]){
          const p={x,y,z:.54}
          assert.equal(lens.projectOptics(p),p)
          const r2=(p.x*sx)**2+(p.y*sy)**2
          const s=(1-k)/(1-k*r2)
          assert(Math.abs(p.x*s-x)<1e-9&&Math.abs(p.y*s-y)<1e-9)
          assert.equal(p.z,.54)
        }
      }
      assert(previous>base)
      lens.setOptics({fisheyeOG:true,fisheyeStrength:16})
      assert.equal(lens.activeFisheyeMode(),'og')
      lens.setOptics({fisheye:true,fisheyeWideStrength:.7})
      assert.equal(lens.activeFisheyeMode(),'wide')
      lens.setOpticsContext(false)
      assert.equal(lens.activeFisheyeMode(),'off')
      assert.equal(lens.framedFov(base),base)
      lens.setOpticsContext(true)
    }
  }
  assert.equal(normalizeWideFisheye(undefined),.7)
  assert.equal(normalizeWideFisheye(-9),0);assert.equal(normalizeWideFisheye(9),1)
  lens.releaseGPU()
})
