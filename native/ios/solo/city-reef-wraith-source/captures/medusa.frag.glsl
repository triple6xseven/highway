
  uniform float clock, strength, farLimit;
  varying vec2 coord;
  varying vec4 pigment;
  flat varying float kind;
  varying float edge;

  // Fine gold piping is filtered in surface space, avoiding flickering
  // look-alike details on the far side of the highway.
  float wire(float v,float width){
    float px=max(.0005,fwidth(v));
    return (1.-smoothstep(width-px*.5,width+px*.5,abs(v)))*min(1.,width*2.5/px);
  }
  void main(){
    float t=coord.y, x=coord.x;
    float glow=pigment.y, phase=pigment.w;
    vec3 ice=vec3(.027,.91,1.);
    vec3 violet=vec3(.53,.108,1.);
    vec3 gold=vec3(1.,.52,.092);
    vec3 silk=mix(ice,violet,.09+.77*pigment.x);
    vec3 pearl=mix(vec3(.29,1.,.86),vec3(.78,.45,1.),pigment.x);
    vec3 light;
    float alpha=0.;
    // The part ID is constant across the triangle. Perspective interpolation
    // can otherwise turn a halo (4) into the opaque jewel on some mobile GPUs.
    if(kind<.5 || kind==4. || kind>5.5){
      vec2 q=vec2(x,2.*t-1.);
      float r=dot(q,q);
      if(kind<.5){
        light=silk*(.115+.038*glow)*exp(-4.84*r);
      }else if(kind<5.){
        light=gold*(.45+.23*glow)*exp(-6.3*r);
        light+=gold*.33*exp(-abs(q.y)*49.-abs(x)*3.3);
      }else{
        light=(.23+.72*edge)*(gold*exp(-5.*r)+vec3(1.,.88,.5)*exp(-27.*r));
      }
      light*=1.-smoothstep(.64,1.,r);
    }else if(kind<=2.){
      float f=1.-x*x;
      float w=smoothstep(.86,1.,edge);
      float fade=1.-smoothstep(.76,1.,t);
      vec3 tip=mix(pearl,gold,smoothstep(.8,1.,t));
      if(kind<1.5){
        light=f*tip*((.5+w*.54)*(.2+.8*fade)+.85*smoothstep(.956,1.,t));
      }else{
        float curl=.43+.31*cos(x*9.+edge*3.);
        light=(silk*curl+pearl*.24*w)*f*fade*.91;
        light+=gold*.43*wire(x-.54*edge,.043)*fade;
        alpha=f*fade*.23;
      }
    }else if(kind<3.5){
      float a=x*31.4159265;
      float rib=abs(sin(a*.5));
      float petals=cos(a);
      float tips=wire(t-.978,.014)+.52*wire(t-.91,.008);
      float arch=wire(t-.74-.108*petals,.009);
      float leaf=wire(rib-.43*sin(t*4.15),.041);
      float vein=wire(rib,.023);
      float lace=wire(t-.53-.13*cos(a*2.),.006);
      float pearlDot=wire(t-.743,.025)*wire(rib-.59,.115);
      float ray=.5+.5*sin(16.*t-phase*2.);
      float fresnel=edge*edge*edge;
      light=silk*(.057+.09*ray+.24*fresnel+.13*petals*petals);
      light+=pearl*(.37*leaf+.63*vein+.28*lace+.93*tips+.17*ray*ray);
      light+=gold*(.59*arch+.86*pearlDot);
      light+=vec3(.35,.76,.83)*fresnel*fresnel*.43;
      alpha=.32+.3*fresnel;
      if(!gl_FrontFacing){light*=.29;alpha*=.37;}
    }else{
      float gem=1.-abs(t-.42);
      light=gold*(.75+edge*.72)+vec3(1.,.91,.54)*pow(gem,6.);
      alpha=.76;
    }
    gl_FragColor=vec4(light,alpha)*pigment.z;
  }
