import {tyreContactFX} from './tyre-contact-fx.js'
import {burnoutScrub} from './physics/burnout.js'
import * as T from 'three'
import {uploadPrefix} from './buffer-prefix.js'
import {bindSmokeDepth} from './pc-smoke-depth.js'
import {tyreVolumeVertex,tyreVolumeFragment,tyreVolumeLitFragment} from './pc-tyre-volume.js'

// One repeatable, tileable density field. Two moving samples give the smoke
// a rolling surface without allocating a render target for each wheel.
let sharedDensity
function densityMap() {
  if(sharedDensity)return sharedDensity
  const size=128
  const pixels=new Uint8Array(size*size)
  let seed=341
  const rng=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
  const ease=t=>t*t*(3-2*t)
  for(const [cells,weight] of [[4,108],[8,66],[16,45],[32,24],[64,12]]){
    const grid=Float32Array.from({length:cells*cells},rng)
    for(let i=0;i<pixels.length;i++){
      const u=(i%size)*cells/size,v=(i>>7)*cells/size
      const x=u|0,y=v|0,n=(x+1)%cells,a=y*cells,b=(y+1)%cells*cells
      const t=ease(u-x),s=ease(v-y)
      pixels[i]+=weight*((grid[a+x]*(1-t)+grid[a+n]*t)*(1-s)+(grid[b+x]*(1-t)+grid[b+n]*t)*s)
    }
  }
  const texture=new T.DataTexture(pixels,size,size,T.RedFormat)
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  texture.magFilter=T.LinearFilter
  texture.minFilter=T.LinearMipmapLinearFilter
  texture.generateMipmaps=true
  texture.needsUpdate=true
  return sharedDensity=texture
}

function particles(count){
  const g=new T.InstancedBufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
  g.setIndex([0,1,2,0,2,3])
  for(const id of ['origin','params']){
    const field=new T.InstancedBufferAttribute(new Float32Array(count*4),4)
    g.setAttribute(id,field.setUsage(T.DynamicDrawUsage))
  }
  g.instanceCount=0
  return g
}

