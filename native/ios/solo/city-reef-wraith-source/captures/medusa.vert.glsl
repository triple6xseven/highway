
  uniform float clock, strength, farLimit;
  varying vec2 coord;
  varying vec4 pigment;
  flat varying float kind;
  varying float edge;

  attribute vec2 strand;
  const float pi=3.14159265;
  void main(){
    float x=position.x, t=position.y;
    kind=position.z;
    coord=vec2(x,t);
    edge=0.;
    float size=length(instanceMatrix[0].xyz);
    float seed=size*7.451;
    float wave=clock*(1.46+.128*size)+seed;
    float pulse=.5+.5*sin(wave);
    float spread=.955+.086*sin(wave-.91);
    float hue=.5+.5*sin(seed*1.365);
    float width=0.;
    vec2 card=vec2(0.);
    vec3 p=vec3(0.);
    if(kind<.5 || kind==4.){
      p.y=kind<.5?.24:.012;
      card=vec2(x,2.*t-1.)*(kind<.5?vec2(1.8,1.46):vec2(.72,.79));
    }else if(kind<=2.){
      float a=strand.x;
      bool veil=kind>1.5;
      float fall=t*strand.y;
      float ripple=wave*1.35+6.*a+fall*4.;
      float r=(veil?.33:.79)*spread;
      r+=t*(.09+.13*sin(ripple*.72));
      a+=t*(.53*sin(wave*.65+a)-.45);
      vec2 radial=vec2(cos(a),sin(a));
      vec2 drift=vec2(.46*sin(wave*.48+fall*1.7),.29*cos(wave*.78+fall*1.3));
      p.xz=radial*r+t*(drift+vec2(.37,.04))+.08*t*vec2(sin(ripple),cos(1.43*ripple));
      p.y=.12-fall*(1.+.072*sin(wave+fall));
      float taper=1.-.84*t;
      width=veil ? taper*(.108+.062*cos(ripple*1.45)) : .0125*taper;
      width+=.014*smoothstep(.957,1.,t);
      edge=sin(12.*fall+wave*2.7+a);
    }else if(kind==3.){
      float a=pi*x;
      float petal=cos(10.*a);
      float rim=smoothstep(.54,1.,t);
      float outer=sin(t*1.88);
      float r=outer*(1.+rim*(spread-1.+.039*petal));
      p.xz=r*vec2(cos(a),sin(a));
      p.y=(.84+.13*pulse)*cos(t*1.79)+.088;
      p.y+=rim*(.061*petal+.045*sin(a*5.+wave)+.027*sin(20.*a+wave));
      vec3 n=normalize(vec3(p.x,1.14*cos(t*1.79),p.z));
      vec3 toward=normalize(cameraPosition-(modelMatrix*instanceMatrix[3]).xyz);
      edge=1.-abs(dot(normalize(mat3(instanceMatrix)*n),toward));
    }else if(kind==5.){
      float a=pi*x+.27*wave;
      float r=.176*sin(pi*t)*(.93+.19*cos(a*5.));
      p=vec3(cos(a)*r,.42-.82*t,sin(a)*r);
      edge=.5+.5*sin(pi*x*5.+wave*.47);
    }else{
      // Small beads follow the same breathing rhythm as the bell.
      float a=strand.x+wave*.18;
      p=vec3(.69*cos(a),-.19*strand.y+.12*sin(2.*a+wave),.69*sin(a));
      card=vec2(x,2.*t-1.)*.079;
      edge=.5+.5*sin(a*5.+wave*1.9);
    }
    vec4 mv=modelViewMatrix*instanceMatrix*vec4(p,1.);
    float d=-mv.z;
    float fade=smoothstep(3.,11.,d)*(1.-smoothstep(farLimit*.42,farLimit,d));
    if(kind==1. || kind==2.){
      // Give distant thread filaments subpixel coverage without a giant halo.
      float visible=max(width,.00145*max(0.,d)/size);
      fade*=min(1.,.24+width/visible);
      card.x=x*visible;
    }
    mv.xy+=size*card;
    pigment=vec4(hue,pulse,strength*fade,wave);
    gl_Position=projectionMatrix*mv;
  }
