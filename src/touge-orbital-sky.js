// Fixed, world-space near Earth at a ~33° angular radius. A true sphere
// intersection gives every visible pixel a real surface normal/lat/long.
export const orbitalSkyPalette=Object.freeze([0x263e66,0x98d8ff,0x050b20,'Blue Marble · Orbital night'])

export const orbitalSkyGLSL=`
  uniform sampler2D earthAtlas;
  uniform float earthReady;
  float orbitHash(vec2 p){
    vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
    a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
  }
  float orbitNoise(vec2 p){
    vec2 i=floor(p),f=fract(p);
    vec2 w=f*f*(3.-2.*f);
    return mix(mix(orbitHash(i),orbitHash(i+vec2(1.,0.)),w.x),
      mix(orbitHash(i+vec2(0.,1.)),orbitHash(i+1.),w.x),w.y);
  }
  vec3 orbitalVoid(vec3 ray){
    vec2 az=vec2(atan(ray.x,-ray.z)*.15915494,ray.y);
    vec3 sky=mix(vec3(.026,.037,.081),vec3(.014,.019,.052),smoothstep(-.36,.62,ray.y));
    // World-space knots; a seamless domain instead of noise in azimuth.
    float lat=dot(ray,vec3(.305,.903,.303));
    if(abs(lat)<.455){
      vec2 p=vec2(dot(ray,vec3(.871,-.408,.271)),lat);
      float vapour=orbitNoise(p*vec2(5.3,9.1)+vec2(7.12,4.7));
      float silk=orbitNoise(p*vec2(13.9,19.5)+vec2(13.6,1.8));
      float band=1.-smoothstep(.028,.44,abs(lat+.122*(vapour-.55)));
      float broken=smoothstep(.22,.91,.66*vapour+.34*silk);
      vec3 nebula=mix(vec3(.093,.30,.445),vec3(.411,.144,.461),smoothstep(.24,.76,vapour));
      sky+=nebula*band*(.13+.47*broken)*(1.-.72*exp(-48.*abs(lat+.039*(silk-.5))));
      sky+=vec3(.12,.12,.258)*band*smoothstep(.56,.94,silk)*.53;
    }
    vec2 st=vec2(az.x*509.,az.y*211.);
    vec2 id=floor(st);id.x=mod(id.x,509.);
    float seed=orbitHash(id);
    vec2 centre=vec2(.17+.62*seed,.14+.72*fract(51.8*seed));
    float dist=length(fract(st)-centre);
    float radius=.063+.076*seed;
    float mote=1.-smoothstep(radius*.2,radius+.053,dist);
    float sparkle=step(.987,seed)*.10*exp(-10.*dist);
    vec3 star=mix(vec3(.57,.74,1.),vec3(1.,.79,.65),fract(seed*17.));
    sky+=step(.927,seed)*star*(mote*.68+sparkle)*(.57+.43*fract(seed*97.));
    // A small moon greets the reciprocal (uphill) route. The crescent is
    // lit by the same sun vector as Earth, and dark maria remain visible.
    const vec3 moon=vec3(.225008,.290180,.930174);
    float lunar=dot(ray,moon);
    float lunarAA=max(.000032,.7*fwidth(lunar));
    if(lunar>.9985){
      const float lunarLimb=.9994218;
      float shell=smoothstep(lunarLimb-lunarAA,lunarLimb+lunarAA,lunar);
      vec3 n=normalize(ray*(lunar-sqrt(max(0.,(lunar-lunarLimb)*(lunar+lunarLimb))))-moon);
      float light=smoothstep(-.06,.08,dot(n,vec3(-.599462,.469579,.648183)));
      float maria=orbitNoise(vec2(dot(n,vec3(.971,-.036,-.236)),dot(n,vec3(.043,.959,-.280)))*6.8);
      vec3 dust=mix(vec3(.527,.591,.689),vec3(.887,.886,.860),maria);
      sky=mix(sky,dust*(.09+.91*light),shell);
    }
    // Sub-code noise smooths the bottom of the display gamma ramp. It is
    // fixed on the output pixel grid; the world-space nebula never follows it.
    float q=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
    return sky+q*.0044;
  }
  vec2 orbitCoordinates(vec3 n){
    // Inclined orbit over the Americas at launch. Earth's atlas seam is
    // wrapped in longitude, never clamped through the visible Pacific.
    vec3 map=vec3(dot(n,vec3(.953,.303,0.)),dot(n,vec3(-.289,.910,-.300)),dot(n,vec3(-.091,.286,.954)));
    return vec2(atan(map.x,map.z)*.15915494+.230,asin(clamp(map.y,-1.,1.))*.318309886+.5);
  }
  vec2 orbitGradient(vec2 d){return vec2(d.x-floor(d.x+.5),d.y);}
  vec4 orbitalSample(vec2 uv){
    // Keep hardware trilinear mips at the wrap seam and pole. RGB is the
    // NASA albedo; cloud coverage uses alpha in [64,255].
    return textureGrad(earthAtlas,uv,orbitGradient(dFdx(uv)),orbitGradient(dFdy(uv)));
  }
  float orbitalCloud(float a){return clamp((255.*a-64.)/191.,0.,1.);}
  vec3 orbitalEarth(vec3 ray){
    const vec3 axis=vec3(-.188301,-.373194,-.908443);
    const float radius=.548;
    const float limb=.83647833;
    const vec3 sun=vec3(-.599462,.469579,.648183);
    float toward=dot(ray,axis);
    float aa=max(.00065,.66*fwidth(toward));
    if(toward<limb-.052)return orbitalVoid(ray);
    float side=toward-limb;
    float discriminant=max(0.,side*(toward+limb));
    float hit=toward-sqrt(discriminant);
    vec3 n=normalize(ray*hit-axis);
    float light=dot(n,sun);
    float day=smoothstep(-.11,.22,light);
    float rimlight=.33+.67*smoothstep(-.56,.63,light);
    vec3 atmosphere=mix(vec3(.065,.221,.570),vec3(.25,.65,1.),rimlight);
    vec3 rich=vec3(.081,.24,.46);
    float overcast=0.;
    if(earthReady>.5){
      vec4 ground=orbitalSample(orbitCoordinates(n));
      // A second view of alpha on a separate high-cloud shell. Both cloud
      // layers cost two samples total, no extra atlas or extra draw.
      vec3 high=normalize(ray*(toward-sqrt(discriminant+.00550))-axis);
      float upper=orbitalCloud(orbitalSample(orbitCoordinates(high)+vec2(.013,.005)).a);
      float lower=orbitalCloud(ground.a);
      float layer=smoothstep(.13,.96,lower)*.83;
      float cirrus=smoothstep(.24,.91,upper)*.34;
      float sea=smoothstep(.02,.29,ground.b-ground.r)*(1.-smoothstep(.42,.79,ground.r));
      vec3 albedo=mix(ground.rgb,ground.rgb*vec3(.89,1.07,1.23)+vec3(.008,.028,.045),sea);
      float gloss=pow(max(0.,dot(reflect(-sun,n),-ray)),24.)*sea;
      albedo+=vec3(.30,.39,.45)*gloss*(1.-layer)*.34;
      vec3 deck=mix(vec3(.63,.746,.848),vec3(.94,.965,.983),layer);
      rich=mix(albedo*(1.-.12*cirrus),deck,layer);
      rich=mix(rich,vec3(.81,.88,.95),cirrus);
      overcast=layer+cirrus*(1.-layer);
    }
    if(side< -aa){
      float glow=(.53*exp(side*180.)+.18*exp(side*63.))*smoothstep(-.052,-.030,side);
      return orbitalVoid(ray)+atmosphere*glow*rimlight;
    }
    float daylight=.41+.59*sqrt(max(0.,light));
    vec3 night=rich*vec3(.092,.17,.29)+vec3(.012,.020,.038);
    vec3 globe=mix(night,rich*daylight,day);
    // Warm thin twilight, plus smooth optical haze stronger near tangent.
    globe+=vec3(.254,.111,.048)*exp(-abs(light+.048)*16.)*(.25+.15*overcast);
    float path=clamp(1.-sqrt(discriminant)/radius,0.,1.);
    globe=mix(globe,atmosphere,(.085+.60*path*path*path)*rimlight);
    globe+=atmosphere*.18*exp(-abs(side)*255.)*rimlight;
    if(side>aa)return globe;
    float edge=smoothstep(-aa,aa,side);
    return mix(orbitalVoid(ray)+atmosphere*.60*rimlight,globe,edge);
  }
`
