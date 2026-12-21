import {BufferGeometry,DynamicDrawUsage,InstancedBufferAttribute} from 'three'
import {uploadPrefix} from './buffer-prefix.js'

// Route distance controls allocation on linear tracks. Radial distance controls
// visibility in a folded valley or the city. Both have a fully hidden margin
// before the renderer is allowed to recycle a mesh.
export const ranges=['near','auto','far']
const baseRange={eco:.08,auto:.69,high:.87,ultra:1}
export class Visibility {
  mode='auto'
  factor=-1
  detail=-1
  constructor(u){
    this.u=u
    for(const key of ['roadRange','valleyRange'])u[key]={value:0}
  }
  update(dt,quality,pressure){
    const target=this.mode==='near'?0:this.mode==='far'?1:
      Math.max(0,(baseRange[quality]??.69)-.18*pressure)
    // Hot phones should lose distant detail gradually, even if a resolution
    // change immediately alters the particle budget. Settled frames don't
    // repeat easing or rewrite the same ranges and shader uniforms.
    const material=pressure>=2||quality==='eco'?0:this.u.detail.value+1
    const detail=this.detail
    if(detail!==material)this.detail=detail<0||!dt?material:detail+(material-detail)*(1-Math.exp(-2.5*dt))
    const previous=this.factor
    if(previous===target)return
    const f=previous<0||!dt?target:previous+(target-previous)*(1-Math.exp(-1.65*dt))
    if(f===previous)return
    this.factor=f
    // Leave room inside the final sample of the 448 m Wasm ribbon.
    this.road=this.u.roadRange.value=284+144*f
    this.valley=this.u.valleyRange.value=213+122*f
    this.city=292+172*f
    // Toroidal city. Even the widest facade must fade before the seam.
    this.skyline=643+213*f
    this.traffic=Math.min(298,this.road*.92)
    this.abbey=this.road*.78
  }
  report(){
    return {mode:this.mode,road:Math.round(this.road),valley:Math.round(this.valley),
      city:Math.round(this.city),skyline:Math.round(this.skyline)}
  }
}

// A fixed screen-space threshold avoids depth sorting and popping between
// opaque layers. Fully visible fragments pay no texture fetch or blend cost.
export const coverageGLSL=`
  float coverageThreshold(){
    return fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  }
  bool dissolve(float distanceM,float start,float end){
    return distanceM>start && (distanceM>=end || smoothstep(start,end,distanceM)>coverageThreshold());
  }
`
const entry=/void\s+main\s*\(\s*\)\s*\{/
function extend(material,vertex,fragment,key,uniforms){
  const before=material.onBeforeCompile
  const cache=material.customProgramCacheKey()+'-highway-'+key
  material.customProgramCacheKey=()=>cache
  material.onBeforeCompile=function(shader,renderer){
    before.call(this,shader,renderer)
    if(uniforms)Object.assign(shader.uniforms,uniforms)
    shader.vertexShader=vertex[0]+'\n'+shader.vertexShader.replace(entry,'$&\n'+vertex[1])
    shader.fragmentShader=fragment[0]+'\n'+coverageGLSL+shader.fragmentShader.replace(entry,'$&\n'+fragment[1])
  }
}

// Keep a single shader variant per material. The two palm pools share a
// static vertex buffer, but need independent instance coverage attributes.
const bound=new WeakSet()
export function fadeBatch(mesh){
  if(mesh.geometry.hasAttribute('hwOpacity')){
    const original=mesh.geometry
    mesh.geometry=new BufferGeometry()
    mesh.geometry.setIndex(original.index)
    for(const name in original.attributes){
      if(name!=='hwOpacity')mesh.geometry.setAttribute(name,original.attributes[name])
    }
  }
  const opacity=new InstancedBufferAttribute(new Float32Array(mesh.instanceMatrix.count),1)
  mesh.geometry.setAttribute('hwOpacity',opacity.setUsage(DynamicDrawUsage))
  const mat=mesh.material
  if(!bound.has(mat)){
    bound.add(mat)
    extend(mat,['attribute float hwOpacity; varying float hwVisible;','hwVisible=hwOpacity;'],
      ['varying float hwVisible;','if(hwVisible<1. && hwVisible<=coverageThreshold()) discard;'],'pool')
  }
  return mesh
}
export function opacityAt(distance,end,ratio=.69){
  if(distance>=end)return 0
  if(distance<=ratio*end)return 1
  const t=(end-distance)/((1-ratio)*end)
  return t*t*(3-2*t)
}
export function put(mesh,matrix,distance,end,gain=1){
  const coverage=gain*opacityAt(distance,end)
  if(coverage<=0||mesh.count>=mesh.instanceMatrix.count)return
  mesh.geometry.attributes.hwOpacity.setX(mesh.count,coverage)
  mesh.setMatrixAt(mesh.count++,matrix)
}
export function flush(mesh){
  mesh.visible=mesh.count>0
  if(!mesh.visible)return
  // These pools rebuild the complete drawn prefix each update. Hidden slots
  // can be left on the GPU until they are drawn (and rewritten) again.
  uploadPrefix(mesh.instanceMatrix,mesh.count)
  uploadPrefix(mesh.geometry.attributes.hwOpacity,mesh.count)
}

export function radialFade(material,range){
  extend(material,['varying vec3 hwEye;','hwEye=(modelViewMatrix*vec4(position,1.)).xyz;'],
    ['varying vec3 hwEye; uniform float hwRange;','if(dissolve(length(hwEye),.72*hwRange,hwRange)) discard;'],
    'valley',{hwRange:range})
  return material
}
