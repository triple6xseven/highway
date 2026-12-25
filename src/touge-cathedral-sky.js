// Eclipse Cathedral: the long view of a submerged obsidian city. This is a
// world-locked, single-draw sky; no new textures, meshes, timers or particles.
// The production road's mipmapped noise supplies clouds and planet geography.
export const cathedralSkyPalette=Object.freeze([0x322747,0xc086b5,0x17132d,'Eclipse Cathedral · Choir of the moons'])

export const cathedralSkyGLSL=`
  const float tau=6.28318530718;
  float angleDelta(float a,float b){return mod(a-b+3.14159265,tau)-3.14159265;}
  float inkHash(vec2 p){
    p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);
    return fract((p.x+p.y)*p.x);
  }
  vec2 sphereUV(vec3 r,vec3 pole,float toward,float radius){
    vec3 right=normalize(cross(pole,vec3(0.,1.,0.)));
    return vec2(dot(r,right),dot(r,cross(right,pole)))/(toward*radius);
  }
  float aperture(float d){return 1.-smoothstep(1.-max(.001,fwidth(d)*.7),1.+max(.001,fwidth(d)*.7),d);}
  float pinStar(vec2 grid,float chance){
    vec2 cell=floor(grid);
    float n=inkHash(cell);
    vec2 position=vec2(inkHash(cell+83.4),inkHash(cell+12.6))*.68+.16;
    float distance=length(fract(grid)-position);
    float radius=.035+.107*n*n;
    float aa=max(.02,.58*length(fwidth(grid)));
    return (1.-smoothstep(max(.005,radius-aa),radius+aa,distance))*step(chance,n)*(.35+.65*n)*min(1.,.11/aa);
  }

  // A slow galaxy of amethyst vapour. Two scales in the *existing* asphalt
  // noise atlas are enough to break up the silver dust lanes. No fractal loop
  // or full-screen raymarch. Equirectangular longitude is periodic.
  vec3 cathedralNebula(vec3 r,float az){
    float yaw=az/tau;
    float y=r.y;
    vec2 p=vec2(yaw*2.,y*.66);
    vec3 mist=texture2D(rough,p+vec2(.13,.25)).rgb;
    vec3 filaments=texture2D(rough,vec2(yaw*4.,1.4*y)+vec2(mist.b*.11,.43)).rgb;
    float arch=.18+.22*sin(az+.63)+.048*sin(3.*az-.4);
    float d=y-arch-(mist.b-.5)*.10;
    float veil=exp(-abs(d)*4.3);
    float spine=exp(-abs(d+(filaments.b-.5)*.086)*13.);
    float dust=smoothstep(.22,.62,filaments.g)*(.4+.6*mist.b);
    float ribbon=exp(-abs(y-arch+.11+.029*cos(4.*az))*18.)*mist.b;
    vec3 base=mix(vec3(.19,.109,.275),vec3(.024,.031,.087),smoothstep(-.075,.50,y));
    base+=vec3(.18,.065,.215)*veil*(.25+.75*mist.b);
    base+=mix(vec3(.13,.25,.49),vec3(.37,.17,.34),mist.b)*spine*dust*.64;
    base+=vec3(.13,.076,.16)*ribbon;
    float haze=exp(-abs(y-.006)*11.5);
    base+=mix(vec3(.08,.055,.14),vec3(.19,.084,.17),.5+.5*cos(az-.2))*haze;
    float stars=pinStar(vec2(yaw*790.,y*260.),.982)*.72+pinStar(vec2(yaw*310.,y*95.),.975)*.62;
    base+=vec3(.76,.87,1.)*stars*smoothstep(-.038,.13,y);
    return base;
  }

  // Partially-lit moons are rocky, not a pair of white graphics. At normal
  // chase resolution the continents read as marbled maria, while photo zoom
  // retains the finer craters in the shared mipmapped texture.
  vec3 cathedralMoon(vec3 sky,vec3 r,vec3 pole,float radius,vec3 tint,vec2 offset){
    float toward=dot(r,pole);
    if(toward<.975)return sky;
    vec2 q=sphereUV(r,pole,toward,radius);
    float d=length(q);
    if(d>2.65)return sky;
    sky+=tint*.075*exp(-max(0.,d-1.)*7.);
    if(d>1.04)return sky;
    vec3 normal=vec3(q,sqrt(max(0.,1.-dot(q,q))));
    vec2 coords=q*.40+.19*normal.z+offset;
    vec3 stone=texture2D(rough,coords).rgb;
    float shadow=dot(normal,normalize(vec3(-.72,.23,.46)));
    float lit=smoothstep(-.11,.16,shadow);
    float maria=.64+.42*stone.b-.19*smoothstep(.55,.78,stone.g);
    vec3 rock=tint*maria*(.12+.88*lit)*(.67+.33*normal.z);
    return mix(sky,rock,aperture(d));
  }

  // Massive cold gas giant, with a thin champagne ring system. The north
  // half of the rings is behind the globe; the south half occults it. The
  // occlusion is resolved analytically on the same sky fragment.
  vec3 cathedralGiant(vec3 sky,vec3 r){
    vec3 pole=normalize(vec3(.12,.158,-1.));
    float toward=dot(r,pole);
    if(toward<.835)return sky;
    vec2 q=sphereUV(r,pole,toward,.163);
    float d=length(q);
    vec2 orbit=mat2(.944,.330,-.330,.944)*q;
    float rings=length(vec2(orbit.x,orbit.y/.29));
    float outer=1.-smoothstep(2.15,2.18,rings);
    float inner=smoothstep(1.16,1.18,rings);
    float cassini=smoothstep(.021,.036,abs(rings-1.62));
    float divisions=smoothstep(.007,.015,abs(rings-1.36))*smoothstep(.012,.023,abs(rings-1.96));
    float ringFilter=1.-smoothstep(.007,.028,fwidth(rings));
    float ridges=.77+ringFilter*(.06*cos(rings*127.)+.053*cos(rings*59.));
    float density=outer*inner*cassini*divisions*ridges;
    vec3 gold=mix(vec3(.63,.45,.51),vec3(.99,.88,.71),.37+.29*cos(rings*12.));
    // The thin diffuse plane fades down to the near-black sky without a card.
    sky+=vec3(.16,.065,.09)*exp(-3.3*max(0.,d-1.));
    if(orbit.y>=0.)sky=mix(sky,gold,density*.72);
    if(d<1.035){
      vec3 n=vec3(q,sqrt(max(0.,1.-d*d)));
      float latitude=.94*n.y+.24*n.x+.20*n.z;
      vec2 uv=vec2(n.x+.39*n.z,latitude)*.49+.5;
      vec3 streams=texture2D(rough,uv*vec2(.74,2.3)).rgb;
      float gas=latitude+(streams.b-.5)*.067+.013*sin(n.x*14.+latitude*21.);
      // Offset the thin atmospheric terraces through the storm, instead of
      // placing regular dark bands across the entire disc.
      vec2 eye=(vec2(n.x,n.y)-vec2(-.26,.19))*vec2(4.8,11.);
      float storm=exp(-dot(eye,eye)*.54);
      gas+=.035*storm*sin(eye.x*3.+eye.y*1.1);
      float band=.5+.5*sin(gas*17.+sin(gas*8.)*.8);
      float small=.5+.5*sin(gas*49.+sin(gas*14.+1.2)*.9);
      vec3 billows=texture2D(rough,vec2(n.x*.25+.58,gas*3.1)).rgb;
      float cloud=.56*band+.22*small+.22*billows.b;
      float boundary=smoothstep(.35,.68,cloud);
      vec3 body=mix(vec3(.45,.44,.60),vec3(.83,.58,.61),boundary);
      float turbulence=smoothstep(.28,.65,billows.g+(cloud-.5)*.27);
      body=mix(body,vec3(.90,.77,.71),.39*turbulence);
      float fissure=.5+.5*cos(gas*119.+billows.g*4.3);
      body*=.83+.18*billows.g+.07*fissure;
      body=mix(body,vec3(.75,.39,.45),.50*storm*smoothstep(.0,.56,length(eye)));
      float lambert=max(0.,dot(n,normalize(vec3(-.73,.46,.59))));
      float rim=pow(1.-n.z,4.0);
      vec3 lamp=body*(.18+.82*pow(lambert,.66))+vec3(.70,.40,.48)*rim*(.13+.51*lambert);
      sky=mix(sky,lamp,aperture(d));
    }
    if(orbit.y<0.)sky=mix(sky,gold*(.73+.27*smoothstep(.0,.8,-orbit.y)),density*.86);
    return sky;
  }

  // An old city beyond the lake. All crown silhouettes and headland edges
  // are locked to world longitude and live behind the physical causeway. A
  // second distant ridge gives the nearer spires a readable silhouette.
  float cathedralSpike(float x,float centre,float width,float height){return max(0.,1.-abs(x-centre)/width)*height;}
  float cathedralShelf(float x,float centre,float width,float height){return (1.-smoothstep(width-.002,width+.002,abs(x-centre)))*height;}
  float cathedralCrown(float x){
    float keep=cathedralShelf(x,0.,.077,.058);
    keep=max(keep,cathedralShelf(x,0.,.035,.090)+cathedralSpike(x,0.,.035,.059));
    keep=max(keep,cathedralShelf(x,-.084,.022,.092)+cathedralSpike(x,-.084,.025,.067));
    keep=max(keep,cathedralShelf(x,.081,.016,.105)+cathedralSpike(x,.081,.023,.075));
    // Flying buttresses, small crenellations and thin spires against the
    // haze are visible at wide FOV instead of generic solid triangles.
    keep=max(keep,cathedralSpike(x,-.133,.018,.105));
    keep=max(keep,cathedralSpike(x,.132,.022,.090));
    keep=max(keep,cathedralShelf(x,-.084,.0035,.19));
    keep=max(keep,cathedralShelf(x,.081,.0032,.20));
    keep=max(keep,cathedralShelf(x,-.037,.005,.112));
    keep=max(keep,cathedralShelf(x,.043,.005,.114));
    keep=max(keep,cathedralShelf(x,-.116,.007,.076));
    keep=max(keep,cathedralShelf(x,.111,.007,.076));
    return keep;
  }
  vec3 cathedralDistance(vec3 sky,float az,float y){
    if(y>.23)return sky;
    float water= -.105;
    float distanceShelf=-.049+.032*cos(az*3.-.6)+.012*cos(az*11.+2.);
    float castle=max(cathedralCrown(angleDelta(az,-1.04)),.77*cathedralCrown(angleDelta(az,1.23)));
    castle=max(castle,.71*cathedralCrown(angleDelta(az,2.7)));
    float farTop=distanceShelf+castle*.62;
    float horizonAA=max(.001,1.05*fwidth(y));
    float fogShelf=(1.-smoothstep(farTop-horizonAA,farTop+horizonAA,y))*.62;
    sky=mix(sky,vec3(.225,.18,.33),fogShelf);
    float nearShelf=-.113+.018*cos(az*5.-.5);
    float xa=angleDelta(az,-.71),xb=angleDelta(az,.91),xc=angleDelta(az,-2.36);
    float left=max(0.,1.-abs(xa)/.235)*.185;
    float middle=max(0.,1.-abs(xb)/.25)*.225;
    float rear=max(0.,1.-abs(xc)/.34)*.175;
    float pyramid=max(max(left,middle),rear);
    float ramp=max(pyramid,.055*pow(.5+.5*cos(az*6.+1.),3.));
    float summit=nearShelf+ramp;
    // Distinctly shaded triangular faces, with no emitted light under them.
    float flank=step(.0,left>max(middle,rear)?xa:middle>rear?xb:xc);
    vec3 dark=mix(vec3(.085,.075,.16),vec3(.155,.105,.22),flank*.6);
    float depthFade=smoothstep(-.105,-.027,y);
    dark=mix(vec3(.125,.093,.205),dark,depthFade);
    // A restrained light-facing cornice defines the pyramids' vast faces;
    // this light belongs to the architecture, not emitter cards in the road.
    float crest=exp(-abs(summit-y)*98.)*smoothstep(.04,.10,pyramid);
    dark+=vec3(.245,.117,.187)*crest*.72;
    sky=mix(sky,dark,1.-smoothstep(summit-horizonAA,summit+horizonAA,y));
    float lake=1.-smoothstep(water-.068,water+.023,y);
    return mix(sky,vec3(.09,.073,.15),lake*.83);
  }

  vec3 cathedralSky(vec3 r){
    if(r.y<-.22)return mix(vec3(.125,.093,.205),vec3(.09,.073,.15),.83);
    float az=atan(r.x,-r.z);
    vec3 sky=cathedralNebula(r,az);
    sky=cathedralMoon(sky,r,normalize(vec3(-.55,.105,-1.)),.049,vec3(.70,.81,.94),vec2(.24,.57));
    sky=cathedralMoon(sky,r,normalize(vec3(.57,.256,-1.)),.033,vec3(.93,.73,.60),vec2(.51,.89));
    sky=cathedralGiant(sky,r);
    return cathedralDistance(sky,az,r.y);
  }
`
