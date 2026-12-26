import * as T from 'three'
import {pcShadowGLSL} from './pc-shadows.js'
import {pcCloudFieldGLSL} from './pc-cloud-canopy.js'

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
  ${pcCloudFieldGLSL}
  attribute float thickness;
  uniform float seconds,dry,localAir,travel;
  uniform vec4 aerial; // enhanced depth, weather, optical sun power, real shadow axis
  // Rigid WORLD -> presented chassis. The headlight pair is evaluated in
  // metres and follows yaw/grade/bank, including first-person and jumps.
  uniform mat4 worldToCar;
  uniform vec3 bankTint;
  uniform vec4 warmBeacon;
  uniform vec4 streetLights[3];
  uniform vec3 sunlight;
  varying vec4 medium,beamSample;
  varying float beamAlpha;
  void main(){
    beamSample=vec4(0.);float beamWeight=1.;
    // Invert the actual off-centre projection (driver camera, view offset,
    // landscape and portrait). The slice's projected depth still tests against
    // scene geometry; the backdrop cannot haze the car through its depth.
    vec2 slopes=(position.xy+projectionMatrix[2].xy)/
      vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
    vec3 sight=vec3(slopes,-1.);
    vec3 delta=transpose(mat3(viewMatrix))*sight*position.z;
    vec3 world=cameraPosition+delta;
    gl_Position=projectionMatrix*vec4(sight*position.z,1.);
    vec2 p=(world.xz-vec2(0.,travel))*.054;
    float mist=.67+.19*sin(p.x+.31*p.y+seconds*.11)+.14*sin(p.y*.77-seconds*.08);
    // Keep a shallow, forward-visible layer even on elevated passes.
    float localHeight=1.-smoothstep(-2.,64.,delta.y);
    float density=dry*mist*(.00035+.0013*localHeight);
    vec3 scattering=vec3(.18,.16,.25);
    if(localAir>.5){
      // Low mist separates the first stand of trees from the next one.
      // Keep gaps between veils rather than tinting the whole frame. The
      // station offset keeps their phase on the road as its origin moves.
      float curl=sin(.71*p.x+1.23*p.y+.18*world.y+seconds*.095);
      float veil=smoothstep(.51,.91,mist+.17*curl);
      // A thin, uneven inversion layer separated by clear air. Keep it
      // below the skyline; glints on the bonnet and sky are not "graded".
      float fold=.29*world.y+1.6*mist+.83*curl;
      float shelf=1.-smoothstep(.18,.86,abs(sin(fold)));
      float bank=veil*shelf*(1.-smoothstep(2.,21.,delta.y));
      density*=1.+3.45*bank;
      scattering=mix(scattering,bankTint,.86*bank);
      // A low-beam twin fan; the lateral and vertical cutoffs have
      // different widths. Suspended droplets reveal the beam. No billboard
      // edge, additive fullscreen wash, extra pass, or extra shadow taps.
      vec3 car=(worldToCar*vec4(world,1.)).xyz;
      // Carry the continuous chassis coordinate to the fragment. The
      // narrow bright beam must not be sampled only on the coarse 32x16
      // grid, where a lit vertex becomes a floating polygon/grey square.
      beamSample=vec4(car,mist);
      // The emissive shrine jewel is a real world position, not a halo
      // glued to the lens. Shape its light into a soft pool below the gem.
      if(warmBeacon.w>0.){
        vec3 local=world-warmBeacon.xyz;
        vec3 q=vec3(local.x*.105,(local.y+2.4)*.140,local.z*.105);
        float pool=max(0.,1.-dot(q,q));
        scattering+=vec3(1.,.34,.095)*(7.*pool*pool*warmBeacon.w);
      }
    }
    if(aerial.x>.5){
      // A low-frequency tensor in world space, not in screen space.
      // Two height-separated strata: the inverse layer hugs the valley
      // and the higher broken shelf leaves clear intervals between them.
      vec2 q=(world.xz-vec2(0.,travel))*.030;
      float wind=seconds*.032;
      float contour=sin(q.x*.87+q.y*.37+wind)+.55*sin(q.y*.91-q.x*.28-wind*.72);
      float stockHeight=2.2*sin(q.x*.68+q.y*.46)+1.2*sin(q.y*1.3-wind);
      float low=exp(-abs(delta.y+3.-stockHeight)*.115);
      float upper=exp(-abs(delta.y-13.-4.4*contour)*.105);
      float drift=smoothstep(-.76,1.08,contour);
      float distant=smoothstep(19.,66.,position.z);
      float bank=distant*(.22+.78*drift)*low;
      float shelf=distant*(1.-drift)*upper;
      float moisture=1.+1.45*aerial.y;
      density+=dry*moisture*(.00085*distant+.0046*bank+.0022*shelf);
      // Scatter the authored local atmospheric spectrum, with a neutral
      // component to preserve rather than globally boost scene saturation.
      float luminance=dot(bankTint,vec3(.2126,.7152,.0722));
      vec3 airTint=mix(vec3(luminance),bankTint,.72);
      float aerialMix=clamp(distant*.56+.38*bank+.23*shelf,0.,.94);
      scattering=mix(scattering,airTint,aerialMix);beamWeight=1.-aerialMix;
    }
    // Actual street bulbs scatter warm light into a soft downward cone.
    // No fullscreen lighting pass, billboard quad, or shadow-map sample.
    // Each slab evaluates at vertices; the existing opaque depth rejects
    // fog behind solid foreground objects. Ignore distant/inactive slots.
    for(int i=0;i<3;i++){
      vec4 lamp=streetLights[i];
      if(lamp.w>.001){
        vec3 rel=world-lamp.xyz;
        float fall=-rel.y;
        float radius=2.1+max(0.,fall)*1.45;
        float radial=dot(rel.xz,rel.xz)/(radius*radius);
        float beam=max(0.,1.-radial)*smoothstep(-2.,.65,fall)*
          (1.-smoothstep(8.,16.,fall));
        float distance2=dot(rel,rel);
        float local=lamp.w*beam*beam/(1.+distance2*.014);
        // Wide-angle scattering in suspended haze around the same bulb,
        // important when compact depth samples straddle the narrow cone.
        // Cut off smoothly in world metres; the sky is not globally tinted.
        vec3 ray=normalize(delta),toLamp=lamp.xyz-cameraPosition;
        float along=dot(toLamp,ray);
        float lateral2=max(0.,dot(toLamp,toLamp)-along*along);
        float gap=length(delta)-along;
        float halo=step(0.,along)*(1.-smoothstep(2.*2.,10.*10.,lateral2))*
          (1.-smoothstep(7.*7.,24.*24.,gap*gap));
        scattering+=vec3(1.,.51,.19)*(8.5*local+.72*lamp.w*halo*halo);
      }
    }
    float alpha=1.-exp(-density*thickness*length(sight));
    if(sunlight.y>.02){
      // Project each 3D sample along the authored sun direction onto a
      // drifting procedural cloud field. Clearings illuminate columns of fog.
      // On the desktop path, the existing cascade maps independently test
      // the sun-to-medium path. Camera depth still tests the view-to-medium path.
      vec2 cloud=(world.xz-world.y*sunlight.xz/sunlight.y)*.048;
      cloud+=vec2(.047,-.032)*seconds;
      float aperture=.55*sin(cloud.x+.46*cloud.y)+.3*cos(.71*cloud.y)+.15*sin(1.71*cloud.x-.89*cloud.y);
      if(aerial.x>.5){
        // The same cloud openings that are visible in the sky now control
        // the direct-light path through the existing camera depth slabs.
        aperture=pcCloudClearance(world,sunlight,seconds,travel);
      }
      float facing=max(0.,dot(normalize(delta),sunlight));
      float shafts=(aerial.x>.5?smoothstep(.46,.93,aperture):smoothstep(.04,.67,aperture))*(.18+.82*facing*facing);
      ${shadowed?`
      // pcShadow is a ground-shading multiplier: its 0.56 extinction
      // coefficient leaves artistic fill at full occlusion. Recover
      // incident visibility for the direct scattering term; ambient and
      // the integrated extinction remain independent of shadow.
      if(shafts>.002&&aerial.w>.5)
        shafts*=clamp(1.-(1.-pcShadow(world))/(.56*max(pcShadowStrength,1.e-4)),0.,1.);
      `:''}
      if(aerial.x>.5){
        // An anisotropic lobe makes the authored sunlight read as
        // directional volumes without tracking the display or painting a
        // glow over the player. Keep diffuse cloud clearance less bright.
        float lobe=pow(facing,9.);
        float slit=smoothstep(.35,.78,aperture)*(1.-smoothstep(.88,1.0,aperture));
        scattering+=aerial.z*(vec3(.98,.66,.42)*shafts*(.47+.90*lobe)
          +vec3(.72,.49,.30)*slit*(.06+.40*lobe));
      }else scattering+=vec3(1.25,.67,.29)*shafts;
    }
    medium=vec4(scattering*alpha,alpha);beamAlpha=alpha*beamWeight;
  }`
const fragmentShader=`
  uniform float localAir;
  varying vec4 medium,beamSample;
  varying float beamAlpha;
  void main(){
    vec3 rgb=medium.rgb;
    // Keep broad fog and sunlight on the existing vertex grid. Only
    // evaluate sharp headlight illumination inside its bounded fan.
    float reach=-beamSample.z-2.;
    if(localAir>.5&&reach>0.&&reach<43.){
      vec2 delta=abs(vec2(abs(beamSample.x)-(.73+.026*reach),beamSample.y-(.68-.012*reach)));
      vec2 bounds=vec2(.49+.18*reach,.37+.060*reach);
      if(delta.x<bounds.x&&delta.y<bounds.y){
        vec2 q=delta/bounds;
        float section=max(0.,1.-dot(q,q));
        float strength=section*section*smoothstep(0.,2.2,reach)*
          (1.-smoothstep(6.,43.,reach))*(.48+.85*beamSample.w);
        rgb+=vec3(.78,.93,1.)*(9.*strength*beamAlpha);
      }
    }
    gl_FragColor=vec4(rgb,medium.a);
  }`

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
  function update(scene,enabled,seconds,submersion=0,sun=null,car=null,travel=0,streetLights=null,depthStyle=0,weatherFog=0,sunPower=1,shadowAxis=true){
    if(!enabled){disable();return}
    const dry=1-T.MathUtils.clamp(submersion,0,1)
    if(dry<.001){if(mesh)mesh.visible=false;return}
    if(!mesh){
      const uniforms={seconds:{value:0},dry:{value:1},sunlight:{value:new T.Vector3()},
        localAir:{value:0},travel:{value:0},aerial:{value:new T.Vector4(0,0,1,1)},worldToCar:{value:new T.Matrix4()},bankTint:{value:new T.Color()},warmBeacon:{value:new T.Vector4()},streetLights:{value:[new T.Vector4(),new T.Vector4(),new T.Vector4()]},...shadowUniforms}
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
    u.localAir.value=car?1:0;u.travel.value=travel
    u.aerial.value.set(depthStyle,T.MathUtils.clamp(weatherFog,0,1),T.MathUtils.clamp(sunPower,0,1),+shadowAxis)
    for(let i=0;i<3;i++){
      const target=u.streetLights.value[i],light=streetLights?.[i]
      if(light&&light.w>0)target.copy(light)
      else target.w=0
    }
    if(car||depthStyle>.5){
      // Take the colour from the authored horizon (City publishes its
      // dynamically blended sRGB triplet rather than scene.fog.color).
      const haze=scene.userData.pcAirHaze
      if(haze)u.bankTint.value.setRGB(haze.x,haze.y,haze.z,T.SRGBColorSpace)
      else if(scene.fog?.color)u.bankTint.value.copy(scene.fog.color)
      else u.bankTint.value.setRGB(.18,.16,.25)
      // Preserve the local hue. Near-black fog is an extinction colour,
      // not the brightness of airborne droplets illuminated by the skyline.
      const tint=u.bankTint.value
      tint.multiplyScalar(.63/(.055+Math.max(tint.r,tint.g,tint.b))).addScalar(.09)
    }
    if(car){
      car.updateWorldMatrix(true,false)
      u.worldToCar.value.copy(car.matrixWorld).invert()
      const beacon=u.warmBeacon.value
      beacon.w=0
      scene.userData.pcAirBeacon?.(car.position,beacon)
    }
    if(sun)u.sunlight.value.copy(sun)
    else u.sunlight.value.set(0,0,0)
  }
  return {update,setShadows,dispose:disable}
}