const puffVertex=`
  attribute vec4 origin,params;
  varying vec2 uvSmoke;
  varying vec4 mist;
  void main(){
    vec4 center=modelViewMatrix*vec4(origin.xyz,1.);
    float rotation=params.x;
    float c=cos(rotation),s=sin(rotation);
    uvSmoke=mat2(c,s,-s,c)*position.xy;
    // Near-camera wisps dissolve before crossing the lens in tight bends.
    mist=vec4(params.y*smoothstep(1.,3.45,-center.z),params.zw,params.x);
    center.xy+=position.xy*origin.w*vec2(1.13,.91);
    gl_Position=projectionMatrix*center;
  }
`
const puffFragment=`
  uniform sampler2D clouds;
  uniform float wet,charged;
  varying vec2 uvSmoke;
  varying vec4 mist;
  void main(){
    vec2 p=uvSmoke, q=mix(vec2(.19,.59),vec2(.48,.26),mist.z);
    float a=texture2D(clouds,.37*p+q+mist.w*.09).r;
    float b=texture2D(clouds,.76*p+a*.16+q.yx-mist.w*.13).r;
    float cloud=.61*a+.39*b;
    float r=dot(p,p);
    float alpha=(1.-smoothstep(.0,.96,r))*smoothstep(.17,.65,cloud-.24*r+.06)*mist.x;
    vec3 reflected=mix(vec3(.74,.16,.51),vec3(.11,.47,.97),mist.y);
    vec3 smoke=mix(reflected,vec3(.68,.73,.92),.28+.61*cloud);
    smoke=mix(smoke,vec3(.18,.75,1.),wet*.68);
    smoke+=charged*(reflected*.43+vec3(.08,.013,.047))*cloud;
    gl_FragColor=vec4(smoke*(.48+.85*cloud),alpha);
  }
`
// The old source stays byte-for-byte identical until the opt-in flag changes.
// Change the same material, not the geometry, blending, or layer ownership.
export function setTyreSmokeVolume(mesh,enabled,full=false,sun=null){
  const material=mesh.material
  const fragment=enabled?full?tyreVolumeLitFragment:tyreVolumeFragment:puffFragment
  if(enabled&&full){
    const light=material.uniforms.smokeSun??={value:new T.Vector3()}
    if(sun)light.value.copy(sun)
    else light.value.set(0,0,0)
  }
  if(material.fragmentShader===fragment)return
  material.vertexShader=enabled?tyreVolumeVertex:puffVertex
  material.fragmentShader=fragment
  material.needsUpdate=true
}
function prepareSmokeDraw(renderer,scene,view){
  const m=this.material
  const mark=bindSmokeDepth(renderer,scene,view,m.uniforms,m.fragmentShader===tyreVolumeLitFragment)
  // Scene RGB is the usual straight-alpha blend on both paths. Only when
  // a desktop AO resolve will consume it, use spare *destination* alpha
  // for remaining background transmission: T(new) = T(old) * (1-a).
  const blend=mark?T.CustomBlending:T.NormalBlending
  if(m.blending===blend)return
  m.blending=blend
  if(mark){
    m.blendSrc=T.SrcAlphaFactor;m.blendDst=T.OneMinusSrcAlphaFactor
    m.blendSrcAlpha=T.ZeroFactor;m.blendDstAlpha=T.OneMinusSrcAlphaFactor
  }
}
// A remote ghost needs only the cloud layer, not a second ribbon/spark
// simulation. Share the existing smoke field and shader; one transparent
// instanced draw, no per-ghost density texture or render target.
export function makeTyreSmoke(count){
  const uniforms={charged:{value:0},clouds:{value:densityMap()},wet:{value:0},
    smokeDepth:{value:null},smokeProjection:{value:new T.Vector3()},smokeDepthLive:{value:0}}
  const mesh=new T.Mesh(particles(count),new T.ShaderMaterial({
    uniforms,vertexShader:puffVertex,fragmentShader:puffFragment,transparent:true,
    depthWrite:false,side:T.DoubleSide,forceSinglePass:true
  }))
  mesh.frustumCulled=mesh.visible=false
  mesh.renderOrder=1
  mesh.onBeforeRender=prepareSmokeDraw
  return mesh
}
const sparkVertex=`
  attribute vec4 origin,params;
  varying vec2 uvSpark;
  varying vec4 glow;
  void main(){
    vec4 start=modelViewMatrix*vec4(origin.xyz,1.);
    vec3 dir=mat3(modelViewMatrix)*params.xyz;
    vec2 side=vec2(-dir.y,dir.x)/max(.001,length(dir.xy));
    start.xyz+=dir*position.y;
    start.xy+=origin.w*position.x*side;
    glow=vec4(mix(vec3(1.,.12,.018),vec3(1.,.88,.37),params.w),params.w);
    uvSpark=position.xy;
    gl_Position=projectionMatrix*start;
  }
`
const sparkFragment=`
  varying vec2 uvSpark;
  varying vec4 glow;
  void main(){
    float line=max(0.,1.-abs(uvSpark.x));
    float light=line*(1.-uvSpark.y*uvSpark.y);
    gl_FragColor=vec4(glow.rgb*light,glow.a*light);
  }
`
const markVertex=`
  attribute vec3 trace;
  varying vec3 vTrace;
  void main(){
    vTrace=trace;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
`
const treadFrequency=62
// An integer number of grooves keeps the texture phase even when the shared
// origin moves. A short local coordinate also stays precise on long rides.
const treadSpan=4096*2*Math.PI/treadFrequency
const markFragment=`
  varying vec3 vTrace;
  void main(){
    float x=abs(vTrace.x);
    float cut=smoothstep(.04,.087,abs(x-.36));
    float tread=.79+.095*cos(vTrace.y*${treadFrequency}.+x*9.)+.1*cos(x*33.);
    float alpha=(1.-smoothstep(.72,1.,x))*(.45+.55*cut)*tread*vTrace.z;
    gl_FragColor=vec4(.003,.002,.009,alpha);
  }
`

