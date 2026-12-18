import * as T from 'three'
import {makeEchoBatch} from '../cars.js'
import {elevation,wrap} from './atlas.js'
import {captain} from './light-heat.js'

// The arena adds one partial cylinder, shared rival bodies and shadows,
// one set of emissive pennants and one set of charge pylons. Allocate only
// on entry. Reuse all of them across rounds and hide the root on exit.
function ringWall(){
  const mat=new T.ShaderMaterial({
    uniforms:{uTime:{value:0}},
    side:T.DoubleSide,transparent:true,depthWrite:false,
    vertexShader:`
      varying vec3 v;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        v=p.xyz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }
    `,
    fragmentShader:`
      uniform float uTime;
      varying vec3 v;
      void main(){
        vec2 xz=v.xz-cameraPosition.xz;
        float d=length(xz);
        float h=v.y;
        float n=sin(v.x*.078+uTime)+cos(v.z*.095-uTime*.4);
        float edge=abs(fract(h*.135-.024*n-uTime*.27)-.5);
        float pulse=(1.-smoothstep(.0,.032+.00023*d,edge))*.49;
        float veil=sin(.047*h+.89*n-uTime);
        float weight=(1.-smoothstep(12.,112.,h+15.*n))*(1.-smoothstep(180.,503.,d));
        vec3 hue=mix(vec3(.94,.032,.24),vec3(.25,.095,1.),.5+.45*veil);
        gl_FragColor=vec4(hue+vec3(.6,.17,.44)*pulse,weight*(.17+.076*veil+pulse));
      }
    `})
  const geo=new T.CylinderGeometry(1,1,160,132,1,true)
  const wall=new T.Mesh(geo,mat)
  wall.renderOrder=2
  return wall
}
function jewel(Geometry){
  const m=new Geometry(),lime=0xbaff67,ice=0x5fffea
  const p=(a,r,h)=>[Math.cos(a)*r,h,Math.sin(a)*r]
  for(let i=0;i<32;i++){
    const a=i*Math.PI/16,b=a+Math.PI/16
    m.quad(p(a,9.96,-.55),p(a,9.96,.28),p(b,9.96,.28),p(b,9.96,-.55),i%4?lime:0x25626d,2)
    if(i%4<2)m.quad(p(a,10,.36),p(a,10,.47),p(b,10,.47),p(b,10,.36),ice,2)
  }
  for(const s of [-1,1]){
    const v=(x,y)=>[x*s,y,0]
    m.quad(v(0,8.5),v(3,5.6),v(2.66,5.6),v(0,8.25),lime,2)
    m.quad(v(0,2.7),v(3,5.6),v(2.66,5.6),v(0,2.95),ice,2)
  }
  m.quad([.56,7.68,0],[-1.28,5.34,0],[.5,5.34,0],[-.08,5.83,0],0xf4ffb9,2)
  m.quad([-.56,3.54,0],[1.28,5.89,0],[-.5,5.89,0],[.08,5.34,0],lime,2)
  m.box(0,8.62,0,.104,34,.104,lime,2)
  return m.finish()
}
function badge(Geometry){
  const m=new Geometry()
  for(const s of [-1,1])for(const i of [0,1]){
    const y=2.46+i*.51
    m.quad([0,y,0],[s*.86,y+.42,0],[s*.86,y+.74,0],[0,y+.32,0],i?0xff648e:0xffe6c6,2)
  }
  return m.finish()
}
function arenaMeshes(scene,u,Geometry){
  const root=new T.Group()
  scene.add(root)
  const mat=new T.ShaderMaterial({side:T.DoubleSide,
    vertexShader:`
      attribute vec4 tint;
      varying vec3 colorLight;
      void main(){
        colorLight=tint.rgb/255.;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      varying vec3 colorLight;
      void main(){gl_FragColor=sRGBTransferEOTF(vec4(colorLight,1.));}
    `})
  const wall=ringWall()
  const [cars,shadows]=makeEchoBatch(u,9)
  const drops=new T.InstancedMesh(jewel(Geometry),mat,7)
  const flags=new T.InstancedMesh(badge(Geometry),mat,9)
  const batches=[cars,shadows,drops,flags]
  root.add(wall,...batches)
  for(const batch of batches){
    batch.frustumCulled=false
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
  }
  const colors=[0xff4b9d,0x6eedff,0xffff6d,0xff784d,0x985aff,0x90ffaa].map(n=>new T.Color(n))
  const pose=new T.Object3D(),ball=new T.Sphere()
  function paint(g,camera,frustum,reduced){
    const a=g.arena,h=a.field,p=g.player
    for(const batch of batches)batch.count=0
    const radius=h.ring.radius,r=h.ring
    wall.position.set(r.x,54,r.z)
    wall.scale.set(radius,1,radius)
    wall.visible=!h.finish&&Math.abs(Math.hypot(p.x-r.x,p.z-r.z)-radius)<518
    wall.material.uniforms.uTime.value=reduced?0:g.time
    const cutoff=Math.min(u.reach.value*.8,288)
    for(const c of h.cars){
      if(captain(c.id)||c.place)continue
      const car=a.echoes[c.id]??c
      const dx=wrap(car.x-p.x),dz=wrap(car.z-p.z)
      if(dx*dx+dz*dz>cutoff*cutoff)continue
      const x=p.x+dx,z=p.z+dz,y=elevation(x,z)
      ball.center.set(x,y+1.5,z)
      ball.radius=3.1
      if(!frustum.intersectsSphere(ball))continue
      const f=Math.sin(car.azimuth),b=Math.cos(car.azimuth)
      const grade=Math.atan((elevation(x+f,z-b)-elevation(x-f,z+b))*.5)
      pose.position.set(x,y,z)
      pose.rotation.set(grade,-car.azimuth,0,'YXZ')
      pose.updateMatrix()
      const i=cars.count++
      const rival=c.pair&&c.pair===a.mine?.pair
      const color=colors[rival?0:c.id%colors.length]
      cars.geometry.attributes.livery.setXYZW(i,color.r,color.g,color.b,c.v<13?1:.1)
      cars.setMatrixAt(i,pose.matrix)
      pose.position.y+=.036
      pose.updateMatrix()
      shadows.setMatrixAt(shadows.count++,pose.matrix)
      pose.rotation.set(0,Math.atan2(camera.position.x-x,camera.position.z-z),0)
      pose.updateMatrix()
      flags.setMatrixAt(flags.count++,pose.matrix)
    }
    for(const point of h.cells){
      const x=p.x+wrap(point.x-p.x),z=p.z+wrap(point.z-p.z)
      if((x-p.x)**2+(z-p.z)**2>396*396)continue
      pose.position.set(x,elevation(x,z),z)
      pose.rotation.set(0,Math.atan2(camera.position.x-x,camera.position.z-z)+(reduced?0:.32*Math.sin(g.time*2)),0)
      pose.updateMatrix()
      drops.setMatrixAt(drops.count++,pose.matrix)
    }
    for(const b of batches){
      b.visible=b.count>0
      if(b.visible)b.instanceMatrix.needsUpdate=true
    }
    if(cars.count)cars.geometry.attributes.livery.needsUpdate=true
  }
  return {root,paint}
}
export function lastLightView(scene,u,Geometry){
  let view
  return (g,camera,frustum,reduced)=>{
    if(!g.arena?.field||g.player.ridge||g.arena.result){
      if(view)view.root.visible=false
      return 0
    }
    view??=arenaMeshes(scene,u,Geometry)
    view.root.visible=true
    view.paint(g,camera,frustum,reduced)
    view.root.updateMatrixWorld()
    return g.arena.field.alive
  }
}
