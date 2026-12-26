import * as T from 'three'
import {FXAAShader} from 'three/addons/shaders/FXAAShader.js'

// Screen-space contact occlusion from the actual opaque depth buffer.
// A bounded metre-scale radius, fixed probes, no normal/velocity scene pass,
// no readback, and no temporal noise or history to retain after a camera cut.
const depthMath = `
  const float aoRange=64.;
  vec3 unprojectAO(vec2 uv,float depth,mat4 invProj){
    vec4 p=invProj*vec4(uv*2.-1.,depth*2.-1.,1.);
    return p.xyz/p.w;
  }
`
const occlusionGLSL = `
  uniform sampler2D aoDepth;
  uniform mat4 aoInverseProjection;
  uniform vec3 aoProjectionScale;
  varying vec2 vUv;
  ${depthMath}
  vec3 sampleAt(ivec2 pixel){
    ivec2 size=textureSize(aoDepth,0);
    pixel=clamp(pixel,ivec2(0),size-1);
    float d=texelFetch(aoDepth,pixel,0).r;
    return unprojectAO((vec2(pixel)+.5)/vec2(size),d,aoInverseProjection);
  }
  void main(){
    ivec2 size=textureSize(aoDepth,0);
    ivec2 at=clamp(ivec2(vUv*vec2(size)),ivec2(0),size-1);
    float raw=texelFetch(aoDepth,at,0).r;
    if(raw>=1.){gl_FragColor=vec4(0.,1.,1.,0.);return;}
    vec3 center=unprojectAO((vec2(at)+.5)/vec2(size),raw,aoInverseProjection);
    float z=-center.z;
    if(!(z>0.&&z<aoRange)){gl_FragColor=vec4(0.,1.,1.,0.);return;}
    float encoded=floor(clamp(z/aoRange,0.,1.)*65535.+.5);
    vec2 guide=vec2(floor(encoded/256.),mod(encoded,256.))/255.;
    // Choose the shorter derivative across each depth discontinuity.
    // The reconstructed normal of a flat (including slanted) plane is
    // tangent to all its neighbours and therefore cannot self-occlude.
    vec3 right=sampleAt(at+ivec2(1,0))-center,left=center-sampleAt(at-ivec2(1,0));
    vec3 up=sampleAt(at+ivec2(0,1))-center,down=center-sampleAt(at-ivec2(0,1));
    vec3 dx=dot(right,right)<dot(left,left)?right:left;
    vec3 dy=dot(up,up)<dot(down,down)?up:down;
    vec3 n=cross(dx,dy);
    float n2=dot(n,n);
    if(!(n2>1.e-14)){gl_FragColor=vec4(0.,guide,.0625);return;}
    n*=inversesqrt(n2);
    const float radius=1.15;
    vec2 projected=.5*radius*aoProjectionScale.xy/mix(1.,z,aoProjectionScale.z)*vec2(size);
    projected=min(projected,vec2(size)*.075);
    float result=0.;
    const vec2 taps[8]=vec2[8](vec2(1.,0.),vec2(.707,.707),vec2(0.,1.),vec2(-.707,.707),
      vec2(-1.,0.),vec2(-.707,-.707),vec2(0.,-1.),vec2(.707,-.707));
    for(int i=0;i<8;i++){
      ivec2 q=at+ivec2(round(taps[i]*projected*(i%2==0?.56:.78)));
      if(any(lessThan(q,ivec2(0)))||any(greaterThanEqual(q,size)))continue;
      vec3 delta=sampleAt(q)-center;
      float d2=dot(delta,delta);
      if(!(d2>1.e-6&&d2<radius*radius))continue;
      float d=sqrt(d2),cosine=dot(delta,n)/d;
      result+=smoothstep(.10,.70,cosine)*(1.-smoothstep(.15,radius,d));
    }
    result*=.125*(1.-smoothstep(42.,aoRange,z));
    float amount=clamp(result*1.65,0.,.45);
    // R is UNORM8. A=0 means invalid depth; 1/16 means valid but no
    // occlusion; 1 means potentially non-zero. Mark even sub-LSB results:
    // false positives cost work but can never erase a contact shadow.
    gl_FragColor=vec4(amount,guide,amount>0.?1.:.0625);
  }
`

