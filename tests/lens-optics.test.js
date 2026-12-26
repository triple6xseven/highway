import test from 'node:test'
import assert from 'node:assert/strict'
import {makeLens} from '../src/lens.js'

test('fisheye widens the volume once and does not magnify the driving line',()=>{
  const lens=makeLens({getContext:()=>({}),setRenderTarget(){},info:{},capabilities:{maxSamples:4}})
  const half=f=>Math.tan(f*Math.PI/360)
  for(const base of [37,53,64,78,94]){
    lens.setOptics({aces:true,fisheye:false,aberration:true})
    assert.equal(lens.framedFov(base),base)
    lens.setOptics({fisheye:true})
    const wide=lens.framedFov(base)
    assert(wide>base&&wide<140)
    // Inverse mapping has 2/3 centre slope. Combined with the actual
    // rectilinear capture, centre angular scale is that of the stock camera.
    assert(Math.abs(half(wide)*(2/3)-half(base))<1e-12)
  }
  assert.equal(lens.framedFov(119),125)
  lens.setOptics({fisheye:false})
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
        lens.setOptics({fisheye,aberration:true})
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
      lens.setOptics({fisheye:true,fisheyeStrength:k})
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
