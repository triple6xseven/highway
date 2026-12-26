import {signalAt} from './signals.js'
import {nearbyCells} from './window.js'
import * as T from 'three'
import {block,half,wrap,hash} from './atlas.js'
import {chunks} from './blocks.js'
import {districts,sites,streetKinds} from './street-plan.js'
import {streetModel} from './street-models.js'
import {regrow} from './street.js'
import {environment} from './paving.js'
import {lights} from './nightlife.js'
import {prepareGlowWindow} from './glow-window.js'
import {ChangedRows} from './instance-rows.js'

// Every model is assembled in local space. The same vertices become
// ballistic pieces when a wheel reaches the prop. Seeking the replay only
// changes elapsed time, so fragments never enter the vehicle simulation.
const vertex=`
  attribute vec4 hinge,tint,event;
  varying vec3 v,paint;
  varying vec2 tile;
  flat varying float kind,cover;
  float noise1(float n){return fract(sin(n*29.12+71.7)*4712.83);}
  vec3 rollPart(vec3 p,vec3 axis,float angle){
    float c=cos(angle),s=sin(angle);
    return p*c+cross(axis,p)*s+axis*dot(axis,p)*(1.-c);
  }
  void main(){
    vec3 part=position;
    float age=event.x;
    vec3 delta=vec3(0.);
    if(age>=0.&&hinge.w<0.){
      // Rotate the tall mast around its mounting foot, along the impact.
      vec2 world=event.yz/max(1.,length(event.yz));
      vec3 local=transpose(mat3(instanceMatrix))*vec3(world.x,0.,world.y);
      vec3 axis=normalize(vec3(local.z,.0001,-local.x));
      float t=age*(1.38+min(.92,.018*length(event.yz)));
      float swing=1.57*smoothstep(0.,1.,t);
      if(t>1.)swing-=.27*abs(sin((t-1.)*7.))*exp(-3.6*(t-1.));
      part=rollPart(position-hinge.xyz,axis,swing)+hinge.xyz;
    }else if(age>=0.){
      float a=noise1(hinge.w+instanceMatrix[1].w);
      float b=noise1(hinge.w+7.13);
      float speed=length(event.yz);
      vec2 along=event.yz/max(1.,speed);
      float drive=min(1.,speed*.033);
      vec2 velocity=along*(.92+drive*(2.+a*7.))+
        vec2(-along.y,along.x)*((b-.5)*(3.+6.*drive));
      vec3 axis=normalize(vec3(a-.51,b-.49,.3));
      float v0=.6+(2.+drive*6.)*b;
      float first=(v0+sqrt(v0*v0+26.*max(.05,hinge.y)))/13.;
      float t=max(0.,age-first);
      float bounce=max(0.,t*(first*2.7-6.5*t));
      float height=age<first?hinge.y+age*(v0-6.5*age):bounce;
      float spin=(age-.68*t)*(3.+9.*a);
      part=rollPart(position-hinge.xyz,axis,spin)+hinge.xyz;
      delta.xz=velocity*(1.-exp(-1.28*age));
      delta.y=height-hinge.y+.074*smoothstep(.0,.2,age)
        +dot(delta.xz,vec2(instanceMatrix[0].w,instanceMatrix[2].w));
    }
    v=(instanceMatrix*vec4(part,1.)).xyz+delta;
    cover=event.w;
    if(age>=0.){
      vec3 center=(instanceMatrix*vec4(hinge.xyz,1.)).xyz+delta;
      cover*=smoothstep(1.7,4.6,distance(center,cameraPosition));
    }
    paint=tint.rgb/255.;
    kind=tint.w;
    if(kind==1.)paint=instanceColor.rgb;
    if(kind>=6.){
      if(kind==9.)paint=event.y==6.?vec3(1.,.13,.31):event.y==7.?vec3(1.,.68,.11):vec3(.11,1.,.78);
      bool on=age<0.&&(kind==event.y||kind==9.);
      paint=on?paint*1.63:paint*.13;
    }
    int corner=gl_VertexID%4;
    tile=vec2((corner==1||corner==2)?1.:0.,corner>1?1.:0.);
    gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);
  }
`
const fragment=environment+`
  uniform sampler2D adverts;
  varying vec3 v,paint;
  varying vec2 tile;
  flat varying float kind,cover;
  void main(){
    if(cover<.999&&coverageThreshold()>cover)discard;
    vec3 normal=normalize(cross(dFdx(v),dFdy(v)));
    float light=.67+.24*normal.y+.17*normal.z-.137*normal.x;
    float rim=1.-abs(dot(normal,normalize(cameraPosition-v)));
    vec3 hue=paint*max(.3,light)+.099*accent*rim+.061*haze;
    if(kind==2.||kind==9.)hue=paint*1.14;
    if(kind>=6.&&kind<=8.){
      vec2 p=tile*2.-1.;
      float r=dot(p,p);
      hue=mix(paint+max(0.,1.-r*2.)*paint.gbr*.27,vec3(.106,.09,.16),smoothstep(.59,.85,r));
    }
    if(kind==5.)hue=paint*(1.12+.32*sin(13.*v.y+clock*5.+v.x+v.z));
    if(kind==3.)hue=texture2D(adverts,vec2(tile.x,1.-(5.+1.-tile.y)*.125)).rgb;
    gl_FragColor=sRGBTransferEOTF(vec4(fogCity(hue,length(v-cameraPosition)),1.));
  }
`
// Nearby coordinates normally need no periodic correction. Use the same
// torus function near the exact half-world edge and at distant copies.
const nearbyDelta=d=>d>=1-half&&d<half-1?d:wrap(d)
const pigments=[0xff5eaf,0x68d3ff,0xd95189,0x52d5de,0xff8f72,0x976fef,0xf09f47,0xff536c,0x886395]

