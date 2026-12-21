import test from 'node:test'
import assert from 'node:assert/strict'
import {obstacles} from '../src/city/blocks.js'
import {heliosTempleBody} from '../src/city/helios-frontage.js'
import {Geometry} from '../src/city/prop-geometry.js'
import {TileWriter} from '../src/city/blocks-view.js'
import {carved} from '../src/city/monuments.js'
import {templeFacing} from '../src/city/asterion-finish.js'

function capture(b,mode){
  const faces=[]
  const painted=heliosTempleBody({quad:(...f)=>faces.push(f)},b,mode)
  return {faces,painted}
}
test('only the eight east-frontage temples receive baked detail; posts, rocks and neighbours stay unchanged',()=>{
  let count=0
  for(const b of obstacles){
    const {faces,painted}=capture(b,4)
    if(!painted){assert.equal(faces.length,0);continue}
    assert.equal(b.kind,'marble')
    assert.equal(b.area,3)
    assert.ok(b.x>-300&&b.x< -240&&Math.abs(b.z)<240)
    count++
  }
  assert.equal(count,8)
})
test('new east side is watertight in projection, bounded by the old footprint, without added material or light',()=>{
  for(const b of obstacles){
    const {faces,painted}=capture(b,templeFacing)
    if(!painted)continue
    const old=[]
    Geometry.prototype.box.call({quad:(...f)=>old.push(f)},b.x,b.y,b.z,b.w,b.h,b.d,0xf5caaa,templeFacing)
    assert.deepEqual(faces.slice(0,5),old.filter((_,i)=>i!==2),'retain exact other sides including UV order')
    const r=b.x+b.w/2
    let area=0
    for(const f of faces.slice(5)){
      assert.equal(f[5],4)
      for(let i=0;i<4;i++){
        const [x,y,z]=f[i],q=f[(i+1)%4]
        assert.ok(x<=r&&x>=r-.121&&y>=b.y&&y<=b.top&&Math.abs(z-b.z)<=b.d/2+1e-10)
        area+=(y*q[2]-q[1]*z)*.5
      }
    }
    assert.ok(Math.abs(area-b.d*b.h)<1e-6,'replacement panels cover the exact face')
    assert.equal((faces.length-old.length)*2,70,'fixed triangle budget for one building')
    // Verify integration into the real mobile tile, not only the art helper.
    const m=new TileWriter()
    carved(m,b)
    const g=m.finish(),color=g.attributes.tint
    assert.ok(Array.from({length:color.count},(_,i)=>color.getX(i)===0x6d&&color.getY(i)===0x77&&color.getZ(i)===0x73).some(Boolean))
    g.dispose()
  }
})
