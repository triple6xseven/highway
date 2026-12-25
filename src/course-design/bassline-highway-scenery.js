import * as T from 'three'
import {stampBasslineAsset,basslineAssetBounds} from './bassline-highway-assets.js'
import {coverageGLSL} from '../visibility.js'

// The six-lane expressway is carried by a chrome-and-ceramic viaduct. The
// coloured meter housings belong to this infrastructure, not to the sky or HUD.
export const basslineStyle=Object.freeze({
  theme:'bassline',standaloneShoulders:true,accent:0x89eafd,
  shelf:[0x30214f,0x160f34],cliff:[0x332045,0x29214f,0x120a32],
  bridge:[0x7966b0,0x2d1f58,0x47f3ff],bank:0
})
const chrome=0xb6a3c4, dark=0x21162c, glass=0x342448, lip=0x6a4e86, chassis=0x190f29
const tones=[0x48f5ff,0x54ffc9,0x9064ff,0xff62cc,0xffae6d,0xffeed4]
const phase=s=>s<520?0:s<1160?1:s<1910?2:3
const palette=(s,k)=>tones[(phase(s)+(k>0?2:0))%tones.length]
const gates=Object.freeze([64,664,1364,2012])
// Densest around the broadcast studios; the two sweep stretches open onto
// separated antenna platforms and distant city masses. Clear the complete
// 24.8m driving deck rather than scaling a narrow existing road.
const landmarks=Object.freeze([
  [28,1,'studio',.88,4],[150,-1,'relay',1.25],[226,-1,'pylon',1.14],[382,1,'studio',1.15],
  [420,0,'cassette',1.55],[487,1,'skyline',1.13],[586,-1,'studio',.83,6],[623,1,'stack',1.26],[738,-1,'pylon',1.24],
  [842,0,'cassette',1.55],[911,1,'relay',1.1],[1038,-1,'studio',1.03],[1105,-1,'stack',1.30],
  [1185,1,'relay',1.29],[1203,-1,'pylon',1.20],[1248,-1,'studio',1.25],[1307,1,'skyline',1.37],[1431,0,'cassette',1.55],[1518,1,'pylon',1.3],
  [1650,-1,'skyline',1.15],[1724,1,'studio',1.16],[1882,-1,'stack',1.08],[1934,0,'cassette',1.55],
  [2070,1,'studio',1.18],[2181,-1,'skyline',1.12],[2220,0,'cassette',1.55],[2316,1,'stack',1.17]
])

// The four broadcast bridges keep a narrow, integrated instrument strip,
// not a giant equalizer billboard. Sculptural vaults and ordinary façade
// light do the rest of the music-led environment.

export function* basslineDisplays(halfWidth){
  for(const s of gates){
    yield {s,x:0,y:10.15,z:0,w:2*halfWidth+2.6,h:2.06,d:1.35,first:0,bins:16,palette:palette(s,-1),kind:'gate'}
  }

}

