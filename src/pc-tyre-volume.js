// A billboard is only a conservative raster proxy here. The actual density
// lives inside a sphere and is integrated along the perspective view ray.
// Rotate the density in world space so the camera cannot spin the smoke.
export const tyreVolumeVertex=`
  attribute vec4 origin,params;
  flat varying vec4 volume;
  flat varying vec4 mist;
  varying vec3 proxyEye;
  void main(){
    vec3 eye=(modelViewMatrix*vec4(origin.xyz,1.)).xyz;
    float d=-eye.z;
    // Keep near-lens billows out of the picture, with a stricter bound for
    // large puffs which could contain the camera.
    float fade=smoothstep(max(1.,origin.w*1.35),max(3.45,origin.w*2.7),d);
    mist=vec4(params.y*fade,params.zw,params.x);
    if(fade<=0.||params.y<=0.||origin.w<=0.){
      gl_Position=vec4(2.,2.,2.,1.);volume=vec4(0.);proxyEye=vec3(0.);return;
    }
    float r=origin.w,denom=max(.001,d*d-r*r);
    volume=vec4(eye,r);
    // Exact perspective tangent bounds of a sphere on its centre plane,
    // including the off-centre enlargements during landscape/camera turns.
    vec2 mid=eye.xy*d*d/denom;
    vec2 extent=r*d*sqrt(eye.xy*eye.xy+denom)/denom;
    proxyEye=vec3(mid+position.xy*extent,-d);
    gl_Position=projectionMatrix*vec4(proxyEye,1.);
  }`

// Both integrators use the same normalized spatial field. Explicit
// texture LOD is retained to keep samples valid inside the raymarch branches.
const densityGLSL=`
      vec2 uv=.41*vec2(p.x+.53*p.z,p.y-.38*p.z)+seed;
      float cloud=textureLod(clouds,uv,1.).r;
      float billow=smoothstep(.22,.72,cloud+.1*sin(dot(p,vec3(3.1,-2.5,4.7))+mist.w));
      float density=max(0.,1.-dot(p,p))*billow;`
const directLightGLSL=`
  uniform vec3 smokeSun;
  uniform sampler2D smokeDepth;
  uniform vec3 smokeProjection;
  uniform float smokeDepthLive;
  float densityAt(vec3 p,vec2 seed){${densityGLSL}
    return density;
  }
  float lightTransmission(vec3 p,vec3 lightRay,vec2 seed){
    // Solve the exit along the incident light ray through this same puff.
    // Midpoint quadrature samples its actual heterogeneous density, not
    // an analytic dark-side paint gradient or another shadow framebuffer.
    float pDotLight=dot(p,lightRay);
    float exitDistance=max(0.,-pDotLight+sqrt(max(0.,pDotLight*pDotLight+1.-dot(p,p))));
    const int lightSteps=3;
    float dl=exitDistance/float(lightSteps);
    vec3 lightSample=p+lightRay*dl*.5;
    float opticalDepth=0.;
    for(int j=0;j<lightSteps;j++){
      opticalDepth+=densityAt(lightSample,seed);
      lightSample+=lightRay*dl;
    }
    return exp(-2.15*mist.x*dl*opticalDepth);
  }
`
const volumeFragment=lit=>`
  uniform sampler2D clouds;
  uniform float wet,charged;
  flat varying vec4 volume;
  flat varying vec4 mist;
  varying vec3 proxyEye;
${lit?directLightGLSL:''}  void main(){
    vec3 ray=normalize(proxyEye), center=volume.xyz;
    float radius=volume.w;
    float t=dot(ray,center);
    vec3 offset=ray*t-center;
    float radius2=radius*radius;
    float halfChord2=radius2-dot(offset,offset);
    if(halfChord2<=0.||t<=0.)discard;
    // Ray/sphere intersection, with midpoint quadrature of heterogeneous
    // 3D density. Extinction is exponential in the integrated optical depth,
    // not in distance to a painted 2D silhouette.
    float halfChord=sqrt(halfChord2);
    float chord=halfChord*2./radius;
    vec3 localRay=transpose(mat3(viewMatrix))*ray;
    vec3 sampleAt=transpose(mat3(viewMatrix))*offset/radius-localRay*chord*.5;
${lit?`
    // The billboard centre is not a physical smoke surface. Clip the
    // integrated ray at the actual opaque depth (including intersections
    // inside the puff) and depth-test the front, not the centre plane.
    gl_FragDepth=gl_FragCoord.z;
    if(smokeDepthLive>.5){
      float entry=t-halfChord,exit=t+halfChord;
      float zRate=max(1.e-6,-ray.z);
      float raw=texelFetch(smokeDepth,ivec2(gl_FragCoord.xy),0).r;
      if(raw<1.){
        float sceneZ=smokeProjection.y/(raw*2.-1.+smokeProjection.x);
        exit=min(exit,sceneZ/zRate);
      }
      float first=max(entry,smokeProjection.z/zRate);
      if(exit<=first)discard;
      sampleAt+=localRay*((first-entry)/radius);
      chord=(exit-first)/radius;
      gl_FragDepth=clamp(.5*(1.-smokeProjection.x+smokeProjection.y/(first*zRate)),0.,1.);
    }
