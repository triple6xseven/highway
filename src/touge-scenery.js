import * as T from 'three'
import { passIndex,mountainSampler,tougeCourse,tougeLength } from './touge-track.js'
import { packedWindowSteps,packedWindowStride,groupBounds,drawWindow,drawPassWindow } from './draw-window.js'
import { radialFade } from './visibility.js'
import {passShadowReceiver} from './pc-shadows.js'
import {passHeadlightReceiver} from './pc-headlight-surface.js'
import { passSky } from './touge-sky.js'
import { roofClearance } from './roof-clearance.js'
import { lookoutStyles,paintLookoutSteps } from './touge-lookouts.js'
import { haloBounds,trimHalo } from './touge-halo-window.js'
import {makeFarPass} from './touge-far.js'
import {makeOrbitalDistance} from './touge-orbital-distance.js'
import {basslineStyle,paintBasslineSteps,makeBasslineMeters} from './course-design/bassline-highway-scenery.js'
import {makeBasslineKinetic} from './course-design/bassline-kinetic.js'
import {makeBasslineSoundfield} from './course-design/bassline-soundfield.js'
import {eclipseStyle,paintEclipseSteps,eclipseEmergence,eclipseRiseOffset,eclipseHeavy,eclipseMarks,eclipseHeroX,eclipseLodBlend,eclipseDistance,eclipseLodNear,eclipseLodFar} from './course-design/eclipse-cathedral-scenery.js'

// Terrain is authored in route coordinates and batched into 120 m sections.
// Each section is built once on first approach. On a new lap the mesh moves
// as a whole, keeping the visible road and all its landmarks in one frame.
const span=120,count=tougeLength/span
const foxfirePass=2,foxfireShrine=2354
// One shape leads the eye through the descent, then frames the arrival at
// Lower Shrine. Each stele faces both ways on the same batched shoulders.
const foxfireSteles=[[108,-11,0],[1333,-11,0],[2264,-11,0],[foxfireShrine,-11.6,1],[foxfireShrine,11.6,1]]
const foxfireMask=[[-.52,.47],[-.48,1],[-.12,.72],[.12,.72],[.48,1],[.52,.47],[.25,.24],[0,.12],[-.25,.24]]
const foxfirePanels=[0x39827d,0x569b87,0x1e535b,0x569b87,0x39827d,0x23726d,0x0d373d,0x0d373d,0x23726d]
const haloReach=.92
// Paired slots are left then right; the roof is a single unpaired strip.
const stripSlot={wall:0,lining:2,marker:4,tubeLamp:6,roof:8,bridge:9,shoulder:11}
const vertex=`
  uniform vec2 resolution;
  uniform float valleyRange;
  attribute float extent;
  attribute vec3 tint;
  varying vec3 hue;
  void main(){
    vec4 pos=modelViewMatrix*vec4(position,1.);
    float fade=1.-smoothstep(66.,${haloReach}*valleyRange,length(pos.xyz));
    hue=tint*fade;
    // Black additive sprites source no RGB and write no depth.
    if(fade<=0.){
      gl_PointSize=1.;
      gl_Position=vec4(0.,0.,2.,1.);
      return;
    }
    float d=max(.05,-pos.z);
    gl_PointSize=clamp(resolution.y*extent*projectionMatrix[1][1]*.5/d,1.,86.);
    gl_Position=projectionMatrix*pos;
  }
`
const fragment=`
  varying vec3 hue;
  void main(){
    float d=distance(gl_PointCoord,vec2(.5));
    // The exponential tail must reach zero before the square point primitive ends.
    float glow=exp(-d*10.)*(1.-smoothstep(.45,.5,d))+.17*(1.-smoothstep(.0,.47,d));
    gl_FragColor=vec4(hue,glow);
  }
`

