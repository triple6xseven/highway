
  float coverageThreshold(){
    return fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  }
  bool dissolve(float distanceM,float start,float end){
    return distanceM>start && (distanceM>=end || smoothstep(start,end,distanceM)>coverageThreshold());
  }

  uniform float abyss,tideTime;
  uniform sampler2D tideMap;
  // 45 m and 30 m both divide the circumference. Crossing the map seam
  // therefore keeps wave illumination continuous.
  vec3 waterPattern(vec2 point){
    vec2 current=vec2(.007,-.009)*tideTime;
    vec2 st=point/45.;
    vec2 move=.019*vec2(sin(st.y*12.56637+1.23*tideTime),cos(st.x*12.56637+tideTime));
    vec3 wide=texture2D(tideMap,point.yx/30.+move-current).rgb;
    vec3 fine=texture2D(tideMap,st+current+.041*wide.gb-move.yx).rgb;
    return fine*(.73+.43*wide.g)+wide*.36;
  }
  float filteredSun(vec3 world){
    vec3 wave=waterPattern(world.xz-world.y*vec2(.52,-.22));
    return (.85*wave.r+.34*wave.g)*(.41+.44*wave.b);
  }

  uniform vec4 storm,squall;
  uniform vec3 zenith,haze,accent,marker;
  uniform float clock,submerged,reach,horizonRange,twilight,detail,fullMirror;
  uniform sampler2D rough;
  // Advect two banks over the repeating world in whole spatial cycles.
  // Bright window cores penetrate farther than concrete at street level.
  vec3 veil(vec3 c, float range, vec3 world){
    if(storm.z<.002||abyss>.99||range<=6.)return c;
    // The veil starts at six metres. Its two moving waves displace the
    // top of the bank by at most 4+3 m. Above 26+7 m the layer is zero;
    // past the last tint band even its moving hue is entirely overwritten.
    bool above=world.y-cameraPosition.y>=33.;
    bool distant=range>=.82*reach;
    float current=0.,bank=0.;
    if(!above||!distant){
      vec2 p=world.xz*.002908882;
      current=sin(p.x*19.+p.y*11.+clock*.081);
      if(!above){
        float eddy=sin(p.y*33.-p.x*8.-clock*.063);
        float layer=1.-smoothstep(1.,26.,world.y-cameraPosition.y+current*4.+eddy*3.);
        bank=layer*(.62+.23*current+.15*eddy);
      }
    }
    float reachFog=smoothstep(6.,66.,range);
    float thick=storm.z*(.25+.75*storm.z)*reachFog*(.26+.54*bank);
    float hot=smoothstep(.57,1.18,max(c.x,max(c.y,c.z)));
    vec3 cloud=haze;
    if(!distant){
      vec3 glow=mix(vec3(.21,.49,.59),vec3(.53,.19,.53),.5+.5*current);
      cloud=mix(haze,glow,.48+.27*bank);
      cloud=mix(cloud,haze,smoothstep(.44*reach,.82*reach,range));
    }
    return mix(c,cloud,thick*(1.-.55*hot)*(1.-abyss));
  }
  vec3 fogCity(vec3 c, float range){
    float r=reach*(1.-.44*storm.z);
    vec3 dry=mix(c,haze,smoothstep(r*.23,r*.91,range)*.85+smoothstep(r*.68,r,range)*.15);
    if(abyss<.001)return dry;
    vec3 scatter=vec3(.061,.48,.61)+.31*haze;
    float depth=1.-exp(-.009*max(range-5.,0.));
    vec3 tinted=c*mix(vec3(1.),vec3(.21,.76,.92),depth);
    vec3 wet=mix(tinted,mix(scatter,haze,smoothstep(59.,199.,range)),depth);
    return mix(dry,wet,abyss);
  }
  float edgeInk(float d,float w,float aa){
    return 1.-smoothstep(w-aa,w+aa,abs(d));
  }
  float line(float d,float w){return edgeInk(d,w,.001+.62*fwidth(d));}
  float dashInk(float a,float period,float width,float aa){
    float c=abs(mod(a+.5*period,period)-.5*period);
    return (1.-smoothstep(width-aa,width+aa,c))*min(1.,width*2./aa);
  }
  float stripe(float a,float period,float width){return dashInk(a,period,width,.001+.51*fwidth(a));}

  varying vec3 v,paint;
  varying float neon,ring;
  void main(){
    float d=distance(v,cameraPosition);
    vec3 normal=normalize(cross(dFdx(v),dFdy(v)));
    float rim=1.-abs(dot(normal,normalize(v-cameraPosition)));
    float light=.48+.32*normal.y+.24*normal.z-.22*normal.x;
    vec3 tint=paint*(light+rim*.27+.86*neon);
    if(d<70.)tint+=filteredSun(v)*vec3(.17,.56,.67)*(.34+.59*paint.b);
    tint+=neon*neon*vec3(.31,.28,.39);
    tint+=ring*(paint+.5*accent)*(.55+.55*rim+neon);
    gl_FragColor=sRGBTransferEOTF(vec4(fogCity(tint,d),1.));
  }
