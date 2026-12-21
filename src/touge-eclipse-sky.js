// One astronomical eclipse in the existing sky draw. No texture, billboard,
// moving exposure, or additional render pass.
export const blackSunPalette=Object.freeze([0x3c3646,0xa77b74,0x151629,'Basalt caldera · Total eclipse'])

export const blackSunSkyGLSL=`
  float calderaCrest(float turns,float cells,float seed){
    float cell=turns*cells;
    float i=floor(cell);
    float a=restHash(vec2(mod(i,cells),seed));
    float b=restHash(vec2(mod(i+1.,cells),seed));
    return mix(a,b,fract(cell));
  }
  vec3 blackSunSky(vec3 r){
    vec3 pole=normalize(vec3(.08,.132,-1.));
    float az=atan(r.x,-r.z);
    float y=r.y;
    float lit=.5+.5*dot(r.xz,pole.xz);
    vec3 horizon=mix(vec3(.18,.17,.242),vec3(.40,.257,.256),lit);
    vec3 asmoke=mix(horizon,vec3(.046,.060,.123),smoothstep(-.05,.40,y));
    asmoke=mix(asmoke,vec3(.015,.020,.064),smoothstep(.19,.74,y));
    float stream=y-.034+.017*sin(az*3.0)-.014*cos(az*11.);
    asmoke+=vec3(.114,.077,.068)*exp(-25.*abs(stream))*(.36+.44*lit);
    float a=abs(y-.098-.041*sin(2.*az)+.011*cos(9.*az));
    asmoke=mix(asmoke,vec3(.096,.085,.133),.45*(1.-smoothstep(.006,.036,a)));
    vec2 grid=vec2((az+3.14159265)*51.5662,y*82.);
    float seed=restHash(floor(grid));
    float points=1.-smoothstep(.014,.093,length(fract(grid)-.5));
    asmoke+=vec3(.74,.67,.67)*points*step(.969,seed)*smoothstep(.21,.57,y)*.54;
    float toward=dot(r,pole);
    if(toward>.86){
      vec3 right=normalize(cross(pole,vec3(0.,1.,0.)));
      vec3 up=cross(right,pole);
      vec2 uv=vec2(dot(r,right),dot(r,up))/(toward*.172);
      float R=length(uv);
      float theta=atan(uv.y,uv.x);
      float variation=.55+.19*cos(theta*3.-.9)+.13*sin(theta*7.+1.8)+.06*cos(theta*17.);
      float aa=max(.002,.58*fwidth(R));
      float shell=(1.-smoothstep(.018-aa,.040+aa,abs(R-1.026)));
      float spill=exp(-max(0.,R-1.)*7.);
      float jet=pow(.50+.50*cos(theta*3.0+.61*sin(theta*5.)),5.)*.18;
      asmoke+=mix(vec3(.31,.075,.058),vec3(.40,.18,.091),variation)*spill*(.42+.45*variation+jet);
      asmoke=mix(asmoke,vec3(.020,.016,.034),1.-smoothstep(1.-aa,1.+aa,R));
      asmoke+=shell*mix(vec3(1.,.51,.27),vec3(1.,.91,.73),variation);
      asmoke+=vec3(.78,.32,.12)*exp(-abs(R-1.055)*24.)*smoothstep(.985,1.015,R)*jet;
    }
    // Three angular strata of lost ridgeline sit behind the playable
    // shelves, instead of letting the low sky read as an empty brown void.
    // The azimuth is periodic; the offset crests leave the ring visible.
    float turn=(az+3.14159265)*.15915494;
    float flank=smoothstep(.22,.62,abs(r.x));
    float distant=-.091+.046*calderaCrest(turn,29.,11.)+
      .020*calderaCrest(turn,71.,9.)+.113*flank;
    float middle=-.145+.063*calderaCrest(turn+.031,23.,17.)+
      .024*calderaCrest(turn+.021,57.,15.)+.081*flank;
    float near=-.185+.058*calderaCrest(turn+.177,19.,31.)+
      .038*calderaCrest(turn+.011,61.,34.)+.059*flank;
    vec3 outcrop=vec3(.279,.214,.252)+.066*exp(-abs(y-distant)*22.)*lit;
    asmoke=mix(asmoke,outcrop,.91*(1.-smoothstep(distant-.004,distant+.004,y)));
    vec3 ledge=mix(vec3(.123,.112,.156),vec3(.251,.182,.194),lit*.71);
    asmoke=mix(asmoke,ledge,1.-smoothstep(middle-.003,middle+.006,y));
    vec3 floor=mix(vec3(.090,.088,.126),vec3(.164,.126,.159),lit);
    floor+=vec3(.052,.031,.040)*exp(-abs(y-near+.012)*15.);
    return mix(asmoke,floor,1.-smoothstep(near-.004,near+.004,y));
  }
`
