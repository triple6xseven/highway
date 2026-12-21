// Astronomical forms use the existing world-locked sky draw. No textures,
// transparent planes, animation, or additional render pass at any quality.
export const blackSunPalette=Object.freeze([0x352854,0x654991,0x121026,'Milky Way · Ringed planet · Total eclipse'])

export const blackSunSkyGLSL=`
  float calderaCrest(float turns,float cells,float seed){
    float cell=turns*cells;
    float i=floor(cell);
    float a=restHash(vec2(mod(i,cells),seed));
    float b=restHash(vec2(mod(i+1.,cells),seed));
    return mix(a,b,fract(cell));
  }
  float blackSunDust(vec2 p){
    vec2 i=floor(p), f=fract(p);
    vec2 w=f*f*(3.-2.*f);
    return mix(mix(restHash(i),restHash(i+vec2(1.,0.)),w.x),
      mix(restHash(i+vec2(0.,1.)),restHash(i+1.),w.x),w.y);
  }
  vec2 blackSunDisc(vec3 r,vec3 pole,float toward,float radius){
    vec3 right=normalize(cross(pole,vec3(0.,1.,0.)));
    vec3 up=cross(right,pole);
    return vec2(dot(r,right),dot(r,up))/(toward*radius);
  }
  vec3 blackSunGalaxy(vec3 r,vec3 sky){
    // A tilted great-circle galactic plane, extended around both ends of
    // the track. The rift is part of the Milky Way, not a row of sprites.
    const vec3 normal=vec3(-.349121,.902013,.254001);
    float band=dot(r,normal);
    vec2 field=vec2(dot(r,vec3(.872,.131,.461)),dot(r,vec3(-.369,-.341,.863)));
    float core=0.;
    if(abs(band)<.36){
      vec2 p=vec2(field.x+.47*field.y,band);
      float grain=blackSunDust(p*17.1);
      float islands=blackSunDust(p*32.1+vec2(grain*.72,field.y));
      float bass=.38+.46*smoothstep(-.65,.67,field.y+.38*field.x)+.16*grain;
      float width=.08+.07*grain;
      float plume=(1.-smoothstep(.014,width*2.15,abs(band-.033*(islands-.5))));
      float dust=pow(max(0.,.29+.50*grain+.39*islands),1.6);
      float rift=1.-.80*exp(-64.*abs(band-.012-.032*(grain-.5)));
      core=plume*dust*rift*(.51+.65*bass);
      vec3 nebula=mix(vec3(.35,.25,.71),vec3(.94,.49,.79),smoothstep(.18,.74,grain));
      vec3 gas=mix(nebula,vec3(.25,.68,.94),smoothstep(.39,.76,islands)*.65);
      sky+=gas*(.67*core)+vec3(.225,.179,.488)*exp(-15.*abs(band))*.52;
      // A broken pale spine through the high-density cloud, not a
      // solid luminous stripe: this establishes the apparent far scale.
      sky+=vec3(.69,.66,.97)*plume*.42*smoothstep(.62,.95,.56*islands+.44*grain)*rift;
    }
    vec2 st=(r.xy+r.z*vec2(.217,.351))*vec2(157.,163.);
    vec2 id=floor(st);
    float h=restHash(id);
    vec2 delta=fract(st)-vec2(.17+.64*h,.19+.60*fract(17.37*h));
    float dist=length(delta);
    float crisp=.045+.057*h;
    float star=1.-smoothstep(crisp*.27,crisp+.028,dist);
    float sparks=step(.876-.10*core,h)*(star+.16*exp(-16.*dist));
    vec3 ice=mix(vec3(.68,.75,1.),vec3(1.,.72,.60),fract(h*78.23));
    sky+=ice*sparks*(.51+.58*fract(17.2*h))*smoothstep(-.046,.10,r.y);
    return sky;
  }
  vec3 blackSunPlanet(vec3 r,vec3 sky){
    vec3 pole=normalize(vec3(.61,.203,-1.));
    float facing=dot(r,pole);
    if(facing<.958)return sky;
    vec2 u=blackSunDisc(r,pole,facing,.104);
    float radius=length(u);
    float aa=max(.002,.56*fwidth(radius));
    float disk=1.-smoothstep(1.-aa,1.+aa,radius);
    vec2 q=vec2(dot(u,vec2(.940,-.342)),dot(u,vec2(.342,.940)));
    float orbit=length(vec2(q.x,q.y/.30));
    float ring=(smoothstep(1.19,1.30,orbit)-smoothstep(1.96,2.25,orbit))*
      (1.-.62*(smoothstep(1.56,1.62,orbit)-smoothstep(1.72,1.78,orbit)));
    vec3 rings=mix(vec3(.349,.40,.74),vec3(.74,.58,.96),.56+.44*sin(orbit*47.));
    float shade=.68+.32*smoothstep(-1.35,1.50,q.x);
    sky+=vec3(.19,.16,.51)*exp(-max(0.,radius-1.)*7.);
    sky=mix(sky,rings,ring*shade*.66);
    vec3 n=vec3(u,sqrt(max(0.,1.-radius*radius)));
    float noon=smoothstep(-.35,.76,dot(n,vec3(-.578,.526,.624)));
    float wind=q.y+n.z*.12+.042*sin(q.x*10.);
    float clouds=.46+.20*sin(wind*24.)+.09*cos(wind*48.)+.063*sin(wind*97.);
    vec3 sphere=mix(vec3(.072,.038,.187),vec3(.47,.33,.79),noon);
    sphere=mix(sphere,mix(vec3(.23,.18,.51),vec3(.84,.55,.84),clouds),.43*noon);
    sphere+=vec3(.46,.43,.90)*pow(smoothstep(.35,1.,radius),3.)*noon*.28;
    sky=mix(sky,sphere,disk);
    return mix(sky,rings,ring*shade*.76*step(q.y,0.)*disk);
  }
  vec3 blackSunMoon(vec3 r,vec3 sky,vec3 pole,float size,vec3 hue){
    float facing=dot(r,pole);
    if(facing<.979)return sky;
    vec2 q=blackSunDisc(r,pole,facing,size);
    float radius=length(q);
    float aa=max(.002,.54*fwidth(radius));
    float face=1.-smoothstep(1.-aa,1.+aa,radius);
    float limb=smoothstep(.13,.59,dot(vec3(q,sqrt(max(0.,1.-radius*radius))),vec3(.81,.29,.41)));
    float rock=.77+.23*blackSunDust(q*7.+.5);
    vec3 shade=mix(vec3(.024,.055,.129),hue,limb*rock);
    sky+=hue*.12*exp(-8.*max(0.,radius-1.));
    return mix(sky,shade,face);
  }
  vec3 blackSunEclipse(vec3 r,vec3 sky,vec3 pole){
    float toward=dot(r,pole);
    if(toward<.951)return sky;
    vec2 uv=blackSunDisc(r,pole,toward,.153);
    float R=length(uv);
    float theta=atan(uv.y,uv.x);
    float variation=.55+.19*cos(theta*3.-.9)+.13*sin(theta*7.+1.8)+.06*cos(theta*17.);
    float aa=max(.002,.58*fwidth(R));
    float shell=(1.-smoothstep(.019-aa,.034+aa,abs(R-1.025)));
    float spill=exp(-max(0.,R-1.)*8.);
    float jets=pow(.50+.50*cos(theta*3.0+.61*sin(theta*5.)),5.)*.26;
    float flames=pow(.5+.5*sin(theta*37.+sin(13.*theta)),4.);
    sky+=mix(vec3(.32,.08,.096),vec3(.47,.20,.11),variation)*spill*(.42+.45*variation+jets);
    sky=mix(sky,vec3(.015,.012,.030),1.-smoothstep(1.-aa,1.+aa,R));
    sky+=shell*mix(vec3(1.,.56,.36),vec3(1.,.92,.76),variation);
    sky+=vec3(.74,.30,.13)*exp(-abs(R-1.095)*36.)*smoothstep(.994,1.017,R)*(jets+.18*flames);
    float halo=abs(R-(1.26+.021*sin(theta*2.-.72)));
    sky+=vec3(.66,.27,.54)*exp(-halo*45.)*(.09+.27*jets)*smoothstep(-.42,.42,sin(theta-1.0));
    return sky;
  }
  vec3 blackSunSky(vec3 r){
    vec3 pole=normalize(vec3(.065,.127,-1.));
    float az=atan(r.x,-r.z);
    float y=r.y;
    float lit=.5+.5*dot(r.xz,pole.xz);
    vec3 horizon=mix(vec3(.18,.17,.35),vec3(.365,.227,.49),lit);
    vec3 sky=mix(horizon,vec3(.062,.04,.16),smoothstep(-.09,.39,y));
    sky=mix(sky,vec3(.031,.029,.105),smoothstep(.28,.74,y));
    float stream=y-.034+.017*sin(az*3.)-.014*cos(az*11.);
    sky+=vec3(.125,.051,.157)*exp(-24.*abs(stream))*(.36+.44*lit);
    sky=blackSunGalaxy(r,sky);
    sky=blackSunMoon(r,sky,normalize(vec3(-.532,.202,-1.)),.056,vec3(.44,.91,.99));
    sky=blackSunMoon(r,sky,normalize(vec3(-.685,.123,-1.)),.020,vec3(.82,.59,.97));
    sky=blackSunPlanet(r,sky);
    sky=blackSunEclipse(r,sky,pole);

    // Distant caldera rims have the same angular lifetime as the galaxy.
    // Local geometry still owns the cliffs, bridge edges and collisions.
    float turn=(az+3.14159265)*.15915494;
    float flank=smoothstep(.22,.62,abs(r.x));
    float distant=-.091+.046*calderaCrest(turn,29.,11.)+
      .020*calderaCrest(turn,71.,9.)+.113*flank;
    float middle=-.145+.063*calderaCrest(turn+.031,23.,17.)+
      .024*calderaCrest(turn+.021,57.,15.)+.081*flank;
    float near=-.185+.058*calderaCrest(turn+.177,19.,31.)+
      .038*calderaCrest(turn+.011,61.,34.)+.059*flank;
    vec3 outcrop=vec3(.237,.157,.341)+.063*exp(-abs(y-distant)*22.)*lit;
    sky=mix(sky,outcrop,.91*(1.-smoothstep(distant-.004,distant+.004,y)));
    vec3 ledge=mix(vec3(.086,.08,.187),vec3(.177,.102,.247),lit*.71);
    sky=mix(sky,ledge,1.-smoothstep(middle-.003,middle+.006,y));
    vec3 floor=mix(vec3(.062,.043,.125),vec3(.125,.079,.186),lit);
    floor+=vec3(.043,.021,.070)*exp(-abs(y-near+.012)*15.);
    return mix(sky,floor,1.-smoothstep(near-.004,near+.004,y));
  }
`
