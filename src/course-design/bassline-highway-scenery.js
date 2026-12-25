import * as T from 'three'
import {stampBasslineAsset} from './bassline-highway-assets.js'
import {coverageGLSL} from '../visibility.js'

// The six-lane expressway is carried by a chrome-and-ceramic viaduct. The
// coloured meter housings belong to this infrastructure, not to the sky or HUD.
export const basslineStyle=Object.freeze({
  theme:'bassline',standaloneShoulders:true,accent:0x89eafd,
  shelf:[0x283952,0x102033],cliff:[0x15243a,0x172b40,0x091727],
  bridge:[0xb9c7d7,0x202c42,0x73cef2],bank:0
})
const span=120
const chrome=0xa4b9ce, dark=0x172638, glass=0x263954, lip=0x55738d, chassis=0x0d1e2c
const tones=[0x54d8ff,0x43f5e1,0x798cff,0xe3b4ff,0xeca5c2,0xf9d3a6]
const phase=s=>s<520?0:s<1160?1:s<1910?2:3
const palette=(s,k)=>tones[(phase(s)+(k>0?2:0))%tones.length]
const gates=Object.freeze([64,268,476,664,964,1172,1364,1584,1792,2012,2268,2376])
// Densest around the broadcast studios; the two sweep stretches open onto
// separated antenna platforms and distant city masses. Clear the complete
// 24.8m driving deck rather than scaling a narrow existing road.
const landmarks=Object.freeze([
  [24,-1,'studio',.93],[150,1,'relay',1.25],[226,-1,'pylon',1.14],[382,1,'studio',1.15],
  [420,0,'cassette',1.55],[528,-1,'skyline',1.13],[623,1,'stack',1.26],[738,-1,'pylon',1.24],
  [842,0,'cassette',1.55],[911,1,'relay',1.1],[1038,-1,'studio',1.03],[1133,1,'stack',1.30],
  [1248,-1,'studio',1.25],[1307,1,'skyline',1.37],[1431,0,'cassette',1.55],[1518,1,'pylon',1.3],
  [1650,-1,'skyline',1.15],[1724,1,'studio',1.16],[1862,-1,'stack',1.08],[1934,0,'cassette',1.55],
  [2070,1,'studio',1.18],[2181,-1,'skyline',1.12],[2220,0,'cassette',1.55],[2316,1,'stack',1.17]
])

// Each authored display is one integrated rectangular meter housing. The
// 16 bins across a gate (8 per roadside screen, together covering all bins)
// are ordered low to high frequency, never keyed by frame count or distance.
export function* basslineDisplays(halfWidth){
  for(const s of gates){
    yield {s,x:0,y:8.8,z:0,w:2*halfWidth+2.6,h:3.9,d:1.75,first:0,bins:16,palette:palette(s,-1),kind:'gate'}
  }
  for(let base=0;base<2400;base+=span){
    for(const k of [-1,1]){
      const s=base+(k<0?32:84)
      const boulevard=s>=1160&&s<1530
      const w=boulevard?9.0:7.7,h=boulevard?10.2:7.1
      yield {s,x:k*(halfWidth+8),y:1.0,z:0,w,h,d:2.1,first:k<0?0:8,bins:8,palette:palette(s,k),kind:'side'}
      // Tall frequency stacks make the distant city legible. Screen sits
      // between the piers of its independently modelled transmitter bank.
      if(base%240===0){
        yield {s:base+100,x:k*(halfWidth+27),y:9.1,z:0,w:11.2,h:21,d:3,first:k<0?0:8,bins:8,palette:palette(s,k),kind:'tower'}
      }
    }
  }
}

