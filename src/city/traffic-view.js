import {environment} from './paving.js'
import * as T from 'three'
import {Geometry} from './prop-geometry.js'
import {elevation,wrap} from './atlas.js'
import {trafficRoadPose} from '../traffic-road-pose.js'
import {TrafficWindow} from './traffic.js'
import {uploadPrefix} from '../buffer-prefix.js'

const trafficPaint=[0xdd735f,0x68b4c7,0xd1a8cd,0x8188b3,0x7f9abb,0xdcae83].map(rgb=>
  new T.Vector3((rgb>>16)/255,(rgb>>8&255)/255,(rgb&255)/255))
const limitPerPaint=28

function body(truck){
  // Mode 1 marks bodywork; its paint comes from the instance, not a second
  // copy of this shell. Trim, glass and lamps retain their baked colours.
  const paint=0xffffff
  const m=new Geometry()
  const box=(...args)=>m.box(...args)
  const black=0x1b1935,glass=0x426580,trim=0x727d9f
  const w=truck?2.45:1.92,len=truck?10.4:4.11
  box(0,.35,0,w,.57,len,paint,1)
  if(truck){
    box(0,.91,.89,w,2.57,8.52,paint,1)
    box(0,.91,-4.3,w,2.08,1.77,paint,1)
    m.quad([-1.055,1.91,-5.213],[1.055,1.91,-5.213],[1.055,2.61,-5.188],[-1.055,2.61,-5.188],glass,3)
    box(0,1.04,5.21,2.30,2.34,.04,trim)
    for(const s of [-1,1])box(s*.33,1.12,5.24,.052,2.18,.05,black)
  }else{
    // A continuous shoulder, raked pillars and a lower roof rail.
    // These replace the old glass and roof boxes, including hidden faces.
    for(const dir of [-1,1]){
      const z=dir*.91-.17,b=dir*1.54-.17
      m.quad([-.847,.92,b],[.847,.92,b],[.706,1.467,z],[-.706,1.467,z],glass,3)
      m.quad([-.706,1.467,z],[.706,1.467,z],[.683,1.50,z-dir*.08],[-.683,1.50,z-dir*.08],paint,1)
      for(const s of [-1,1]){
        const edge=[s*.847,.92,b],top=[s*.706,1.467,z]
        const foot=[s*.881,.92,b-dir*.21]
        m.quad(edge,top,[s*.755,1.421,z-dir*.06],foot,paint,1)
        m.quad(foot,top,[s*.706,1.467,-.17],[s*.881,.92,-.17],glass,3)
        m.quad(top,[s*.706,1.467,-.17],[s*.683,1.50,-.17],[s*.683,1.50,z-dir*.08],paint,1)
      }
    }
    m.quad([-.683,1.50,-1.],[.683,1.50,-1.],[.683,1.50,.66],[-.683,1.50,.66],paint,1)
    box(0,.35,2.067,1.8,.24,.055,black)
  }
  for(const s of [-1,1]){
    for(const z of truck?[-3.72,2.75,4.01]:[-1.28,1.29])box(s*w*.47,0,z,.28,.665,.69,black)
    box(s*w*.35,.62,len*.5+.022,.41,.154,.051,0xff2649,2)
    box(s*w*.35,.67,-len*.5-.022,.28,.15,.051,0xe9f9ff,2)
    const side=(x,z0,z1,y0,y1,color,kind=0)=>{
      const a=s*x
      m.quad([a,y0,z0],[a,y0,z1],[a,y1,z1],[a,y1,z0],color,kind)
    }
    if(truck){
      side(1.23,-5.08,-3.83,1.9,2.65,glass,3)
      side(1.23,-3.35,5.1,1.06,1.31,black)
      side(1.234,-3.35,5.1,1.27,1.33,0x6cf8ff,2)
      side(1.23,-3.35,5.1,3.33,3.44,trim)
      for(let j=0;j<5;j++){
        const a=-2+j*.64,b=s*1.24
        m.quad([b,1.54,a],[b,1.54,a+.34],[b,3.12,a+1.65],[b,3.12,a+1.31],j%2?glass:0xb1eeff)
      }
    }else{
      side(.97,-1.92,1.86,.42,.49,black)
      m.quad([s*.885,.92,-.19],[s*.885,.92,-.08],[s*.711,1.467,-.08],[s*.711,1.467,-.19],black)
      box(s*.928,1.04,-.83,.24,.11,.21,paint,1)
    }
    if(truck)for(let i=0;i<5;i++)box(s*1.231,.88,-2+i*1.67,.022,.079,.20,0xffb255,2)
  }
  return m.finish()
}

