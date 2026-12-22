import {fadeBatch,put,flush} from './visibility.js'
import { curvatureAt } from './drift-track.js'
import { depthAt } from './districts.js'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

function batch(scene,geometry,capacity,material){
  const mesh=new T.InstancedMesh(geometry,material,capacity)
  mesh.frustumCulled=false
  mesh.count=0
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(mesh)
  return fadeBatch(mesh)
}

function hash(n){
  let x=Math.imul(n ^ (n>>>16),0x7feb352d)
  x=Math.imul(x ^ (x>>>15),0x846ca68b)
  return ((x^(x>>>16))>>>0)/4294967296
}

// Bake each landmark into a single draw and reuse each instance slot.
function landmark(kind){
  const parts=[]
  function part(geometry,color){
    const c=new T.Color(color)
    const rgb=new Float32Array(geometry.getAttribute('position').count*3)
    for(let i=0;i<rgb.length;i+=3)c.toArray(rgb,i)
    geometry.setAttribute('color',new T.BufferAttribute(rgb,3))
    parts.push(geometry)
  }
  const beam=(x,y,w,h,ang,c)=>part(new T.BoxGeometry(w,h,.34).rotateZ(ang).translate(x,y,0),c)
  const ink=0x1b103d,pink=0xff418c,ice=0x66ffff
  for(const sign of [-1,1]){
    let c=sign>0 ? ice:pink
    if(kind==='lamp'){
      beam(sign*8.81,2.4,.15,4.9,0,ink)
      beam(sign*8.81,1.3,.11,.44,0,c)
      beam(sign*8.435,5.50,.16,1.66,sign*.55,ink)
      beam(sign*8.32,5.47,.108,1.62,sign*.55,c)
      beam(sign*7.71,6.21,.84,.105,0,0xffeed9)
    }else if(kind==='gate'){
      beam(sign*9,3.55,.7,7.6,0,ink)
      beam(sign*8.6,3.55,.16,7.6,0,c)
      beam(sign*6.92,9.12,.7,5.94,sign*Math.PI*.25,ink)
      beam(sign*6.62,8.82,.16,5.94,sign*Math.PI*.25,c)
      beam(sign*2.35,11.1,5.33,.66,0,ink)
      beam(sign*2.35,10.68,5.33,.18,0,c)
    }else{
      beam(sign*10.4,8.9,1.5,25,sign*.047,ink)
      beam(sign*9.58,8.9,.18,25,sign*.047,c)
      beam(sign*9.55,18.75,1.95,.35,0,c)
      for(let i=-5;i<=5;i++){
        if(!i) continue
        const rise=17-Math.abs(i)*.45, dz=i*7
        const cable=new T.CylinderGeometry(.063,.063,Math.hypot(dz,rise),5)
        part(cable.rotateX(-Math.atan2(dz,rise)).translate(10*sign,rise*.5,dz*.5),0xff8dc9)
      }
    }
  }
  return mergeGeometries(parts)
}

