// Optional regression gate. Run from tests/ on the integrated revision.
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Scene} from 'three'
import {asphalt} from '../src/asphalt.js'
import {surface} from '../src/surface.js'
import {tougeCourse} from '../src/touge-track.js'

test('road relief obeys explicit opt-in, route changes and texture retirement',async()=>{
  const {instance}=await WebAssembly.instantiate(await readFile(new URL('../public/road.wasm',import.meta.url)))
  const scene=new Scene(),grain=asphalt(),r=surface(scene,instance.exports,grain),m=scene.children[0].material
  const original=m.fragmentShader
  r.setPcEffects(1);assert.equal(r.u.pcAsphalt,undefined);assert.equal(m.fragmentShader,original)
  r.setPcEffects(true);const map=r.u.pcAsphalt.value
  r.setPcEffects(true);assert.equal(map,r.u.pcAsphalt.value)
  assert.equal(map.image.data.length,128*128*4)
  // Reconstruct tangent normals from the source height field including the seam.
  const height=(x,y)=>{let sum=0;x=(x+128)%128;y=(y+128)%128
    for(let i=0;i<4;i++)for(let j=0;j<4;j++)sum+=grain.image.data[((y*4+j)*512+x*4+i)*4+1]
    return sum/(16*255)}
  for(const [x,y] of [[0,0],[127,127],[12,37],[16,73]]){
    const dx=(height(x-1,y)-height(x+1,y))*1.28,dy=(height(x,y-1)-height(x,y+1))*1.28,len=Math.hypot(dx,dy,1),p=(y*128+x)*4
    assert(Math.abs(dx/len-(map.image.data[p]/127.5-1))<.004)
    assert(Math.abs(dy/len-(map.image.data[p+1]/127.5-1))<.004)
  }
  let released=0;map.addEventListener('dispose',()=>released++)
  grain.dispose();assert.equal(released,1)
  r.update(1,1,true,false,false,tougeCourse(1,16));assert.match(m.fragmentShader,/pcParallax/)
  r.setPcEffects(false);assert(!r.u.pcAsphalt);assert.equal(released,2)
  grain.dispose();assert.equal(released,2)
  r.update(1,1);assert.equal(m.fragmentShader,original)
})
