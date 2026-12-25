import * as T from 'three'
import {pcShadowGLSL} from './pc-shadows.js'

// Six depth-tested samples of participating air (three on mobile-safe), back to front in
// one transparent draw. The perspective grid evaluates scattering at vertices,
// not six times per pixel. No scene-color/depth readback or offscreen targets.
const fullBounds=[4,12,25,46,76,120,182]
// Each mobile slab combines two neighbouring intervals, preserving total
// path length and the thickness-weighted centre of the paired samples.
// This halves maximum transparent overdraw, not the optical thickness.
const mobileBounds=[4,25,76,182]
const columns=32,rows=16
function slices(bounds){
  const stride=columns+1,count=stride*(rows+1)*(bounds.length-1)
  const position=new Float32Array(count*3),thickness=new Float32Array(count)
  const indices=new Uint16Array(columns*rows*6*(bounds.length-1))
  let v=0,i=0
  for(let layer=bounds.length-2;layer>=0;layer--){
    const start=v,z=.5*(bounds[layer]+bounds[layer+1]),dz=bounds[layer+1]-bounds[layer]
    for(let y=0;y<=rows;y++)for(let x=0;x<=columns;x++,v++){
      position[v*3]=2*x/columns-1;position[v*3+1]=2*y/rows-1;position[v*3+2]=z
      thickness[v]=dz
    }
    for(let y=0;y<rows;y++)for(let x=0;x<columns;x++){
      const a=start+y*stride+x
      indices[i++]=a;indices[i++]=a+1;indices[i++]=a+stride
      indices[i++]=a+1;indices[i++]=a+stride+1;indices[i++]=a+stride
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(position,3))
  geo.setAttribute('thickness',new T.BufferAttribute(thickness,1))
  geo.setIndex(new T.BufferAttribute(indices,1))
  return geo
}

const vertexShader=shadowed=>`
  ${shadowed?pcShadowGLSL:''}
  attribute float thickness;
  uniform float seconds,dry;
  uniform vec3 sunlight;
  varying vec4 medium;
  void main(){
    // Invert the actual off-centre projection (driver camera, view offset,
    // landscape and portrait). The slice's projected depth still tests against
    // scene geometry; the backdrop cannot haze the car through its depth.
    vec2 slopes=(position.xy+projectionMatrix[2].xy)/
      vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
    vec3 sight=vec3(slopes,-1.);
    vec3 delta=transpose(mat3(viewMatrix))*sight*position.z;
    vec3 world=cameraPosition+delta;
    gl_Position=projectionMatrix*vec4(sight*position.z,1.);
    vec2 p=world.xz*.054;
    float mist=.67+.19*sin(p.x+.31*p.y+seconds*.11)+.14*sin(p.y*.77-seconds*.08);
    // Keep a shallow, forward-visible layer even on elevated passes.
    float localHeight=1.-smoothstep(-2.,64.,delta.y);
    float density=dry*mist*(.00035+.0013*localHeight);
    float alpha=1.-exp(-density*thickness*length(sight));
    vec3 scattering=vec3(.18,.16,.25);
    if(sunlight.y>.02){
      // Project each 3D sample along the authored sun direction onto a
      // drifting procedural cloud field. Clearings illuminate columns of fog.
      // On the desktop path, the existing cascade maps independently test
      // the sun-to-medium path. Camera depth still tests the view-to-medium path.
      vec2 cloud=(world.xz-world.y*sunlight.xz/sunlight.y)*.048;
      cloud+=vec2(.047,-.032)*seconds;
      float aperture=.55*sin(cloud.x+.46*cloud.y)+.3*cos(.71*cloud.y)+.15*sin(1.71*cloud.x-.89*cloud.y);
      float facing=max(0.,dot(normalize(delta),sunlight));
      float shafts=smoothstep(.04,.67,aperture)*(.18+.82*facing*facing);
      ${shadowed?`
      // pcShadow is a ground-shading multiplier: its 0.56 extinction
      // coefficient leaves artistic fill at full occlusion. Recover
      // incident visibility for the direct scattering term; ambient and
      // the integrated extinction remain independent of shadow.
      if(shafts>.002)
        shafts*=clamp(1.-(1.-pcShadow(world))/(.56*max(pcShadowStrength,1.e-4)),0.,1.);
      `:''}
      scattering+=vec3(1.25,.67,.29)*shafts;
    }
    medium=vec4(scattering*alpha,alpha);
  }`
const fragmentShader=`
  varying vec4 medium;
  void main(){gl_FragColor=medium;}`

// The caller owns one controller per renderer, not one per route or frame.
// No allocation, shader creation or draw occurs for never-enabled presets.
// 'sun' is an optional normalized WORLD direction. Omit it for an unauthored
// sun, eclipsed sky or space scene; this prevents invented off-axis beams.
export function makePcAtmosphere({mobileSafe=false}={}){
  let mesh,shadowUniforms
  function setShadows(uniforms){
    // Compact devices retain their exact prior shader, and never sample
    // shadow maps from the atmospheric pass. Desktop shares references,
    // not textures/copies, with the same renderer's existing light prepass.
    if(mobileSafe||uniforms===shadowUniforms)return
    if(mesh){
      const material=mesh.material
      if(shadowUniforms)for(const key of Object.keys(shadowUniforms))delete material.uniforms[key]
      Object.assign(material.uniforms,uniforms)
      material.vertexShader=vertexShader(!!uniforms)
      material.needsUpdate=true
    }
    shadowUniforms=uniforms
  }
  function disable(){
    if(!mesh)return
    mesh.removeFromParent()
    mesh.geometry.dispose()
    mesh.material.dispose()
    mesh=undefined
  }
  function update(scene,enabled,seconds,submersion=0,sun=null){
    if(!enabled){disable();return}
    const dry=1-T.MathUtils.clamp(submersion,0,1)
    if(dry<.001){if(mesh)mesh.visible=false;return}
    if(!mesh){
      const uniforms={seconds:{value:0},dry:{value:1},sunlight:{value:new T.Vector3()},...shadowUniforms}
      const material=new T.ShaderMaterial({uniforms,vertexShader:vertexShader(!!shadowUniforms),fragmentShader,
        transparent:true,premultipliedAlpha:true,depthTest:true,depthWrite:false,toneMapped:false})
      mesh=new T.Mesh(slices(mobileSafe?mobileBounds:fullBounds),material)
      mesh.name='PC atmospheric scattering'
      mesh.frustumCulled=mesh.matrixAutoUpdate=mesh.matrixWorldAutoUpdate=false
      // The opaque pass already populated depth. Draw before transparent
      // glass, precipitation and dashboard additions, never over the HUD.
      mesh.renderOrder=-10000
    }
    if(mesh.parent!==scene)scene.add(mesh)
    mesh.visible=true
    const u=mesh.material.uniforms
    u.seconds.value=seconds;u.dry.value=dry
    if(sun)u.sunlight.value.copy(sun)
    else u.sunlight.value.set(0,0,0)
  }
  return {update,setShadows,dispose:disable}
}
