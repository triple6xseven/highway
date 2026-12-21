import test from 'node:test'
import assert from 'node:assert/strict'
import {Matrix4,Vector3} from 'three'
import {elevation} from '../src/city/atlas.js'
import {TileWriter,facadeMaterial} from '../src/city/blocks-view.js'
import {paintTapeBeach} from '../src/city/tape-beach-art.js'
import {tapeBeachShelters,shelterFallSeconds} from '../src/city/tape-beach-shelter-plan.js'
import {prepareTileWindow} from '../src/city/tile-window.js'
import {packedWindowStride} from '../src/draw-window.js'
import {isShelterKind,prepareShelterTile,shelterKind,shelterMatrices,updateShelterTile} from '../src/city/tape-beach-shelter-render.js'

const identity=new Matrix4()
const V=new Vector3()
function prepare(shade){
  const writer=new TileWriter()
  assert(paintTapeBeach(writer,{x:shade.tileX,z:shade.tileZ}))
  const geometry=writer.finish(),window=prepareTileWindow(geometry)
  const state=prepareShelterTile(shade,geometry,window)
  return {geometry,window,state,matrices:shelterMatrices()}
}
function heights(geometry,base,matrix){
  const {position,tint}=geometry.attributes
  const indices=geometry.index.array
  const out=[]
  for(const id of new Set(indices))if(tint.getW(id)===base){
    out.push(V.fromBufferAttribute(position,id).applyMatrix4(matrix).y)
  }
  return out
}

test('roof, each pillar/footing/cap, and bench move as opaque groups in their existing tile; pavement does not',()=>{
  const uniforms={}
  const outer=facadeMaterial(uniforms),inner=facadeMaterial(uniforms,true)
  assert.strictEqual(outer.uniforms.shelterParts,inner.uniforms.shelterParts)
  assert.match(outer.vertexShader,/local=shelterParts\[int\(kind\)-200\]\*local;\s*kind=4\./)
  for(const shade of tapeBeachShelters){
    const {geometry,state,matrices}=prepare(shade)
    const base=shade.id*4,positions=geometry.attributes.position.array.slice()
    const {tint}=geometry.attributes
    for(let i=0;i<4;i++)assert(state.pieces[i].length>24)
    assert(geometry.index.array.some(j=>tint.getW(j)===4),'ground pad is a nonmoving part of the existing tile')
    for(const id of geometry.index.array){
      const code=tint.getW(id)
      assert(code===4||code>=shelterKind(shade.id,0)&&code<=shelterKind(shade.id,3))
    }
    const before=Math.max(...heights(geometry,shelterKind(shade.id,0),identity))
    const event={at:10,x:shade.x,z:shade.posts[0].post.z,vx:23*shade.side,vz:6}
    updateShelterTile(state,event,10,false,matrices)
    assert(matrices.every(m=>m.equals(identity)))
    updateShelterTile(state,event,10+.55,false,matrices)
    assert(matrices.slice(base,base+4).every(m=>!m.equals(identity)))
    const middle=matrices[base].clone()
    updateShelterTile(state,event,10+shelterFallSeconds,false,matrices)
    const settled=matrices.slice(base,base+4).map(m=>m.clone())
    assert(!settled[0].equals(middle))
    const after=Math.max(...heights(geometry,shelterKind(shade.id,0),settled[0]))
    assert(after<before-2.5,'roof drops visibly rather than vanishing')
    settleCheck(settled)
    updateShelterTile(state,event,80,false,matrices)
    assert(settled.every((m,i)=>m.equals(matrices[base+i])),'rubble remains while simulation retains the event')
    updateShelterTile(state,event,10+.55,false,matrices)
    assert(middle.equals(matrices[base]),'seeking back does not keep a cached settled pose')
    updateShelterTile(state,event,10+.2,true,matrices)
    assert(settled.every((m,i)=>m.equals(matrices[base+i])),'reduced motion skips to visible rubble')
    updateShelterTile(state,null,80,false,matrices)
    assert(matrices.every(m=>m.equals(identity)),'the simulation alone can replace a rebuilt shelter')
    assert.deepEqual(geometry.attributes.position.array,positions,'static tile data remains immutable on the GPU and CPU')
  }
  function settleCheck(parts){
    for(const m of parts)assert.ok(Math.abs(m.determinant()-1)<1e-8,'each shape remains rigid')
  }
})

test('baked moved faces stay in their indexed culling windows and above the terrain in twelve hit directions',()=>{
  for(const shade of tapeBeachShelters){
    const {geometry,state,window,matrices}=prepare(shade)
    const {position,tint}=geometry.attributes,base=shade.id*4,kind=shelterKind(shade.id,0)
    for(let i=0;i<12;i++){
      const angle=Math.PI*i/6
      const event={at:0,z:shade.z+(i%2===0?-3:3),vx:35*Math.cos(angle),vz:35*Math.sin(angle)}
      for(const progress of [.05,.31,.51,.72,1]){
        updateShelterTile(state,event,shelterFallSeconds*progress,false,matrices)
        for(let j=0;j<geometry.index.count;j++){
          const id=geometry.index.array[j],mode=tint.getW(id)
          if(!isShelterKind(mode))continue
          const v=V.fromBufferAttribute(position,id).applyMatrix4(matrices[base+mode-kind])
          const k=Math.floor(j/packedWindowStride)*6,a=window.bounds
          assert(v.x>=a[k]&&v.y>=a[k+1]&&v.z>=a[k+2]&&v.x<=a[k+3]&&v.y<=a[k+4]&&v.z<=a[k+5])
          assert(geometry.boundingBox.containsPoint(v)&&geometry.boundingSphere.containsPoint(v))
          assert(v.y>=elevation(v.x,v.z)-.0551,'each moving visible piece settles against existing City terrain')
        }
      }
    }
  }
})
