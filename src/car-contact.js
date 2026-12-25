import {InstancedMesh,Mesh,PlaneGeometry,ShaderMaterial} from 'three'

const desktopMaterials=new WeakMap()
let geometry,legacy

export const contactProfile=device=>device.ios||device.android?null:{value:0}
export function updateContactProfile(profile,quality,pressure,plan){
  if(profile)profile.value=+(!pressure&&!plan.lowFx&&!plan.eco&&plan.shadows!=='off'&&
    (quality==='high'||quality==='ultra'))
}

function shadowMaterial(profile,airborne=false){
  const uniforms=airborne?{shade:{value:1}}:profile?{contactDetail:profile}:{}
  const strength=airborne?'dark*.78*shade':profile?'alpha':'dark*.93'
  return new ShaderMaterial({
    transparent:true,depthWrite:false,uniforms,
    vertexShader:`
      varying vec2 coord;
      varying float opacity;
      void main(){
        coord=uv-.5;
        vec4 p=vec4(position,1.);
        #ifdef USE_INSTANCING
          p=instanceMatrix*p;
        #endif
        gl_Position=projectionMatrix*modelViewMatrix*p;
        opacity=1.-smoothstep(42.,116.,gl_Position.w);
      }
    `,
    fragmentShader:`
      ${airborne?'uniform float shade;':profile?'uniform float contactDetail;':''}
      varying vec2 coord;
      varying float opacity;
      void main(){
        vec2 p=abs(coord)*vec2(3.21,5.81);
        vec2 d=max(p-vec2(.648,1.63),0.);
        float dark=1.-smoothstep(.1,.94,length(d));
        ${profile?`float alpha=dark*.93;
        if(contactDetail>.5){
          // A soft undertray and four separate patches on the actual
          // wheel track/base, inside the original penumbra and quad.
          vec2 tub=max(p-vec2(.65,1.73),0.);
          vec2 tire=(p-vec2(.86,1.38))*vec2(2.64,2.77);
          float chassis=.40*(1.-smoothstep(.011,.49,dot(tub,tub)));
          float wheel=.72*(1.-smoothstep(.10,1.,dot(tire,tire)));
          alpha+=(1.-alpha)*max(chassis,wheel);
        }`:''}
        // Contact is occlusion, not a local light source. Alpha-blending
        // black attenuates the existing road/light colour without injecting
        // blue into dark asphalt. Lamps and exhaust keep their own passes.
        gl_FragColor=vec4(0.,0.,0.,${strength}*opacity);
      }
    `
  })
}

function contactMesh(material,capacity){
  geometry??=new PlaneGeometry(3.21,5.81).rotateX(-Math.PI/2)
  const mesh=capacity?new InstancedMesh(geometry,material,capacity):new Mesh(geometry,material)
  if(!capacity)mesh.position.y=.018
  mesh.renderOrder=-2
  return mesh
}

export function contact(capacity=0,profile=null){
  if(!profile||capacity)return contactMesh(legacy??=shadowMaterial(null),capacity)
  let material=desktopMaterials.get(profile)
  if(!material){material=shadowMaterial(profile);desktopMaterials.set(profile,material)}
  return contactMesh(material,0)
}

export const airborneContact=()=>contactMesh(shadowMaterial(null,true),0)
