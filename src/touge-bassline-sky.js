// Bassline Highway: chromatic midnight above a living neon metropolis.
// A colossal Frequency Star rises over the skyline. The radio animates
// solar plasma, chromatic corona waves and the atmosphere, not exposure,
// camera motion, physics or the driver's ability to read the road.
export const basslineSkyPalette=Object.freeze([0x211c58,0xb046e4,0x140b38,'Bassline Highway · Electric midnight'])

export function basslineMusicUniforms(u={}){
  return {
    musicBass:u.musicBass??{value:0},musicLevel:u.musicLevel??{value:0},
    musicPulse:u.musicPulse??{value:0},musicBands:u.musicBands??{value:new Float32Array(16)},
    // Shared, energy-driven phase clocks. Isolated/older renderers retain
    // a quiet zero fallback, without allocating anything per frame.
    musicAccent:u.musicAccent??{value:new Float32Array(3)},
    musicEnergy:u.musicEnergy??{value:new Float32Array(3)},musicPhase:u.musicPhase??{value:new Float32Array(3)}
  }
}
export const basslineMusicGLSL=`
  uniform float musicBass,musicLevel,musicPulse;
  uniform float musicBands[16];
  uniform vec3 musicEnergy,musicPhase,musicAccent;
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

  // The sun axis is part of the world, not a screen overlay or one of
  // the near roadside assets. The warm/cool composition has a real east
  // and west; a corner reveals different clouds without repositioning it.
  vec3 bassSolarAxis(){return normalize(vec3(.045,.092,-1.));}
  vec3 bassMotion(vec4 beat){return max(beat.xyz*.68,clamp(musicEnergy,0.,1.));}
  vec3 bassPhases(){return bassTau*fract(musicPhase);}
  float bassGlow(float distance,float width){return exp(-abs(distance)*width);}
  float bassSlice(float y,float middle,float thick,float aa){return 1.-smoothstep(thick-aa,thick+aa,abs(y-middle));}

  // The auroral curtain is a spatial score, sampled from all sixteen
  // *individual* measured bands. Interpolate adjacent bins continuously:
  // two sounds with identical low/mid/high averages can paint different
  // shapes. No time-based pseudo spectrum, new lookup texture or FFT.
  float bassScore(float t){
    float cell=clamp(t,0.,1.)*15.;
    int i=int(floor(cell));
    return mix(musicBands[i],musicBands[min(15,i+1)],smoothstep(0.,1.,fract(cell)));
  }
  vec3 bassSpectralCurtain(vec3 sky,float az,float y,vec3 e,vec3 p,float field){
    if(y<.18 || y>.62 || max(e.x,max(e.y,e.z))<=0.)return sky;
    // A folded ribbon crosses the sky with two distinct edges and a soft
    // underfold. The hem traces the measured spectrum; midrange articulates
    // the folds and high bands comb them into tiny pearl filaments.
    float broad=.328+.062*sin(az*2.-.74)+.029*cos(az*5.+.42);
    if(y<broad-.058 || y>broad+.195)return sky;
    float scroll=az*3.+.24*sin(p.y)*e.y;
    float t=.5+.5*sin(scroll+.32);
    float v=bassScore(t);
    float pleat=cos(az*24.+3.5*t+e.y*.92*sin(p.y));
    float lowWave=.023*e.x*cos(4.*az-p.x);
    float hem=broad+lowWave+.079*v+(.018+.014*musicAccent.y)*pleat*(.24+.76*v);
    float d=y-hem;
    float width=.022+.036*v+.008*musicAccent.z;
    float aa=max(.0006,.85*fwidth(d));
    float band=smoothstep(-aa,aa,d)*(1.-smoothstep(width-aa,width+aa,d));
    float lip=bassSlice(d,.001,.0028+aa*.35,aa);
    float ridge=bassSlice(d,width,.0015+aa*.3,aa);
    vec3 silk=mix(vec3(.18,.84,1.),vec3(.94,.33,.79),.5+.5*pleat);
    float strength=min(1.,.75*v+.31*e.y+.20*e.z+.13*e.x);
    sky=mix(sky,vec3(.15,.16,.41),band*strength*(.18+.13*pleat));
    sky+=silk*(band*(.12+.09*pleat+.09*field)+lip*.37+ridge*.25)*strength;
    return sky;
  }

  vec3 bassAtmosphere(vec3 r,float az,vec4 beat){
    float y=r.y;
    vec3 pole=bassSolarAxis();
    float facing=.5+.5*dot(normalize(r.xz+vec2(.0001)),normalize(pole.xz));
    float warm=pow(facing,4.4);
    vec3 energy=bassMotion(beat),phase=bassPhases();
    float slow=clock*.045;
    float haze=exp(-max(0.,y+.042)*3.45);
    vec3 dusk=mix(vec3(.055,.31,.76),vec3(.91,.077,.42),warm);
    vec3 night=mix(vec3(.049,.024,.20),vec3(.13,.035,.28),warm);
    vec3 sky=mix(night,dusk,.95*haze);
    float solar=max(0.,dot(r,pole));
    // A broad permanent warm sky from the star; preserve saturated dark
    // blues off-axis. The single bass accent does not change exposure.
    sky+=vec3(.19,.027,.089)*pow(solar,7.)*(.75+.25*haze);
    sky+=vec3(.11,.14,.36)*exp(-abs(y-.38)*4.)*(1.-warm)*.52;
    // Three advecting elongated noise fields, sharing the published grain
    // texture. Different spatial frequencies give believable cloud scales,
    // scalloped strata, grazing light and soft shadow instead of flat bars.
    vec2 uv=vec2(az/bassTau*3.+fract(slow*.012),y*1.35);
    vec3 broad=texture2D(rough,uv+vec2(.29,.06)).rgb;
    vec3 grain=texture2D(rough,vec2(az/bassTau*2.+fract(slow*.021),y*5.7)+vec2(.17,.48)).rgb;
    float folds=texture2D(rough,vec2(az/bassTau*4.-fract(slow*.016),y*9.3)+vec2(.39,.17)).b;
    float curl=sin(az*2.+.72+slow)+.40*sin(az*5.-.7-slow*.5);
    float crest=.345+.052*curl+.028*energy.x*sin(4.*az+phase.x)+.035*(broad.b-.5);
    float cloud=y-crest;
    float field=grain.b*.53+grain.g*.26+folds*.21;
    float deck=exp(-abs(cloud)*(10.5-2.0*energy.x));
    float shadow=deck*smoothstep(.38,.72,field);
    vec3 twilight=mix(vec3(.14,.25,.58),vec3(.49,.05,.30),warm);
    sky=mix(sky,twilight,shadow*.62);
    float ribbons=deck*smoothstep(.46,.69,field);
    float silver=deck*bassGlow(field-.565,29.);
    vec3 lit=mix(vec3(.13,.74,1.),vec3(1.,.18,.52),warm);
    sky+=lit*ribbons*(.40+.13*energy.y)+lit*silver*(.23+.13*energy.z);
    // Long, twisted bright stratum, like a magnetic ribbon grazing the
    // planet's horizon. Bass bends its long curve; mids advect folds and
    // highs animate the thin iridescent filaments rather than flash the sky.
    float wind=.16+.045*sin(az*3.+.6+slow*.43)+.019*sin(az*7.-slow*.38);
    float layer=y-wind+(broad.b-.5)*.069+.018*energy.x*sin(az*4.-phase.x);
    float veil=exp(-abs(layer)*(15.-3.2*energy.x));
    float fiber=.57+.43*sin(az*19.+grain.g*7.+energy.y*.8*sin(phase.y)+slow*.58);
    float iridescence=.5+.5*sin(az*3.+slow*.19+2.6*(broad.g-.5));
    vec3 plasma=mix(vec3(.69,.17,.95),mix(vec3(.19,.85,1.),vec3(1.,.29,.70),.26+.54*warm),iridescence);
    sky+=plasma*veil*(.22+.16*energy.x)*(.68+.32*fiber);
    float strand=bassGlow(layer-.020*sin(az*11.+slow*.68+phase.y),57.);
    float needle=bassGlow(layer+.020+.009*sin(az*19.-phase.z),105.);
    sky+=plasma*strand*(.19+.20*energy.y)*(.63+.37*folds);
    sky+=vec3(.53,.71,1.)*needle*(.075+.16*energy.z)*(.48+.52*fiber);
    // Distinct opal arc crosses the softer magenta decks. It is an
    // atmospheric front with textured banks, not a second flat halo.
    float aurora=y-(.315+.056*cos(az*2.+.41+slow*.32)+.018*sin(az*5.-slow*.24));
    aurora+=(grain.b-.5)*.069+.018*energy.y*sin(az*7.+phase.y);
    float opalFog=bassGlow(aurora,19.)*smoothstep(.34,.71,field);
    float opalThread=bassGlow(aurora+.018,62.)*(.46+.54*folds);
    vec3 opal=mix(vec3(.17,.73,1.),vec3(.87,.41,1.),.3+.38*warm);
    sky+=opal*(opalFog*(.40+.12*energy.y)+opalThread*(.21+.15*energy.z));
    // Thin stretched upper cirrus marks remain visible at quiet. Their
    // cooler edges help the sun read as a genuinely hot central landmark.
    float highCloud=y-(.56+.048*cos(az*3.-.4+slow*.25));
    float cirrus=exp(-abs(highCloud)*15.)*smoothstep(.42,.73,field);
    sky+=mix(vec3(.22,.38,.9),vec3(.65,.12,.58),warm)*cirrus*(.38+.10*energy.y);
    float stars=bassStars(vec2(az/bassTau*900.,y*300.));
    sky+=vec3(.72,.86,1.)*stars*smoothstep(.17,.48,y)*(1.-shadow*.6)*(.85+.15*energy.z);
    return bassSpectralCurtain(sky,az,y,energy,phase,field);
  }

  // Frequency Star — an enormous molten orb with a continuously moving
  // chromatic magnetic corona. The bass gently expands its radius and
  // pushes concentric shockwaves outward; mids twist the plasma loops;
  // treble excites only thin radial strands. Never use a full-frame flash.
  // The Frequency Star is the spindle of an orbital instrument. Low end
  // unfolds the orbit; the middle voices tilt its elliptical plane and
  // the measured spectrum cuts the width of its segmented, enamel inlay.
  // Compute one analytic annulus, including front/back occlusion. Its
  // thin front edge passes across the star while the far arc hides behind
  // it; this reads as volume, rather than a glowing 2-D waveform overlay.
  vec3 bassOrbitalPress(vec3 sky,vec2 q,float diskRadius,vec3 e,vec3 p){
    float energy=max(e.x,max(e.y,e.z));
    if(energy<=0. || diskRadius>2.42)return sky;
    float bend=.29+.072*e.y*sin(p.y)+.035*musicAccent.y;
    vec2 local=vec2(q.x+bend*q.y,q.y-bend*q.x);
    float opening=.38+.122*e.x+.054*e.y*cos(p.y)+.045*musicAccent.x;
    vec2 plane=vec2(local.x,local.y/opening);
    float radial=length(plane);
    // Keep the expensive angular and fine-grain work inside the orbit.
    if(radial<1.46 || radial>2.22 || (local.y>0. && diskRadius<1.))return sky;
    float phi=atan(plane.y,plane.x);
    float t=.5+.5*cos(phi+.30*e.y*sin(p.y));
    float ink=bassScore(t);
    float fundamental=1.67+.12*e.x+.052*e.x*cos(3.*phi-p.x);
    float width=.036+.077*ink+.018*e.y;
    float d=radial-fundamental;
    float aa=max(.003,.72*fwidth(radial));
    float body=bassSlice(d,0.,width,aa);
    float edge=bassSlice(abs(d),width,.009,aa);
    // Radial facets and separated recording-head pads. Angular pattern
    // stays periodic at the seam; treble shifts their highlight locally.
    float headPhase=phi*28.+.68*e.z*sin(p.z);
    float facets=.5+.5*cos(headPhase);
    float pads=smoothstep(.22,.38,facets);
    float groove=bassSlice(d,(.31-.38*musicAccent.z)*width,.0055,aa)*pads;
    float skirt=bassSlice(d,-width-.040-.027*musicAccent.z,.006,aa);
    float nearSide=.5-.5*sin(phi);
    vec3 metal=mix(vec3(.29,.10,.46),vec3(.38,.47,.74),facets);
    vec3 edgeTint=mix(vec3(.25,.91,.99),vec3(1.,.61,.39),nearSide);
    // The light remains local to the bevel; no exposure change on a beat.
    float gain=smoothstep(0.,.70,energy);
    sky=mix(sky,metal,body*(.35+.35*pads)*gain);
    return sky+gain*edgeTint*(edge*.44+groove*.46+skirt*.28);
  }
  vec3 bassSun(vec3 sky,vec3 r,vec4 beat){
    vec3 pole=bassSolarAxis();
    float toward=dot(r,pole);
    if(toward<.81)return sky;
    vec3 right=normalize(cross(pole,vec3(0.,1.,0.)));
    vec3 energy=bassMotion(beat),phase=bassPhases();
    float pulse=basslinePulse(),slow=clock*.14;
    float expansion=1.+.065*energy.x+.008*pulse;
    // More than twice the old moon's projected area. Keep the low centre
    // above the city, with a bright unobscured equator on the chase view.
    vec2 q=vec2(dot(r,right),dot(r,cross(right,pole)))/(toward*.245*expansion);
    float d=length(q),aa=max(.0016,.75*fwidth(d));
    float phi=atan(q.y,q.x),outside=max(0.,d-1.);
    if(d>2.65)return sky;
    vec3 ember=vec3(1.,.255,.18),gold=vec3(1.,.75,.31),pink=vec3(1.,.10,.48),violet=vec3(.58,.14,1.),ice=vec3(.19,.78,1.);
    vec3 corona=mix(ember,pink,.5+.5*sin(phi-.45));
    float halo=exp(-outside*(3.28-.48*energy.x));
    float outerHalo=exp(-outside*6.8);
    sky+=corona*halo*(.32+.095*energy.x+.012*pulse)+gold*outerHalo*.12;
    // A magnetic field of individually bent radial streamers, broad low
    // lobes with fine high-energy filaments and chromatic outer edges.
    float twist=phi+.115*sin(phi*6.-d*3.4+slow+.28*energy.y*sin(phase.y));
    float solarWind=.5+.5*sin(twist*13.+.74*sin(phi*5.+slow*.65)-d*4.8);
    float stream=pow(solarWind,5.)*exp(-outside*(5.6-1.05*energy.x));
    float finePhase=twist*41.-d*13.+slow*.87+energy.z*.8*sin(phase.z);
    float fine=pow(.5+.5*sin(finePhase),7.)*exp(-outside*8.6)*(1.-smoothstep(.75,2.4,fwidth(finePhase)));
    float lobe=.27+.73*pow(.5+.5*cos(phi*5.+.43*sin(phi*3.-slow)+energy.y*.8*sin(phase.y)),2.);
    float flareMask=smoothstep(.985,1.055,d)*(1.-smoothstep(1.47,1.94,d));
    sky+=mix(ember,gold,solarWind)*stream*lobe*flareMask*(.57+.22*energy.y);
    sky+=mix(pink,ice,.5+.5*sin(phi*4.-slow*.7))*fine*flareMask*(.22+.40*energy.z);
    // Separate concentric rings, with continuously travelling wavefronts.
    // Their width/phase move more than emission, so they read as animated
    // objects even at moderate listening volume, not equalizer columns.
    float wave=sin(phi*5.+slow*.72+energy.y*.9*sin(phase.y));
    float ringshift=.055*energy.x+.007*pulse;
    float ring1=1.095+ringshift+.011*wave+.013*energy.y*sin(phi*9.-phase.y);
    float ring2=1.245+ringshift*1.3+.021*sin(phi*3.-slow*.49+energy.x*.7*sin(phase.x));
    float ring3=1.435+ringshift*1.58+.014*sin(phi*7.+slow*.31);
    float t1=bassGlow(d-ring1,74.-15.*energy.x),t2=bassGlow(d-ring2,91.-14.*energy.x);
    float t3=bassGlow(d-ring3,113.);
    float sweep=.40+.60*pow(.5+.5*cos(phi*2.-slow*.75-phase.y),2.);
    float chro=.5+.5*sin(phi*2.+.9+slow*.28);
    sky+=mix(gold,pink,chro)*t1*(.73+.16*energy.x);
    sky+=mix(pink,ice,chro)*t2*(.38+.27*energy.y)*(.64+.36*sweep);
    sky+=mix(violet,ice,1.-chro)*t3*(.30+.24*energy.z)*(.42+.58*sweep);
    // A coherent expanding ripple train lives exclusively outside the
    // solar edge. Every frequency phase is periodic and never adds jitter.
    float wavePhase=(d-1.04)*23.-slow*3.8-phase.x;
    float ripple=pow(.5+.5*cos(wavePhase+.31*sin(phi*3.)),9.);
    ripple*=smoothstep(1.02,1.10,d)*(1.-smoothstep(1.42,1.79,d));
    ripple*=1.-smoothstep(.8,2.7,fwidth(wavePhase));
    sky+=mix(ember,pink,chro)*ripple*(.09+.38*energy.x);
    float disk=1.-smoothstep(1.-aa,1.+aa,d);
    if(d>1.+aa)return bassOrbitalPress(sky,q,d,energy,phase);
    float nz=sqrt(max(0.,1.-d*d));
    // The upper plate is incandescent amber, not blue stone. A pair of
    // slowly circulating convection fields creates textured faculae and
    // narrow magnetic filaments in a clean, unmistakable synthwave disc.
    vec2 advect=vec2(cos(slow*.29),sin(slow*.29))*.035;
    vec3 flow=texture2D(rough,q*.41+.52+advect).rgb;
    vec3 cell=texture2D(rough,q*.85+.21-advect+vec2(.019,.011)*energy.y*sin(phase.y)).rgb;
    float field=flow.b*.66+cell.g*.34;
    float latitude=q.y+.040*sin(q.x*3.+slow)+.012*energy.y*sin(q.x*11.+phase.y);
    vec3 face=mix(vec3(1.,.095,.38),vec3(1.,.52,.095),smoothstep(-.74,.33,latitude));
    face=mix(face,vec3(1.,.98,.70),smoothstep(.16,.94,latitude));
    face*=.91+.13*smoothstep(.23,.77,field)+.04*nz;
    float hot=bassGlow(field-.56,31.)*(.30+.70*cell.b);
    face+=gold*hot*(.07+.10*energy.y);
    float loop=sin(phi*5.+4.7*d-2.3*field+slow*.35+energy.y*.6*sin(phase.y));
    face+=vec3(.19,.045,.02)*pow(.5+.5*loop,9.)*cell.b;
    face+=vec3(1.,.23,.14)*pow(1.-nz,5.)*.26;
    // Audible surface cartography: arching magnetic flux belts curve around
    // the spherical face, not the flat screen. At high notes the belts
    // resolve into stippled warm/copper beads. Reuse the two sampled
    // material fields; the grooves are pigment and gold, not a white flash.
    float voice=max(energy.x,max(energy.y,energy.z));
    if(voice>0.){
      float shell=q.y+.28*(1.-nz)+.113*sin(3.4*q.x+energy.y*.85*sin(phase.y))
        +.28*(flow.g-.5)+.095*energy.x*cos(3.8*q.y-phase.x);
      float winding=shell*25.+energy.y*1.35*sin(phase.y)+2.4*(cell.b-.5);
      float filigree=.5+.5*cos(winding);
      float bevel=smoothstep(.86,.99,filigree)*(1.-smoothstep(.7,2.4,fwidth(winding)));
      float beading=smoothstep(.38,.66,cell.g+.065*energy.z*cos(phase.z+7.*q.x));
      face=mix(face,vec3(.76,.19,.24),bevel*voice*(.19+.23*beading));
      face+=vec3(.065,.085,.064)*voice*(1.-filigree)*beading;
    }

    // Lower chromatic scan slices, curved subtly by convection, rather
    // than the menu's exact flat bands or the previous diagonal moon cuts.
    float cutY=q.y+.027*sin(q.x*3.+slow*.38)+.009*energy.x*sin(q.x*7.+phase.x);
    float rowAA=max(.002,.72*fwidth(cutY));
    float gap=bassSlice(cutY,-.195,.012,rowAA);
    gap=max(gap,bassSlice(cutY,-.366,.020,rowAA));
    gap=max(gap,bassSlice(cutY,-.548,.028,rowAA));
    gap=max(gap,bassSlice(cutY,-.742,.041,rowAA));
    gap=max(gap,bassSlice(cutY,-.924,.045,rowAA));
    return bassOrbitalPress(mix(sky,clamp(face,0.,1.),disk*(1.-gap*.97)),q,d,energy,phase);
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
    vec3 sky=bassSun(bassAtmosphere(r,az,beat),r,beat);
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
