// Fixed orbital direction (absolute heading ~-12°). The globe is a sphere
// intersection, not a billboard: the near limb, normal and terminator agree.
export const orbitalSkyPalette=Object.freeze([0x26456c,0x92d8ff,0x030916,'Earth limb · Orbital night'])

export const orbitalSkyGLSL=`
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
    // One world-locked dusty ribbon. Stars retain point cores at the
    // normal driving resolution, rather than a shimmering noise field.
    vec3 sky=mix(vec3(.017,.029,.064),vec3(.006,.010,.030),smoothstep(-.28,.6,ray.y));
    float latitude=dot(ray,vec3(.30,.921,.25));
    if(abs(latitude)<.31){
      float g=orbitNoise(vec2(az.x*13.8,latitude*23.)+vec2(4.29,1.8));
      float ribbon=(1.-smoothstep(.028,.29,abs(latitude+.073*(g-.5))));
      float dust=smoothstep(.22,.91,g);
      sky+=mix(vec3(.102,.19,.36),vec3(.27,.151,.30),dust)*ribbon*(.14+.27*dust);
    }
    vec2 st=vec2(az.x*508.,az.y*212.);
    vec2 id=floor(st);
    id.x=mod(id.x,508.);
    float seed=orbitHash(id);
    vec2 centre=vec2(.17+.62*seed,.14+.72*fract(51.8*seed));
    float dist=length(fract(st)-centre);
    float radius=.07+.085*seed;
    float mote=1.-smoothstep(radius*.23,radius+.047,dist);
    vec3 star=mix(vec3(.68,.81,1.),vec3(1.,.79,.65),fract(seed*17.));
    sky+=step(.923,seed)*star*(mote*.81+.055*exp(-7.9*dist))*(.53+.47*fract(seed*97.));
    return sky;
  }
  vec3 orbitalEarth(vec3 ray){
    // Angular radius 34°, high enough to read as a whole horizon in Chase.
    const vec3 axis=vec3(-.188301,-.373194,-.908443);
    const float radius=.548;
    const float limb=.83647833;
    const vec3 sun=vec3(-.599467,.469583,.648189);
    float toward=dot(ray,axis);
    // Differentiate before the opaque-Earth shortcut to keep the limb AA.
    float aa=max(.00065,.66*fwidth(toward));
    if(toward<limb-.043)return orbitalVoid(ray);
    float side=toward-limb;
    float silhouette=smoothstep(-aa,aa,side);
    float rimlight=.42+.58*smoothstep(-.45,.76,dot(ray,vec3(-.83,.21,.51)));
    vec3 atmosphere=mix(vec3(.093,.30,.71),vec3(.33,.73,1.),rimlight);
    if(side< -aa){
      vec3 vacuum=orbitalVoid(ray);
      float halo=.75*exp(side*193.)+.18*exp(side*64.);
      return vacuum+atmosphere*halo*rimlight;
    }
    float hit=toward-sqrt(max(0.,(toward-limb)*(toward+limb)));
    vec3 n=normalize(ray*hit-axis);
    // Earth-scale masses with short, broken bays and island shelves. Two
    // frequency bands share one projection; clouds have a separate flow.
    vec2 map=vec2(dot(n,vec3(.934,.23,-.27)),dot(n,vec3(-.20,.951,.235)));
    float drift=orbitNoise(map*6.7+vec2(17.37,5.93));
    float coast=orbitNoise(map*17.+vec2(8.7,2.4));
    float west=dot(n,vec3(-.45,.515,.729))-.939;
    float cape=dot(n,vec3(-.235,.185,.954))-.974;
    float east=dot(n,vec3(.54,.24,.805))-.938;
    float archipelago=dot(n,vec3(.14,.57,.81))-.983;
    float continental=max(max(west,cape),max(east,archipelago))+.102*(drift-.53)+.044*(coast-.5);
    float land=smoothstep(-.004,.012,continental);
    float shoal=(1.-smoothstep(.008,.049,abs(continental+.021)))*(1.-land);
    float oceanTexture=.56*drift+.44*coast;
    vec3 sea=mix(vec3(.046,.205,.486),vec3(.158,.459,.711),oceanTexture);
    sea=mix(sea,vec3(.14,.64,.68),shoal*.71);
    float vegetation=clamp(.24+.60*drift-.18*map.y,0.,1.);
    vec3 ground=mix(vec3(.54,.47,.29),vec3(.18,.355,.245),vegetation);
    ground=mix(ground,vec3(.67,.69,.60),smoothstep(.63,.91,n.y)*.65);
    vec3 surface=mix(sea,ground,land);
    // Stretch and fold the high clouds independently of land contours.
    // Keep broad weather belts, but break their silhouettes into narrow
    // stratus banks. Same two noise samples, smaller longitudinal cells;
    // a weak, directional shear avoids stretched plastic-looking lobes.
    vec2 winds=vec2(map.x+map.y*.63+.071*drift,map.y-.18*map.x+.046*coast);
    float broad=orbitNoise(winds*vec2(15.6,23.2)+vec2(23.,4.7));
    float wisps=orbitNoise(winds*vec2(37.8,66.1)+vec2(11.9,2.6));
    float clouds=smoothstep(.448,.745,.58*broad+.42*wisps)*(1.-.19*smoothstep(.5,.8,coast));
    vec3 cloud=mix(vec3(.64,.735,.826),vec3(.98,.981,.955),wisps);
    surface=mix(surface,cloud,clouds*.94);
    // Light and shadow use the intersected normal. A real angled day/
    // night boundary and a narrow, blue aerial-scattering skin on the limb.
    float light=dot(n,sun);
    float day=smoothstep(-.105,.18,light);
    float daylight=.53+.47*sqrt(max(0.,light));
    vec3 night=surface*vec3(.11,.18,.27)+vec3(.009,.016,.034);
    vec3 globe=mix(night,surface*daylight,day);
    globe+=vec3(.18,.054,.023)*exp(-abs(light+.033)*11.)*.46;
    float path=clamp(1.-sqrt(max(0.,toward*toward-limb*limb))/radius,0.,1.);
    globe=mix(globe,atmosphere,(.11+.53*path*path*path)*rimlight);
    globe+=atmosphere*.31*exp(-abs(side)*264.)*rimlight;
    // The full star shader is evaluated only in the thin silhouette AA zone.
    if(side>aa)return globe;
    return mix(orbitalVoid(ray)+atmosphere*.43*rimlight,globe,silhouette);
  }
`
