import * as T from 'three'
import {tougeLength} from '../mountain-contract.js'

// The skyway carries a travelling acoustic field, not a row of EQ bars.
// Four open ribbon traces depict bass, drums, mids and treble above the
// continuous driving deck. Geometry is static GPU input; measured spectrum
// controls its width, shape, propagation and spectral interference. The
// distant field dissolves with the route, including at the lap seam.
const step=8,lanes=4
export const soundfieldMinClearance=8.6
export function buildBasslineSoundfield(sampler){
  const pos=[],anchor=[],basis=[],signal=[],indices=[]
  const a=new T.Vector3(),p=new T.Vector3()
  for(let s=0;s<tougeLength;s+=step){
    sampler.point(s+step*.5,0,a)
    for(let k=0;k<lanes;k++){
      const n=pos.length/3
      for(const end of [0,step]){
        const station=s+end
        sampler.point(station,0,p)
        const h=sampler.heading(station)
        for(const edge of [-1,0,1]){
          pos.push(p.x,p.y,p.z);anchor.push(a.x,a.y,a.z)
          basis.push(Math.cos(h),Math.sin(h));signal.push(station,k,edge)
        }
      }
      indices.push(n,n+1,n+4,n,n+4,n+3,n+1,n+2,n+5,n+1,n+5,n+4)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('waveAnchor',new T.Float32BufferAttribute(anchor,3))
  geo.setAttribute('waveBasis',new T.Float32BufferAttribute(basis,2))
  geo.setAttribute('waveSignal',new T.Float32BufferAttribute(signal,3))
  geo.setIndex(new T.Uint16BufferAttribute(indices,1))
  return geo
}

const vertexShader=`
  uniform vec3 observer,lap,musicEnergy,musicPhase,musicAccent;
  uniform float musicBands[16],musicBass,musicPulse,musicLevel,musicActive;
  attribute vec3 waveAnchor,waveSignal;
  attribute vec2 waveBasis;
  varying vec3 eye,hue;
  varying float edgeV,signalV,crestV,traceV;
  const float tau=6.28318530718;
  void main(){
    float s=waveSignal.x,k=waveSignal.y,e=waveSignal.z;
    int lane=int(k+.5),group=lane<2?0:lane-1;
    float on=clamp(musicActive,0.,1.);
    float energy=clamp(musicEnergy[group],0.,1.)*on;
    float accent=clamp(musicAccent[group],0.,1.)*on;
    float phase=tau*musicPhase[group]*on;
    float pulse=clamp(musicPulse,0.,1.)*on;
    float band=clamp(musicBands[int(mod(floor(s/16.)+k*4.,16.))],0.,1.)*on;
    // Slow cross-flow establishes the route's silhouette independent of
    // audio; motion is entirely driven by actual active-band phase.
    float slow=tau*s/400.+k*1.58;
    float travel=tau*s/(lane<2?152.:lane==2?96.:56.)-phase+k*.87;
    float stroke=sin(travel),second=cos(2.*travel+slow*.32);
    float wave=.5+.5*stroke;
    float flare=pow(wave,3.)*(.46*energy+.68*accent+.30*pulse);
    float spread=1.5+3.1*energy+2.6*accent;
    float cross=sin(slow)*(10.+k*2.9)+cos(slow*2.+k)*2.
      +spread*(.63*stroke+.37*second)*energy;
    float y=15.9+k*3.1+3.6*cos(slow)+
      (3.3*energy+1.5*accent)*stroke+2.45*pulse;
    // Minimum centre height is 7.5m even with max energy and negative
    // stroke; edge displacement stays below 0.6m. Vehicle plane untouched.
    y=max(9.2,y);
    float width=(.31+k*.055)+energy*(.68+.54*band)+flare*2.4;
    cross+=e*width;
    y+=e*.46*cos(travel)*(energy*.65+.35)+.12*(1.-abs(e));
    float n=floor(dot(observer-waveAnchor,lap)/max(dot(lap,lap),1.)+.5);
    vec3 p=position+n*lap+vec3(cross*waveBasis.x,y,cross*waveBasis.y);
    // Each trace uses a material palette, not the same ramp on every band.
    vec3 warm=vec3(.65,.12,.43),cool=vec3(.10,.56,.82),gold=vec3(.76,.38,.16);
    hue=k<.5?warm:k<1.5?gold:k<2.5?mix(warm,cool,.45):cool;
    hue=mix(hue,vec3(.70,.82,.95),.38*flare+.19*band);
    edgeV=e;signalV=clamp(.24*energy+.35*band+.36*flare+.2*accent,0.,1.);
    crestV=clamp(flare,0.,1.);
    traceV=s+k*18.;
    vec4 v=modelViewMatrix*vec4(p,1.);eye=v.xyz;gl_Position=projectionMatrix*v;
  }
`
const fragmentShader=`
  uniform float valleyRange,musicActive;
  varying vec3 eye,hue;
  varying float edgeV,signalV,crestV,traceV;
  void main(){
    float dist=length(eye),reach=valleyRange*1.28;
    float fade=1.-smoothstep(.72*reach,reach,dist);
    if(fade<.005)discard;
    // Soft additive material is analytically anti-aliased; no stippled
    // transparency pattern across the sun, even on a low-res screen.
    float on=clamp(musicActive,0.,1.);
    float x=abs(edgeV),core=exp(-x*x*15.);
    float border=1.-smoothstep(.75,1.,x);
    float threads=pow(.5+.5*cos(x*28.+traceV*.14),4.)*.18;
    float alpha=fade*on*border*(.085+.30*core+.21*signalV+.12*threads+.06*crestV);
    if(alpha<.005)discard;
    vec3 col=hue*(.44+.56*signalV)+hue*core*(.14+.52*signalV)+vec3(.17,.18,.22)*threads;
    gl_FragColor=vec4(col,alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`
// One draw when music reacts, no scene/GPU work when muted or reduced.
// Layer lifetime and per-view values follow the same route as the meters.
export function makeBasslineSoundfield(parent,u){
  let mesh=null
  const observer={value:new T.Vector3()},lap={value:new T.Vector3()}
  return {update(sampler,transform,eye,offset){
    if(!u.musicActive?.value){if(mesh)mesh.visible=false;return}
    if(!mesh){
      const silent={value:0},idle={value:new T.Vector3()}
      const material=new T.ShaderMaterial({side:T.DoubleSide,
        uniforms:{observer,lap,valleyRange:u.valleyRange,
          musicBands:u.musicBands??{value:new Float32Array(16)},musicBass:u.musicBass??silent,
          musicPulse:u.musicPulse??silent,musicLevel:u.musicLevel??silent,musicActive:u.musicActive??silent,
          musicEnergy:u.musicEnergy??idle,musicPhase:u.musicPhase??idle,musicAccent:u.musicAccent??idle},
        vertexShader,fragmentShader,depthTest:true,depthWrite:false,transparent:true,blending:T.AdditiveBlending})
      mesh=new T.Mesh(buildBasslineSoundfield(sampler),material)
      mesh.name='Bassline Soundfield';mesh.renderOrder=1;mesh.frustumCulled=mesh.matrixAutoUpdate=false
      parent.add(mesh)
    }
    mesh.visible=true;observer.value.copy(eye);lap.value.copy(offset)
    mesh.matrix.copy(transform);mesh.matrixWorldNeedsUpdate=true
  },release(){
    if(!mesh)return
    mesh.removeFromParent();mesh.geometry.dispose();mesh.material.dispose();mesh=null
  },parkGPU(){mesh?.geometry.dispose()},lost(){mesh?.geometry.dispose();mesh?.material.dispose()}}
}