// District membership is immutable after street-plan builds its catalogue.
// Share this small render-only index across local seat renderers.
const drawableDistricts=new Array(districts.length)
export function* makeStreetProps(scene,u,brush){
  const mat=new T.ShaderMaterial({uniforms:u,vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide})
  const instances={}
  for(const name of [...streetKinds,'farLamp']){
    yield
    const geometry=streetModel(name)
    const capacity=name==='lamp'||name==='farLamp'||name==='pot'?130:70
    const mesh=new T.InstancedMesh(geometry,mat,capacity)
    const state=new T.InstancedBufferAttribute(new Float32Array(4*capacity),4)
    state.setUsage(T.DynamicDrawUsage)
    geometry.setAttribute('event',state)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(capacity*3),3)
    mesh.instanceColor.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled=false
    mesh.count=0
    scene.add(mesh)
    instances[name]={mesh,state,capacity,ids:new Int32Array(capacity).fill(-1),
      poses:new ChangedRows(mesh.instanceMatrix),colors:new ChangedRows(mesh.instanceColor),events:new ChangedRows(state)}
  }
  // Reject whole streets behind the camera. Include the maximum fragment
  // sphere and store offsets relative to the cell for toroidal crossings.
  const bounds=new T.Box3()
  const streets=[],v=new T.Vector3()
  for(let i=0;i<districts.length;i++){
    if(i%36===0)yield
    const box=new T.Box3(),c=chunks[i],items=districts[i]
    drawableDistricts[i]??=items.filter(o=>instances[o.kind])
    for(const o of items)box.expandByPoint(v.set(wrap(o.x-c.x),o.y+o.h*.5,wrap(o.z-c.z)))
    streets.push(box.expandByScalar(16))
  }
  const nearby=nearbyCells(block)
  const batches=Object.values(instances)
  const matrix=new T.Matrix4(),sphere=new T.Sphere(new T.Vector3(),4)
  const bulbs=lights(scene,u),bulbIndex=new Map()
  const palette=new Float32Array(sites.length*3)
  let cursor=0
  for(const o of sites){
    if(++cursor%128===0)yield
    const {x,y,z,id,kind}=o
    if(!instances[kind])continue
    const paint=pigments[(o.zone+(hash(o.seed+345)>.65?2:0))%pigments.length]
    palette[id*3]=(paint>>16)/255
    palette[id*3+1]=(paint>>8&255)/255
    palette[id*3+2]=(paint&255)/255
    brush(x,z,1.8,1.55,0,.61)
    if(kind==='phone'||kind==='shelter'||kind==='fountain'){
      brush(x,z,kind==='fountain'?6:3,4,kind==='phone'?1:2,.62)
    }
    if(kind==='lamp'||kind==='kiosk'){
      const lamp=kind==='lamp'
      const l=lamp?1.4:.59,bx=x+o.sn*l,bz=z+o.cs*l
      bulbIndex.set(id,bulbIndex.size)
      bulbs.glow(bx,y+(lamp?4.8:1.75),bz,lamp?0xffbe61:0xff6694,lamp?5.8:2.79)
      brush(bx+o.sn*2,bz+o.cs*2,lamp?6.7:3.3,lamp?6.7:3.3,lamp?3:1,lamp ? .79 : .45)
    }
  }
  const glows=bulbs.finish(),trimGlows=prepareGlowWindow(glows.geometry)
  const point=glows.geometry.getAttribute('position')
  point.setUsage(T.DynamicDrawUsage)
  const changedBulbs=new ChangedRows(point)
  const burning=new Set()
  function updateLights(damage,time){
    // These local point sprites are part of the lamp, not lens bloom. Keep
    // them on every tier; only the existing spatial window is submitted.
    for(const id of burning){
      const event=damage?.get(id)
      if(!event||time<event.at||time-event.at>=regrow){
        const row=bulbIndex.get(id)
        point.setY(row,sites[id].y+(sites[id].kind==='lamp'?4.8:1.75))
        changedBulbs.mark(row)
        burning.delete(id)
      }
    }
    if(damage)for(const [id,event] of damage){
      if(!bulbIndex.has(id)||burning.has(id)||time<event.at||time-event.at>=regrow)continue
      const row=bulbIndex.get(id)
      burning.add(id)
      point.setY(row,-4000)
      changedBulbs.mark(row)
    }
    changedBulbs.flush()
  }
  // The atmosphere reuses submitted, undamaged lamp locations from this
  // pass. Three sorted slots, no secondary street scan or light geometry.
  const airLights=[new T.Vector4(),new T.Vector4(),new T.Vector4()]
  const airDistance=new Float64Array(airLights.length)
  const draw=(g,camera,frustum,eco,reduced,airEnabled=false)=>{
    for(const light of airLights)light.w=0
    airDistance.fill(Infinity)
    const p=camera.position,time=g.time,damage=g.streets?.active
    updateLights(damage,time)
    trimGlows(p,u.reach.value)
    const car=g.player,ax=wrap(car.x-p.x),az=wrap(car.z-p.z)
    const radius2=ax*ax+az*az
    const range=u.reach.value*(eco ? .33 : .456)
    const extent=.5*block+range*1.33
    const normal2=range*range,large=range*1.31,small=range*.76
    const large2=large*large,small2=small*small,far2=(eco?52:82)**2
    for(const batch of batches)batch.mesh.count=0
    for(const i of nearby(p,extent)){
      const rows=drawableDistricts[i]
      if(!rows.length)continue
      const c=chunks[i]
      const dx=nearbyDelta(c.x-p.x),dz=nearbyDelta(c.z-p.z)
      if(Math.abs(dx)>extent||Math.abs(dz)>extent)continue
      bounds.copy(streets[i]).translate(sphere.center.set(p.x+dx,0,p.z+dz))
      if(!frustum.intersectsBox(bounds))continue
      for(const o of rows){
        const {id,cs,sn,kind}=o
        const reach2=kind==='lamp'||kind==='signal'?large2:kind==='bin'||kind==='cone'?small2:normal2
        const x=nearbyDelta(o.x-p.x),z=nearbyDelta(o.z-p.z)
        const d2=x*x+z*z
        if(d2>=reach2)continue
        const event=damage?.get(id)
        const age=event?time-event.at:regrow+3
        const broken=age>=0&&age<regrow
        if(broken&&(reduced||age>2.65))continue
        sphere.radius=broken?16:kind==='signal'?7.8:kind==='lamp'?4.1:3.14
        sphere.center.set(p.x+x,o.y+o.h*.5,p.z+z)
        if(!frustum.intersectsSphere(sphere))continue
        const distant=kind==='lamp'&&!broken&&d2>far2
        const batch=instances[distant?'farLamp':kind]
        const {mesh,state,capacity,ids}=batch
        if(mesh.count>=capacity)continue
        let opacity=Math.min(1,(1-d2/reach2)*1.95)
        // Keep a parasol or a pole between the bumper and the chase
        // camera from filling the screen while parking on the sidewalk.
        if(!broken&&d2<radius2+25){
          const q=radius2>.5?(x*ax+z*az)/radius2:-1
          const height=p.y+(car.altitude+.9-p.y)*q-o.y
          const limit=kind==='table'?3.32:o.h
          if(q>0&&q<1&&height>-.55&&height<limit+.72){
            const r=kind==='table'?2.46:kind==='lamp'?1.61:o.radius+.46
            const gap=(x-q*ax)**2+(z-q*az)**2
            const faded=T.MathUtils.smoothstep(gap,r*r*.62,r*r*1.41)
            // Fade only between the camera and car, and never erase a
            // solid obstacle close enough to interact with either bumper.
            const close=(x-ax)**2+(z-az)**2<5.3**2
            opacity*=close?Math.max(.5,faded):faded
          }
        }
        if(opacity<.001)continue
        if(broken)opacity*=1-T.MathUtils.smoothstep(age,1.74,2.65)
        else if(event)opacity*=T.MathUtils.smoothstep(age,regrow,regrow+.56)
        if(airEnabled&&kind==='lamp'&&!broken&&d2<58*58){
          // Lamp bulbs already use these exact coordinates. Fade before
          // leaving the light's usable range, including at a toroidal seam.
          const bx=p.x+x+sn*1.4,bz=p.z+z+cs*1.4
          const strength=opacity*(1-T.MathUtils.smoothstep(d2,35*35,58*58))
          let at=airDistance.length-1
          if(strength>.001&&d2<airDistance[at]){
            while(at>0&&d2<airDistance[at-1]){
              airDistance[at]=airDistance[at-1];airLights[at].copy(airLights[at-1]);at--
            }
            airDistance[at]=d2;airLights[at].set(bx,o.y+4.8,bz,strength)
          }
        }
        const n=mesh.count++
        const matrixData=mesh.instanceMatrix.array
        const wx=Math.fround(p.x+x),wz=Math.fround(p.z+z)
        if(ids[n]!==id||matrixData[n*16+12]!==wx||matrixData[n*16+14]!==wz){
          ids[n]=id
          batch.poses.mark(n)
          batch.colors.mark(n)
          const riseX=o.gx*cs-o.gz*sn,riseZ=o.gx*sn+o.gz*cs
          matrix.set(cs,0,sn,wx,riseX,1,riseZ,o.y,-sn,0,cs,wz,o.gx,id*.039,o.gz,1)
          mesh.setMatrixAt(n,matrix)
          mesh.instanceColor.setXYZ(n,palette[id*3],palette[id*3+1],palette[id*3+2])
        }
        const eventTime=broken?Math.fround(age):-1
        const vx=kind==='signal'&&!broken?signalAt(g.trafficFlow?.clock??time,o.delay,o.across):Math.fround(event?.vx||0)
        const vz=Math.fround(event?.vz||0),alpha=Math.fround(opacity)
        if(state.getX(n)!==eventTime||state.getY(n)!==vx||state.getZ(n)!==vz||state.getW(n)!==alpha){
          state.setXYZW(n,eventTime,vx,vz,alpha)
          batch.events.mark(n)
        }
      }
    }
    for(const {mesh,poses,colors,events} of batches){
      mesh.visible=mesh.count>0
      if(!mesh.count)continue
      poses.flush()
      colors.flush()
      events.flush()
    }
  }
  draw.airLights=airLights
  return draw
}
