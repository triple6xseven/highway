// Bassline Highway: chromatic midnight above a living neon metropolis.
// The atmosphere and windows breathe on different frequency bands. The
// radio affects bounded emission and the shape of the aurora, not exposure,
// camera motion, physics or the driver's ability to read the road.
export const basslineSkyPalette=Object.freeze([0x211c58,0xb046e4,0x140b38,'Bassline Highway · Electric midnight'])

export function basslineMusicUniforms(u={}){
  return {
    musicBass:u.musicBass??{value:0},musicLevel:u.musicLevel??{value:0},
    musicPulse:u.musicPulse??{value:0},musicBands:u.musicBands??{value:new Float32Array(16)}
  }
}
export const basslineMusicGLSL=`
  uniform float musicBass,musicLevel,musicPulse;
  uniform float musicBands[16];
  vec4 basslineEnergy(){
    float low=clamp(max(musicBass,(musicBands[0]+musicBands[1]+musicBands[2]+musicBands[3])*.25),0.,1.);
    float mid=clamp((musicBands[4]+musicBands[5]+musicBands[6]+musicBands[7]+musicBands[8]+musicBands[9])*.166667,0.,1.);
    float high=clamp((musicBands[10]+musicBands[11]+musicBands[12]+musicBands[13]+musicBands[14]+musicBands[15])*.166667,0.,1.);
    float level=clamp(max(musicLevel,max(low,max(mid,high))*.64),0.,1.);
    return vec4(low,mid,high,level);
  }
  float basslinePulse(){return clamp(musicPulse,0.,1.);}
`