export function makeCityTraffic(scene,u){
  // Traffic uses flat paint and emissive lamps. Skip the storefront,
  // glass tower, texture atlas and advertising branches of the city shader.
  const material=new T.ShaderMaterial({uniforms:{...u,trafficPaint:{value:trafficPaint}},side:T.DoubleSide,
    vertexShader:`
      attribute vec4 tint;
      uniform vec3 trafficPaint[6];
      varying vec3 v,paint;
      flat varying float lamp;
      void main(){
        v=(instanceMatrix*vec4(position,1.)).xyz;
        paint=tint.w==1.?trafficPaint[int(instanceMatrix[0].w)]:tint.rgb/255.;
        if(tint.w==2.&&position.z>0.)paint*=.64+instanceMatrix[1].w*.94;
        lamp=tint.w==1.?0.:tint.w;
        gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);
      }
    `,fragmentShader:environment+`
      varying vec3 v,paint;
      flat varying float lamp;
      void main(){
        vec3 n=normalize(cross(dFdx(v),dFdy(v)));
        float light=lamp==2.?1.2:.54+.30*n.y+.18*n.z-.12*n.x;
        vec3 color=paint*light;
        if(lamp==3.){
          vec3 r=reflect(normalize(v-cameraPosition),n);
          float glint=1.-smoothstep(.0,.13,abs(r.y-.11+.1*r.x));
          color=paint*.21+mix(zenith,accent,.19+.34*glint)*(.35+.5*abs(r.y))+.18*glint;
        }else if(lamp<.5)color+=.07*accent*pow(1.-abs(dot(n,normalize(cameraPosition-v))),3.);
        gl_FragColor=sRGBTransferEOTF(vec4(fogCity(color,distance(v,cameraPosition)),1.));
      }
    `})

  const paintCounts=new Uint8Array(trafficPaint.length)
  const batches=[false,true].map(truck=>{
    const mesh=new T.InstancedMesh(body(truck),material,limitPerPaint*(truck?2:4))
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.count=0
    mesh.frustumCulled=false
    scene.add(mesh)
    return mesh
  })
  const matrix=new T.Matrix4(),sphere=new T.Sphere()
  const chips=new T.InstancedMesh(new T.IcosahedronGeometry(.27,0),
    new T.MeshBasicMaterial({color:0xffffff}),60)
  chips.instanceMatrix.setUsage(T.DynamicDrawUsage)
  chips.frustumCulled=false
  scene.add(chips)
  const pose=new T.Object3D()
  const chipColors=[0xffdc87,0xeb3978,0xff9b54].map(tint=>new T.Color(tint))
  const traffic=new TrafficWindow()
  let chipStyle=0
  // At most the nearest visible sedan and truck. Reuse two records and
  // keep their stable fleet IDs independent of compacted instance rows.
  const motionCandidates=batches.map(mesh=>({mesh,row:-1,owner:-1,x:0,y:0,z:0,distance:Infinity}))
  const update=(g,frustum,eco,quiet)=>{
    const time=g.trafficFlow?.clock??g.time,p=g.player
    const range=Math.min(u.reach.value*.84,eco?170:267)
    paintCounts.fill(0)
    for(const candidate of motionCandidates){candidate.row=-1;candidate.distance=Infinity}
    for(const m of batches)m.count=0
    traffic.within(p,time,range,(car,z,gap,speed)=>{
      if(time<(g.trafficFlow?.hiddenUntil?.[car.id]||0))return
      const x=p.x+wrap(car.x-p.x)
      const y=elevation(x,z)
      sphere.center.set(x,y+1,z)
      sphere.radius=car.truck?6:2.6
      if(!frustum.intersectsSphere(sphere))return
      const paint=car.truck?4+car.id%2:car.id%4,m=batches[+car.truck]
      if(paintCounts[paint]===limitPerPaint)return
      paintCounts[paint]++
      // Fit the painted grade AND crossfall beneath the actual axles. Four
      // heights cover a long truck as well as a sedan without a terrain scan.
      const dir=car.speed>0?-1:1,halfWidth=(car.truck?2.45:1.92)*.47
      const front=(car.truck?-3.72:-1.28)*dir,rear=(car.truck?4.01:1.29)*dir
      const a=elevation(x-halfWidth,z+front),b=elevation(x+halfWidth,z+front)
      const c=elevation(x-halfWidth,z+rear),d=elevation(x+halfWidth,z+rear)
      const gx=(b-a+d-c)/(4*halfWidth),gz=((c-a)+(d-b))/(2*(rear-front))
      trafficRoadPose(matrix,x,(a+b)*.5-gz*front,z,0,-dir,gx,gz)
      // The shader only uses xyz of the transformed point. The spare w
      // components carry the palette entry and the existing brake signal.
      matrix.elements[3]=paint
      matrix.elements[7]=Math.abs(speed)<Math.abs(car.speed)*.94?1:0
      if(u.pcFullEffects?.value&&!quiet){
        const candidate=motionCandidates[+car.truck],d2=(x-p.x)**2+gap*gap
        if(d2<candidate.distance||(d2===candidate.distance&&car.id<candidate.owner)){
          candidate.row=m.count;candidate.owner=car.id;candidate.distance=d2
          candidate.x=matrix.elements[12];candidate.y=matrix.elements[13];candidate.z=matrix.elements[14]
        }
      }
      m.setMatrixAt(m.count++,matrix)
    })
    chips.count=0
    const fragments=eco?5:10
    if(!quiet)for(const burst of g.trafficFlow?.bursts??[]){
      const age=time-burst.at
      if(age<0||age>1.25)continue
      const x=p.x+wrap(burst.x-p.x),z=p.z+wrap(burst.z-p.z)
      for(let i=0;i<fragments;i++){
        const a=i*2.399+burst.id
        const reach=age*(3.1+(i%4)*2)
        const height=Math.max(.08,.58+age*(4.4+i%4)-4.9*age*age)
        pose.position.set(x+Math.cos(a)*reach,burst.y+height,z+Math.sin(a)*reach+burst.speed*age*.40)
        pose.rotation.set(age*9+i,a,age*7)
        pose.scale.setScalar(Math.max(.02,(1-age/1.25))*(i===0?2.45:.73+(i%4)*.21))
        pose.updateMatrix()
        chips.setMatrixAt(chips.count++,pose.matrix)
      }
    }
    chips.visible=chips.count>0
    if(chips.visible){
      uploadPrefix(chips.instanceMatrix,chips.count)
      // Each explosion contributes a whole group. Its palette depends only
      // on that group's size and row, never on a burst's age or position.
      if(chipStyle!==fragments){
        chipStyle=fragments
        for(let row=0;row<chips.instanceMatrix.count;row++){
          const i=row%fragments
          chips.setColorAt(row,chipColors[i===0?0:i%3===0?1:2])
        }
        chips.instanceColor.needsUpdate=true
      }
    }
    for(const m of batches){
      m.visible=m.count>0
      if(!m.visible)continue
      m.instanceMatrix.clearUpdateRanges()
      m.instanceMatrix.addUpdateRange(0,m.count*16)
      m.instanceMatrix.needsUpdate=true
    }
  }
  update.motionCandidates=motionCandidates
  return update
}