`:''}
    const int steps=6;
    float ds=chord/float(steps);
    sampleAt+=localRay*ds*.5;
    float c=cos(mist.w),s=sin(mist.w);
    mat2 curl=mat2(c,s,-s,c);
    vec2 seed=mix(vec2(.19,.59),vec2(.48,.26),mist.y)+mist.w*.09;
    vec3 reflected=mix(vec3(.74,.16,.51),vec3(.11,.47,.97),mist.y);
${lit?`
    // Authored world light transformed with the same curl as the density.
    // An absent light preserves the compact ambient-only appearance.
    float sunLength2=dot(smokeSun,smokeSun);
    bool hasDirect=sunLength2>.5;
    vec3 lightRay=smokeSun*inversesqrt(max(1.e-8,sunLength2));
    float mu=clamp(dot(localRay,lightRay),-1.,1.);
    // Bounded Henyey-Greenstein lobe (g=.35), normalized to its peak.
    float phase=pow(.4225/(1.1225-.70*mu),1.5);
    lightRay.xz=curl*lightRay.xz;
`:''}    float transmittance=1.;
    vec3 light=vec3(0.);
    for(int i=0;i<steps;i++){
      vec3 p=sampleAt;
      p.xz=curl*p.xz;
      // The texture is a repeatable noise field; the sampled depth and a
      // second independent spatial wave produce a 3D, advecting scalar.${densityGLSL}
      float absorption=1.-exp(-2.15*density*mist.x*ds);
      vec3 tint=mix(reflected,vec3(.68,.73,.92),.28+.61*cloud);
      tint=mix(tint,vec3(.18,.75,1.),wet*.68);
      tint+=charged*(reflected*.43+vec3(.08,.013,.047))*cloud;
      // Ambient attenuation varies through the medium rather than painting
      // an opaque dark outline. No claim of per-light smoke shadow maps.
${lit?`      float ambientGrade=.42+.32*cloud+.31*smoothstep(-1.,1.,p.y);
      if(hasDirect&&absorption>.0001){
        float incident=lightTransmission(p,lightRay,seed);
        // Ambient fill follows the established grade. Only direct irradiance
        // is extinguished along the sun path; alpha belongs to the view ray.
        tint*=vec3(.62*ambientGrade)+vec3(1.,.88,.75)*(.78*(.3+.7*phase)*incident);
      }else tint*=ambientGrade;
`:`      tint*=.42+.32*cloud+.31*smoothstep(-1.,1.,p.y);
`}      light+=transmittance*absorption*tint;
      transmittance*=1.-absorption;
      sampleAt+=localRay*ds;
    }
    float alpha=1.-transmittance;
    if(alpha<.001)discard;
    // Preserve the established standard alpha blend and render order.
    gl_FragColor=vec4(light/alpha,alpha);
  }`

// The expensive secondary integration is compiled only for the full tier.
// Existing PC volume and non-PC shader switching remain untouched.
export const tyreVolumeFragment=volumeFragment(false)
export const tyreVolumeLitFragment=volumeFragment(true)