export const basslineSkyGLSL=`
  ${basslineMusicGLSL}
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
    return step(.969,seed)*(1.-smoothstep(.028,.075+aa,d))*.54;
  }

  vec3 bassAtmosphere(vec3 r,float az,vec4 beat){
    float y=r.y;
    float facing=.5+.5*dot(r.xz,normalize(vec2(.09,-1.)));
    float longitude=.5+.5*sin(az+.25);
    vec3 cyan=vec3(.085,.67,.91),violet=vec3(.49,.12,.89),rose=vec3(.95,.12,.48);
    vec3 glow=mix(rose,cyan,smoothstep(.15,.80,longitude));
    vec3 zenith=mix(vec3(.045,.018,.14),vec3(.10,.055,.26),facing);
    float horizon=exp(-abs(y-.032)*5.5);
    float plasma=exp(-abs(y-.096-.033*sin(az*3.+.2))*14.);
    vec3 sky=zenith+glow*horizon*(.52+.15*facing+.075*beat.w)+violet*plasma*.16;

    // Two translucent curtains follow the skyline like charged clouds.
    // Bass changes the height/width of a long wave; mids and highs change
    // different layers of plasma filaments. Nothing blinks as a solid sheet.
    float slow=clock*.038;
    vec2 noiseUV=vec2(az/bassTau*3.+slow*.012,y*1.35);
    vec3 grain=texture2D(rough,noiseUV+vec2(.31,.07)).rgb;
    float wave=sin(az*2.+.45+slow*.32)+.43*sin(az*5.-.8-slow*.16);
    float centre=.20+.062*wave+.020*beat.x*wave;
    float ripple=(grain.b-.5)*(.038+.014*beat.x);
    float distance=y-centre+ripple;
    float veil=exp(-abs(distance)*(14.-3.5*beat.x));
    float filament=exp(-abs(distance+.019+.021*sin(az*8.+.7))*48.);
    float ribs=.52+.48*sin(az*11.+grain.g*4.+slow*.25);
    vec3 aurora=mix(vec3(.17,.95,.81),vec3(.48,.25,1.),.5+.5*sin(az*2.-.42));
    sky+=aurora*veil*(.34+.16*beat.x+.04*beat.w)*mix(.48,1.,ribs);
    sky+=aurora*filament*(.39+.20*beat.y)*(.64+.36*grain.r);
    float fold=exp(-abs(distance-.055-.022*sin(az*4.-slow*.13))*32.);
    sky+=mix(vec3(.82,.18,.89),vec3(.11,.83,1.),longitude)*fold*(.19+.13*beat.y)*(.58+.42*ribs);
    float arc=.37+.054*cos(az*2.-.7)+.025*sin(az*6.+slow*.18);
    float upper=exp(-abs(y-arc+(grain.r-.5)*.045)*25.);
    float sparks=exp(-abs(y-arc-.024)*69.)*(.44+.56*grain.g);
    sky+=mix(vec3(.75,.16,.66),vec3(.32,.44,1.),longitude)*upper*(.16+.15*beat.y);
    sky+=vec3(.36,.65,1.)*sparks*(.14+.15*beat.z);
    sky+=vec3(.66,.83,1.)*bassStars(vec2(az/bassTau*900.,y*300.))*smoothstep(.12,.29,y)*(.76+.24*beat.z);
    return sky;
  }

  // A giant chrome-vinyl moon: real spherical shading, grooves and
  // refracted apertures, not a flat screen-space graphic. Bass and pulse
  // expand two broken rings by a few percent while its orbit stays fixed.
  vec3 bassMoon(vec3 sky,vec3 r,vec4 beat){
    vec3 pole=normalize(vec3(.048,.151,-1.));
    float toward=dot(r,pole);
    if(toward<.89)return sky;
    vec3 right=normalize(cross(pole,vec3(0.,1.,0.)));
    vec2 q=vec2(dot(r,right),dot(r,cross(right,pole)))/(toward*.168);
    float d=length(q),aa=max(.0016,.72*fwidth(d));
    float pulse=basslinePulse();
    float flare=exp(-(3.35-.34*beat.x)*max(0.,d-1.));
    float angle=atan(q.y,q.x);
    vec3 corona=mix(vec3(.85,.12,.69),vec3(.16,.76,1.),smoothstep(-.5,.7,q.y));
    sky+=corona*flare*(.32+.13*beat.x+.06*pulse);
    float shell=1.10+.024*beat.x+.008*pulse;
    float rail=exp(-abs(d-shell)*(110.-19.*beat.x))*smoothstep(-.15,.42,sin(angle+.44));
    float outer=exp(-abs(d-(1.26+.021*beat.y))*147.)*smoothstep(.15,.6,cos(angle-1.28));
    float groove=exp(-abs(d-(1.17+.012*beat.z))*171.)*smoothstep(.15,.74,sin(angle-1.1));
    sky+=vec3(.14,.81,1.)*rail*(.64+.23*beat.x)+vec3(1.,.22,.72)*outer*(.55+.18*beat.y)
      +vec3(.37,.57,1.)*groove*(.40+.21*beat.z);
    float disk=1.-smoothstep(1.-aa,1.+aa,d);
    if(d>1.+aa)return sky;
    vec3 n=vec3(q,sqrt(max(0.,1.-d*d)));
    vec3 stone=texture2D(rough,q*.37+.56).rgb;
    float clouds=texture2D(rough,q*.88+.21).b;
    float latitude=.957*q.y+.29*q.x;
    float slopeAA=max(.002,.66*fwidth(latitude));
    float gap=1.-smoothstep(.013-slopeAA,.013+slopeAA,abs(latitude+.06));
    gap=max(gap,1.-smoothstep(.022-slopeAA,.022+slopeAA,abs(latitude+.208)));
    gap=max(gap,1.-smoothstep(.031-slopeAA,.031+slopeAA,abs(latitude+.358)));
    gap=max(gap,1.-smoothstep(.041-slopeAA,.041+slopeAA,abs(latitude+.522)));
    gap=max(gap,1.-smoothstep(.054-slopeAA,.054+slopeAA,abs(latitude+.710)));
    gap=max(gap,1.-smoothstep(.063-slopeAA,.063+slopeAA,abs(latitude+.910)));
    float plate=mix(.88,1.,smoothstep(.23,.71,stone.b));
    vec3 face=mix(vec3(1.,.25,.67),vec3(.29,.83,1.),smoothstep(-.74,.64,latitude));
    face=mix(face,vec3(.95,.98,1.),.39*smoothstep(.35,.91,latitude));
    float terrain=.89+.16*plate+.06*clouds-.15*smoothstep(.50,.73,stone.g);
    float ringWave=sin(d*141.-.32*sin(angle*4.));
    float ringInk=pow(.5+.5*ringWave,7.)*(1.-smoothstep(.09,.45,fwidth(d)*141.));
    face*=terrain*(.78+.22*n.z);
    face+=corona*(.06+.045*beat.z)*ringInk;
    float rim=pow(1.-n.z,5.);
    face+=vec3(.43,.64,.97)*rim*(.46+.10*beat.z);
    return mix(sky,face,disk*(1.-gap));
  }

  // The farther skyline is lit by the atmospheric veil. Broad silhouettes,
  // terraces, spires and inhabited windows have independent district-band
  // responses, not a repetitive equalizer pattern or synchronized flash.
  vec3 bassDistantCity(vec3 sky,float az,float y,vec4 beat){
    if(y>.267)return sky;
    float g=(az/bassTau+.5)*137.;
    float cell=mod(floor(g),137.),f=fract(g)-.5;
    float n=bassHash(cell+7.),n2=bassHash(cell+207.);
    float aa=max(.001,.8*fwidth(y));
    float avenue=.51+.49*smoothstep(.21,.60,abs(sin(az-.05)));
    float district=.34+.66*pow(.5+.5*cos(az*7.+.4),.84);
    float footing=-.105+.010*cos(az*9.)+.012*sin(az*5.);
    float rearG=(az/bassTau+.5)*83.;
    float rearCell=mod(floor(rearG),83.),rearSeed=bassHash(rearCell+619.);
    float rearRoof=footing+.062+.075*rearSeed*district;
    float rear=bassBox(fract(rearG)-.49,0.,.39+.10*rearSeed,max(.004,fwidth(rearG)*.65))*bassEdge(y,rearRoof,aa);
    sky=mix(sky,vec3(.20,.10,.39)+.07*vec3(.13,.45,1.)*beat.w,rear*.84);
    f+=(n2-.5)*.11;
    float roof=footing+(.064+.147*pow(n,1.28))*avenue*district;
    float crown=roof+.021*n2+step(.86,n)*.028;
    float width=.22+.267*n2;
    float px=max(.006,.62*fwidth(g));
    float walls=bassBox(f,0.,width,px)*bassEdge(y,roof,aa);
    float base=bassBox(f,0.,width*.98+step(.58,n2)*.10,px)*bassEdge(y,footing+.033,aa);
    walls=max(walls,base);
    float top=bassBox(f,(n-.5)*width*.5,width*(.38+.35*n2),px)*bassEdge(y,crown,aa);
    float antenna=bassBox(f,.055*n,.026,px)*bassEdge(y,crown+.022*n,aa)*step(.78,n2);
    float city=max(max(walls,top),antenna);
    vec3 farInk=mix(vec3(.085,.075,.25),vec3(.18,.085,.29),.5+.5*sin(az));
    sky=mix(sky,farInk,city*.98);
    vec2 lattice=vec2(f*6.8,(y-footing)*122.);
    vec2 wf=abs(fract(lattice)-.5),wi=floor(lattice);
    float family=bassHash(cell+wi.y*3.);
    float lit=step(.49,bassHash(wi.x+wi.y*9.+cell*17.));
    float window=lit*(1.-smoothstep(.16,.28+fwidth(lattice.x),wf.x))*(1.-smoothstep(.11,.23+fwidth(lattice.y),wf.y));
    window*=smoothstep(footing+.008,footing+.015,y)*bassEdge(y,roof-.004,aa)*walls;
    float flow=.5+.5*cos(az*3.+clock*.11+.11*wi.y);
    float light=.49+.17*family+(.19*beat.y+.14*beat.z)*(.46+.54*flow)+.055*basslinePulse();
    vec3 glow=mix(vec3(1.,.20,.57),vec3(.16,.85,1.),n2);
    sky+=glow*window*light*min(1.,.21/max(.21,fwidth(lattice.x)));
    float trim=exp(-abs(y-roof+.003)*210.)*walls;
    sky+=glow*trim*(.12+.19*beat.z)*step(.78,n);
    return sky;
  }

  // Larger asymmetrical arcologies form landmarks of a vast city. The
  // outline and windows are independent of the physical road mesh.
  vec3 bassArcology(vec3 sky,float x,float y,float height,float halfwidth,vec3 tint,float aa,float style,vec4 beat){
    if(abs(x)>halfwidth*1.18||y>height+.021)return sky;
    float z=(y+.138)/(height+.138);
    float side=abs(x)/halfwidth;
    float shoulder=style<.5?1.-.33*smoothstep(.67,.93,z):style<1.5?1.-.48*smoothstep(.32,.44,z)-.23*smoothstep(.74,.82,z):.62+.38*(1.-smoothstep(.68,.92,z));
    float core=bassBox(side,0.,shoulder,max(.003,.67*fwidth(side)))*bassEdge(y,height,aa);
    if(style<.5){
      float gap=bassBox(side,0.,.24,max(.004,.6*fwidth(side)))*smoothstep(.44,.49,z)*(1.-smoothstep(.66,.72,z));
      core*=1.-gap;
    }else if(style<1.5){
      float crossbar=bassBox(side,0.,.93,.014)*smoothstep(.65,.665,z)*(1.-smoothstep(.704,.72,z));
      float blade=bassBox(side,.24,.036,.012)*bassEdge(y,height+.016,aa);
      core=max(core,max(crossbar,blade));
    }else{
      float split=bassBox(side,.0,.14,.012)*smoothstep(.58,.68,z);
      core*=1.-split;
      core=max(core,bassBox(side,0.,.69,.013)*smoothstep(.49,.50,z)*(1.-smoothstep(.55,.56,z)));
    }
    vec3 ink=mix(vec3(.063,.036,.18),vec3(.19,.084,.33),smoothstep(-.12,.09,y));
    ink*=.87+.13*step(x,0.);
    sky=mix(sky,ink,core);
    float sill=exp(-abs(z-.41)*155.)+exp(-abs(z-.75)*155.);
    float spine=exp(-abs(side-.37)*122.)*smoothstep(.1,.18,z);
    float top=exp(-abs(y-height+.006)*228.)*bassBox(side,0.,.66,.018);
    vec2 grid=vec2(x/halfwidth*6.,z*23.);
    vec2 cell=floor(grid),v=abs(fract(grid)-.5);
    float window=step(.53,bassHash(cell.x+17.*cell.y+floor(style*31.)));
    window*=1.-smoothstep(.20,.31+fwidth(grid.x),v.x);
    window*=1.-smoothstep(.10,.22+fwidth(grid.y),v.y);
    float circulation=.5+.5*cos(z*11.-clock*.175+style);
    float windows=window*(.38+.28*beat.y*circulation+.12*beat.z);
    return sky+tint*(.29*sill+.37*spine+.51*top*(.83+.17*beat.x)+windows)*core;
  }
  vec3 bassSky(vec3 r){
    // Behind the lower alluvial platform retain a saturated ink, not an
    // unpainted black horizon. Early-out keeps the road's lower half cheap.
    vec3 floorInk=vec3(.105,.058,.22);
    if(r.y<=-.18)return floorInk;
    float az=atan(r.x,-r.z),y=r.y;
    vec4 beat=basslineEnergy();
    vec3 sky=bassMoon(bassAtmosphere(r,az,beat),r,beat);
    sky=bassDistantCity(sky,az,y,beat);
    if(y<.242){
      float aa=max(.001,.85*fwidth(y));
      sky=bassArcology(sky,bassDelta(az,-.78),y,.161,.108,vec3(1.,.22,.68),aa,0.,beat);
      sky=bassArcology(sky,bassDelta(az,-1.06),y,.219,.112,vec3(.73,.38,1.),aa,1.,beat);
      sky=bassArcology(sky,bassDelta(az,.92),y,.182,.111,vec3(.20,.92,1.),aa,2.,beat);
      sky=bassArcology(sky,bassDelta(az,1.32),y,.133,.085,vec3(.32,.66,1.),aa,1.,beat);
      sky=bassArcology(sky,bassDelta(az,-2.61),y,.207,.110,vec3(.20,.86,1.),aa,0.,beat);
      sky=bassArcology(sky,bassDelta(az,2.38),y,.143,.098,vec3(.89,.30,.78),aa,2.,beat);
    }
    float deck=1.-smoothstep(-.18,-.086,y);
    return mix(min(sky,vec3(1.)),floorInk,deck);
  }
`