function framePaint(first,end,width,api,pause){
  const half=5.2*width,{anchor,v,tri,band,glow,signal=(bin,weight,fn)=>fn(),tag}=api
  let grade=0
  const at=s=>{grade=anchor(s)}
  const p=(x,y,z,ink,shade=1)=>v(x/width,y-grade*z,z,ink,shade)
  const q=(a,b,c,d)=>{tri(a,b,c);tri(a,c,d)}
  const face=(a,b,c,d,ink,shade=1)=>q(p(...a,ink,shade),p(...b,ink,shade),p(...c,ink,shade),p(...d,ink,shade))
  function block(x,y,z,w,h,d,tint,top=tint){
    const l=x-w*.5,r=x+w*.5,b=y-h*.5,t=y+h*.5,f=z-d*.5,e=z+d*.5
    const a=p(l,b,f,tint,.58),c=p(r,b,f,tint,.74),d0=p(r,b,e,tint,.85),b0=p(l,b,e,tint,.63)
    const A=p(l,t,f,top,.89),C=p(r,t,f,top,1.12),D=p(r,t,e,top,1.05),B=p(l,t,e,top,.94)
    q(a,c,C,A);q(c,d0,D,C);q(d0,b0,B,D);q(b0,a,A,B);q(A,C,D,B);q(b0,d0,c,a)
  }
  // Bevelled pier with deliberate highlights, independently upright even
  // under the grade and the two jump crests in the road collision surface.
  function pier(x,z,w,d,foot,cap,ink=dark){
    const corners=[[-.5,-.35],[-.35,-.5],[.35,-.5],[.5,-.35],[.5,.35],[.35,.5],[-.35,.5],[-.5,.35]]
    const ring=(y,scale,c)=>corners.map(([u,t],i)=>p(x+w*u*scale,y,z+d*t*scale,c,.65+.13*(i%4)))
    const a=ring(foot,1.20,ink),b=ring(foot+1.35,1.18,chrome),c=ring(cap-.38,1,ink),d0=ring(cap,1.15,chrome)
    const join=(a,b)=>{for(let i=0;i<8;i++){const j=(i+1)%8;q(a[i],a[j],b[j],b[i])}}
    join(a,b);join(b,c);join(c,d0);for(let i=1;i<7;i++)tri(d0[0],d0[i],d0[i+1])
  }
  function frame(display){
    const {x,y,z,w,h,d,palette:ink}=display
    // A compact instrument spans between load-bearing sculpted pylons.
    // The open space above and below exposes the atmospheric horizon.
    block(x,y+h*.5,z,w,h,d,chassis,glass)
    for(const s of [-1,1]){
      const X=s*(half+2.65)
      pier(X,0,1.58,2.1,-4,y+h+.66,dark)
      // Tapered polished support fins and angled braces carry the beam.
      block(x+s*(w*.5+.08),y+h*.5,z,.20,h+.18,d+.18,chrome)
      block(x,y+h*.5+s*h*.52,z,w+.37,.11,d+.20,s<0?lip:chrome)
      signal(s<0?1:3,15,()=>block(X,y*.42,0,.18,y*.60,1.96,ink))
      const A=[X,y-2.60,-.98],B=[X-s*1.35,y-.20,-.98],C=[X-s*3.2,y-.12,-.98]
      face(A,B,C,[X,y-.35,-.98],chrome)
      // Faceted tension arch built from a sequence of distinct coloured
      // physical lengths, evenly rising to the shared roofline.
      let prev
      for(let j=0;j<=6;j++){
        const t=j/6,Xj=s*(half+2.40)*(1-t),Yj=y+h+.55+1.00*Math.sin(t*Math.PI*.5)
        const now=[p(Xj,Yj,-.76,chrome,.92),p(Xj,Yj-.24,-.76,lip),p(Xj,Yj,.76,chrome,.75),p(Xj,Yj-.24,.76,dark)]
        if(prev){q(prev[0],prev[2],now[2],now[0]);q(prev[0],prev[1],now[1],now[0]);q(prev[2],prev[3],now[3],now[2])}
        signal((s<0?j:10+j)%16,13,()=>{
          if(j<6){
            const T=(j+1)/6,A=s*(half+2.40)*(1-T),B=y+h+.55+1.00*Math.sin(T*Math.PI*.5)
            face([Xj,Yj-.08,-.78],[A,B-.08,-.78],[A,B-.17,-.78],[Xj,Yj-.17,-.78],ink)
          }
        })
        prev=now
      }
      glow(s*(half+.5)/width,y-.55,z,0x88f5ff,1.45)
    }
    signal(2,15,()=>{block(x,y+h+.17,z,w+.55,.08,d+.24,ink);block(x,y-.22,z,w+.40,.08,d+.23,ink)})
  }
  // The illuminated conduits are only 18–22cm high. A 6m
  // chord follows their curve within a few cm, but shares each station
  // across neighbouring spans; no 2m double ribbon at every band break.
  function conduit(first,end,k,A,B,weight,phaseOffset,ink){
    let previous
    for(let s=first;;s=Math.min(end,s+6)){
      at(s)
      const bin=(Math.floor(s/12)+(k<0?0:8)+phaseOffset)%16
      const color=ink??palette(s,k)
      const ids=[p(k*A[0],A[1],0,color),p(k*B[0],B[1],0,color)]
      for(const id of ids)tag?.(id,bin+16*weight)
      if(previous)q(previous[0],previous[1],ids[1],ids[0])
      if(s===end)break
      previous=ids
    }
  }
  const landmark=(s,k,kind,scale,extra=0,mode='close')=>{
    at(s)
    const [W,,D]=basslineAssetBounds[kind]
    // Facades address the road in 3/4 view, with a different scale and
    // setback for each functional district. Keep beyond the full deck &
    // safety rail, instead of leaving pale empty platforms next to it.
    const yaw=k*Math.PI*.16,reach=scale*(W*Math.abs(Math.cos(yaw))+D*Math.abs(Math.sin(yaw)))*.5
    const setback=kind==='skyline'?13:kind==='studio'?7:kind==='stack'?4.8:kind==='relay'?4:3.9
    const x=k*(half+reach+setback+extra)
    const foot=k===0?0:kind==='skyline'?-5.2:kind==='studio'?-1.4:-.85
    if(k){
      // Blender already contains the individual plinth. Dark pylons drop
      // from that slab; avoid another floating rectangular platform.
      for(const a of [-1,1]){
        const X=x+a*Math.min(W*scale*.28,6.8)
        pier(X,0,Math.max(1.05,W*scale*.09),Math.max(2,D*scale*.36),foot-14,foot-.38,dark)
        signal((Math.round(s/36)+(a<0?0:8))%16,12,
          ()=>block(X,foot-3.85,-D*scale*.18,.22,6.6,.22,palette(s,k)))
      }
    }
    stampBasslineAsset(kind,{v,tri,glow,tag},{x,y:foot,scale,width,grade,yaw,lod:k&&kind==='skyline'?'far':mode})
  }
  return {at,block,pier,frame,band,half,landmark,signal,conduit}
}

