import * as T from 'three'
import {wrap} from './atlas.js'
import {relics} from './relics.js'

// Trace the two facets of the ReflexCore badge in its 256-unit grid.
function badge(){
  const path=(shape,points)=>{
    for(const [x,y] of points)shape.lineTo((x-127)/82,(128-y)/82)
    shape.closePath()
    return shape
  }
  const outline=points=>{
    const [x,y]=points[0],s=new T.Shape()
    s.moveTo((x-127)/82,(128-y)/82)
    return path(s,points.slice(1))
  }
  const letter=outline([[66,186],[66,70],[148,70],[186,105],[148,139],[189,186],[154,186],[116,140],[95,140],[95,186]])
  letter.holes.push(outline([[95,96],[95,117],[137,117],[149,106],[137,96]]))
  const tip=outline([[172,53],[201,53],[201,82]])
  const geometry=new T.ExtrudeGeometry([letter,tip],{depth:.19,bevelSegments:2,bevelSize:.014,bevelThickness:.024})
  geometry.translate(0,0,-.095)
  const {position,normal}=geometry.attributes
  const rgb=new T.BufferAttribute(new Float32Array(position.count*3),3)
  const c=new T.Color()
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),face=Math.abs(normal.getZ(i))
    const corner=x>.49&&y>.5
    c.setHex(corner?0x51ffe0:face>.98?0xc2a2ff:face>.1?0xfffaff:0x8647ff)
    c.multiplyScalar(.84+.19*y+.16*normal.getX(i))
    rgb.setXYZ(i,c.r,c.g,c.b)
  }
  geometry.clearGroups()
  geometry.setAttribute('color',rgb)
  return geometry
}
export function makeRelics(scene){
  const mesh=new T.InstancedMesh(badge(),new T.MeshBasicMaterial({vertexColors:true}),relics.length)
  mesh.frustumCulled=false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(mesh)
  const matrix=new T.Matrix4(),sphere=new T.Sphere(new T.Vector3(),1.7)
  return (g,frustum,reduced)=>{
    mesh.count=0
    const p=g.player
    if(!p.prototype&&g.hunt?.left)for(const r of relics){
      const dx=wrap(r.x-p.x),dz=wrap(r.z-p.z),d=dx*dx+dz*dz
      if(d>22500||g.hunt.found.has(r.id))continue
      const t=g.time*2+r.id
      sphere.center.set(p.x+dx,r.y+1.24+(reduced?0:.14*Math.sin(t)),p.z+dz)
      if(!frustum.intersectsSphere(sphere))continue
      const s=Math.min(1,(22500-d)/6500)*(r.jump?1.32:1)
      matrix.makeRotationY(reduced?Math.atan2(-dx,-dz):t).scale(scale.setScalar(s)).setPosition(sphere.center)
      mesh.setMatrixAt(mesh.count++,matrix)
    }
    mesh.visible=mesh.count>0
    if(!mesh.visible)return
    mesh.instanceMatrix.clearUpdateRanges()
    mesh.instanceMatrix.addUpdateRange(0,mesh.count*16)
    mesh.instanceMatrix.needsUpdate=true
  }
}
const scale=new T.Vector3()