// A bilinear depth-guided reconstruct, so low-resolution dark samples on
// pavement cannot become a halo on a nearer vehicle or on the sky. Apply
// only to the 3D color before the independent bloom and CSS cockpit/HUD.
export const screenAOResolve = `
  uniform sampler2D aoDepth,aoMap;
  uniform mat4 aoInverseProjection;
  uniform float aoLive;
  ${depthMath}
  vec3 resolveSceneAO(vec3 rgb,vec2 uv,float transmission){
    if(aoLive<.5)return rgb;
    float peak=max(rgb.r,max(rgb.g,rgb.b));
    float ambient=1.-smoothstep(.75,1.35,peak);
    // A dense foreground plume must not be shaded by the bumper/wheel
    // depths behind it. Thin smoke still reveals contact on real surfaces.
    if(aoLive>1.5)ambient*=clamp(transmission,0.,1.);
    if(ambient<.002)return rgb;
    ivec2 size=textureSize(aoMap,0);
    vec2 xy=uv*vec2(size)-.5,f=fract(xy);
    ivec2 base=ivec2(floor(xy));
    // At the meeting point of these four texels the linear sampler includes
    // all four, even when the real UV gives one only a tiny weight. One
    // possible contributor yields >=1/4; an empty quartet gives at most 16/255.
    // Clamp-to-edge also duplicates the right texels at the screen boundary.
    if(textureLod(aoMap,(vec2(base)+1.)/vec2(size),0.).a<.15)return rgb;
    ivec2 depthSize=textureSize(aoDepth,0);
    ivec2 pixel=clamp(ivec2(uv*vec2(depthSize)),ivec2(0),depthSize-1);
    float raw=texelFetch(aoDepth,pixel,0).r;
    if(raw>=1.)return rgb;
    float z=-unprojectAO((vec2(pixel)+.5)/vec2(depthSize),raw,aoInverseProjection).z;
    if(!(z>0.&&z<aoRange))return rgb;
    float total=0.,weight=0.;
    for(int j=0;j<2;j++)for(int i=0;i<2;i++){
      vec4 s=texelFetch(aoMap,clamp(base+ivec2(i,j),ivec2(0),size-1),0);
      float depth=(s.g*65280.+s.b*255.)/65535.*aoRange;
      float w=(i==0?1.-f.x:f.x)*(j==0?1.-f.y:f.y)*step(.03,s.a)*(1.-smoothstep(.10,.32,abs(depth-z)));
      total+=s.r*w;weight+=w;
    }
    return rgb*(1.-ambient*total/max(.12,weight));
  }
`

export function makeScreenAO(){
  const depth=new T.DepthTexture(1,1,T.UnsignedIntType)
  depth.minFilter=depth.magFilter=T.NearestFilter
  const buffer=new T.WebGLRenderTarget(1,1,{depthBuffer:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter})
  const uniforms={
    aoDepth:{value:depth},aoMap:{value:buffer.texture},aoInverseProjection:{value:new T.Matrix4()},aoLive:{value:0}
  }
  const aoProjectionScale={value:new T.Vector3()}
  const material=new T.ShaderMaterial({vertexShader:FXAAShader.vertexShader,fragmentShader:occlusionGLSL,
    uniforms:{aoDepth:uniforms.aoDepth,aoInverseProjection:uniforms.aoInverseProjection,aoProjectionScale},depthTest:false,depthWrite:false})
  function resize(w,h){
    const scale=Math.min(.5,Math.sqrt(600000/(w*h)))
    buffer.setSize(Math.max(1,Math.floor(w*scale)),Math.max(1,Math.floor(h*scale)))
  }
  function prepare(view){
    uniforms.aoInverseProjection.value.copy(view.projectionMatrixInverse)
    const p=view.projectionMatrix.elements
    aoProjectionScale.value.set(Math.abs(p[0]),Math.abs(p[5]),view.isPerspectiveCamera?1:0)
  }
  function releaseGPU(){buffer.dispose();material.dispose();uniforms.aoLive.value=0}
  return {depth,buffer,material,uniforms,resize,prepare,releaseGPU}
}