export function* paintBasslineSteps(first,end,width,api,pause){
  const {at,block,pier,frame,band,half,landmark,signal,conduit}=framePaint(first,end,width,api,pause)
  for(const k of [-1,1]){
    // All curves follow the same sampled route ribbon, meeting at section
    // boundaries. Continuous fascia silhouettes conceal the streaming edge.
    const sign=x=>k*x/width
    band(first,end,sign(half+.13),-.22,sign(half+3.45),-.31,0x2b1d50,0x493265)
    band(first,end,sign(half+3.45),-.31,sign(half+3.45),-2.8,0x5c368c,chassis)
    band(first,end,sign(half+3.41),.70,sign(half+3.52),.70,chrome)
    band(first,end,sign(half+3.52),.70,sign(half+3.52),.53,chrome)
    // Two differently oriented light pipes are cast into the road's
    // physical outer fascia. They follow actual curved section stations.
    // The lane markings / collision surface stay unchanged.
    conduit(first,end,k,[half+3.52,.53],[half+3.52,.31],15,0)
    conduit(first,end,k,[half+3.51,-1.10],[half+3.51,-1.29],12,4)
    for(let s=first+4;s<end;s+=16){
      at(s)
      block(k*(half+3.42),.17,0,.19,1.15,.22,lip,chrome)
      signal((Math.floor(s/16)+(k<0?0:8))%16,12,()=>block(k*(half+3.435),.56,0,.20,.27,.25,palette(s,k)))
      // Alternating support fins and technical islands create a sense of
      // speed at eye height as the broad skyline remains farther away.
      if((s-first)%32===4){
        pier(k*(half+2.25),0,1.6,3.6,-16,-2.9)
        block(k*(half+5.25),-.67,0,3.25,.78,6.6,dark,chrome)
        block(k*(half+5.25),-.04,0,2.65,.38,5.7,glass)
        signal((Math.floor(s/32)+(k<0?0:8))%16,14,()=>block(k*(half+5.25),.17,0,2.13,.09,4.90,palette(s,k)))
      }
      if(pause?.())yield
    }
  }
  for(const display of basslineDisplays(half))if(display.s>=first&&display.s<end){
    at(display.s);frame(display)
    if(pause?.())yield
  }
  for(const mark of landmarks)if(mark[0]>=first&&mark[0]<end){
    landmark(...mark)
    if(pause?.())yield
  }
  for(const [s,k,id,factor,spread] of [[91,1,'pylon',1.18,7],[314,-1,'relay',1.0,12],
      [562,1,'pylon',1.16,23],[808,-1,'stack',.92,16],[1014,1,'pylon',1.26,9],
      [1378,1,'skyline',1.05,22],[1566,-1,'relay',1.10,14],[1811,1,'pylon',1.34,8],
      [2139,-1,'stack',.90,15],[2365,-1,'relay',1.02,13]]){
    if(s<first||s>=end)continue
    landmark(s,k,id,factor,spread,'far')
    if(pause?.())yield
  }
}

