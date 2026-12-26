import {BufferAttribute,BufferGeometry,DoubleSide,Mesh,ShaderMaterial,Vector3} from 'three'
import {tougeLength} from './mountain-contract.js'
import {orbitalSilhouettes} from './course-design/orbital-silhouettes.js'
import {coverageGLSL} from './visibility.js'

export const orbitalFarCamera=760
const spacing=10,outerStart=574,outerEnd=710

// One static cross section for the whole course. Its endpoints occupy the
// same banked coordinate frame as the tyre ribbon and the nearby structures.
// A lane surface, folded fascia, two chilled guide bands, and a keel leave
// the view below open rather than painting distant fog over Earth.
export function buildOrbitalViaduct(sampler,halfWidth){
  const w=halfWidth,side=w+.21,lip=w+.36
  const bands=[
    [[-side,-.018],[side,-.018]],
    [[-side,.55],[-lip,-2.16]],[[side,.55],[lip,-2.16]],
    [[-lip,.17],[-w+.12,.18]],[[lip,.17],[w-.12,.18]],
    [[-lip,-2.16],[lip,-2.16]]
  ]
  const edge=bands.length*2,blocks=tougeLength/spacing,vertPerBlock=edge*2,vertices=vertPerBlock*blocks
  const world=orbitalSilhouettes(sampler),size=vertices*3+world.pos.length
  // Station (0..2400), edge and material are exact integers. Horizon RGB is
  // integral too. SHORT attributes arrive as floats without normalization.
  const position=new Float32Array(size),profile=new Int16Array(size)
  const anchors=new Float32Array(size),indices=new Uint16Array(blocks*edge*3+world.indices.length)
  const centre=new Vector3(),offsets=[...new Set(bands.flat().map(end=>end[0]))]
  const points=offsets.map(()=>new Vector3()),shape=bands.flat().map(([x,y])=>[offsets.indexOf(x),y])
  let previous=new Float32Array(edge*3),next=new Float32Array(edge*3)
  function sampleRow(s,row){
    offsets.forEach((x,i)=>sampler.point(s,x,points[i]))
    for(let i=0;i<edge;i++){
      const [slot,y]=shape[i],p=points[slot],j=i*3
      row[j]=p.x;row[j+1]=p.y+y;row[j+2]=p.z
    }
  }
  sampleRow(0,previous)
  let vi=0,ii=0
  for(let block=0;block<blocks;block++){
    const begin=block*spacing
    sampler.point(begin+.5*spacing,0,centre)
    // Exactly one lap selection per primitive. If each end picked a lap
    // independently, its triangle could stretch across the visible gap.
    sampleRow(begin+spacing,next)
    position.set(previous,vi);position.set(next,vi+edge*3)
    const temp=previous;previous=next;next=temp
    for(let row=0;row<2;row++){
      const station=begin+row*spacing
      for(let band=0;band<bands.length;band++)for(let end=0;end<2;end++){
        anchors[vi]=centre.x;profile[vi++]=station
        anchors[vi]=centre.y;profile[vi++]=end
        anchors[vi]=centre.z;profile[vi++]=band
      }
    }
    for(let band=0;band<bands.length;band++){
      const a=block*vertPerBlock+band*2,b=a+1,c=a+edge,e=c+1
      indices[ii++]=a;indices[ii++]=b;indices[ii++]=c
      indices[ii++]=b;indices[ii++]=e;indices[ii++]=c
    }
  }
  position.set(world.pos,vi);profile.set(world.profile,vi);anchors.set(world.anchors,vi)
  for(const j of world.indices)indices[ii++]=vertices+j
  const g=new BufferGeometry()
  g.setAttribute('position',new BufferAttribute(position,3))
  g.setAttribute('orbitalProfile',new BufferAttribute(profile,3))
  g.setAttribute('orbitalAnchor',new BufferAttribute(anchors,3))
  g.setIndex(new BufferAttribute(indices,1))
  return g
}

