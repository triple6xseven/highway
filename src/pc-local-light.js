import {Vector4} from 'three'

// A small forward-rendered light list, shared by static and dynamic
// materials. The City updates it from the actually submitted street props.
// A zero count is an exact bypass, including after leaving the City.
export function localLightUniforms(owner){
  owner.pcLocalLights??={value:[new Vector4(),new Vector4(),new Vector4()]}
  owner.pcLocalLightCount??={value:0}
  owner.pcLocalLightBounds??={value:new Vector4()}
  return {pcLocalLights:owner.pcLocalLights,pcLocalLightCount:owner.pcLocalLightCount,pcLocalLightBounds:owner.pcLocalLightBounds}
}

// One irradiance/BRDF function for deck, masonry and clear-coated paint.
// Reflectance is supplied in linear RGB. Lambert diffuse + bounded
// Cook–Torrance GGX specular, using the same actual light location and
// intensity as the participating medium. This forward list is not a
// deferred G-buffer, a local shadow map or screen-space ray trace.
export const localLightGLSL=`
  uniform vec4 pcLocalLights[3];
  uniform int pcLocalLightCount;
  uniform vec4 pcLocalLightBounds;
  bool localLightNear(vec3 world){
    return pcLocalLightCount>0&&all(greaterThanEqual(world.xz,pcLocalLightBounds.xy))&&
      all(lessThanEqual(world.xz,pcLocalLightBounds.zw));
  }
  vec3 localDirectLight(vec3 albedo,vec3 world,vec3 normal,vec3 toEye,float roughness,float metal){
    if(!localLightNear(world)||!(dot(normal,normal)>.001&&dot(toEye,toEye)>.001))return vec3(0.);
    vec3 outLight=vec3(0.);
    vec3 color=clamp(albedo,0.,1.);
    float nv=max(.025,dot(normal,toEye));
    float a=clamp(roughness,.19,1.);float a2=a*a*a*a;
    float k=(a+1.)*(a+1.)*.125;
    float viewVisibility=nv/(nv*(1.-k)+k);
    vec3 F0=mix(vec3(.04),color,metal);
    for(int i=0;i<3;i++){
      if(i>=pcLocalLightCount)break;
      vec4 lamp=pcLocalLights[i];
      vec3 d=lamp.xyz-world;
      float d2=dot(d,d);
      if(d2>=18.*18.||d2<.0001||lamp.w<=.001)continue;
      float inv=inversesqrt(d2);
      vec3 L=d*inv;
      float nl=max(0.,dot(normal,L));
      if(nl<=.001)continue;
      // The bulb's downward fixture has a soft angular distribution.
      // A restrained lateral component lets walls catch nearby light.
      float down=smoothstep(-.18,.75,L.y);
      float edge=1.-smoothstep(10.*10.,18.*18.,d2);
      float irradiance=lamp.w*edge*(.23+.77*down)*9./(1.+d2*.09);
      vec3 H=L+toEye;
      H*=inversesqrt(max(1.e-7,dot(H,H)));
      float nh=max(0.,dot(normal,H)),vh=clamp(dot(toEye,H),0.,1.);
      float fr=1.-vh;fr*=fr;fr*=fr*(1.-vh);
      vec3 F=F0+(1.-F0)*fr;
      float den=nh*nh*(a2-1.)+1.;
      float D=a2/(3.14159265*max(1.e-7,den*den));
      float G=viewVisibility*nl/(nl*(1.-k)+k);
      vec3 spec=F*min(3.,D*G/max(.001,4.*nv*nl));
      vec3 diffuse=color*(1.-F)*(1.-metal)*.318309886;
      outLight+=vec3(1.,.53,.22)*(diffuse+spec)*irradiance*nl;
    }
    return outLight;
  }
`