function framePaint(first,end,width,api,pause){
  const half=5.2*width,{anchor,v,tri,band,glow}=api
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
    const {x,y,z,w,h,d,palette:ink,kind}=display
    // Panel plate fills the same measured extent as the reactive glass.
    block(x,y+h*.5,z,w,h,d,chassis,glass)
    const border=kind==='gate'?.20:.32
    for(const sign of [-1,1]){
      block(x+sign*(w*.5+border*.5),y+h*.5,z,border,h+border*2,d+.14,chrome)
      block(x,y+h*.5+sign*(h*.5+border*.5),z,w+border*2,border,d+.15,chrome)
      // Amber/cyan marker slots are static guidance; spectrum never drives
      // physical road markings, supports, silhouettes or directional cues.
      block(x+sign*(w*.5+.15),y+h*.5,z,.12,h*.74,d+.22,ink)
    }
    block(x,y-.42,z,w+.7,.35,d+.46,lip,chrome)
    if(kind==='gate'){
      for(const sign of [-1,1]){
        const X=sign*(half+2.45)
        pier(X,0,1.72,2.1,-4,y+h+.6)
        block(X-sign*1.35,y-.4,0,3.8,.34,2.2,chrome)
        // Cantilever shoulders carry the sign across the deck; no strut
        // extends below its measured safe deck clearance.
        tri(p(X-sign*.2,y-.46,-1.0,chrome),p(X-sign*3.0,y-.46,-1.0,chrome),p(X-sign*.2,y-2.6,-1.0,lip))
      }
    }else{
      for(const side of [-1,1])pier(x+side*w*.32,z,kind==='tower'?3:1.35,kind==='tower'?5:2.1,-6,y,glass)
      block(x,-.25,z,w+1.6,.6,d+2.6,dark,chrome)
      if(kind==='tower'){
        // Telecommunications crown and antennae read at long distance.
        block(x,y+h+1.45,z,w+1.4,1.6,d+1.5,glass,chrome)
        for(const sign of [-1,1])block(x+sign*w*.42,y+h+4,z,.22,6,.22,chrome)
      }
    }
    // A few restrained white lamps frame the structure rather than putting
    // an additive sprite over every audio bin.
    if(kind==='gate'){
      glow((x-w*.5)/width,y-.6,z,0x97eaff,2.1)
      glow((x+w*.5)/width,y-.6,z,0x97eaff,2.1)
    }
  }
  const landmark=(s,k,kind,scale)=>{
    at(s)
    const x=k*(half+(kind==='pylon'?13:kind==='relay'?25:kind==='stack'?32:45))
    const yaw=k===0?0:k*Math.PI*.09
    const foot=k===0?0:-2.3
    if(k)block(x,foot-.65,0,kind==='skyline'?41:kind==='studio'?28:kind==='stack'?16:14,1.3,kind==='studio'?22:kind==='skyline'?23:12,dark,chrome)
    stampBasslineAsset(kind,{v,tri,glow},{x,y:foot,scale,width,grade,yaw,lod:k&&kind==='skyline'?'far':'close'})
  }
  return {at,block,pier,frame,band,half,landmark}
}

export function* paintBasslineSteps(first,end,width,api,pause){
  const {at,block,pier,frame,band,half,landmark}=framePaint(first,end,width,api,pause)
  for(const k of [-1,1]){
    // All curves follow the same sampled route ribbon, meeting at section
    // boundaries. Continuous fascia silhouettes conceal the streaming edge.
    const sign=x=>k*x/width
    band(first,end,sign(half+.13),-.22,sign(half+3.45),-.31,0x31445b,0x3c5167)
    band(first,end,sign(half+3.45),-.31,sign(half+3.45),-2.8,lip,chassis)
    band(first,end,sign(half+3.41),.70,sign(half+3.52),.70,chrome)
    band(first,end,sign(half+3.52),.70,sign(half+3.52),.53,chrome)
    band(first,end,sign(half+3.52),.53,sign(half+3.52),.42,0x2a8799)
    for(let s=first+4;s<end;s+=16){
      at(s)
      block(k*(half+3.42),.17,0,.19,1.15,.22,lip,chrome)
      // Alternating support fins and technical islands create a sense of
      // speed at eye height as the broad skyline remains farther away.
      if((s-first)%32===4){
        pier(k*(half+2.25),0,1.6,3.6,-16,-2.9)
        block(k*(half+5.25),-.67,0,3.25,.78,6.6,dark,chrome)
        block(k*(half+5.25),-.04,0,2.65,.38,5.7,glass)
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
    float brightness=(.014+.78*on+standby)*gap;
    vec3 outColor=hue*brightness+vec3(.004,.008,.013);
    outColor=mix(outColor,vec3(.012,.025,.048),.74*smoothstep(.57*valleyRange,.98*valleyRange,d));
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
