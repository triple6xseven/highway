import {Matrix4,Vector4} from 'three'

// Shared by the actual City pavement and selected opaque façade materials.
// The effect is a bounded forward light, not a local shadow map or screen
// reflection. Nothing is allocated or sampled from another render target.
export function headlightSurfaceUniforms(owner){
  owner.pcHeadlampFrame??={value:new Vector4(0,0,0,0)}
  owner.pcHeadlampInverse??={value:new Matrix4()}
  return {pcHeadlampFrame:owner.pcHeadlampFrame,pcHeadlampInverse:owner.pcHeadlampInverse}
}
export function updateHeadlightSurface(owner,car,power){
  if(!owner.pcHeadlampFrame)headlightSurfaceUniforms(owner)
  if(!(power>0)||!car){owner.pcHeadlampFrame.value.w=0;return}
  car.updateWorldMatrix(true,false)
  const matrix=car.matrixWorld
  const p=matrix.elements
  owner.pcHeadlampFrame.value.set(p[12],p[13],p[14],Math.min(1,power))
  owner.pcHeadlampInverse.value.copy(matrix).invert()
}

export const headlightSurfaceGLSL=`
  uniform vec4 pcHeadlampFrame;
  uniform mat4 pcHeadlampInverse;
  bool headlightSurfaceNear(vec3 point){
    if(pcHeadlampFrame.w<=.001)return false;
    vec3 d=point-pcHeadlampFrame.xyz;
    return abs(d.x)<55.&&abs(d.z)<55.&&abs(d.y)<8.;
  }
  vec3 headlightSurface(vec3 albedo,vec3 world,vec3 normal,vec3 toEye,float roughness){
    if(!headlightSurfaceNear(world))return vec3(0.);
    vec3 p=(pcHeadlampInverse*vec4(world,1.)).xyz;
    float reach=-p.z-2.;
    if(reach<=.05||reach>=48.)return vec3(0.);
    vec3 N=normalize(mat3(pcHeadlampInverse)*normal);
    vec3 V=normalize(mat3(pcHeadlampInverse)*toEye);
    float v=(p.y-(.68-.020*reach))/(.54+.085*reach);
    if(abs(v)>=1.)return vec3(0.);
    vec3 light=vec3(0.);
    vec3 base=clamp(albedo,0.,1.);
    float edge=smoothstep(.05,1.5,reach)*(1.-smoothstep(27.,48.,reach));
    for(int lane=0;lane<2;lane++){
      float side=lane==0?-1.:1.;
      float x=(p.x-side*(.73+.025*reach))/(.65+.25*reach);
      float section=max(0.,1.-x*x-v*v);
      if(section<=0.)continue;
      vec3 delta=vec3(side*.73,.68,-2.)-p;
      float d2=max(.05,dot(delta,delta));
      vec3 L=delta*inversesqrt(d2);
      float nl=max(0.,dot(N,L));
      if(nl<=.001)continue;
      // The ground sees grazing light while upright walls facing the car
      // catch the stronger part of the fan. Soft cutoff, bounded irradiance.
      float E=pcHeadlampFrame.w*edge*section*section*22./(1.+d2*.015);
      vec3 H=L+V;H*=inversesqrt(max(dot(H,H),1.e-7));
      float nh=max(0.,dot(N,H));
      float r=clamp(roughness,.19,1.);
      float a2=r*r*r*r;
      float den=max(.001,nh*nh*(a2-1.)+1.);
      float spec=min(.72,.04*a2/(den*den)*.31831);
      light+=vec3(.79,.92,1.)*(base*.31831+vec3(spec))*min(2.4,E*nl);
    }
    return light;
  }
`

// Same beam power follows authored daylight and wet/dark conditions. The
// sun-shadow toggle is not consulted: switching shadows off cannot turn the
// headlights brighter. Orbital and submerged modes have separate lighting.
export function roadHeadlightPower({enabled,menu,studio,away,prototype,route,submerged,sun}){
  if(!enabled||menu||studio||away||prototype||route===14||submerged>=.05)return 0
  const daylight=Number.isFinite(sun)?Math.max(0,Math.min(1,sun/.46)):0
  return 1-.72*daylight
}

// Existing opaque pass batches are reused. The combined variant reuses the
// shadow receiver's world-space varying and derivatives rather than adding
// a second vertex transform; the headlight-only variant has no shadow taps.
export function passHeadlightReceiver(material,u,shadow=false){
  const before=material.onBeforeCompile,key=material.customProgramCacheKey()+'-pc-pass-headlight-v1'
  material.customProgramCacheKey=()=>key
  material.onBeforeCompile=function(shader,renderer){
    before.call(this,shader,renderer)
    Object.assign(shader.uniforms,headlightSurfaceUniforms(u))
    const world=shadow?'pcPassWorld':'pcHeadlightWorld'
    if(!shadow)shader.vertexShader='varying vec3 pcHeadlightWorld;\n'+shader.vertexShader.replace('#include <project_vertex>',
      'pcHeadlightWorld=(modelMatrix*vec4(transformed,1.)).xyz;\n#include <project_vertex>')
    shader.fragmentShader=(shadow?'':'varying vec3 pcHeadlightWorld;\n')+headlightSurfaceGLSL+shader.fragmentShader
    const code=`
      ${shadow?'':'vec3 hdX=dFdx(pcHeadlightWorld),hdY=dFdy(pcHeadlightWorld);'}
      if(headlightSurfaceNear(${world})){
        vec3 N=normalize(cross(${shadow?'pcPassDX,pcPassDY':'hdX,hdY'})),V=normalize(cameraPosition-${world});
        N*=dot(N,V)<0.?-1.:1.;
        diffuseColor.rgb+=headlightSurface(diffuseColor.rgb,${world},N,V,.78);
      }`
    const hook=shadow?'diffuseColor.rgb*=pcSurfaceShadow(pcPassWorld,pcPassDX,pcPassDY);':'#include <color_fragment>'
    shader.fragmentShader=shader.fragmentShader.replace(hook,hook+code)
  }
  return material
}
