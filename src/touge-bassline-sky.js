// Bassline Highway: cobalt-black night above an inhabited, enormous city.
// This panorama uses the existing sky sphere and mipmapped asphalt atlas.
// The equalizer installations belong to the physical scenery; the sky is
// deliberately static and never strobes or dims the driver's view to music.
export const basslineSkyPalette=Object.freeze([0x182940,0x59adfa,0x0b102c,'Bassline Highway · Midnight megacity'])

export const basslineSkyGLSL=`
  const float bassTau=6.28318530718;
  float bassHash(float n){
    n=fract(n*.1031); n*=n+33.33; n*=n+n;
    return fract(n);
  }
  float bassDelta(float a,float b){return mod(a-b+3.14159265,bassTau)-3.14159265;}
  float bassBox(float x,float centre,float width,float aa){
    return 1.-smoothstep(width-aa,width+aa,abs(x-centre));
  }
  float bassEdge(float y,float height,float aa){return 1.-smoothstep(height-aa,height+aa,y);}
  float bassStars(vec2 grid){
    vec2 cell=floor(grid),q=fract(grid);
    float seed=bassHash(cell.x+cell.y*479.13);
    vec2 origin=vec2(bassHash(seed*3129.),bassHash(seed*1473.))*.66+.17;
    float d=length(q-origin);
    float aa=min(.27,max(.012,.65*length(fwidth(grid))));
    return step(.968,seed)*(1.-smoothstep(.028,.075+aa,d))*.37;
  }

  vec3 bassAtmosphere(vec3 r,float az){
    float y=r.y;
    float facing=.5+.5*dot(r.xz,normalize(vec2(.09,-1.)));
    float west=.5+.5*sin(az);
    vec3 blue=vec3(.07,.28,.53),rose=vec3(.43,.11,.44);
    vec3 light=mix(rose,blue,smoothstep(.15,.80,west));
    vec3 ceiling=mix(vec3(.021,.026,.072),vec3(.039,.052,.12),facing);
    float halo=exp(-abs(y-.012)*10.8);
    vec3 sky=ceiling+light*halo*(.48+.38*facing);
    // High thin electric-blue clouds rather than a copy of Cathedral's
    // purple Milky Way. They stay very long on the longitude axis.
    vec2 p=vec2(az/bassTau*3.,y*1.1);
    float cloud=texture2D(rough,p+vec2(.31,.07)).b;
    float band=y-(.134+.027*cos(az*3.-.5)+.013*sin(az*9.));
    sky+=light*.31*exp(-abs(band+(cloud-.5)*.032)*48.)*cloud;
    sky+=vec3(.18,.24,.46)*exp(-abs(y-.29-.012*sin(az*11.))*81.)*cloud*.16;
    sky+=vec3(.60,.78,.99)*bassStars(vec2(az/bassTau*900.,y*300.))*smoothstep(.08,.27,y);
    return sky;
  }

  // Giant icy record-moon. Its illuminated face is an actual sphere with
  // subtle craters and limb falloff; oblique apertures reveal the night sky
  // itself, not flat black stripes pasted onto a neon disc.
  vec3 bassMoon(vec3 sky,vec3 r){
    vec3 pole=normalize(vec3(.048,.151,-1.));
    float toward=dot(r,pole);
    if(toward<.91)return sky;
    vec3 right=normalize(cross(pole,vec3(0.,1.,0.)));
    vec2 q=vec2(dot(r,right),dot(r,cross(right,pole)))/(toward*.168);
    float d=length(q),aa=max(.0016,.72*fwidth(d));
    float flare=exp(-3.1*max(0.,d-1.));
    sky+=mix(vec3(.25,.056,.34),vec3(.09,.40,.65),smoothstep(-.5,.7,q.y))*flare*.46;
    // Exactly two broken rails, focused on the upper edge. Not a complete
    // eclipse corona and not another orange coastal sunset.
    float angle=atan(q.y,q.x);
    float rail=exp(-abs(d-1.13)*128.)*smoothstep(.05,.32,sin(angle+.44));
    float outer=exp(-abs(d-1.22)*165.)*smoothstep(.54,.72,cos(angle-1.28));
    sky+=vec3(.20,.64,1.)*rail*.62+vec3(.69,.17,.76)*outer*.54;
    float disk=1.-smoothstep(1.-aa,1.+aa,d);
    if(d>1.+aa)return sky;
    vec3 n=vec3(q,sqrt(max(0.,1.-d*d)));
    vec3 stone=texture2D(rough,q*.37+.56).rgb;
    float clouds=texture2D(rough,q*.88+.21).b;
    float latitude=.957*q.y+.29*q.x;
    float slopeAA=max(.002,.66*fwidth(latitude));
    // Wide cuts begin below the equator. Their unusual 16° cadence follows
    // an engineered optical aperture, all with derivative-aware edges.
    float gap=1.-smoothstep(.013-slopeAA,.013+slopeAA,abs(latitude+.06));
    gap=max(gap,1.-smoothstep(.022-slopeAA,.022+slopeAA,abs(latitude+.208)));
    gap=max(gap,1.-smoothstep(.031-slopeAA,.031+slopeAA,abs(latitude+.358)));
    gap=max(gap,1.-smoothstep(.041-slopeAA,.041+slopeAA,abs(latitude+.522)));
    gap=max(gap,1.-smoothstep(.054-slopeAA,.054+slopeAA,abs(latitude+.710)));
    gap=max(gap,1.-smoothstep(.063-slopeAA,.063+slopeAA,abs(latitude+.910)));
    float plate=mix(.88,1.,smoothstep(.23,.71,stone.b));
    vec3 face=mix(vec3(.62,.27,.68),vec3(.57,.84,1.),smoothstep(-.76,.66,latitude));
    face=mix(face,vec3(.91,.97,1.),.57*smoothstep(.34,.91,latitude));
    float terrain=.89+.16*plate+.06*clouds-.15*smoothstep(.50,.73,stone.g);
    face*=terrain*(.78+.22*n.z);
    float rim=pow(1.-n.z,5.);
    face+=vec3(.24,.48,.68)*rim*.66;
    return mix(sky,face,disk*(1.-gap));
  }

  // Layered city silhouettes are distant arcologies, never near collision
  // geometry. Each height, roof and window placement is locked to the world
  // angle. Tiny antialiased copper/cyan windows describe inhabited scale
  // without a separate neon card or a repetitive visualizer wall.
  vec3 bassDistantCity(vec3 sky,float az,float y){
    if(y>.235)return sky;
    float g=(az/bassTau+.5)*123.;
    float cell=mod(floor(g),123.),f=fract(g)-.5;
    float n=bassHash(cell+7.),n2=bassHash(cell+207.);
    float aa=max(.001,.8*fwidth(y));
    float avenue=.44+.56*smoothstep(.24,.65,abs(sin(az-.05)));
    float district=.38+.62*pow(.5+.5*cos(az*7.+.4),.84);
    float footing=-.068+.010*cos(az*9.)+.012*sin(az*5.);
    // Broad older blocks behind the towers fill out the sightline. Narrow
    // gaps and a few taller clusters distinguish this from a spectrum graph.
    float rearG=(az/bassTau+.5)*71.;
    float rearCell=mod(floor(rearG),71.),rearSeed=bassHash(rearCell+619.);
    float rearRoof=footing+.024+.038*rearSeed*district;
    float rear=bassBox(fract(rearG)-.49,0.,.39+.10*rearSeed,max(.004,fwidth(rearG)*.65))*bassEdge(y,rearRoof,aa);
    sky=mix(sky,vec3(.108,.105,.23),rear*.70);
    f+=(n2-.5)*.11;
    float roof=footing+(.021+.099*pow(n,1.28))*avenue*district;
    float crown=roof+.018*n2+step(.86,n)*.012;
    float width=.21+.279*n2;
    float px=max(.006,.62*fwidth(g));
    float walls=bassBox(f,0.,width,px)*bassEdge(y,roof,aa);
    float base=bassBox(f,0.,width*.98+step(.58,n2)*.10,px)*bassEdge(y,footing+.024,aa);
    walls=max(walls,base);
    float top=bassBox(f,(n-.5)*width*.5,width*(.38+.35*n2),px)*bassEdge(y,crown,aa);
    float antenna=bassBox(f,.055*n,.026,px)*bassEdge(y,crown+.015*n,aa)*step(.78,n2);
    float city=max(max(walls,top),antenna);
    vec3 farInk=mix(vec3(.063,.095,.18),vec3(.12,.12,.27),.5+.5*sin(az));
    sky=mix(sky,farInk,city*.94);
    // A window group is a real architectural tier, never a screen-space
    // UI graph. Fade the thin marks naturally as the phone resolution falls.
    vec2 lattice=vec2(f*5.8,(y-footing)*100.);
    vec2 wf=abs(fract(lattice)-.5),wi=floor(lattice);
    float window=step(.73,bassHash(wi.x+wi.y*9.+cell*17.));
    window*=1.-smoothstep(.15,.25+fwidth(lattice.x),wf.x);
    window*=1.-smoothstep(.09,.17+fwidth(lattice.y),wf.y);
    window*=smoothstep(footing+.003,footing+.008,y)*bassEdge(y,roof-.004,aa)*walls;
    sky+=mix(vec3(.28,.11,.22),vec3(.06,.32,.49),n2)*window*.64*min(1.,.15/max(.15,fwidth(lattice.x)));
    return sky;
  }

  // Four asymmetrical mega-buildings form a second, less regular skyline.
  // Layered pylons, air gaps, chamfered roofs and narrow crown trim make
  // their scale legible; they never block the central disc on the straight.
  vec3 bassArcology(vec3 sky,float x,float y,float height,float halfwidth,vec3 tint,float aa,float style){
    if(abs(x)>halfwidth*1.18||y>height+.021)return sky;
    float z=(y+.105)/(height+.105);
    float side=abs(x)/halfwidth;
    float shoulder=style<.5?1.-.33*smoothstep(.67,.93,z):style<1.5?1.-.48*smoothstep(.32,.44,z)-.23*smoothstep(.74,.82,z):.62+.38*(1.-smoothstep(.68,.92,z));
    float core=bassBox(side,0.,shoulder,max(.003,.67*fwidth(side)))*bassEdge(y,height,aa);
    if(style<.5){
      float gap=bassBox(side,0.,.24,max(.004,.6*fwidth(side)))*smoothstep(.44,.49,z)*(1.-smoothstep(.66,.72,z));
      core*=1.-gap;
    }else if(style<1.5){
      // A broad cantilever near the crown and two narrow antenna fins.
      float crossbar=bassBox(side,0.,.93,.014)*smoothstep(.65,.665,z)*(1.-smoothstep(.704,.72,z));
      float blade=bassBox(side,.24,.036,.012)*bassEdge(y,height+.016,aa);
      core=max(core,max(crossbar,blade));
    }else{
      // Paired tapering towers and a sky-braced connector, not another gate.
      float split=bassBox(side,.0,.14,.012)*smoothstep(.58,.68,z);
      core*=1.-split;
      core=max(core,bassBox(side,0.,.69,.013)*smoothstep(.49,.50,z)*(1.-smoothstep(.55,.56,z)));
    }
    vec3 ink=mix(vec3(.027,.043,.095),vec3(.065,.065,.17),smoothstep(-.11,.04,y));
    ink*=.84+.19*step(x,0.);
    sky=mix(sky,ink,core);
    float sill=exp(-abs(z-.41)*155.)+exp(-abs(z-.75)*155.);
    float spine=exp(-abs(side-.37)*122.)*smoothstep(.1,.18,z);
    float top=exp(-abs(y-height+.006)*228.)*bassBox(side,0.,.66,.018);
    return sky+tint*(.16*sill+.22*spine+.25*top)*core;
  }
  vec3 bassSky(vec3 r){
    // Below the far alluvial platform the city is completely hidden. This
    // early floor keeps the wide-screen road's lower half cheap.
    if(r.y<=-.152)return vec3(.034,.042,.085);
    float az=atan(r.x,-r.z),y=r.y;
    vec3 sky=bassMoon(bassAtmosphere(r,az),r);
    sky=bassDistantCity(sky,az,y);
    if(y<.196){
    float aa=max(.001,.85*fwidth(y));
    sky=bassArcology(sky,bassDelta(az,-.78),y,.123,.082,vec3(.89,.22,.59),aa,0.);
    sky=bassArcology(sky,bassDelta(az,-1.05),y,.174,.098,vec3(.55,.28,.95),aa,1.);
    sky=bassArcology(sky,bassDelta(az,.92),y,.146,.094,vec3(.14,.79,1.),aa,2.);
    sky=bassArcology(sky,bassDelta(az,1.32),y,.100,.071,vec3(.22,.62,1.),aa,1.);
    sky=bassArcology(sky,bassDelta(az,-2.61),y,.16,.098,vec3(.20,.73,1.),aa,0.);
    sky=bassArcology(sky,bassDelta(az,2.38),y,.1,.085,vec3(.77,.27,.71),aa,2.);
    }
    float deck=1.-smoothstep(-.152,-.071,y);
    return mix(sky,vec3(.034,.042,.085),deck);
  }
`