const samples=52,spacing=.34,maxSparks=38,markReach=16.9
const sparkLifeBase=.095,sparkLifeSpread=.19,maxSparkLife=sparkLifeBase+sparkLifeSpread
const fade=T.MathUtils.smoothstep,lerp=T.MathUtils.lerp
// Plume shape depends only on the circular history slot and tyre side.
const plume=Array.from({length:2*samples},(_,i)=>{
  const phase=(i>>1)*2.39+((i%2)*2-1)*2.18
  return {phase,sin:Math.sin(phase),cos:Math.cos(phase),tone:.5+.48*Math.sin(phase*3.81)}
})

function tracks(){
  const g=new T.BufferGeometry()
  const indices=[]
  for(let i=0;i<samples;i++){
    for(let k=i*4;k<=i*4+2;k+=2)indices.push(k,k+1,k+4,k+4,k+1,k+5)
  }
  g.setIndex(indices)
  for(const name of ['position','trace']){
    const data=new T.BufferAttribute(new Float32Array((samples+1)*12),3)
    g.setAttribute(name,data.setUsage(T.DynamicDrawUsage))
  }
  return g
}

// Samples are stored in road coordinates. World positions are reconstructed
// from the *current* bend every frame, including after the origin moves.
export function makeSkid(scene,at,space=null,pcEffects=null,pcLit=null,sun=null){
  const uniforms={charged:{value:0},clouds:{value:densityMap()},wet:{value:0},
    smokeDepth:{value:null},smokeProjection:{value:new T.Vector3()},smokeDepthLive:{value:0}}
  function layer(geometry,vertexShader,fragmentShader,order){
    const mesh=new T.Mesh(geometry,new T.ShaderMaterial({
      uniforms,vertexShader,fragmentShader,transparent:true,depthWrite:false,
      side:T.DoubleSide,forceSinglePass:true,
      blending:order===6?T.AdditiveBlending:T.NormalBlending
    }))
    mesh.frustumCulled=false
    mesh.renderOrder=order
    mesh.visible=false
    scene.add(mesh)
    return mesh
  }
  const tread=layer(tracks(),markVertex,markFragment,-3)
  const smoke=layer(particles(2*samples),puffVertex,puffFragment,1)
  smoke.onBeforeRender=prepareSmokeDraw
  const sparks=layer(particles(maxSparks),sparkVertex,sparkFragment,6)
  const marks=tread.geometry.attributes,cloud=smoke.geometry.attributes,fire=sparks.geometry.attributes
  const history=Array.from({length:samples},()=>({s:0,x:0,z:0,altitude:0,bank:0,grade:0,yaw:0,slip:0,amount:0,stamp:0,front:false,
    oriented:false,cos:1,sin:0,bankTangent:0,gradeTangent:0}))
  const pool=Array.from({length:maxSparks},()=>({s:0,x:0,z:0,y:0,sin:0,cos:1,side:1,start:-5,life:0,rise:0,length:0,drift:0}))
  // Two immutable world samples per recorded mountain row. The car, sparks
  // and City use their usual live coordinates; the history pool never grows.
  const anchors=!space&&at.history?Array.from({length:2*samples},()=>({})):null
  const base=new T.Vector3(),forward=new T.Vector3(),right=new T.Vector3(),wheel=new T.Vector3()
  let elapsed=0,lastSkid=-5,first=0,used=0,previous=null,cursor=0,impact=0,lastSpark=-1,lastBurst=-5
  let oldZ=0,oldY=0,oldBank=0,oldGrade=0
  let oldS=0,oldX=0,oldYaw=0,oldSlip=0,oldAmount=0,seed=917
  let lastWearEnd=-Infinity
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
  function axes(d,x,row=-1){
    const k=2*row,project=anchors&&row>=0?at.history:at
    project(d,x,base,anchors?.[k])
    project(d+1,x,forward,anchors?.[k+1]).sub(base).normalize()
    right.set(-forward.z,0,forward.x).normalize()
  }
  function tire(side,c,s,front=false){
    const axle=front?1.32:-1.38
    wheel.copy(base).addScaledVector(right,side*.865*c+axle*s)
      .addScaledVector(forward,-side*.865*s+axle*c)
  }
  function burst(p,count){
    lastBurst=elapsed
    const side=space?p.hitSide||1:p.x<0?-1:1
    // Every spark in this burst leaves along the same heading. Keep it
    // at birth; the car can turn before a second, overlapping impact.
    const sn=Math.sin(p.yaw),c=space?Math.cos(p.yaw):0
    for(let i=0;i<count;i++){
      const spark=pool[cursor++%maxSparks]
      spark.s=p.s+side*sn*1.5+(random()-.5)*.8
      spark.x=p.x+side*.96
      if(space){
        const across=side*.98,along=(p.hitArm??1)+(random()-.5)*.8
        spark.sin=sn
        spark.cos=c
        spark.x=p.x+across*c+along*sn
        spark.z=p.z+across*sn-along*c
        spark.y=p.altitude
      }
      spark.side=side
      spark.start=elapsed
      spark.life=sparkLifeBase+sparkLifeSpread*random()
      spark.rise=1.6+random()*5.6
      spark.length=.085+.33*random()
      spark.drift=.2+random()*5.6
    }
  }
  function update(p,dt,wet,enabled,eco,reduced,eye=p,banked=null,remoteScrub=0){
    const volume=!!pcEffects?.value&&!eco&&!reduced
    if(pcEffects)setTyreSmokeVolume(smoke,volume,!!pcLit?.value,sun)
    if(!enabled){
      tread.visible=smoke.visible=sparks.visible=false
      previous=null
      return
    }
    const s=p.s,slip=p.slip||0
    const contact=tyreContactFX(p)&&!((space||banked)&&p.airY>.05)
    const scrub=contact?(remoteScrub||burnoutScrub(p)):0
    const amount=!contact?0:Math.max(Math.abs(scrub),fade(Math.abs(slip),.062,.45)*fade(p.v,3,18))
    const reset=previous!==p||s<oldS||s-oldS>16||
      space&&(Math.abs(space.wrap(p.z-oldZ))>16||Math.abs(space.wrap(p.x-oldX))>16)
    if(reset){
      previous=p
      elapsed=used=first=cursor=impact=0
      lastSkid=-5
      lastWearEnd=-Infinity
      lastSpark=-1
      lastBurst=-5
      for(const spark of pool)spark.start=-5
      oldS=s
      if(space){oldZ=p.z;oldY=p.altitude;oldGrade=p.grade??p.airPitch;oldBank=p.bank||0}
      oldX=p.x
      oldYaw=p.yaw
      oldSlip=slip
      oldAmount=amount
    }else if(!dt)return
    elapsed+=dt
    uniforms.wet.value=wet
    uniforms.charged.value=p.adrenaline&&!reduced?1:0
    let next=used?history[first].s+spacing:s
    // A held car has tread speed but no distance between ribbon rows. Feed
    // the same fixed-size smoke history by time as well, at a bounded rate.
    if(scrub&&used&&next>s&&elapsed-history[first].stamp>=1/18)next=s
    while(next<=s){
      const blend=s>oldS?Math.min(1,(next-oldS)/(s-oldS)):1
      first=(first+1)%samples
      const h=history[first]
      h.s=next
      if(space){
        h.x=oldX+space.wrap(p.x-oldX)*blend
        h.z=oldZ+space.wrap(p.z-oldZ)*blend
        h.yaw=oldYaw+space.angle(p.yaw-oldYaw)*blend
        h.altitude=lerp(oldY,p.altitude,blend)
        h.grade=lerp(oldGrade,p.grade??p.airPitch,blend)
        h.bank=lerp(oldBank,p.bank||0,blend)
      }else{
        h.x=lerp(oldX,p.x,blend)
        h.yaw=lerp(oldYaw,p.yaw,blend)
      }
      h.front=scrub<0
      h.oriented=false
      h.slip=lerp(oldSlip,slip,blend)
      h.amount=lerp(oldAmount,amount,blend)
      h.stamp=elapsed-dt*(1-blend)
      used=Math.min(samples,used+1)
      next+=spacing
    }
    oldS=s
    if(space){oldZ=p.z;oldY=p.altitude;oldGrade=p.grade??p.airPitch;oldBank=p.bank||0}
    oldX=p.x
    oldYaw=p.yaw
    // A long release step may leave interpolated tyre wear all the way
    // up to its endpoint. Beyond that point plus markReach every stored
    // row is transparent; keep recording so a fresh slide starts normally.
    if(amount>.001||oldAmount>.001)lastWearEnd=s
    oldAmount=amount
    oldSlip=slip
    if(amount>.001)lastSkid=elapsed
    // On a tight GPU budget skip the billboards closest to the camera.
    // Their opacity fades out, but those pixels still cost two texture
    // reads each. Keep the full tyre history for instant quality changes.
    const reach=eco?3.85:10
    const duration=eco?.37:.61
    const recent=elapsed-lastSkid<2.4&&s-lastWearEnd<markReach
    const treadOrigin=recent?Math.trunc(s/treadSpan)*treadSpan:0
    let clouds=0,strength=0
    // A ribbon interpolates alpha between rows. Keep one zero-alpha endpoint
    // on either side of the live interval; triangles farther out have alpha
    // zero at all three vertices, and cannot contribute smoke either.
    let begin=0,end=recent?used:-1
    if(recent){
      if(amount===0){
        begin=1
        while(begin<=end){
          const h=history[(first+1-begin+samples)%samples]
          if(h.amount>0&&s-h.s<markReach&&elapsed-h.stamp<2.4)break
          begin++
        }
        if(begin<=end)begin--
      }
      while(end>begin){
        const h=history[(first+1-end+samples)%samples]
        if(h.amount>0&&s-h.s<markReach&&elapsed-h.stamp<2.4)break
        end--
      }
      if(end<used&&end>=begin){
        // Keep the final two rows in a long continuous slide rather than
        // varying a nearly full upload by a single strip each frame.
        end=end>=used-3?used:end+1
      }
    }
    for(let i=begin;i<=end;i++){
      const index=(first+1-i+samples)%samples
      const h=i?history[index]:p
      const d=h.s-s,wear=i?h.amount:amount,treadS=h.s-treadOrigin
      const age=i?elapsed-h.stamp:0
      const opacity=wear*(1-fade(-d,10,markReach))*(1-fade(age,1.3,2.4))
      strength=Math.max(strength,opacity)
      if(space){
        base.set(eye.x+space.wrap(h.x-eye.x),h.altitude,eye.z+space.wrap(h.z-eye.z))
        forward.set(0,0,-1)
        right.set(1,0,0)
      }else{
        axes(d,h.x,i?index:-1)
        if(banked)right.y=Math.tan(banked.bank(h.s))
      }
      // Stored marks can outlive dozens of frames. Resolve their orientation
      // once, lazily: normal straight driving records history without drawing it.
      if(i&&!h.oriented){
        h.cos=Math.cos(h.yaw)
        h.sin=Math.sin(h.yaw)
        if(space){
          h.bankTangent=Math.tan(h.bank||0)
          h.gradeTangent=Math.tan(h.grade??h.airPitch)
        }
        h.oriented=true
      }
      const c=i?h.cos:Math.cos(h.yaw),sn=i?h.sin:Math.sin(h.yaw)
      const edgeX=.17*(c*right.x-sn*forward.x),edgeZ=.17*(c*right.z-sn*forward.z)
      const edgeY=banked?.17*(c*right.y-sn*forward.y):0
      const bank=space?(i?h.bankTangent:Math.tan(h.bank||0)):0
      const grade=space?(i?h.gradeTangent:Math.tan(h.grade??h.airPitch)):0
      const puff=opacity>.025 && i>0 && -d<reach && age<duration && (!eco||index%4===0) && (!volume||index%2===0)
      const alpha=puff ? opacity*(1-fade(age,eco?.12:.1,duration))*(1-fade(-d,reach*.5,reach)) : 0
      for(let j=0;j<2;j++){
        const side=j*2-1
        const front=i?h.front:scrub<0
        tire(side,c,sn,front)
        if(space){
          wheel.y+=side*.865*bank+(front?1.32:-1.38)*grade
        }
        for(let edge=0;edge<2;edge++){
          const sign=edge*2-1,k=(i-begin)*4+j*2+edge
          marks.position.setXYZ(k,wheel.x+sign*edgeX,banked?wheel.y+.022+sign*edgeY:wheel.y+.022,wheel.z+sign*edgeZ)
          marks.trace.setXYZ(k,sign,treadS,opacity*.94)
        }
        // Bound expensive ray integration independently of the mark geometry.
        // Slot parity is stable over the particle's life even as the ring advances.
        if(!puff||(eco&&alpha<.025)||volume&&clouds>=40)continue
        const {phase,sin,cos,tone}=plume[2*index+j]
        const rise=age*(3.25+cos*.91)
        const drift=age*(side*1.04+sin*1.45-2.7*h.slip)
        const radius=eco
          ? Math.min(.86,(.35+age*3.25-d*.05)*(.95+.14*sin))
          : (.27+age*3.86+Math.min(1,-d*.24)*.23)*(.88+.21*sin)
        cloud.origin.setXYZW(clouds,wheel.x+right.x*drift,wheel.y+.19+rise,
          wheel.z+right.z*drift,radius)
        cloud.params.setXYZW(clouds,phase+age*side*2.6,
          alpha*(eco ? .63 : volume ? .59 : .38)*(reduced ? .51 : 1),j,tone)
        clouds++
      }
    }
    tread.visible=strength>.001 && used>0
    if(tread.visible){
      tread.geometry.setDrawRange(0,12*(end-begin))
      const vertices=(end-begin+1)*4
      uploadPrefix(marks.position,vertices)
      uploadPrefix(marks.trace,vertices)
    }
    smoke.visible=clouds>0
    smoke.geometry.instanceCount=clouds
    if(clouds){
      uploadPrefix(cloud.origin,clouds)
      uploadPrefix(cloud.params,clouds)
    }

    const hit=p.impact||0
    if(hit>.12 && dt>0 && !reduced){
      if(hit>impact+.075)burst(p,eco?12:26)
      else if(hit>.42 && elapsed-lastSpark>.041)burst(p,eco?2:4)
      if(hit>impact+.075 || elapsed-lastSpark>.041)lastSpark=elapsed
    }else if(space&&p.scrape>0&&!reduced&&dt>0&&elapsed-lastSpark>.054){
      burst(p,eco?1:3)
      lastSpark=elapsed
    }
    impact=hit
    let hot=0
    // No pool entry can outlive the most recent burst's maximum lifetime.
    if(!reduced&&elapsed-lastBurst<maxSparkLife)for(const spark of pool){
      const age=elapsed-spark.start
      if(age>=spark.life)continue
      const height=.34+spark.rise*age-9.4*age*age
      if(space){
        forward.set(spark.sin,0,-spark.cos)
        right.set(-forward.z,0,forward.x)
        base.set(eye.x+space.wrap(spark.x-eye.x),spark.y,eye.z+space.wrap(spark.z-eye.z))
          .addScaledVector(forward,-age*5.6).addScaledVector(right,-spark.side*age*spark.drift)
      }else axes(spark.s-s-age*5.6,spark.x-spark.side*age*spark.drift)
      fire.origin.setXYZW(hot,base.x,base.y+Math.max(.034,height),base.z,.033)
      const len=spark.length
      fire.params.setXYZW(hot,len*forward.x,len*(.49*age-.13),len*forward.z,1-age/spark.life)
      hot++
    }
    sparks.visible=hot>0
    sparks.geometry.instanceCount=hot
    if(hot){
      uploadPrefix(fire.origin,hot)
      uploadPrefix(fire.params,hot)
    }
  }
  return update
}
