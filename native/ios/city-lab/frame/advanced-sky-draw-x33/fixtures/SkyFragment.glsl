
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

  uniform float clock,submerged,magic;
  uniform vec3 zenith,haze,accent;
  uniform float twilight;
  uniform vec4 storm,squall;
  uniform sampler2D rough;
  varying vec3 v;
  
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

  const float hazeFloor=-.075;
  float noise(vec2 p){return texture2D(rough,p).b;}
  float star(vec2 uv){
    vec2 h=floor(uv);
    float n=fract(52.982*fract(dot(h,vec2(.06711056,.00583715))));
    // Almost every lattice cell has identically zero star weight.
    if(n<=.986)return 0.;
    float l=length(fract(uv)-.5);
    return smoothstep(.986,1.,n)*(1.-smoothstep(.012,.205,l));
  }
  vec3 weatherHaze(vec3 col,float h,float clouds){
    if(storm.z+squall.w>.001){
      float sea=1.-smoothstep(.0,.39,h);
      col=mix(col,haze,(.77*storm.z*sea+.13*squall.w)*(.91+.14*clouds));
      col*=1.-squall.w*(.14+.24*clouds);
    }
    return col;
  }
  void main(){
    vec3 ray=normalize(v);
    float t=clock;
    float deep=submerged;
    float h=max(.0,ray.y);
    vec3 col=mix(haze,zenith,smoothstep(.005,.51,h));
    vec2 uv=ray.xz/(1.1+h);
    float clouds=noise(.36*uv+vec2(.001*t,0.))+.5*noise(.92*uv+vec2(.0017*t,0.));
    // Below hazeFloor all the sky detail is overwritten by haze. Keep the
    // implicit mip gradients of both cloud taps before the nonuniform exit.
    // The later wet/weather texture paths cannot run in the dry branch.
    if(cameraPosition.y>24.&&ray.y<=hazeFloor&&deep<=.001&&abyss<=.002&&
        max(storm.x,max(storm.y,squall.x))<=.001&&storm.z+squall.w<=.001&&squall.y<=.002){
      gl_FragColor=sRGBTransferEOTF(vec4(haze,1.));
      return;
    }
    // These rays also become pure haze in wet weather before fog grading.
    // Keep the cloud taps and weather tint, not the overwritten stars,
    // sun, or halo. Active lightning and reef water still need the full sky.
    if(cameraPosition.y>24.&&ray.y<=hazeFloor&&deep<=.001&&abyss<=.002&&squall.y<=.002){
      gl_FragColor=sRGBTransferEOTF(vec4(weatherHaze(haze,h,clouds),1.));
      return;
    }
    float glow=pow(max(0.,1.-1.59*abs(.25-h+clouds*.07)),4.);
    col+=mix(vec3(.14,.028,.102),vec3(.04,.17,.22),deep)*(clouds-.44)*glow;
    if(h>.035){
      float stars=star(uv*230.)+.41*star(uv*345.);
      if(stars>0.)col+=vec3(.79,.88,1.)*stars*(.61+.28*cos(t*1.3+ray.x*900.))*smoothstep(.035,.31,h);
    }
    vec3 axis=normalize(vec3(-.171,.19,-1.));
    float r=length(ray-axis);
    if(deep<.05&&abyss<.05)col=pcCloudCanopy(col,ray,axis,clock,0.,smoothstep(.45,.95,twilight),max(storm.z,.55*storm.x));
    // The dry halo is identically zero at full submersion; the cyan
    // eclipse below is independent. Outside the disk only its halo is lit.
    if(deep<1.){
      col+=vec3(1.,.24,.17)*(.32*exp(-5.*r)+.52*exp(-20.*abs(r-.175)))*(1.-deep);
      if(r<.177){
        float disk=1.-smoothstep(.175,.177,r);
        float sunY=(ray.y-axis.y)*2.87+.5;
        float cut=mix(.54,-.05,smoothstep(.0,.56,sunY));
        float bars=smoothstep(cut-.026,cut+.026,fract(sunY*12.));
        vec3 sun=mix(vec3(1.,.017,.38),vec3(1.,.968,.45),smoothstep(.05,.94,sunY));
        col=mix(col,sun,disk*bars*(1.-deep));
      }
    }
    // Cyan corona with a slowly circulating veil of suspended particles.
    if(deep>.001){
      float phase=atan(ray.y-axis.y,ray.x-axis.x);
      float a=noise(vec2(phase*.158,.6*r-.024*t));
      float b=noise(vec2(-phase*.32,.94*r-.017*t));
      float rim=abs(r-.166+.004*sin(phase*13.+t)+.008*(a-.6));
      vec3 corona=mix(vec3(.07,.55,.98),vec3(.13,1.,.94),a);
      vec3 halo=corona*(.97*exp(-rim*20.)+(.32+.55*b)*exp(-rim*6.));
      halo+=vec3(.89,1.,1.)*(.44*exp(-rim*91.)+1.24*exp(-rim*370.));
      halo+=vec3(.27,.65,.99)*smoothstep(.59,.83,b+a*.17)*exp(-rim*4.);
      vec3 voidSky=mix(col,vec3(.012,.019,.084),1.-smoothstep(.081,.18,r));
      vec2 top=ray.xz/(.08+abs(ray.y));
      float shafts=noise(.23*uv+.02*vec2(sin(t*.09),cos(t*.16)));
      voidSky+=vec3(.066,.33,.41)*pow(max(0.,shafts),3.)*(.56+.44*clouds);
      voidSky+=vec3(.13,.5,.56)*smoothstep(.63,.91,noise(top*.17+vec2(.006*t,0.)))*h;
      col=mix(col,voidSky+halo,deep);
    }
    // A second thin, inclined orbit runs across the entire sky dome.
    float lat=dot(ray,vec3(.19,1.,.31));
    float arc=abs(lat-.205);
    col+=accent*(.38*exp(-arc*77.)+.64*exp(-arc*710.)+.73*exp(-abs(arc-.014)*650.))*(.25+.75*twilight);
    // The ridge cannot exceed .114 (sum of its amplitudes and offset).
    // Above .12 the original fade is exactly zero, including its AA margin.
    if(h<.12){
      float ridge=sin(uv.x*52.)*.011+sin(uv.y*26.)*.026+sin(uv.x*19.)*.038+.039;
      col=mix(col,haze*.69,smoothstep(h-.004,h+.004,ridge)*.73);
    }
    col=mix(haze,col,smoothstep(hazeFloor,.055,ray.y));
    col=weatherHaze(col,h,clouds);
    if(squall.y>.002&&deep<.7){
      vec2 bearing=vec2(sin(squall.z),-cos(squall.z));
      float side=dot(ray.xz,vec2(-bearing.y,bearing.x));
      float facing=max(0.,dot(ray.xz,bearing));
      // A room-wide bearing. A thin hot trunk splits near the skyline.
      float fill=.23+facing*facing*(.27+.54*clouds);
      float bolt=0.;
      if(facing>.56&&abs(side)<.36){
        float kink=sin(21.*h+squall.z)*.027+sin(62.*h)*.012+sin(135.*h)*.007+sin(284.*h)*.003;
        float branch=.17-h*.54;
        float d=abs(side+kink);
        float fork=abs(side+kink*.72+branch+.01*sin(72.*h));
        float hot=exp(-196.*d)+.34*exp(-49.*d)+.57*exp(-264.*fork)*(1.-smoothstep(.23,.31,h));
        bolt=hot*smoothstep(.04,.1,h)*(1.-smoothstep(.38,.57,h));
      }
      col+=vec3(.64,.74,1.)*squall.y*(fill+1.6*bolt);
    }
    if(abyss>.002){
      // Project rays through the underside of a slowly heaving ceiling.
      float lift=1./max(.067,h+.021);
      vec2 point=cameraPosition.xz+ray.xz*(39.-min(30.,cameraPosition.y))*lift;
      vec3 warp=waterPattern(point*.64);
      float swell=noise(point*.003+vec2(.01,-.007)*tideTime);
      float membrane=pow(clamp(.7*warp.g+.36*swell+.45*warp.r,0.,1.),2.);
      float through=smoothstep(.04,.77,h);
      vec3 water=mix(vec3(.015,.092,.225),vec3(.11,.52,.71),through);
      water+=vec3(.05,.46,.44)*(.53*swell+.65*membrane);
      water+=vec3(.23,.71,.87)*membrane*through;
      float aperture=1.-smoothstep(.067,.18,r);
      float tide=abyss*smoothstep(.045,.32,h)*(1.-.78*aperture);
      col=mix(col,water*vec3(.67,.69,.8),tide*.88);
      col+=abyss*vec3(.12,.52,.67)*membrane*through;
      col+=abyss*vec3(.1,.51,.57)*exp(-17.*abs(r-.175));
    }
    gl_FragColor=sRGBTransferEOTF(vec4(col,1.));
  }