// An entire 2.4 km of display pixels: one static indexed mesh and one
// shader. Each coloured face has (frequency bin, height fraction) per vertex.
// Deliberate back-facing duplicates let reverse/replay cameras see the meters.
export function buildBasslineMeters(sampler,halfWidth){
  const points=[],colors=[],meters=[],anchors=[],indices=[]
  const origin=new T.Vector3(),color=new T.Color()
  for(const display of basslineDisplays(halfWidth)){
    const {s,x,y,z,w,h,d,bins,first,palette:ink}=display
    sampler.point(s,0,origin)
    const theta=sampler.heading(s),C=Math.cos(theta),S=Math.sin(theta)
    color.setHex(ink)
    const step=(w-.46)/bins,clear=step*.18
    for(let b=0;b<bins;b++){
      const left=x-w*.5+.23+b*step+clear*.5,right=left+step-clear
      for(const side of [-1,1]){
        const q=points.length/3,depth=z+side*(d*.5+.025)
        for(const [a,f] of [[left,0],[right,0],[right,1],[left,1]]){
          points.push(origin.x+a*C+depth*S,origin.y+y+.23+(h-.46)*f,origin.z+a*S-depth*C)
          colors.push(color.r,color.g,color.b);meters.push(first+b,f)
          anchors.push(origin.x,origin.y,origin.z)
        }
        indices.push(q,q+1,q+2,q,q+2,q+3)
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setAttribute('meter',new T.Float32BufferAttribute(meters,2))
  geo.setAttribute('stationAnchor',new T.Float32BufferAttribute(anchors,3))
  geo.setIndex(new T.Uint16BufferAttribute(indices,1))
  return geo
}

const vertexShader=`
  uniform vec3 observer,lap;
  uniform float musicBands[16],musicPulse;
  attribute vec2 meter;
  attribute vec3 stationAnchor;
  varying vec2 signal;
  varying vec3 eye,hue;
  void main(){
    float n=floor(dot(observer-stationAnchor,lap)/max(dot(lap,lap),1.)+.5);
    vec4 pos=modelViewMatrix*vec4(position+n*lap,1.);
    eye=pos.xyz;hue=color;
    float level=musicBands[int(clamp(meter.x,0.,15.)+.5)];
    if(!(level>=0.&&level<=1.))level=0.;
    float pulse=musicPulse;
    if(!(pulse>=0.&&pulse<=1.))pulse=0.;
    signal=vec2(meter.y,min(1.,level+.10*pulse));
    gl_Position=projectionMatrix*pos;
  }
`
const fragmentShader=`
  uniform float valleyRange;
  varying vec2 signal;
  varying vec3 eye,hue;
  ${coverageGLSL}
  void main(){
    float d=length(eye);
    if(dissolve(d,.94*valleyRange,.995*valleyRange))discard;
    // The amp is a height, not a screen-wide brightness multiplier. In
    // silence all but the first low-current standby rung remain unlit.
    float row=signal.x*12.;
    float cell=fract(row);
    float gap=smoothstep(.04,.13,cell)*(1.-smoothstep(.82,.93,cell));
    float level=signal.y*11.;
    float on=clamp(level-floor(row)+.12,0.,1.);
    float standby=.07*(1.-smoothstep(0.,1.,row));
    float brightness=(.035+1.08*on+standby)*gap;
    vec3 outColor=hue*brightness+vec3(.004,.008,.013);
    outColor=mix(outColor,vec3(.020,.008,.057),.47*smoothstep(.70*valleyRange,.98*valleyRange,d));
    gl_FragColor=vec4(outColor,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

export function makeBasslineMeters(parent,u){
  let mesh=null
  const observer={value:new T.Vector3()},lap={value:new T.Vector3()}
  return {update(sampler,halfWidth,transform,eye,offset){
    if(!mesh){
      const quiet={value:new Float32Array(16)},silent={value:0}
      const material=new T.ShaderMaterial({side:T.DoubleSide,vertexColors:true,
        uniforms:{observer,lap,valleyRange:u.valleyRange,musicBands:u.musicBands??quiet,musicPulse:u.musicPulse??silent},
        vertexShader,fragmentShader,depthTest:true,depthWrite:true})
      mesh=new T.Mesh(buildBasslineMeters(sampler,halfWidth),material)
      mesh.name='Bassline Spectrum Architecture';mesh.frustumCulled=mesh.matrixAutoUpdate=false
      parent.add(mesh)
    }
    observer.value.copy(eye);lap.value.copy(offset)
    mesh.matrix.copy(transform);mesh.matrixWorldNeedsUpdate=true
  },release(){
    if(!mesh)return
    mesh.removeFromParent();mesh.geometry.dispose();mesh.material.dispose();mesh=null
  },parkGPU(){mesh?.geometry.dispose()},lost(){mesh?.geometry.dispose();mesh?.material.dispose()}}
}