export function coastline(scene,assets,{u,at,visibility}){
  const matrix=new T.Object3D()
  const lit=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
  const palm=batch(scene,assets.palm,96,lit)
  const lamps=batch(scene,landmark('lamp'),26,lit)
  const gates=batch(scene,landmark('gate'),28,lit)
  const bridges=batch(scene,landmark('bridge'),6,lit)
  const marker=batch(scene,new T.BoxGeometry(.15,.43,.24),182,
    new T.MeshBasicMaterial({color:0xffe7a9}))
  const wing=lit.clone()
  wing.onBeforeCompile=shader=>{
    shader.uniforms.clock=u.clock
    shader.vertexShader='uniform float clock;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`
        vec3 transformed = vec3(position);
        float span=abs(position.x)*.2;
        float phase=clock*1.83-span*1.8+instanceMatrix[3].x*.027;
        transformed.y+=span*span*(2.*sin(phase)+.42);
        transformed.y+=max(0.,position.z-2.)*.19*sin(phase-position.z);
      `)
  }
  const rays=batch(scene,assets.manta,10,wing)
  const signs=batch(scene,new T.PlaneGeometry(5,1.58),65,new T.ShaderMaterial({
    uniforms:u,side:T.DoubleSide,
    vertexShader:`
      varying vec2 p;
      void main(){
        p=uv;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 p;
      uniform float clock;
      void main(){
        vec2 q=vec2(p.x,abs(p.y-.5));
        float a=q.x*3.+q.y*.87;
        float aa=fwidth(a);
        float mark=1.-smoothstep(.17-aa,.17+aa,abs(fract(a)-.70));
        vec3 chevron=mix(vec3(.02,.84,1.),vec3(1.,.34,.04),gl_FrontFacing?1.:0.);
        float flash=.78+.22*sin(9.*p.x-clock*6.);
        vec3 color=mix(vec3(.014,.007,.062),chevron*flash,mark);
        if(q.y>.455||abs(q.x-.5)>.49)color=chevron;
        gl_FragColor=vec4(color,1.);
      }`
  }))
  const props=[palm,lamps,gates,bridges,marker,rays,signs]
  function place(mesh,d,x,y,scale,angle=0,roll=0,end=visibility.road,gain=1){
    const depth=at.depth(d)
    if(d< -28||depth>=end||mesh.count>=mesh.instanceMatrix.count)return
    at(d,x,matrix.position)
    matrix.position.y+=y
    matrix.rotation.set(0,angle+at.yaw(d),roll,'YXZ')
    matrix.scale.setScalar(scale)
    if(u.wide.value&&(mesh===gates||mesh===lamps||mesh===bridges))matrix.scale.x*=1.87
    matrix.updateMatrix()
    put(mesh,matrix.matrix,depth,end,gain)
  }
  // Reflectors come in pairs: same road station, fade and orientation, just
  // different translations. On the highway their orientation is identity;
  // the Switchback alone needs a rotation (once for both sides).
  const markerPose=new T.Object3D()
  function reflectors(d,end){
    const depth=at.depth(d)
    if(d< -28||depth>=end||marker.count>=marker.instanceMatrix.count)return
    if(u.circuit.value){
      markerPose.rotation.set(0,at.yaw(d),0,'YXZ')
      markerPose.updateMatrix()
    }else if(markerPose.rotation.y!==0){
      markerPose.rotation.set(0,0,0,'YXZ')
      markerPose.matrix.identity()
    }
    for(let side=1;side>=-1;side-=2){
      at(d,side*8.62,markerPose.position)
      markerPose.position.y+=.92
      markerPose.matrix.setPosition(markerPose.position)
      put(marker,markerPose.matrix,depth,end)
    }
  }
  // Fireflies glint in the sea mist. They share one wrap-around volume.
  const positions=new Float32Array(330*3)
  for(let i=0;i<positions.length;i+=3){
    positions[i]=(6+30*hash(i+1))*(i%2===0 ? -1:1)
    positions[i+1]=20*hash(i+2)
    positions[i+2]=92*hash(i)
  }
  const motes=new T.Points(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(positions,3)),
    new T.ShaderMaterial({uniforms:u,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`
      uniform float clock, distanceM;
      uniform vec2 resolution;
      varying float glint;
      void main(){
        vec3 p=position;
        p.z=10.-mod(p.z-distanceM,96.);
        p.x+=sin(clock*.79+p.y);
        p.y+=cos(clock*.38+p.x);
        glint=.56+.39*sin(clock*1.5+position.y*91.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_PointSize=clamp(.065*resolution.y/max(1.,gl_Position.w),1.,6.);
      }
    `,fragmentShader:`
      varying float glint;
      void main(){gl_FragColor=vec4(1.,.75,.51,glint*(1.-smoothstep(.15,.5,length(gl_PointCoord-.5))));}
    `}))
  motes.frustumCulled=false
  scene.add(motes)
  return function update(s,seed,menu,eco,abyss){
    for(const mesh of props)mesh.count=0
    motes.visible=!eco
    const end=visibility.road
    if(u.circuit.value){
      for(let i=Math.floor((s-12)/8);i*8<s+184;i++){
        const d=i*8-s
        const k=curvatureAt(i*8+9)
        if(Math.abs(k)<.006)continue
        const sign=Math.sign(k)
        // The fabric faces oncoming cars, mirrored on left-handers.
        at(d,-9.6*sign,matrix.position)
        matrix.position.y=1.77
        matrix.rotation.set(0,at.yaw(d)+sign*1.03,0)
        matrix.scale.set(sign,1,1)
        matrix.updateMatrix()
        put(signs,matrix.matrix,at.depth(d),184)
      }
    }
    for(let i=Math.floor((s-15)/5.5);i*5.5<s+end;i++){
      reflectors(i*5.5-s,end)
    }
    for(let i=Math.floor((s-28)/21);i*21<s+end;i++){
      const sector=Math.floor(i/9)
      const type=u.circuit.value?.48:depthAt(i*21,abyss)>.52 ? .43 : sector<=0 ? 0 : hash(seed+sector*721)
      const d=i*21-s
      if(type>.80){
        if(i%4===0)place(bridges,d,0,0,1)
      }else if(type>.64 && i%9<5){
        place(gates,d,0,0,1)
        place(gates,d+10,0,0,1)
      }else{
        if(i>(menu?4:2) && (type>.31 || i%3===0))place(lamps,d,0,0,1)
        for(let side of [-1,1]){
          const key=i*51+side*23+seed
          if(depthAt(i*21,abyss)>.47||i<=0|| (i>2&&hash(key)<type*.88))continue
          if(menu && side===1 && i>=2 && i<=4)continue
          const spacing=i<3 ? 0 : hash(key+4)*13
          const depth=i===1 ? (side<0 ? 24:14) : d+s+spacing
          const size=i<3 ? (side>0 ? .98:1.13) : .59+hash(key+5)*.81
          place(palm,depth-s,side*(9.53+hash(key+8)*1.1),-.8,size,
            i===1 ? (side>0?Math.PI:0):hash(key+6)*6.28,side*.075)
          if(hash(key+2)>.5)
            place(palm,depth-s+6,side*11,-1,size*.75,hash(key+7)*6.28,0,124+visibility.factor*270)
        }
      }
    }
    if(!menu){
      const wave=u.flow.value
      for(let school=Math.floor((s-96)/465);school*465<s+end;school++){
        const d=school*465+70*hash(seed+school)-s
        const dir=school%2?1:-1
        for(let i=0;i<3;i++){
          place(rays,d+18*i,dir*(d*.34-23+i*6),17+3*Math.sin(u.clock.value*.54+i)-i*1.9,
            2.75-i*.58,dir*1.35,.17*Math.cos(u.clock.value*.61+i))
        }
      }
      if(wave>.01){
        const x=(91*(1.-wave)-24)+11*Math.sin(u.clock.value*.32)
        for(let i=0;i<3;i++)place(rays,48+13*i,x-i*6,12+Math.sin(u.clock.value+i)+i*3.4,1.35-i*.19,-.46,.22,end,Math.min(1,wave*4))
      }
    }
    for(const mesh of props)flush(mesh)
  }
}
