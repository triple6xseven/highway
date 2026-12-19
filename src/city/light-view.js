import * as T from 'three'
import {makeEchoBatch} from '../cars.js'
import {angle,clamp,elevation,wrap} from './atlas.js'
import {curbHeight} from './curbs.js'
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
// Two narrow tyre marks per nearby rival. All nine trails share one
// draw and a fixed ring buffer. They are never sent over the network.
function rubber(){
  const span=14,capacity=span*9*2*6
  const mesh=new T.BufferGeometry()
  const pos=new T.BufferAttribute(new Float32Array(capacity*3),3)
  const ink=new T.BufferAttribute(new Float32Array(capacity*4),4)
  mesh.setAttribute('position',pos.setUsage(T.DynamicDrawUsage))
  mesh.setAttribute('color',ink.setUsage(T.DynamicDrawUsage))
  const strip=new T.Mesh(mesh,new T.MeshBasicMaterial({
    vertexColors:true,transparent:true,side:T.DoubleSide,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2
  }))
  strip.material.forceSinglePass=true
  strip.frustumCulled=false
  const memory=Array.from({length:9},()=>new Float32Array(span*8))
  let count=0
  function mark(car,id,now,x,z,f,b,slip,edge){
    const samples=memory[id-4]
    const slot=car.trace||0
    const draw=now>=(car.traceAt??0)
    if(draw){
      const o=slot*8
      samples[o]=now
      samples[o+1]=Math.min(1,Math.max(0,Math.abs(slip)*5-.18)+edge*2)
      const rx=x-f*1.55,rz=z+b*1.55
      samples[o+2]=rx;samples[o+3]=rz
      samples[o+4]=b;samples[o+5]=f
      for(let side=0;side<2;side++){
        const d=side?-.8:.8,tx=rx+d*b,tz=rz+d*f
        samples[o+6+side]=elevation(tx,tz)+curbHeight(tx,tz)+.037
      }
      car.trace=(slot+1)%span
      car.traceAt=now+.053
      car.traces=Math.min(span,(car.traces||0)+1)
    }
    const length=car.traces||0
    for(let i=1;i<length;i++){
      const m=((car.trace+span-i)%span)*8,n=((car.trace+span-i-1)%span)*8
      const fade=1-(now-samples[n])*1.1
      if(fade<=0||samples[m]-samples[n]>.17)break
      if(samples[m+1]+samples[n+1]<.04)continue
      for(let side=0;side<2;side++)for(let v=0;v<6;v++){
        const o=v===0||v===1||v===4?m:n
        const d=(side?-.8:.8)+(v===0||v===2||v===3?-.116:.116)
        pos.setXYZ(count,samples[o+2]+d*samples[o+4],samples[o+6+side],samples[o+3]+d*samples[o+5])
        ink.setXYZW(count++,.018,.006,.052,.77*fade*samples[o+1])
      }
    }
  }
  function finish(){
    strip.visible=count>0
    if(count){
      mesh.setDrawRange(0,count)
      pos.clearUpdateRanges();ink.clearUpdateRanges()
      pos.addUpdateRange(0,count*3);ink.addUpdateRange(0,count*4)
      pos.needsUpdate=ink.needsUpdate=true
    }
    count=0
  }
  return {strip,mark,finish}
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
  const marks=rubber()
  root.add(wall,marks.strip,...batches)
  for(const batch of batches){
    batch.frustumCulled=false
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
  }
  const colors=[0xff4b9d,0x6eedff,0xffff6d,0xff784d,0x985aff,0x90ffaa].map(n=>new T.Color(n))
  const pose=new T.Object3D(),ball=new T.Sphere()
  function paint(g,camera,frustum,reduced,names){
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
      // Pitch over the bevel and let the tail step out under lateral load.
      // Only the visible pose changes. Judging uses the centre of the path.
      const dt=g.time-(car.drawn??-1)
      if(dt<0||dt>.2){
        car.rate=0
        car.traceAt=car.traces=0
      }else if(dt>0){
        const omega=angle(car.azimuth-car.lastYaw)/dt
        car.rate+=(omega-car.rate)*(1-Math.exp(-dt*8.2))
      }
      car.lastYaw=car.azimuth
      car.drawn=g.time
      const lateral=car.rate*c.v
      const slip=clamp(lateral*.013,-.27,.27)
      const yaw=car.azimuth+slip,f=Math.sin(yaw),b=Math.cos(yaw)
      const front=curbHeight(x+f*1.3,z-b*1.3),rear=curbHeight(x-f*1.3,z+b*1.3)
      const edge=curbHeight(x+.8*b,z+.8*f)-curbHeight(x-.8*b,z-.8*f)
      const grade=Math.atan((elevation(x+f,z-b)-elevation(x-f,z+b))*.5+(front-rear)*.34)
      pose.position.set(x,y+.5*(front+rear),z)
      pose.rotation.set(grade,-yaw,.22*slip+.32*edge,'YXZ')
      if(dx*dx+dz*dz<132*132&&!reduced)marks.mark(car,c.id,g.time,x,z,f,b,slip,Math.abs(edge))
      pose.updateMatrix()
      const i=cars.count++
      const rival=c.pair&&c.pair===a.mine?.pair
      const color=colors[rival?0:c.id%colors.length]
      cars.geometry.attributes.livery.setXYZW(i,color.r,color.g,color.b,c.v<13?1:.1)
      cars.setMatrixAt(i,pose.matrix)
      pose.position.y+=.036
      pose.updateMatrix()
      shadows.setMatrixAt(shadows.count++,pose.matrix)
      if(!names.mark(c.id,x,pose.position.y+1.58,z,Math.sqrt(dx*dx+dz*dz))){
        pose.rotation.set(0,Math.atan2(camera.position.x-x,camera.position.z-z),0)
        pose.updateMatrix()
        flags.setMatrixAt(flags.count++,pose.matrix)
      }
    }
    marks.finish()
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
  return (g,camera,frustum,reduced,names)=>{
    if(!g.arena?.field||g.player.ridge||g.arena.result){
      if(view)view.root.visible=false
      return 0
    }
    view??=arenaMeshes(scene,u,Geometry)
    view.root.visible=true
    view.paint(g,camera,frustum,reduced,names)
    return g.arena.field.alive
  }
}
