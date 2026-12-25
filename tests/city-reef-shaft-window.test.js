import test from 'node:test'
import assert from 'node:assert/strict'
import {BufferGeometry,Scene,Vector3} from 'three'
import {makeTide} from '../src/city/tide.js'
import {size} from '../src/city/atlas.js'

test('reef shafts drop only ordered quads whose four shader vertices have zero additive alpha',()=>{
  const scene=new Scene(),u={abyss:{value:1},tideTime:{value:0}}
  const draw=makeTide(scene,u,{manta:new BufferGeometry()},()=>{})
  const beam=scene.children[0].children.find(o=>o.material?.vertexShader?.includes('gl_VertexID/4'))
  assert(beam&&beam.material.depthWrite===false)
  const {geometry:g}=beam,{position:pos,uv}=g.attributes,packet=6
  const frustum={intersectsBox:()=>false,intersectsSphere:()=>false},eye=new Vector3()
  let frames=0,all=0,kept=0,visible=0,empty=0,both=0
  function pose(x,y,z,t,eco=false){
    eye.set(x,y,z);u.tideTime.value=t
    draw({player:eye},eye,frustum,eco,false)
    if(eco){assert.equal(beam.visible,false);return}
    const start=beam.visible?g.drawRange.start:0,end=beam.visible?start+g.drawRange.count:0
    assert(start%packet===0&&end%packet===0&&end<=g.index.count)
    if(start>0&&end<g.index.count&&beam.visible)both++
    for(let i=0;i<pos.count;i++){
      const n=i>>2,phase=n*51.35+t*.68
      const dx=pos.getX(i)+Math.sin(phase)*(1.43-uv.getY(i))-x
      const dz=pos.getZ(i)+size*Math.floor((z-pos.getZ(i))/size+.5)-z
      const d=Math.hypot(dx,pos.getY(i)-y,dz)
      if(d<147&&d>3){
        visible++
        assert(n*packet>=start&&n*packet<end,`visible vertex ${i} at eye ${eye.toArray()} (distance ${d})`)
      }
    }
    frames++;all+=g.index.count;kept+=end-start;empty+=!beam.visible
  }
  for(const image of [-2,0,1]){
    for(let f=0;f<=480;f++){
      const z=-1100+f*3.2+image*size
      pose(108*Math.sin(f*.037),17+35*Math.cos(f*.029),z,f*3.782)
    }
  }
  for(const x of [-600,0,600])for(const y of [-220,12,240]){
    for(const z of [-244,-478.5,-713,-478.5+size/2-.001,-478.5+size/2+.001])pose(x,y,z,8.34)
  }
  pose(0,12,-478.5,50,true);pose(0,12,-478.5,51)
  assert(visible>30000&&both>10&&empty>100)
  assert(kept<all*.45,'the fixed route should avoid most invisible indices')
  assert.equal(frames,1489)
})