// Only route 15 uses the one-byte landmark slot. Uniforms are filled once per
// pose for the few selected landmarks, not per vertex, mesh or repeated draw.
// The shaders lift the complete original geometry, clipping exactly at the
// plinth. The terrain, gates, rails and road use slot zero (no movement).
const eclipseSlots=eclipseEmergence.length+1
const eclipseVertex=`
  attribute float eclipseId;
  uniform vec2 eclipsePose[${eclipseSlots}];
  float eclipseLevel(vec3 point) {
    int id=int(mod(eclipseId,16.));
    return id==0?1000.:point.y-eclipsePose[id].x-eclipsePose[id].y;
  }
  vec3 eclipsePosition(vec3 point) {
    point.y-=eclipsePose[int(mod(eclipseId,16.))].x;
    return point;
  }
`
function eclipseBody(range,poses,blend,fade){
  const material=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true})
  if(fade)radialFade(material,range)
  const before=material.onBeforeCompile
  const key=material.customProgramCacheKey()+'-eclipse-lift-v1'
  material.customProgramCacheKey=()=>key
  material.onBeforeCompile=function(shader,renderer){
    before.call(this,shader,renderer)
    shader.uniforms.eclipsePose=poses
    shader.uniforms.eclipseBlend=blend
    const lodVertex=`uniform float eclipseBlend[${eclipseHeavy.length}];\nvarying vec2 eclipseLOD;\n`
    shader.vertexShader=eclipseVertex+lodVertex+'varying float eclipseClear;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        transformed=eclipsePosition(position);
        eclipseClear=eclipseLevel(position);
        float code=floor(eclipseId/16.);
        eclipseLOD=code>0.?vec2(eclipseBlend[int(max(0.,floor((code-1.)*.5)))],mod(code,2.)>0.?1.:-1.):vec2(1.,0.);
        ${fade?'hwEye=(modelViewMatrix*vec4(transformed,1.)).xyz;':''}
      `)
    shader.fragmentShader='varying float eclipseClear; varying vec2 eclipseLOD;\n'+shader.fragmentShader
      .replace('.72*hwRange,hwRange','.94*hwRange,.995*hwRange')
      .replace('#include <color_fragment>',`#include <color_fragment>
        ${fade?'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.026,.019,.046),.62*smoothstep(.56*hwRange,.99*hwRange,length(hwEye)));':''}
      `)
      .replace(/void\s+main\s*\(\s*\)\s*\{/,`$&
        if(eclipseClear<0.) discard;
        if(eclipseLOD.y!=0.){
          float gate=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
          if(eclipseLOD.y>0.?gate>=eclipseLOD.x:gate<eclipseLOD.x) discard;
        }
      `)
  }
  return material
}
function eclipseMaterials(u){
  const pose=new Float32Array(eclipseSlots*2),uniform={value:pose}
  const blend={value:new Float32Array(eclipseHeavy.length)}
  const route=mountainSampler(15)
  eclipseEmergence.forEach(({station,foot},i)=>{
    pose[2*i+2]=eclipseEmergence[i].depth
    pose[2*i+3]=route.height(station)+foot
  })
  const halo=new T.ShaderMaterial({uniforms:{...u,eclipsePose:uniform},transparent:true,blending:T.AdditiveBlending,
    depthWrite:false,vertexShader:eclipseVertex+vertex
      .replace('vec4 pos=modelViewMatrix*vec4(position,1.);','vec4 pos=modelViewMatrix*vec4(eclipsePosition(position),1.);')
      .replace('hue=tint*fade;','fade*=smoothstep(0.,.65,eclipseLevel(position)); hue=tint*fade;'),
    fragmentShader:fragment})
  let lastStation
  // The branches can be 130 metres apart even at the same station. Drive
  // on the other road and a monument must use its *radial* cheaper detail.
  const places=eclipseHeavy.map(s=>route.point(s,eclipseHeroX(...eclipseMarks.find(mark=>mark[0]===s)),new T.Vector3()))
  const distances=new Float32Array(eclipseHeavy.length),delta=new T.Vector3()
  const body=eclipseBody(u.valleyRange,uniform,blend,true)
  let head=null
  return {solid:body,near:body,halo,
    headlight(){return head??=passHeadlightReceiver(eclipseBody(u.valleyRange,uniform,blend,true),u)},
    releaseHead(){head?.dispose();head=null},distance(mark){return distances[eclipseHeavy.indexOf(mark)]},update(station,eye,lap){
    if(station!==lastStation){
      lastStation=station
      eclipseEmergence.forEach((mark,i)=>{pose[2*i+2]=eclipseRiseOffset(station,mark)})
    }
    const lengthSq=lap.lengthSq()
    for(let i=0;i<places.length;i++){
      delta.subVectors(eye,places[i])
      const d=distances[i]=delta.addScaledVector(lap,-Math.round(delta.dot(lap)/lengthSq)).length()
      blend.value[i]=eclipseLodBlend(d)
    }
  }}
}
// Draw-window and halo bounds use the swept interval from plinth to standing
// pose. Geometry that is below the plinth is always discarded. Conservatively
// extend precisely the touched index/point blocks, including the group union
// and bounding sphere. No bounds, vertices or GPU uploads change per frame.
function revealBounds(geometry,ranges,bounds,points=false){
  const p=geometry.attributes.position.array
  const slots=new Uint8Array(p.length/3)
  const stride=points?8:packedWindowStride
  const sphere=geometry.boundingSphere
  const {x,y,z}=sphere.center
  let radius2=sphere.radius*sphere.radius
  for(const item of ranges){
    const from=points?item.p0:item.v0,to=points?item.p1:item.v1
    slots.fill(points?item.slot:item.slot+(item.lod??0)*16,from,to)
    if(!item.slot)continue
    const begin=points?from:item.i0,end=points?to:item.i1
    if(from===to)continue
    for(let i=Math.floor(begin/stride)*6;i<=Math.floor((end-1)/stride)*6;i+=6)
      bounds[i+1]=Math.min(item.base,bounds[i+1])
    for(let n=from*3;n<to*3;n+=3){
      const dx=p[n]-x,dy=item.base-y,dz=p[n+2]-z
      radius2=Math.max(radius2,dx*dx+dy*dy+dz*dz)
    }
  }
  if(ranges.length)sphere.radius=Math.sqrt(radius2)
  geometry.setAttribute('eclipseId',new T.BufferAttribute(slots,1))
}

// Each completed chunk owns a copy of the active range. Reuse staging
// arrays while crossing the mountain instead of expanding JS arrays on bends.
class Triples{
  length=0
  constructor(Type,lanes){this.data=new Type(lanes);this.narrow=Type===Uint16Array}
  grow(end,maxIndex){
    let capacity=this.data.length
    while(capacity<end)capacity*=2
    const wide=this.narrow&&maxIndex>=65535
    const next=wide?new Uint32Array(capacity):new this.data.constructor(capacity)
    if(wide)this.narrow=false
    next.set(this.data)
    this.data=next
  }
  push(x,y,z){
    const i=this.length
    if(i===this.data.length||this.narrow&&Math.max(x,y,z)>=65535)this.grow(i+3,Math.max(x,y,z))
    this.data[i]=x;this.data[i+1]=y;this.data[i+2]=z
    this.length+=3
  }
  reserve(size,maxIndex=0){
    const from=this.length,end=from+size
    if(end>this.data.length||this.narrow&&maxIndex>=65535)this.grow(end,maxIndex)
    this.length=end
    return from
  }
  finish(size){
    const attribute=new T.BufferAttribute(this.data.slice(0,this.length),size)
    this.length=0
    return attribute
  }
}
// All boxes have the same topology and eight fixed, deliberately different
// corner shades. Reuse their exact original face order and float32 colours.
const boxFaces=Uint8Array.of(0,1,2,0,2,3,4,7,6,4,6,5,3,2,6,3,6,7,
  0,4,5,0,5,1,0,3,7,0,7,4,1,5,6,1,6,2)
const boxShades=[.60,.79,1.04,.94,.49,.78,1.12,1.28]
// Every conifer, roadside rock and roof reuses one of a few complete cone
// profiles. Their angles, base ripple and shade depend only on side count.
const coneProfiles=new Map()
function coneProfile(side){
  let profile=coneProfiles.get(side)
  if(profile)return profile
  profile=new Float64Array(4*side)
  for(let i=0,k=0;i<side;i++,k+=4){
    const t=2*Math.PI*i/side,c=Math.cos(t)
    profile[k]=Math.sin(t);profile[k+1]=c
    profile[k+2]=.08*Math.sin(3*t);profile[k+3]=.5+.30*c
  }
  coneProfiles.set(side,profile)
  return profile
}
// All cedars share the same five staggered, sixteen-spoke crowns. Only the
// direction is invariant; keep each tree's radius, height, paint and RNG local.
let cedarDirections
function cedarProfile(){
  if(cedarDirections)return cedarDirections
  const dirs=new Float64Array(5*16*2)
  for(let i=0,k=0;i<5;i++)for(let j=0;j<16;j++,k+=2){
    const a=j*Math.PI/8+.32*i
    dirs[k]=Math.cos(a);dirs[k+1]=Math.sin(a)
  }
  return cedarDirections=dirs
}
// A section's vertices are already in valley coordinates. Its only local
// move is to a neighbouring lap. Three otherwise composes these static
// matrices and traverses invisible descendants on every scene update.
class PassGroup extends T.Group{
  constructor(){super();this.matrixAutoUpdate=false}
  cycle=NaN
  place(lap,cycle){
    if(this.cycle===cycle)return
    this.cycle=cycle
    this.position.copy(lap).multiplyScalar(cycle)
    this.updateMatrix()
  }
  updateMatrixWorld(force){
    // Visibility is settled by update() before the renderer asks. The City
    // warm queue uses the geometry via its own preview objects, not this
    // subtree, so hidden staging does not require any world transforms.
    if(this.visible&&this.parent?.visible!==false)super.updateMatrixWorld(force)
    // The next visible frame may keep the new parent transform unchanged.
    // Retain its inherited invalidation without touching hidden children.
    else if(force)this.matrixWorldNeedsUpdate=true
  }
}

// A City route revisit or another viewport can reuse deterministic terrain
// and lamp data. Keep only bounded CPU arrays: each mesh still owns its
// BufferAttribute IDs, draw ranges, bounds, materials and disposal events.
const cityScenery=new Map()
const sceneryLimit=3*1024*1024
let sceneryBytes=0
function findScenery(key){
  const source=cityScenery.get(key)
  if(source){cityScenery.delete(key);cityScenery.set(key,source)}
  return source
}
function rememberScenery(key,chunk){
  if(findScenery(key))return
  const window=chunk.userData.window
  let bytes=window.bounds.byteLength+(window.coarse?.byteLength??0)+(window.envelope?.byteLength??0)
  const pieces=chunk.children.map(({geometry:g})=>{
    const attrs=Object.entries(g.attributes).map(([key,{array,itemSize,normalized}])=>{
      bytes+=array.byteLength
      return {key,array,itemSize,normalized}
    })
    const index=g.index?.array,halos=g.userData.haloBounds
    bytes+=(index?.byteLength??0)+(halos?.byteLength??0)
    return {attrs,index,halos,sphere:g.boundingSphere.clone(),lookouts:g.userData.lookouts}
  })
  if(bytes>sceneryLimit)return
  while(cityScenery.size>=16||sceneryBytes+bytes>sceneryLimit){
    const first=cityScenery.keys().next().value
    sceneryBytes-=cityScenery.get(first).bytes
    cityScenery.delete(first)
  }
  cityScenery.set(key,{bytes,pieces,window})
  sceneryBytes+=bytes
}
function copyScenery(source,solid,halo){
  const part=new PassGroup()
  part.userData.window=source.window
  for(const [i,{attrs,index,halos,sphere,lookouts}] of source.pieces.entries()){
    const geometry=new T.BufferGeometry()
    for(const {key,array,itemSize,normalized} of attrs)
      geometry.setAttribute(key,new T.BufferAttribute(array,itemSize,normalized))
    if(index)geometry.setIndex(new T.BufferAttribute(index,1))
    geometry.boundingSphere=sphere.clone()
    if(lookouts)geometry.userData.lookouts={...lookouts}
    if(halos)geometry.userData.haloBounds=halos
    const mesh=i?new T.Points(geometry,halo):new T.Mesh(geometry,solid)
    mesh.matrixAutoUpdate=false
    if(i)mesh.renderOrder=2
    part.add(mesh)
  }
  return part
}

// Reorder the one immutable tile index buffer into [close, common, far].
// The common scenery is submitted exactly once at every distance, even
// during the dither transition. A second draw or duplicate GPU vertex buffer
// is unnecessary. The three precomputed windows retain original frustum
// tests and clipped emergence bounds.
function* lodWindows(geo,heavy,sliced){
  const original=geo.index.array,{near,far,station}=heavy
  const indices=new original.constructor(original.length)
  const n=near.i1-near.i0,f=far.i1-far.i0
  indices.set(original.subarray(near.i0,near.i1),0)
  indices.set(original.subarray(0,near.i0),n)
  indices.set(original.subarray(far.i1),near.i1)
  indices.set(original.subarray(far.i0,far.i1),original.length-f)
  // The two consecutive stamp ranges meet exactly; both cover every
  // alternate triangle, while their shared index ranges never overlap.
  if(near.i1!==far.i0)throw Error('Noncontiguous Eclipse LOD stamps')
  geo.setIndex(new T.BufferAttribute(indices,1))
  const ids=geo.attributes.eclipseId.array
  const route=mountainSampler(15)
  const base=eclipseEmergence.map(({station,foot})=>route.height(station)+foot)
  const boundsFor=function*(from,to){
    const sample=new T.BufferGeometry()
    sample.setAttribute('position',geo.attributes.position)
    sample.setIndex(new T.BufferAttribute(indices.subarray(from,to),1))
    const result=yield* packedWindowSteps(sample,null,sliced)
    const b=result.bounds
    for(let i=from,k=0;i<to;i+=packedWindowStride,k+=6){
      for(let j=i;j<Math.min(i+packedWindowStride,to);j++){
        const slot=ids[indices[j]]%16
        if(slot)b[k+1]=Math.min(b[k+1],base[slot-1])
      }
    }
    result.coarse=groupBounds(result)
    return {from,window:result}
  }
  const both=yield* boundsFor(0,indices.length)
  const close=yield* boundsFor(0,indices.length-f)
  const distant=yield* boundsFor(n,indices.length)
  const draw={from:0,setDrawRange(start,count){geo.setDrawRange(this.from+start,count)}}
  return {station,close,both,distant,draw}
}

function* bake(index,solid,halo,scratch,connected,sliced,routeIndex){
  const {point:routePoint,heading:tougeHeading,grade:tougeGrade,banked,bank}=mountainSampler(routeIndex)
  const {tunnel:isTunnel,bridge:isBridge,lookout:isLookout,halfWidth}=tougeCourse(1,routeIndex)
  const first=index*span,end=first+span
  const width=halfWidth/5.2
  let seed=(index+1)*8087+routeIndex*17431
  const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const {coords,tones,faces}=scratch,points=[],sizes=[],tints=[]
  const emergence=[]
  let heavy
  const origin=new T.Vector3()
  // The same handful of paints covers thousands of vertices. Decode
  // each sRGB paint once per pass and apply per-vertex shading in linear light.
  const palette=scratch.palette
  let last=-1,ink
  function paint(hex){
    if(last!==hex){
      last=hex
      ink=palette.get(hex)
      if(!ink){ink=new T.Color().setHex(hex);palette.set(hex,ink)}
    }
    return ink
  }
  let cos=1,sin=0,grade=0

  function anchor(s,x=0){
    const row=(s-first)/2
    if(row>=0&&row<=span/2&&Number.isInteger(row)){
      // Rails, strips and roadside art revisit these exact authoring
      // stations. Use the same centre/frame already sampled for the bands.
      const k=row*5,side=x*width
      cos=grid[k+3];sin=grid[k+4]
      origin.set(grid[k]+side*cos,banked?grid[k+1]+side*crossfall[row]:grid[k+1],grid[k+2]+side*sin)
      grade=grades[row]
      if(Number.isNaN(grade))grade=grades[row]=tougeGrade(s)
    }else{
      routePoint(s,x*width,origin)
      const a=tougeHeading(s)
      cos=Math.cos(a)
      sin=Math.sin(a)
      grade=tougeGrade(s)
    }
  }
  function v(x,y,z,col,shade=1){
    const id=coords.length/3
    x*=width
    coords.push(origin.x+x*cos+z*sin,origin.y+y+grade*z,origin.z+x*sin-z*cos)
    const dye=paint(col)
    tones.push(dye.r*shade,dye.g*shade,dye.b*shade)
    return id
  }
  function glow(x,y,z,col,size){
    x*=width
    points.push(origin.x+x*cos+z*sin,origin.y+y+grade*z,origin.z+x*sin-z*cos)
    sizes.push(size)
    const dye=paint(col)
    tints.push(dye.r,dye.g,dye.b)
  }
  function quad(a,b,c,d){faces.push(a,b,c);faces.push(a,c,d)}
  function box(x,y,z,w,h,d,col,slant=0){
    w*=.5;h*=.5;d*=.5
    // Each X/Z corner occurs twice. Keep the original operation order
    // (including the slanted Y before the grade) and write a contiguous box.
    const start=coords.reserve(24),id=start/3,p=coords.data
    const l=(x-w)*width,r=(x+w)*width,f=z-d,b=z+d
    const xl=origin.x+l*cos,xr=origin.x+r*cos,zl=origin.z+l*sin,zr=origin.z+r*sin
    const xf=f*sin,xb=b*sin,zf=f*cos,zb=b*cos,gf=grade*f,gb=grade*b
    const yl=origin.y+(y-h-slant),yr=origin.y+(y-h+slant)
    const tl=origin.y+(y+h-slant),tr=origin.y+(y+h+slant)
    p[start]=p[start+9]=xl+xf;p[start+3]=p[start+6]=xr+xf
    p[start+12]=p[start+21]=xl+xb;p[start+15]=p[start+18]=xr+xb
    p[start+2]=p[start+11]=zl-zf;p[start+5]=p[start+8]=zr-zf
    p[start+14]=p[start+23]=zl-zb;p[start+17]=p[start+20]=zr-zb
    p[start+1]=yl+gf;p[start+4]=yr+gf;p[start+7]=tr+gf;p[start+10]=tl+gf
    p[start+13]=yl+gb;p[start+16]=yr+gb;p[start+19]=tr+gb;p[start+22]=tl+gb
    const paintStart=tones.reserve(24)
    let swatch=scratch.boxPaints.get(col)
    if(!swatch){
      const dye=paint(col)
      swatch=new Float32Array(24)
      for(let i=0;i<8;i++){
        const s=boxShades[i]
        swatch[i*3]=dye.r*s;swatch[i*3+1]=dye.g*s;swatch[i*3+2]=dye.b*s
      }
      scratch.boxPaints.set(col,swatch)
    }
    tones.data.set(swatch,paintStart)
    const offset=faces.reserve(36,id+7),dst=faces.data
    for(let i=0;i<36;i++)dst[offset+i]=id+boxFaces[i]
  }
  // Road strips, shoulders and tunnel walls repeatedly visit the same 2 m
  // stations in this section. Cache the exact centre and across-road axis.
  const grid=scratch.bandGrid,grades=scratch.bandGrades
  const crossfall=banked?(scratch.bandCrossfall??=new Float64Array(span/2+1)):null
  grades.fill(NaN)
  for(let i=0,k=0;i<=span;i+=2,k+=5){
    routePoint(first+i,0,origin)
    const a=tougeHeading(first+i)
    grid[k]=origin.x;grid[k+1]=origin.y;grid[k+2]=origin.z
    grid[k+3]=Math.cos(a);grid[k+4]=Math.sin(a)
    if(banked)crossfall[i/2]=Math.tan(bank(first+i))
  }
  // Both endpoints are on this section's 2 m grid; every station stores five values.
  // Only fixed profile+paint strips have a slot. Their next 8 m segment
  // can index the previous ending station instead of uploading it twice.
  // Stop keys also prevent sharing across a tunnel, bridge or missing span.
  const ends=scratch.bandEnds
  ends.fill(-1)
  function band(s0,s1,x0,y0,x1,y1,col,next=col,slot=-1){
    let a=slot>=0&&ends[slot*2]===s0?ends[slot*2+1]:-1
    x0*=width;x1*=width
    const dye0=paint(col),dye1=paint(next)
    for(let k=((s0-first)/2+(a<0?0:1))*5,end=(s1-first)/2*5;k<=end;k+=5){
      const x=grid[k],y=grid[k+1],z=grid[k+2],c=grid[k+3],b=grid[k+4]
      const n=coords.length/3
      const q=banked?crossfall[k/5]:0
      coords.push(x+x0*c,banked?y+y0+x0*q:y+y0,z+x0*b);tones.push(dye0.r,dye0.g,dye0.b)
      coords.push(x+x1*c,banked?y+y1+x1*q:y+y1,z+x1*b);tones.push(dye1.r,dye1.g,dye1.b)
      if(a>=0)quad(a,a+1,n+1,n)
      a=n
    }
    if(slot>=0){ends[slot*2]=s1;ends[slot*2+1]=a}
    anchor(s1)
  }
  function strip(slot,s,side,x0,y0,x1,y1,col,next=col){
    band(s,s+8,x0,y0,x1,y1,col,next,slot+(side>0?1:0))
  }
  // At a longitudinal seam a constant-height embankment has the same
  // three painted vertices on both sides. A tunnel, bridge, section
  // boundary, or changing hillside height starts a new row instead.
  const shoreEnd=[-1,-1],shoreRow=[0,0],shoreHeight=[0,0]
  function joinShoulder(s,k,h){
    // These two strips have the same position AND paint along their join.
    // Write only three vertices per station; keep both original face runs.
    const firstVertex=coords.length/3,start=(s-first)/2*5
    const x0=k*7.23*width,x1=k*13*width,x2=k*21*width
    const inner=paint(lookout?.cliff[0]??0x241d38),middle=paint(lookout?.cliff[1]??0x413654),outer=paint(lookout?.cliff[2]??0x19142f)
    const side=k>0?1:0,join=shoreEnd[side]===s&&shoreHeight[side]===h
    const row=join?shoreRow[side]:firstVertex
    for(let i=start+(join?5:0);i<=start+20;i+=5){
      const x=grid[i],y=grid[i+1],z=grid[i+2],c=grid[i+3],b=grid[i+4]
      coords.push(x+x0*c,y-.33,z+x0*b);tones.push(inner.r,inner.g,inner.b)
      coords.push(x+x1*c,y+h,z+x1*b);tones.push(middle.r,middle.g,middle.b)
      coords.push(x+x2*c,y+(h-16),z+x2*b);tones.push(outer.r,outer.g,outer.b)
    }
    const next=firstVertex+(join?0:3)
    for(let strip=0;strip<2;strip++){
      let i=row+strip
      for(let j=next+strip,end=j+12;j<end;j+=3){
        quad(i,i+1,j+1,j)
        i=j
      }
    }
    shoreEnd[side]=s+8;shoreHeight[side]=h;shoreRow[side]=next+9
    anchor(s+8)
  }
  function cone(x,y,z,r,h,col,side=6,lower=null) {
    const a=v(x,y+h,z,col,1.52)
    const profile=coneProfile(side)
    for(let i=0,k=0;i<side;i++,k+=4){
      const b=v(x+r*profile[k],y+profile[k+2],z+r*profile[k+1],col,profile[k+3])
      faces.push(a,b,i+1===side?a+1:b+1)
    }
    if(lower!==null){
      // A paired blossom cone has the same base positions and paint on
      // both halves. Share that ring without changing face order or winding.
      const cap=v(x,y+lower,z,col,1.52),ring=a+1
      for(let i=0;i<side;i++)faces.push(cap,ring+i,i+1===side?ring:ring+i+1)
    }
  }
  function wire(s,x,y,t,u,w,col,size=.034){
    const a=routePoint(s,x*width,new T.Vector3())
    const b=routePoint(t,u*width,new T.Vector3())
    const id=coords.length/3
    coords.push(a.x,a.y+y-size,a.z)
    coords.push(a.x,a.y+y+size,a.z)
    coords.push(b.x,b.y+w+size,b.z)
    coords.push(b.x,b.y+w-size,b.z)
    const dye=paint(col)
    for(let i=0;i<4;i++)tones.push(dye.r,dye.g,dye.b)
    quad(id,id+1,id+2,id+3)
  }
  // A single batched silhouette language for each ridge. All bases stay
  // outside the shoulder and overhead structures clear the driving ribbon.
  const eclipse=routeIndex===15
  const bassline=routeIndex===16
  const lookout=eclipse?eclipseStyle:bassline?basslineStyle:lookoutStyles[routeIndex]
  const accent=lookout?.accent??[0xff8a66,0xffbb4e,0x89ffab,0x7affff,0xd18aff,0xffb1d6,0xff6027,0x94efff][routeIndex]
  function ring(x,y,r,z,tint,flat=1){
    // Adjacent panels share both position and tint at their common spoke.
    // Keep the 2π endpoint separate from zero so even its rounding matches.
    const spoke=i=>{
      const a=i*Math.PI/12,c=Math.cos(a),s=Math.sin(a)
      const inner=v(x+c*r,y+s*r*flat,z,tint)
      v(x+c*(r+.18),y+s*(r+.18)*flat,z,tint)
      return inner
    }
    let previous=spoke(0)
    for(let i=1;i<=24;i++){
      const next=spoke(i)
      quad(previous,next,next+1,previous+1)
      previous=next
    }
  }
  function roadside(s,k,tall){
    const h=7+rng()*12
    // Let the two masks read cleanly on approach; move only the grove
    // at the shrine, keeping the seed and foliage budget unchanged.
    const setback=routeIndex===foxfirePass&&s+2===foxfireShrine?6.2:0
    anchor(s+2,k*(9.6+rng()*1.7+setback))
    if(routeIndex===1){
      const drift=rng()*.8-.4
      for(let j=0;j<4;j++){
        const tint=[0x672b42,0xba5245,0xf0874b,0x933956][j]
        box(k*1.7+drift*j,j*h*.24-2,0,6.6-j*.72,h*.245,7.9,tint,drift)
        cone(-k*1.6,-2,j*2-3,1.3,3+rng()*6,tint,7)
      }
      box(k*1.7+drift*3,h*.84-2+Math.abs(drift),0,5,.34,8,0xffb675)
      for(let j=0;j<3;j++)cone(-k*2,-1,j-1,.34,2+rng()*3,0x397268,6)
    }else if(routeIndex===2){
      for(let j=0;j<6;j++){
        const dx=k*(rng()*4-1),dz=j*1.25-3,height=h*(.7+rng()*.7)
        box(dx,height*.5-2,dz,.24,height+4,.26,j%2?0x187769:0x154644)
        for(let l=0;l<3;l++)box(dx,l*3+2,dz,.31,.14,.31,0x97be65)
        glow(dx-k*2,.7+rng()*6,dz,0xddff58,1.3+rng())
      }
    }else if(routeIndex===3){
      const height=10+Math.sin(s*.024)*3
      box(0,height*.5-6,0,1.72,height+12,1.72,0x7d9eca)
      for(const y of [height,height-1,.4])box(0,y,0,2.44,.42,2.44,0xd5e6ff)
      cone(0,height,0,1.85,3.8,0x1789bb,10)
      glow(0,height+4,0,accent,5)
      if(s%24===0){ring(-k*1.7,height+4,2,0,accent);glow(-k*1.7,height+4,0,0xffbcf8,6)}
    }else if(routeIndex===4){
      for(let j=0;j<4;j++){
        const x=k*(j-1),peak=h*(.5+rng())
        cone(x,-4,j-2,1.6,peak+4,j%2?0x5236a5:0xb34ace,5)
        cone(x,peak-2,j-2,.35,2.5,accent,5)
        glow(x,peak,j-2,accent,3)
      }
    }else if(routeIndex===5){
      blossom(s+1,k*8.6)
      anchor(s+3,k*15)
      const y=h+5
      cone(0,y,0,5,-8,0x573770,9)
      cone(0,y,0,5,1.4,0x6ab7a1,9)
      for(const j of [-2,0,2]){
        box(j,y+2,0,.24,5,.24,0x51263a)
        cone(j,y+3,0,2.7,3,j?0xff9cb8:0xffe6be,9)
      }
      for(let j=0;j<3;j++)box(j*.55,y-5,3,.12,10,.1,0x95ddff)
    }else if(routeIndex===6){
      box(0,h*.5-1,0,2.4,h+2,3,0x251e35)
      for(let j=0;j<4;j++)box(0,h-j*1.5,0,2.55,.29,3.14,j===0?accent:0xb64c2f)
      for(const l of [-1,1])box(l*1.6,4,0,.47,10,.55,0x822e26)
      glow(0,h+.25,0,accent,9)
      for(let j=0;j<5;j++)glow(rng()*2,h+rng()*5,j-2,0xff9d42,1.3)
    }else if(routeIndex===7){
      cedar(s+1,k*10,tall)
      anchor(s+2,k*8)
      for(let j=0;j<3;j++)cone(k*j,-1,j-1,1.8,2+rng()*4,j===1?0xbdd9ff:0x70b6db,6)
    }
  }
  function portal(s){
    if(lookout)return // New routes have their own outside-lane landmarks.
    anchor(s)
    if(routeIndex===3||routeIndex===4||routeIndex===7){
      ring(0,2,7.3,0,accent)
      ring(0,2,7.62,0,0x413453)
      if(routeIndex===4)for(const k of [-1,1])cone(k*7,-1,0,1.34,18,0x190f29,6)
    }else if(routeIndex===5){
      for(let i=-4;i<=4;i++)glow(i*1.5,8+i*i*.14,0,accent,6)
      wire(s,-7,11,s,0,7.8,0x744874)
      wire(s,0,7.8,s,7,11,0x744874)
    }else{
      const metal=routeIndex===1?0xa64634:routeIndex===2?0x245349:0x342635
      for(const k of [-1,1]){
        box(6.6*k,4,0,1,11,1.4,metal)
        box(5.96*k,6,0,.9,2,1.4,accent,k*1.1)
        glow(6*k,6,0,accent,4)
      }
      box(0,9,0,16,1.4,1.4,metal)
      box(0,8.2,0,14,.14,1.48,accent)
      if(routeIndex===6)for(let i=-5;i<=5;i++)box(i,9,0,.52,1,1.6,0xff8b38,.4)
    }
  }
  function foxfireStele(s,x,hero){
    anchor(s,x)
    const r=hero?5.8:3.2,h=hero?7.6:3.6,y=hero?4.3:1.75,depth=hero?1.48:.83
    const stone=0x20343e,trim=0x559588,eye=0xffcf78,crown=y+h*.19
    box(0,-2.35,0,r*.89,5,depth*2.28,stone)
    box(0,crown*.5,0,r*.44,crown+.2,depth*1.35,0x2d555c)
    box(0,.27,0,r*.72,.25,depth*2.04,trim)
    const n=coords.length/3,m=foxfireMask.length
    for(const k of [-1,1]){
      for(let i=0;i<m;i++){
        const [u,w]=foxfireMask[i]
        v(u*r,y+w*h,k*depth*.69,foxfirePanels[i])
      }
      const muzzle=v(0,y+h*.39,k*depth,0x244d56)
      const start=muzzle-m
      for(let i=0;i<m;i++){
        const a=start+i,b=start+(i+1)%m
        if(k>0)faces.push(muzzle,a,b)
        else faces.push(muzzle,b,a)
      }
    }
    for(let i=0;i<m;i++){
      const j=(i+1)%m
      quad(n+i,n+j,n+m+1+j,n+m+1+i)
    }
    for(const k of [-1,1])for(const side of [-1,1]){
      const z=k*(depth+.035),a=v(side*r*.082,y+h*.462,z,eye)
      v(side*r*.302,y+h*.567,z,eye)
      v(side*r*.237,y+h*.441,z,eye)
      faces.push(a,a+1,a+2)
      if(hero)glow(side*r*.216,y+h*.496,k*(depth+.14),eye,2.4)
    }
  }
  function cedar(s,x,large){
    anchor(s,x)
    const h=(large?8:4.7)+rng()*8
    box(0,.08*h-2.7,0,.32,.72*h+5.4,.3,0x211730)
    const k=rng()
    const pine=routeIndex===7?(k<.5?0xc1ebff:0x7094b7):k<.5?0x162948:k<.79?0x203865:0x432450
    const dirs=cedarProfile()
    for(let i=0,n=0;i<5;i++){
      const radius=h*(.18-i*.028),y=h*(.12+i*.146)
      const peak=v(0,y+.34*h,0,pine,1.49)
      for(let j=0;j<16;j++,n+=2){
        const r=radius*(j%2?.66:1+.16*rng())
        const id=v(r*dirs[n],y+(j%2?h*.07:0)+.07*rng()*h,r*dirs[n+1],pine,.35+rng()*.52)
        faces.push(peak,id,j===15?peak+1:id+1)
      }
    }
  }
  function blossom(s,x){
    anchor(s,x)
    const direction=Math.sign(x)
    const h=3.6+1.6*rng()
    box(0,h*.4-1.6,0,.48,h*1.35+3.2,.46,0x351b36)
    for(const k of [-1,1])box(k*.93,h*.83,0,2.1,.19,.28,0x3c1e39,k*.86)
    for(let j=0;j<7;j++){
      const tx=direction*(-2+3.8*rng()),z=4*rng()-2
      const y=h+2*rng()
      const c=[0xff70ae,0xad427c,0x72346e,0xffa5ba][Math.floor(rng()*4)]
      const r=1.1+rng()*.85
      cone(tx,y,z,r,1+rng(),c,7,-1)
      const spokes=coneProfile(7)
      for(let i=0;i<7;i++){
        const bx=tx+r*.85*spokes[4*i],bz=z+r*.83*spokes[4*i+1]
        const cy=y-.59+rng()*1.32
        const hue=i%3===1?0xff8cb8:c
        cone(bx,cy,bz,r*.49,.48,hue,5,-.51)
      }
    }
  }
  function lantern(x,y,z){
    box(x,y,z,.42,.69,.42,0xff9458)
    box(x,y+.4,z,.58,.11,.58,0x271728)
    box(x,y-.4,z,.47,.12,.48,0x501737)
    box(x,y,z,.43,.47,.43,0xffd686)
    glow(x,y,z-.24,0xff6623,3.8)
    glow(x,y,z+.24,0xff7946,3.8)
  }
  function gate(s){
    anchor(s)
    for(const side of [-1,1]){
      const x=side*5.96
      box(x,3.4,0,.62,7.3,.62,0xbb2744)
      box(x,.42,0,.83,1.34,.83,0x201836)
      box(x,6.45,0,1.14,.24,.98,0xffbd62)
      box(6.11*side,7.34,0,4.72,.38,1.22,0x301834,.26*side)
      box(6.1*side,7.04,0,4.69,.13,1.17,0xff596c,.26*side)
      box(4.54*side,4.95,0,.06,1.2,.06,0x572048)
      lantern(4.54*side,4.3,0)
    }
    box(0,5.6,0,14.4,.37,.45,0xd53556)
    box(0,6.62,0,15.2,.38,.76,0xdc2549)
    box(0,7.02,0,7.6,.38,1.27,0x2a193e)
    box(0,6.11,0,1,.95,.6,0xffb05b)
    box(0,6.11,0,.85,.82,.62,0x391834)
    for(const a of [-1,1])box(a*.13,6.13,0,.30,.076,.65,0xffce81,a*.145)
  }
  function pagoda(s,x){
    anchor(s,x)
    box(0,-4,0,8,11,8,0x252044)
    for(let i=0;i<4;i++){
      const y=i*3+1.2,w=8-i*.91
      box(0,y+1.15,0,w*.71,2.4,w*.71,0x7d2352)
      box(0,y+1.53,0,w*.72,.55,w*.72,0xffab59)
      box(0,y+2.42,0,w+1,.32,w+1,0xca4168)
      for(const k of [-1,1])box(k*(w*.5-.3),y+2.52,0,1.92,.17,w+1.1,0xff9a62,k*.27)
      cone(0,y+2.57,0,w*.87,1.95,0x372355,4)
      glow(0,y+1.5,-w*.37,0xf3224b,8)
    }
    for(const side of [-1,1])for(let i=0;i<3;i++){
      const h=3.58+i*3,w=side*(4.4-i*.45)
      box(w,h-.32,-4,.05,.79,.05,0xffc478)
      lantern(w,h-.91,-4)
    }
    box(0,15.5,0,.14,4.2,.14,0xffc478)
    glow(0,17.6,0,0xffca8b,4)
  }
  function chevron(s){
    const turn=tougeHeading(s+8)-tougeHeading(s-8)
    const side=turn>0?-1:1
    if(Math.abs(turn)<.23)return
    anchor(s)
    box(5.69*side,1.2,0,.11,2.24,.19,0x181632)
    box(5.69*side,1.87,0,1.08,1.34,.16,0x171632)
    for(const k of [-1,1]){
      box(5.69*side,1.87+.22*k,-.1,.53,.2,.08,0xffb355,side*.206*k)
      box(5.69*side,1.87+.22*k,.1,.53,.2,.08,0xffb355,-side*.206*k)
    }
  }
  // A low-cost deck keeps the road connected across the ravine, including
  // parts outside the dynamic ribbon or behind the driver in a hairpin.
  if(!eclipse){
  band(first,end,-5.27,-.19,5.27,-.19,bassline?0x1e1239:0x211c39,bassline?0x26164b:0x333059)
  for(const k of [-1,1])band(first,end,5.15*k,-.18,5.27*k,-.18,bassline?0x9656d9:k===1?0x4a9cbc:0xc35065)
  for(let s=first;!lookout?.standaloneShoulders&&s<end;s+=8){
    if(connected&&s<48)continue
    if(sliced)yield
    const tube=isTunnel(s)
    if(tube){
      for(const k of [-1,1]){
        const rail=lookout?.theme==='kestrel'?0xd98051:k===1?0x64f7ff:0xff388c
        const base=lookout?.bridge[1]??0x13142c,face=lookout?.bridge[0]??0x3c3458
        strip(stripSlot.wall,s,k,5.74*k,-.4,5.74*k,3.5,base,face)
        strip(stripSlot.lining,s,k,5.74*k,3.5,3.51*k,5.86,lookout?face:0x28213e,lookout?base:0x171533)
        strip(stripSlot.marker,s,k,5.7*k,1.21,5.7*k,1.33,rail)
        strip(stripSlot.tubeLamp,s,k,4.51*k,4.75,4.39*k,4.89,lookout?.accent??0xaca6ff)
        anchor(s)
        box(k*5.63,1.73,0,.22,3.6,.34,lookout?base:0x282046)
        const lamp=lookout?.bridge[2]??0xffd6a5
        box(k*2.7,5.76,1,.26,.1,3.7,lamp)
        if(lookout?.theme!=='kestrel'||s%24===0)glow(k*2.7,5.45,0,lookout?lamp:0xffaa6b,lookout?2.65:4.2)
      }
      strip(stripSlot.roof,s,0,-3.51,5.86,3.51,5.86,0x111028)
      // A new authored entrance may fall between two eight-metre bake
      // stations; compare the sampled spans, not the preceding metre.
      const enters=!isTunnel(s-8)
      if(enters||!isTunnel(s+8)){
        const portal=enters?s:s+8
        if(lookout){
          const [face,shadow,marker]=lookout.bridge
          anchor(portal)
          for(const k of [-1,1]){
            box(k*6.86,2.1,0,1.25,8.0,1.84,face,k*.28)
            box(k*9.30,1.58,0,3.73,5.25,2.34,shadow,k*.31)
            box(k*6.18,3.2,0,.19,5.8,1.55,marker)
          }
          box(0,6.17,0,13.6,.5,2.24,face)
          box(0,5.93,0,11.8,.12,2.28,marker)
          if(lookout.theme==='vesper')box(0,6.95,0,5.76,1.0,1.68,shadow)
          continue
        }
        anchor(portal+(s===portal?12:-12))
        for(const k of [-1,1]){
          cone(k*19,-3.6,0,14,24,0x312c4a,10)
          cone(k*11,7.13,0,19,10.8,0x211f3e,9)
          anchor(portal)
          box(k*6.23,3.8,0,.21,7.8,1.21,0x983957)
          for(let t=0;t<11;t++)box(k*(7.04+.39*t),3.12,0,.19,7.41,.94,0x433456)
          anchor(portal+(s===portal?12:-12))
        }
        anchor(isTunnel(s-1)?s+8:s)
        for(const k of [-1,1])box(k*9.72,2.04,0,8.2,9.3,.8,0x302343)
        box(0,7.5,0,27.5,3.4,.8,0x2b254c)
        box(0,5.86,0,11.8,.14,.95,0x86eaff)
        for(const k of [-1,1])box(k*5.56,2.78,0,.12,5.7,.98,0xff5091)
      }
      continue
    }
    if(isBridge(s)){
      if(lookout){
        const {theme,bridge:[deck,shadow,signal]}=lookout
        for(const k of [-1,1]){
          strip(stripSlot.bridge,s,k,k*5.62,-1.7,k*5.62,.02,shadow,deck)
          anchor(s)
          box(k*5.90,theme==='salt'?1.02:1.55,4,.13,.16,8.22,deck)
          box(k*5.9,.45,0,.21,1.9,.24,shadow)
          if(theme==='salt'){
            if(s%24===0){
              box(k*5.3,-9.6,0,2.13,18,3.35,deck)
              box(k*5.36,-1.04,0,3.4,.74,2.68,shadow)
              box(k*6.12,1.2,0,.34,.19,.57,signal)
            }
          }else if(theme==='kestrel'){
            if(s%24===0){
              box(k*6.43,4.9,0,.83,15.2,1.48,deck)
              box(k*6.42,-9.14,0,1.91,17.1,1.97,shadow)
              wire(s,k*6.55,8.2,s+8,k*6.55,5.25,signal,.074)
              wire(s+8,k*6.55,5.25,s+16,k*6.55,5.25,signal,.074)
              wire(s+16,k*6.55,5.25,s+24,k*6.55,8.2,signal,.074)
            }
          }else if(s%16===0){
            box(k*6.38,4.2,0,.54,9.3,.57,deck)
            box(k*6.38,-5.7,0,2.06,9.3,1.5,shadow)
            box(k*6.46,8.67,0,1.08,.24,.68,signal)
            if(k===-1)box(0,8.8,0,13.02,.37,.45,deck)
            glow(k*6.52,8.62,0,signal,2.52)
          }
        }
        continue
      }
      for(const k of [-1,1]){
        strip(stripSlot.bridge,s,k,k*5.52,-2.36,k*5.52,.04,0x1b153a,0x953454)
        anchor(s)
        box(k*5.87,1.72,0,.24,4.3,.25,0xe03155)
        box(k*5.92,1.26,4,.09,.13,8.4,0xf36174)
        box(k*5.92,1.66,4,.07,.07,8.4,0xff9673)
        lantern(k*5.87,3.39,0)
        if(s%32===0){
          box(k*6.28,5,0,.94,16,1.23,0xcb2853)
          box(k*6.28,-8,0,1.84,20,1.84,0x3d294c)
          box(0,11.6,0,13,.83,1,0xa93358)
          box(0,11.16,0,13,.12,1,0x85e6ff)
          if(isBridge(s+32)){
            const cable=m=>6.93+5*((m-16)/16)**2
            for(let off=0;off<32;off+=4){
              wire(s+off,k*6.27,cable(off),s+off+4,k*6.27,cable(off+4),0xff8b71,.075)
              anchor(s+off,k*6.27)
              box(0,cable(off)*.5,0,.063,cable(off),.063,0xd9475b)
              glow(0,cable(off),0,0xff8159,1.16)
            }
          }
        }
      }
      continue
    }
    for(const k of [-1,1]){
      const shoulder=k===1&&(!isLookout(s)||s<120)
      const tall=shoulder&&!lookout&&!isLookout(s)&&!isTunnel(s+16)
      const h=lookout?.bank??(tall?7+Math.sin(s*.022)*3:-3)
      strip(stripSlot.shoulder,s,k,k*5.22,-.12,k*7.23,-.33,lookout?.shelf[0]??(routeIndex===7?0xc6e8ff:0x2a1c39),lookout?.shelf[1]??(routeIndex===7?0x9cadcf:0x202442))
      joinShoulder(s,k,h)
      if(tall){
        anchor(s+4,k*13.4)
        cone(0,-2.5,0,5.7,9+rng()*6,0x352943,8)
        cone(0,-2.1,0,4.7,7+rng()*4,0x4c3655,7)
      }
      if(!lookout&&(!isLookout(s)||k>0)){
        anchor(s+4,k*7.9)
        for(let j=0;j<5;j++){
          const r=.82+rng()*.85
          cone(k*.9,-.95,1.7*j-3.7,r,2.24+rng(),j%2?0x232e48:0x342c51,7)
        }
      }
      anchor(s)
      if((!routeIndex||routeIndex===6)&&s%32===0 && k>0 && !isTunnel(s+32)&&!isBridge(s+32)){
        box(6.78,4.5,0,.17,10.5,.18,0x20182f)
        for(const t of [8.52,9.25]){
          box(6.78,t,0,1.57,.14,.12,0x24162e)
          for(const d of [6.28,7.28])for(let off=0;off<32;off+=8){
            const sag=v=>t-.99+.99*((v-16)/16)**2
            wire(s+off,d,sag(off),s+off+8,d,sag(off+8),0x241631,.018)
          }
        }
      }
      if(lookout){
        if(s%(lookout.theme==='vesper'?24:32)===0&&(k===-1||s%64===0)){
          const h=lookout.theme==='salt'?1.02:lookout.theme==='kestrel'?1.55:2.6
          box(k*5.89,h*.47,0,.13,h,.15,lookout.bridge[1])
          box(k*5.87,h,0,.28,.16,.28,lookout.bridge[2])
          if(lookout.theme==='vesper')glow(k*5.88,h+.05,0,accent,.95)
        }
        continue
      }
      if(s%16===0 && (k===-1||s%32===0)){
        box(k*5.89,1.72,0,.11,3.92,.14,0x2c2240)
        box(k*5.89,3.5,0,.82,.09,.12,0xff805d)
        if(!routeIndex)lantern(k*5.65,2.91,0)
        else{box(k*5.65,2.91,0,.22,.93,.22,accent);glow(k*5.65,2.91,0,accent,4)}
      }
      if(routeIndex){
        if(!isLookout(s)||s%24===0||k===1)roadside(s,k,tall)
        if(k===1&&s%128===0&&s>60)portal(s)
        continue
      }
      if(!isLookout(s)||s%32===0||k===1){
        if((s+16*(k+1))%56===0 || s<72&&s%24===0)blossom(s+1,k*8.6)
        else cedar(s+1.2*rng(),k*(8.9+1.4*rng()),tall)
      }
      if(tall)cedar(s+4,k*(12.5+2*rng()),true)
    }
    chevron(s)
  }
  for(const s of [28,174,866,1392,2028,2336])if((!connected||s>=48)&&s>=first&&s<end)(routeIndex?portal:gate)(s)
  for(const s of [77,562,1364,2278])if(!routeIndex&&s>=first&&s<end)pagoda(s,s===77||s===1364?-18:18)

  // A low valley of warm windows visible from the exposed shoulders.
  for(let s=first;!lookout&&s<end;s+=13){
    if(isTunnel(s))continue
    if(sliced)yield
    for(let j=0;j<4;j++){
      const k=j===3?1:-1
      const x=k*(31+rng()*48)
      const tower=j===2&&rng()<.28
      const floor=tower?-6-rng()*6:-13-rng()*17
      anchor(s+rng()*9,x)
      const y=Math.min(floor,scratch.clearRoof(origin))
      box(0,y-7,0,4+rng()*4,14,5,0x241b44)
      if(tower){
        const tint=[0xff629a,0xffba57,0x86fff9,0x9dbcff][routeIndex%4]
        box(0,y+.6,0,3.8,1.2,3.8,0x46305e)
        box(0,y+1.23,0,4,.09,4,tint)
        glow(0,y+1.4,0,tint,3)
      }
      for(let m=-1;m<=1;m++)glow(m*1.5,y-.53,-2.62,rng()<.47?0xffb252:0x82cfff,1.8)
    }
  }

  if(connected&&!index){
    // Summit balcony. The lights fall away into the valley below the
    // turning circle, with a different distant skyline on every pass.
    anchor(0)
    for(let i=0;!lookout&&i<42;i++){
      if(sliced&&!(i%7))yield
      const side=i%2===0?1:-1
      const x=side*(5+rng()*86),z=-78-rng()*70
      const w=2+rng()*4.6,h=20+30*rng()
      const top=(i%8===0?8:0)+h-38
      box(x,top-29,z,w,58,w*1.12,0x211833)
      box(x,top,z,w*.92,.17,w*1.14,accent)
      if(i%3===0){
        box(x,top+2.6,z,w*.55,5.1,w*.68,0x312f50)
        box(x,top+7.3,z,.12,6.11,.12,0x745a7d)
        glow(x,top+10.41,z,accent,4.7)
      }
      for(let j=0;j<4;j++){
        const dx=(rng()-.5)*w*.77
        glow(x+dx,top-rng()*19,z+w*.59,j%2===0?0xffaa64:accent,2.2)
      }
    }
    for(const k of [-1,1]){
      anchor(0)
      const x=k*19.15
      for(let j=0;j<7;j++){
        const z=5-j*7
        box(x,3.8,z,.41,8,.56,0x311f36)
        box(x,7.88,z,2.7,.32,.49,0x825079)
        box(x,7.78,z,2.3,.14,.53,accent)
        box(x,8.51,z,.73,1.14,.72,0x20172e)
        lantern(x-k*.83,6.9,z)
      }
      box(x,8.43,-16,1.02,.52,45.1,0x312342)
      box(x-k*.7,8.12,-16,.09,.13,45.1,accent)
      const off=k>0?1:-1
      if(routeIndex===7||routeIndex===0)blossom(-19,x+off*4)
      else if(routeIndex!==3)cedar(-17,x+off*4.8,true)
    }
  }

  if(routeIndex===foxfirePass)for(const [s,x,hero] of foxfireSteles)
    if(s>=first&&s<end)foxfireStele(s,x,hero)

  }

  let scenery,musicTags
  if(lookout){
    if(sliced)yield
    const at=faces.length
    const tri=(a,b,c)=>faces.push(a,b,c)
    // A forest stand or orbital dock is not a single preparation step:
    // let the hidden-stream time budget interrupt hand-authored scenery too.
    // Count work, not time; synchronous misses keep exactly the same order.
    let boundary=at+1536
    const pause=sliced?()=>{if(faces.length<boundary)return false;boundary=faces.length+1536;return true}:null
    // The paint primitives already share this exact frame. Report its
    // centre and slope to a landmark without re-sampling the mountain.
    const centre=(station,out)=>{
      anchor(station)
      if(out){out.x=origin.x;out.y=origin.y;out.z=origin.z}
      return grade
    }
    const tagged=(slot,lod,stamp)=>{
      const base=slot?origin.y+eclipseEmergence[slot-1].foot:0
      const v0=coords.length/3,i0=faces.length,p0=points.length/3
      stamp()
      const range={slot,lod,base,v0,i0,p0,v1:coords.length/3,i1:faces.length,p1:points.length/3}
      emergence.push(range)
      return range
    }
    const emerge=(slot,stamp)=>tagged(slot,0,stamp)
    const landmark=(slot,which,station,stamp)=>{
      // By authoring contract only one large building can occupy a tile.
      // Keep the near & far indices contiguous, sharing the same static deck.
      if(heavy)throw Error('Two major Eclipse landmarks in one tile')
      const near=tagged(slot,which*2+1,()=>stamp('close',true))
      const far=tagged(slot,which*2+2,()=>stamp('far',false))
      heavy={station,near,far}
    }
    if(eclipse)yield* paintEclipseSteps(first,end,width,{anchor:centre,v,tri,glow,emerge,landmark},pause)
    else if(bassline){
      // A one-byte immutable semantic lane per scenery vertex. No additional
      // objects, draws, streamed updates or music metadata for old routes.
      musicTags=[]
      const tag=(i,code)=>{musicTags[i]=code}
      const signal=(bin,weight,paint)=>{
        const from=coords.length/3,code=bin+16*weight
        paint()
        for(let i=from,end=coords.length/3;i<end;i++)musicTags[i]=code
      }
      yield* paintBasslineSteps(first,end,width,{anchor:centre,v,tri,band,glow,tag,signal},pause)
    }
    else yield* paintLookoutSteps(lookout,first,end,width,{anchor:centre,band,box,v,tri,glow,isTunnel},pause)
    if(faces.length>at)scenery={start:at,count:faces.length-at}
  }
  if(sliced)yield
  const part=new PassGroup()
  const geo=new T.BufferGeometry()
  if(scenery)geo.userData.lookouts=scenery
  geo.setAttribute('position',coords.finish(3))
  geo.setAttribute('color',tones.finish(3))
  if(musicTags){
    const slots=new Uint8Array(geo.attributes.position.count)
    for(let i=0;i<musicTags.length;i++)slots[i]=musicTags[i]??0
    geo.setAttribute('bassSignal',new T.BufferAttribute(slots,1))
  }
  geo.setIndex(faces.finish(1))
  if(sliced)yield
  const window=part.userData.window=yield* packedWindowSteps(geo,null,sliced)
  if(eclipse){
    revealBounds(geo,emergence,window.bounds)
    if(emergence.length)window.coarse=groupBounds(window)
    if(heavy){
      part.userData.lod=yield* lodWindows(geo,heavy,sliced)
      part.userData.window=part.userData.lod.both.window
    }
  }
  const body=new T.Mesh(geo,solid)
  body.matrixAutoUpdate=false
  part.add(body)
  if(sliced)yield
  const lamps=new T.BufferGeometry()
  lamps.setAttribute('position',new T.Float32BufferAttribute(points,3))
  lamps.setAttribute('extent',new T.Float32BufferAttribute(sizes,1))
  lamps.setAttribute('tint',new T.Float32BufferAttribute(tints,3))
  lamps.computeBoundingSphere()
  lamps.userData.haloBounds=haloBounds(lamps.attributes.position)
  if(eclipse)revealBounds(lamps,emergence,lamps.userData.haloBounds,true)
  const glowCloud=new T.Points(lamps,halo)
  glowCloud.matrixAutoUpdate=false
  glowCloud.renderOrder=2
  part.add(glowCloud)
  return part
}

export function makeTouge(scene,u,extension=null,initial=passIndex,mobileResidency=false){
  // Connected ridges include extra deck windows. Keep the existing
  // standalone path where the complete frame showed no repeatable win.
  const cull=extension?drawPassWindow:drawWindow
  const valley=new PassGroup(),skyRoot=new T.Group()
  const reflectionFrame={key:valley,route:initial,yaw:0,matrix:valley.matrix,sources:[]}
  scene.add(valley,skyRoot)
  const sky=passSky(skyRoot,u),far=extension?null:makeFarPass(scene,u)
  let orbital=extension?null:makeOrbitalDistance(scene,u.valleyRange)
  const meterLayer=makeBasslineMeters(scene,u),kinetic=makeBasslineKinetic(scene,u),soundfield=makeBasslineSoundfield(scene,u)
  const chunks=Array(count)
  const stream=u.passStream??={resident:0,built:0,retired:0,reopened:0}
  const solid=radialFade(new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}),u.valleyRange)
  const near=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true})
  const halo=new T.ShaderMaterial({uniforms:u,transparent:true,blending:T.AdditiveBlending,
    depthWrite:false,vertexShader:vertex,fragmentShader:fragment})
  let emergenceMaterials,bassMaterials,shadowNear,shadowSolid,headNear,headSolid,headShadowNear,headShadowSolid,headBass
  function releaseBassMaterials(){
    bassMaterials?.solid.dispose();bassMaterials=null
    headBass?.dispose();headBass=null
  }
  function basslineMaterials(){
    const body=radialFade(new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}),u.valleyRange)
    const previous=body.onBeforeCompile,key=body.customProgramCacheKey()+'-bassline-v5-ceramic-metal-architecture'
    const quiet={value:new Float32Array(16)},silent={value:0},still={value:new T.Vector3()}
    body.customProgramCacheKey=()=>key
    body.onBeforeCompile=function(shader,renderer){
      previous.call(this,shader,renderer)
      Object.assign(shader.uniforms,{
        musicBands:u.musicBands??quiet,musicPulse:u.musicPulse??silent,
        musicBass:u.musicBass??silent,musicLevel:u.musicLevel??silent,
        musicEnergy:u.musicEnergy??still,musicPhase:u.musicPhase??still,musicAccent:u.musicAccent??still
      })
      shader.vertexShader=`
        attribute float bassSignal;
        uniform float musicBands[16],musicBass,musicLevel,musicPulse;
        uniform vec3 musicEnergy,musicPhase,musicAccent;
        varying float bassGlow,bassSweep,bassHue,bassStroke,bassMaterial;
        varying vec3 bassPosition;
        float boundedMusic(float x){return x>=0.&&x<=1.?x:0.;}
      `+shader.vertexShader.replace('#include <color_vertex>',`#include <color_vertex>
        float energy=floor(bassSignal*.0625)/15.;
        bassMaterial=energy;bassPosition=position;
        float bin=mod(bassSignal,16.);
        float frequency=boundedMusic(musicBands[int(bin+.5)]);
        float low=max(boundedMusic(musicBass),.25*(boundedMusic(musicBands[0])+boundedMusic(musicBands[1])+boundedMusic(musicBands[2])+boundedMusic(musicBands[3])));
        float pulse=boundedMusic(musicPulse),level=boundedMusic(musicLevel);
        // Fixed world coordinates, so a parked observer sees the same
        // continuous choreographed light travelling up a facade and along
        // its physical seams. Each spatial wavelength follows one measured
        // band's phase; if the meter is inactive there is no moving light.
        vec3 E=clamp(musicEnergy,0.,1.);
        vec3 P=6.2831853*musicPhase;
        float vertical=sin(position.y*.36+position.z*.025-P.y+bin*.16);
        float traverse=cos(position.x*.13+position.z*.082-P.x+bin*.24);
        float glint=sin(position.y*1.17-position.z*.138+P.z+bin*.61);
        float wave=.48+.52*traverse;
        float scan=smoothstep(.22,.91,vertical);
        float measured=bin<4.?musicAccent.x:bin<10.?musicAccent.y:musicAccent.z;
        // The entire expressway carries a travelling acoustic shockwave.
        // Real novelty opens the seams in a narrow moving front; it cannot
        // brighten inert walls indefinitely on compressed sustained music.
        float front=pow(.5+.5*cos(position.z*.072-position.y*.16-P.x-bin*.27),5.);
        bassStroke=energy*clamp(measured,0.,1.)*(.25+.75*front);
        float fine=smoothstep(.72,.97,glint);
        bassGlow=energy*clamp(.49*frequency+.22*low+.17*pulse+.10*level+.26*E.x*wave,0.,1.);
        bassSweep=energy*clamp(.60*E.y*scan+.28*E.z*fine+.10*pulse*wave,0.,1.);
        bassHue=clamp(.48+.30*vertical+.19*traverse,0.,1.);
      `)
      shader.fragmentShader='varying float bassGlow,bassSweep,bassHue,bassStroke,bassMaterial; varying vec3 bassPosition;\n'+shader.fragmentShader
        .replace('.72*hwRange,hwRange','.94*hwRange,.995*hwRange')
        .replace('#include <color_fragment>',`#include <color_fragment>
          // Real fascia, glazing, speaker cones, light pipes and trim.
          // Preserve their dark night-time design in silence; add energy
          // only to tagged physical surfaces instead of flashing the view.
          // Retain the Blender-authored pigments but reveal the actual
          // bevels, relief and recesses with a directional ceramic/metal
          // response. No extra light, normal texture or render pass.
          if(bassMaterial>.18){
            vec3 raw=cross(dFdx(bassPosition),dFdy(bassPosition));
            vec3 normal=raw/max(length(raw),.0001);
            vec3 rawView=cross(dFdx(hwEye),dFdy(hwEye));
            vec3 nv=rawView/max(length(rawView),.0001);
            float light=abs(dot(normal,normalize(vec3(.48,.79,-.38))));
            float side=abs(dot(normal,normalize(vec3(-.84,.22,.49))));
            float facing=clamp(abs(dot(nv,normalize(-hwEye))),0.,1.);
            float fresnel=(1.-facing)*(1.-facing)*(1.-facing);
            float gloss=smoothstep(.35,.91,bassMaterial);
            vec3 reflection=mix(vec3(.055,.075,.19),vec3(.24,.065,.028),side);
            diffuseColor.rgb=diffuseColor.rgb*(.82+.31*light+.10*side)
              +reflection*fresnel*(.20+.50*gloss)+reflection*gloss*light*.09;
          }
          float e=clamp(bassGlow,0.,1.);
          vec3 spectral=mix(vec3(.08,.78,1.),vec3(1.,.06,.53),bassHue);
          diffuseColor.rgb=diffuseColor.rgb*(1.+1.45*e)+e*vec3(.14,.028,.24)
            +spectral*bassSweep*(.11+.30*e)+mix(spectral,vec3(.90,.72,.54),.28)*bassStroke*.72;
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.020,.008,.057),.47*smoothstep(.70*hwRange,.98*hwRange,length(hwEye)));
        `)
    }
    return {solid:body,near:body,halo}
  }
  const materialsFor=route=>route===15?(emergenceMaterials??=eclipseMaterials(u)):route===16?(bassMaterials??=basslineMaterials()):{solid,near,halo}
  let active=initial,sampler=mountainSampler(initial)
  const lap=sampler.point(tougeLength,0,new T.Vector3())
  const p=new T.Vector3(),eye=new T.Vector3(),delta=new T.Vector3()
  const centres=chunks.fill(null).map((_,i)=>sampler.point((i+.5)*span,0,new T.Vector3()))
  const retryDistance=extension&&!mobileResidency?null:new Float64Array(count),gate=new T.Vector3()
  const up=new T.Vector3(0,1,0)
  const frustum=new T.Frustum(),pv=new T.Matrix4(),guard=new T.Sphere()
  let period=lap.lengthSq()
  function measureRetryWindow(){
    if(!retryDistance)return
    sampler.point(0,0,gate)
    for(let i=0;i<count;i++){
      delta.subVectors(centres[i],gate)
      // Connected valleys are not periodic: both real City portals are
      // pinned for a quick return or Retry, in either travel direction.
      retryDistance[i]=extension?Math.min(delta.lengthSq(),delta.sub(lap).lengthSq()):
        delta.addScaledVector(lap,-Math.round(delta.dot(lap)/period)).lengthSq()
    }
  }
  measureRetryWindow()
  // Three's menu compile visits hidden meshes. Link the three mountain
  // materials alongside the sky without generating a single road section.
  let scratch,preview,pending
  if(extension){
    const blank=new T.BufferGeometry()
    blank.setAttribute('color',new T.BufferAttribute(new Float32Array(0),3))
    preview=new T.Group()
    preview.visible=false
    preview.add(new T.Mesh(blank,solid),new T.Mesh(blank,near),new T.Points(blank,halo))
    scene.add(preview)
  }
  // Each suspended section owns the route its caller requested, including
  // the roof-sample grid, art and any connected street deck.
  function* shape(index,sliced,routeIndex){
    const {point}=mountainSampler(routeIndex)
    if(preview){scene.remove(preview);preview=null}
    const key=routeIndex*count+index
    // Only the summit section has different standalone scenery: the City
    // entry omits 48 m and adds its balcony. The other nineteen sections
    // may borrow an existing City bake without retaining any standalone
    // source. GPU handles, ranges and visibility stay local to each view.
    const {solid,halo}=materialsFor(routeIndex)
    const source=routeIndex!==15&&(extension||index!==0)&&findScenery(key)
    let chunk
    if(source)chunk=copyScenery(source,solid,halo)
    else{
      if(!scratch){
        let clearRoof
        // The authored lookouts replace valley houses entirely.
        // Only their procedural neighbours need the road-under-roof grid.
        if(routeIndex!==15&&routeIndex!==16&&!lookoutStyles[routeIndex]){
          const samples=new Float32Array((tougeLength/8+1)*3),position=new T.Vector3()
          for(let d=0;d<=tougeLength;d+=8){
            if(sliced&&!(d%384))yield
            point(d,0,position).toArray(samples,d*3/8)
          }
          clearRoof=roofClearance(samples)
        }
        // Authored standalone sections omit the dense City summit balcony.
        // This is a starting capacity, never a cap: denser future art grows
        // in the writer as usual. Keep capacities divisible by three.
        const lanes=!extension&&(routeIndex===15||routeIndex===16||lookoutStyles[routeIndex])?18432:24576
        scratch={bandEnds:new Int32Array(26),bandGrid:new Float64Array((span/2+1)*5),bandGrades:new Float64Array(span/2+1),palette:new Map(),boxPaints:new Map(),coords:new Triples(Float32Array,lanes),tones:new Triples(Float32Array,lanes),faces:new Triples(Uint16Array,lanes),clearRoof}
      }
      chunk=yield* bake(index,solid,halo,scratch,!!extension,sliced,routeIndex)
      if(extension&&routeIndex!==15)rememberScenery(key,chunk)
    }
    if(extension){
      const start=index*span,end=start+span
      chunk.add(sliced&&extension.sectionSteps?(yield* extension.sectionSteps(start,end,true,routeIndex)):extension.section(start,end,routeIndex))
    }
    return chunk
  }
  function complete(index,chunk){
    chunks[index]=chunk
    chunk.children[1].onBeforeRender=()=>{
      if(u.rideStats){
        const {geometry:g}=chunk.children[1]
        u.rideStats.lights+=Math.min(g.attributes.position.count-g.drawRange.start,g.drawRange.count)
      }
    }
    chunk.visible=false
    valley.add(chunk)
    // All geometry already owns its packed bytes. A complete valley cannot
    // bake again until trim() removes a section, so retire the private writer
    // and roof/palette caches instead of keeping them for the whole ride.
    if(valley.children.length===count)scratch=null
    stream.resident++
    stream.built++
    return chunk
  }
  function timeBuild(trace,then,sliced=false){
    if(!trace)return
    const cost=performance.now()-then
    trace.buildMs+=cost
    trace.peakBuild=Math.max(trace.peakBuild,cost)
    trace.timing?.downhillBuild(cost,sliced)
  }
  function discard(){
    if(!pending)return
    pending=null
    if(scratch)scratch.coords.length=scratch.tones.length=scratch.faces.length=0
    extension?.cancelSection?.()
  }
  function build(index){
    const trace=u.rideStats,then=trace?performance.now():0
    let built
    if(pending?.index===index){
      // A quick Summit tap can request the very section being sliced in
      // the chooser. Finish its remaining work now, without replaying the
      // completed terrain or trampling the shared deck writer.
      const steps=pending.steps
      pending=null
      let step
      do{step=steps.next()}while(!step.done)
      built=step.value
    }else{
      discard()
      built=shape(index,false,active).next().value
    }
    const chunk=complete(index,built)
    timeBuild(trace,then)
    return chunk
  }
  function stepSection(){
    const trace=u.rideStats,then=trace?performance.now():0
    const step=pending.steps.next()
    if(step.done){
      complete(pending.index,step.value)
      pending=null
    }
    timeBuild(trace,then,true)
    return step.done?step.value:false
  }
  function warmHidden(index){
    if(extension&&!extension.sectionSteps){build(index);return}
    // This section failed the distance or frustum guard. A rolling City
    // view can keep preparing it, but should not bake its whole deck in
    // one draw. Keep the existing single generator and writer so an actual
    // visible miss can still finish the same section without a replay.
    pending??={index,steps:shape(index,true,active)}
    const deadline=performance.now()+1
    for(let n=0;n<4;n++){
      if(n&&performance.now()>=deadline)break
      if(stepSection())break
    }
  }
  const staticReceiverRoute=next=>Number.isInteger(next)&&next!==15&&next!==16
  function release(next){
    reflectionFrame.sources.length=0
    // Static routes use the same headlight/shadow programs and this
    // view's same live uniforms. Swapping geometry must not force a new
    // GPU link. Parking, complete trimming and terminal release retire them.
    if(!staticReceiverRoute(next))releaseShadowMaterials()
    discard()
    far?.release(next)
    orbital?.release()
    meterLayer.release();kinetic.release();soundfield.release()
    releaseBassMaterials();emergenceMaterials?.releaseHead()
    valley.traverse(node=>node.geometry?.dispose())
    stream.resident-=valley.children.length
    valley.clear()
    sky.release()
    scratch=null
    chunks.fill(null)
  }
  const origin={position:new T.Vector3()}
  function sync(index){
    if(active===index)return
    release(index)
    active=index
    sampler=mountainSampler(index)
    sampler.point(tougeLength,0,lap)
    period=lap.lengthSq()
    centres.forEach((v,i)=>sampler.point((i+.5)*span,0,v))
    measureRetryWindow()
  }
  function update(camera,course,s,anchor=null,viewProjection=null,behind=false){
    sync(course.index??passIndex)
    const station=course.station(s),theta=anchor?.turn??course.heading(s)
    const materials=active===15||active===16?materialsFor(active):null
    if(anchor){
      const p=valley.position
      if(valley.rotation.y!==theta||p.x!==anchor.x||p.y!==anchor.y||p.z!==anchor.z){
        valley.rotation.y=theta
        p.copy(anchor)
        valley.updateMatrix()
      }
      eye.copy(camera.position).sub(valley.position).applyAxisAngle(up,-theta)
      skyRoot.position.copy(camera.position)
    }else{
      valley.rotation.y=theta
      sampler.point(station,0,p)
      valley.position.copy(p).multiplyScalar(-1).applyQuaternion(valley.quaternion)
      eye.copy(camera.position).applyAxisAngle(up,-theta).add(p)
      valley.updateMatrix()
    }
    materials?.update?.(station,eye,lap)
    // Test the same section bounds on both mountain modes. Move the
    // frustum into the valley frame once, including a reversed lap.
    if(active===14){
      orbital??=makeOrbitalDistance(scene,u.valleyRange,false)
      orbital.update(sampler,course,station,behind,valley.matrix,eye,lap)
    }
    else far?.update(active,sampler,valley.matrix,eye,lap)
    if(active===16){
      meterLayer.update(sampler,course.halfWidth,valley.matrix,eye,lap)
      kinetic.update(sampler,course.halfWidth,valley.matrix,eye,lap)
      soundfield.update(sampler,valley.matrix,eye,lap)
    }
    if(!anchor)camera.updateMatrixWorld()
    if(anchor&&viewProjection)pv.multiplyMatrices(viewProjection,valley.matrix)
    else pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(valley.matrix)
    frustum.setFromProjectionMatrix(pv)
    const range=u.valleyRange.value
    const lightRange=range*haloReach+.25
    // A bend can bring several different sections into the same view.
    // Find their nearest translated lap in world space, in both directions.
    // The guard covers half a section plus the outermost valley windows.
    let warm=-1,best=(range+250)**2,missing=false
    // Mobile rides can finish with the entire valley still on the GPU,
    // including the separately owned City deck. Keep the CPU sections and
    // exact art: a reverse view or seek never rebuilds them. Preserve the
    // 620 m portal reserve and the wider-than-visible distance guard.
    const retireFar=mobileResidency||!extension&&u.detail?.value===0
    let retire=-1,cold=(range+300)**2
    for(let k=0;k<count;k++){
      delta.subVectors(eye,centres[k])
      const cycle=anchor?0:Math.round(delta.dot(lap)/period)
      const d2=delta.addScaledVector(lap,-cycle).lengthSq()
      let chunk=chunks[k]
      if(d2>(range+(active===15?186:154))**2){
        if(chunk){
          chunk.visible=false
          if(retireFar&&chunk.userData.submitted&&d2>cold&&retryDistance[k]>620**2){
            retire=k
            cold=d2
          }
        }else if(d2<best){warm=k;best=d2}
        continue
      }
      if(!chunk){
        // Keep unseen sections behind the camera off the critical path.
        // Cover both shoulders, valley houses and the longer end caps.
        guard.center.copy(centres[k]).addScaledVector(lap,cycle)
        guard.radius=anchor&&!k?264:anchor&&k===count-1?202:active===15?214:184
        if(!frustum.intersectsSphere(guard)){
          if(d2<best){warm=k;best=d2}
          continue
        }
        chunk=build(k)
        missing=true
      }
      chunk.place(lap,cycle)
      const sphere=chunk.children[0].geometry.boundingSphere
      delta.subVectors(eye,chunk.position)
      chunk.visible=delta.distanceToSquared(sphere.center)<(range+sphere.radius+4)**2
      if(chunk.visible){
        const body=chunk.children[0],glows=chunk.children[1],lamps=glows.geometry,bounds=lamps.boundingSphere
        // Every point in an outlying cloud is already black in its shader.
        // Leave a margin for the model-view matrix's float conversion.
        glows.visible=delta.distanceToSquared(bounds.center)<(lightRange+bounds.radius)**2&&
          trimHalo(lamps,lamps.userData.haloBounds,delta,lightRange,frustum.planes[5],chunk.position)
        // All fragments inside the fade radius are fully opaque.
        const margin=(materials ? .90 : .72)*range-sphere.radius-.1
        body.material=margin>0&&delta.distanceToSquared(sphere.center)<margin*margin?materials?.near??near:materials?.solid??solid
        const lod=chunk.userData.lod
        if(lod){
          const d=materials?.distance?.(lod.station)??eclipseDistance(station,lod.station)
          const selected=d<=eclipseLodNear?lod.close:d>=eclipseLodFar?lod.distant:lod.both
          // drawWindow emits local range offsets into the selected immutable
          // section of the one full index buffer.
          lod.draw.from=selected.from
          body.visible=cull(lod.draw,selected.window,chunk.position,frustum,eye,range)
        }else body.visible=cull(body.geometry,chunk.userData.window,chunk.position,frustum,eye,range)
        if(extension)extension.showDeck(chunk.children[2],chunk.position,frustum,eye,range)
        // A standalone section may still be in range with no visible layer.
        // Leave the City frame with its fixed anchor and separate deck alone.
        // The ordinary distance test reopens the group on the next pose.
        if(!extension&&!body.visible&&!glows.visible)chunk.visible=false
        if(retryDistance&&chunk.visible&&(body.visible||glows.visible||chunk.children[2]?.visible)){
          if(chunk.userData.retired){stream.reopened=(stream.reopened??0)+1;chunk.userData.retired=false}
          chunk.userData.submitted=true
        }
        if(u.rideStats){
          const trace=u.rideStats,deck=chunk.children[2]
          if(body.visible){
            trace.chunks++
            trace.faces+=body.geometry.drawRange.count/3
          }
          if(deck?.visible)trace.deck+=deck.geometry.drawRange.count/3
        }
      }
    }
    if(!missing&&warm!==-1)warmHidden(warm)
    else if(!missing&&retire!==-1){
      // Release one distant section per draw, never beside a visible
      // or background build. Three keeps its BufferAttributes; visibility
      // only uploads the original bytes back, without changing any mesh.
      const chunk=chunks[retire]
      for(const mesh of chunk.children)mesh.geometry.dispose()
      chunk.userData.submitted=false
      chunk.userData.retired=true
      stream.retired=(stream.retired??0)+1
    }
    sky(anchor?origin:camera,theta,station,camera,active)
    if(u.rideStats){
      for(const mesh of skyRoot.children){
        const g=mesh.geometry
        if(g&&mesh.visible)u.rideStats.sky+=Math.min(g.index?.count??g.attributes.position.count,g.drawRange.count)/3
      }
    }
  }
  // Work outwards from the intended entry, including roads that double
  // back into view. Each call pays for at most one 120 m section.
  function nearest(station,range){
    sampler.point(station,0,p)
    let next=-1,best=(range+172)**2
    for(let i=0;i<count;i++){
      if(chunks[i])continue
      const d2=p.distanceToSquared(centres[i])
      if(d2<best){next=i;best=d2}
    }
    return next
  }
  // Standalone callers may keep the chooser-selected route. City always
  // supplies the view’s gate so its preparation is independent.
  update.prepare=(station,range,indexForView=passIndex)=>{
    sync(indexForView)
    const index=nearest(station,range)
    if(index>=0)return build(index)
    discard()
    return null
  }
  // Only fully formed sections become resident. Drive/resume can finish the
  // same section; switching to another releases its incomplete staging.
  update.prepareStep=(station,range,limit,indexForView=passIndex)=>{
    sync(indexForView)
    if(!pending){
      if(valley.children.length>=limit)return null
      const index=nearest(station,range)
      if(index<0)return null
      pending={index,steps:shape(index,true,active)}
    }
    return stepSection()
  }
  update.discard=discard
  update.trim=next=>{
    reflectionFrame.sources.length=0
    discard()
    for(let k=0;k<count;k++){
      const part=chunks[k]
      if(!part)continue
      valley.remove(part)
      stream.resident--
      part.traverse(node=>node.geometry?.dispose())
      chunks[k]=null
      return true
    }
    sky.release()
    if(!staticReceiverRoute(next))releaseShadowMaterials()
    scratch=null
    far?.release()
    orbital?.release()
    meterLayer.release();kinetic.release();soundfield.release()
    releaseBassMaterials();emergenceMaterials?.releaseHead()
    return false
  }
  update.parkGPU=()=>{
    reflectionFrame.sources.length=0
    releaseShadowMaterials()
    // Dispose GPU copies without dropping section geometry, release-time
    // counters or the authored CPU pose windows.
    for(const chunk of valley.children){
      chunk.traverse(node=>node.geometry?.dispose())
      chunk.userData.submitted=false
    }
    sky.parkGPU()
    far?.parkGPU()
    orbital?.parkGPU()
    meterLayer.parkGPU();kinetic.parkGPU();soundfield.parkGPU()
  }
  // Only the actual submitted, static opaque body of a resident route
  // section may enter the reflection snapshot. Animated Eclipse/Bassline
  // material variants and separately owned deck/lamp/sky layers stay out.
  update.reflectionFrame=()=>{
    const sources=reflectionFrame.sources
    sources.length=0
    reflectionFrame.route=active
    reflectionFrame.yaw=valley.rotation.y
    for(const chunk of chunks){
      const body=chunk?.children[0]
      if(!chunk?.visible||!body?.visible||!(body.geometry.drawRange.count>0))continue
      const material=body.material
      if(material!==near&&material!==solid)continue
      // Do not pull matrixWorld on descendants before Three's scene
      // traversal. Static PassGroup children can otherwise clear a parent
      // invalidation without inheriting its updated world transform.
      const source=chunk.userData.reflectionSource??={mesh:body,reach:0,window:chunk.userData.window,matrix:new T.Matrix4()}
      source.reach=Math.max(0,u.valleyRange.value*.72-.1)
      source.matrix.multiplyMatrices(valley.matrix,chunk.matrix).multiply(body.matrix)
      sources.push(source)
    }
    return reflectionFrame
  }
  function releaseShadowMaterials(){
    for(const material of [shadowNear,shadowSolid,headNear,headSolid,headShadowNear,headShadowSolid,headBass])material?.dispose()
    shadowNear=shadowSolid=headNear=headSolid=headShadowNear=headShadowSolid=headBass=null
    emergenceMaterials?.releaseHead()
  }
  // Called after the real shadow and reflection capture, so the providers
  // always inspect the original static material and no GPU source is leased.
  update.shadowReceivers=()=>{
    if(!u.pcFullEffects?.value||!u.pcShadowReady?.value)return
    for(const {mesh} of reflectionFrame.sources){
      if(mesh.material===near)mesh.material=shadowNear??=passShadowReceiver(new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}),u)
      else if(mesh.material===solid)mesh.material=shadowSolid??=passShadowReceiver(radialFade(new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}),u.valleyRange),u)
    }
  }
  const headlightCenter=new T.Vector3()
  update.headlightReceivers=()=>{
    const light=u.pcHeadlampFrame?.value
    if(!light?.w)return
    for(const chunk of chunks){
      const body=chunk?.children[0]
      if(!chunk?.visible||!body?.visible||!(body.geometry.drawRange.count>0))continue
      // Skip entire far batches before installing another fragment program.
      // Same conservative world transform as reflectionFrame, no scene
      // traversal or matrixWorld invalidation. Sphere includes authored LODs.
      const bounds=body.geometry.boundingSphere
      if(bounds){
        headlightCenter.copy(bounds.center).applyMatrix4(body.matrix).applyMatrix4(chunk.matrix).applyMatrix4(valley.matrix)
        const radius=bounds.radius
        if(Math.abs(headlightCenter.x-light.x)>55+radius||Math.abs(headlightCenter.z-light.z)>55+radius||Math.abs(headlightCenter.y-light.y)>8+radius)continue
      }
      // Bassline opaque architecture retains its authored reactive shader.
      // Its dedicated variant composes the existing headlight receiver;
      // independent kinetic and transparent layers stay untouched.
      if(bassMaterials&&body.material===bassMaterials.solid){
        body.material=headBass??=passHeadlightReceiver(basslineMaterials().solid,u)
        continue
      }
      if(emergenceMaterials&&body.material===emergenceMaterials.solid){
        body.material=emergenceMaterials.headlight()
        continue
      }
      if(body.material===near)body.material=headNear??=passHeadlightReceiver(new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}),u)
      else if(body.material===solid)body.material=headSolid??=passHeadlightReceiver(radialFade(new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}),u.valleyRange),u)
      else if(body.material===shadowNear)body.material=headShadowNear??=passHeadlightReceiver(passShadowReceiver(new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}),u),u,true)
      else if(body.material===shadowSolid)body.material=headShadowSolid??=passHeadlightReceiver(passShadowReceiver(radialFade(new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}),u.valleyRange),u),u,true)
    }
  }
  update.release=release
  update.loseFarGPU=()=>{sky.release();far?.lost();orbital?.lost();meterLayer.lost();kinetic.lost();soundfield.lost()}
  return update
}