const vertex=`
  attribute vec3 orbitalProfile,orbitalAnchor;
  uniform vec3 orbitalEye,orbitalLap;
  uniform float orbitalStation,orbitalSign;
  varying vec3 vEye;
  varying vec3 vBand;
  varying float vAlong;
  void main(){
    #ifdef ORBITAL_FINITE
      float cycle=0.;
    #else
      float cycle=floor(dot(orbitalEye-orbitalAnchor,orbitalLap)/dot(orbitalLap,orbitalLap)+.5);
    #endif
    vec4 view=modelViewMatrix*vec4(position+cycle*orbitalLap,1.);
    vEye=view.xyz;
    vBand=orbitalProfile;
    vAlong=(orbitalProfile.x+${tougeLength}.0*cycle-orbitalStation)*orbitalSign;
    gl_Position=projectionMatrix*view;
  }
`
const fragment=coverageGLSL+`
  uniform float valleyRange;
  varying vec3 vEye;
  varying vec3 vBand;
  varying float vAlong;
  float repeatBand(float at,float period,float width,float aa){
    return 1.-smoothstep(width-aa,width+aa,abs(mod(at,period)-.5*period));
  }
  void main(){
    float depth=length(vEye);
    // Fixed installations share the existing depth-tested batch and fade out
    // inside its far plane. No extra light, texture, pass or per-frame update.
    if(vBand.z>5.5){
      if(dissolve(depth,${outerStart}.0,${outerEnd}.0))discard;
      gl_FragColor=sRGBTransferEOTF(vec4((vBand-vec3(0.,0.,6.))/255.,1.));
      return;
    }
    // Deliberately use the inverse of the normal road's radial / along
    // coverage at this pixel. The small overlap includes the tilted fascia;
    // a road around a tight bend can be close, but outside the rolling strip.
    #ifdef ORBITAL_FINITE
      // Native City has a finite ribbon, not a periodic rolling strip.
      // Its kind-11 asphalt coverage is .76 * .88 of reach through .88;
      // opaque fascia and walls retain their full City reach.
      float endRange=vBand.z<.5?.88*valleyRange:valleyRange;
      if(!dissolve(depth,.76*endRange,endRange))discard;
    #else
      if(vAlong>-31.8 && !dissolve(abs(vAlong),358.02,442.) &&
        !dissolve(depth,.82*valleyRange,valleyRange))discard;
    #endif
    if(dissolve(depth,${outerStart}.0,${outerEnd}.0))discard;
    float at=vBand.x;
    float wide=abs(vBand.y-.5);
    float aa=min(1.,.04+.62*fwidth(at));
    float age=smoothstep(169.,${outerEnd}.0,depth);
    float joint=repeatBand(at,15.,.26,aa);
    vec3 paint;
    if(vBand.z<.5){
      paint=mix(vec3(.107,.162,.237),vec3(.170,.225,.301),.77-1.42*wide);
      paint-=joint*vec3(.030,.043,.045);
      paint+=repeatBand(at,16.,1.86,aa)*(1.-smoothstep(.006,.013,wide))*vec3(.17,.22,.26);
    }else if(vBand.z<2.5){
      float frame=repeatBand(at+(vBand.y-.5)*8.,24.,.85,aa);
      float beam=smoothstep(.56,.69,vBand.y)-smoothstep(.79,.92,vBand.y);
      paint=vec3(.054,.075,.112)+frame*vec3(.045,.054,.072)+beam*vec3(.024,.060,.074);
    }else if(vBand.z<4.5){
      float lamp=repeatBand(at,30.,1.73,aa);
      paint=vec3(.087,.173,.221)+lamp*vec3(.154,.310,.339)*(1.-.52*age);
    }else{
      paint=vec3(.049,.064,.089)+repeatBand(at,24.,.68,aa)*vec3(.034,.051,.056);
    }
    // Tint only the actual metal. Never mix scene fog into the star field.
    paint=mix(paint,vec3(.043,.067,.097),age*.57);
    gl_FragColor=sRGBTransferEOTF(vec4(paint,1.));
  }
`

export function makeOrbitalDistance(parent,valleyRange,loop=true){
  const uniforms={valleyRange,orbitalEye:{value:new Vector3()},orbitalLap:{value:new Vector3()},
    orbitalStation:{value:0},orbitalSign:{value:1}}
  let mesh=null
  function release(){
    if(!mesh)return
    mesh.removeFromParent()
    mesh.geometry.dispose()
    mesh.material.dispose()
    mesh=null
  }
  return {update(sampler,course,station,behind,translation,observer,lap){
    if(!mesh){
      const material=new ShaderMaterial({uniforms,defines:loop?{}:{ORBITAL_FINITE:1},side:DoubleSide,vertexShader:vertex,fragmentShader:fragment})
      mesh=new Mesh(buildOrbitalViaduct(sampler,course.halfWidth),material)
      mesh.name='Orbital Descent · distant viaduct'
      mesh.frustumCulled=mesh.matrixAutoUpdate=false
      mesh.renderOrder=90
      parent.add(mesh)
    }
    mesh.matrix.copy(translation)
    mesh.matrixWorldNeedsUpdate=true
    uniforms.orbitalEye.value.copy(observer)
    uniforms.orbitalLap.value.copy(lap)
    uniforms.orbitalStation.value=station
    uniforms.orbitalSign.value=course.direction*(behind?-1:1)
  },release,parkGPU(){mesh?.geometry.dispose()},lost(){
    mesh?.geometry.dispose()
    mesh?.material.dispose()
  }}
}
