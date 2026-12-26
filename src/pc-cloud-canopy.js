// One periodic, advected cloud field shared by a sky deck and the
// existing atmospheric light samples. The deck is a two-layer procedural
// approximation, not a raymarched volume or a new offscreen pass.
export const pcCloudFieldGLSL=`
  float pcCloudField(vec2 world,float time){
    // Integer cycles divide the 2160m City wrap. World-space warping
    // breaks up the broad billows without a noise texture in the fog pass.
    vec2 p=world*.002908882+vec2(.004,-.003)*time;
    float warp=.74*sin(2.*p.x-2.*p.y)+.36*cos(3.*p.y+p.x);
    return .50+.24*sin(3.*p.x+2.*p.y+warp)+.16*cos(p.x-4.*p.y-.56*warp)+
      .10*sin(5.*p.x+3.*p.y+1.23*warp);
  }
  float pcCloudClearance(vec3 world,vec3 sun,float time,float travel){
    vec2 hit=world.xz+(420.-world.y)*sun.xz/max(.025,sun.y)-vec2(0.,travel);
    return 1.-smoothstep(.42,.72,pcCloudField(hit,time));
  }
`
export const pcCloudCanopyGLSL=pcCloudFieldGLSL+`
  uniform float pcAerialFx;
  vec3 pcCloudCanopy(vec3 base,vec3 ray,vec3 sun,float time,float travel,float night,float weather){
    if(pcAerialFx<.5||ray.y<.045||cameraPosition.y>400.)return base;
    // Two different world-space planes, with lower clouds darkening their
    // undersides and upper wisps softly catching light. One existing noise
    // atlas tap per layer adds fine volume-like breakup; no new sampler.
    vec2 h0=cameraPosition.xz+ray.xz*(420.-cameraPosition.y)/ray.y-vec2(0.,travel);
    vec2 h1=cameraPosition.xz+ray.xz*(680.-cameraPosition.y)/ray.y-vec2(0.,travel);
    float field0=pcCloudField(h0,time);
    float field1=pcCloudField(h1+vec2(177.,-83.),time*.74);
    float threshold=mix(.50,.37,weather);
    // Mapped detail lies in [-.5,.5]. Outside these intervals the
    // coverage and silver edge are both already exactly settled; skip
    // texture fetches and all lighting on completely clear sky.
    if(field0<=threshold-.28&&field1<=.435)return base;
    if(field0>threshold-.28&&field0<threshold+.38)
      field0+=(textureLod(rough,h0*.0032,2.).g-.5)*.32;
    if(field1>.435&&field1<.895)
      field1+=(textureLod(rough,h1*.0021,2.).b-.5)*.27;
    float lower=smoothstep(threshold,threshold+.22,field0);
    float upper=smoothstep(.57,.76,field1);
    float edge=smoothstep(threshold-.12,threshold+.08,field0)*(1.-lower);
    float fade=smoothstep(.045,.15,ray.y);
    float toward=max(0.,dot(ray,sun));
    float glow=pow(toward,5.)*(1.-night);
    // Keep an authored sun disk legible rather than a solid sky stencil.
    float solarClear=1.-.78*smoothstep(.969,.9997,toward);
    vec3 neutral=mix(vec3(.12,.12,.19),vec3(.39,.27,.25),1.-night);
    vec3 lowerTint=mix(base*.54,neutral,.56)+vec3(.39,.25,.13)*glow*.42;
    vec3 upperTint=mix(base,vec3(.66,.53,.49),.22*(1.-night))*.94;
    vec3 outColor=mix(base,upperTint,upper*.43*fade*solarClear);
    outColor=mix(outColor,lowerTint,lower*.72*fade*solarClear);
    outColor+=vec3(.62,.39,.19)*edge*glow*.36*fade*solarClear;
    return outColor;
  }
`
