#include <metal_stdlib>
using namespace metal;
// Exact original authored visual-only quiet branches. Every measured
// spectral value is a compile-time zero. No audio uniforms or API.
constant float quietBand[16]={0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0};
constant float3 quietEnergy=float3(0),quietPhase=float3(0),quietAccent=float3(0);
constant float quietBass=0,quietPulse=0,quietLevel=0,quietActive=0;
static inline float glmod(float x,float y){return x-y*floor(x/y);}
static inline float threshold(float2 q){return fract(52.982*fract(dot(q,float2(.06711056,.00583715))));}
static inline bool dissolve(float d,float start,float end,float t){return d>start&&(d>=end||smoothstep(start,end,d)>t);}
static inline float3 srgbEOTF(float3 c){return select(pow(max(c*.9478672986+float3(.0521327014),float3(0)),float3(2.4)),c*.0773993808,c<=float3(.04045));}
constexpr sampler roughSampler(coord::normalized,address::repeat,filter::linear,mip_filter::linear);
struct SceneU{float4x4 vp;float4 centerDepth,eyeRange,tintAngle,lowClock,highHeight;};
struct SkyOut{float4 position [[position]];float3 ray;};
  float4 basslineEnergy(float quietClock, texture2d<float> quietRough){
    float low=clamp(max(quietBass,(quietBand[0]+quietBand[1]+quietBand[2]+quietBand[3])*.25),0.,1.);
    float mid=clamp((quietBand[4]+quietBand[5]+quietBand[6]+quietBand[7]+quietBand[8]+quietBand[9])*.166667,0.,1.);
    float high=clamp((quietBand[10]+quietBand[11]+quietBand[12]+quietBand[13]+quietBand[14]+quietBand[15])*.166667,0.,1.);
    float level=clamp(max(quietLevel,max(low,max(mid,high))*.64),0.,1.);
    return float4(low,mid,high,level);
  }
  float basslinePulse(float quietClock, texture2d<float> quietRough){return clamp(quietPulse,0.,1.);}

  constant float bassTau=6.28318530718;
  float bassHash(float n, float quietClock, texture2d<float> quietRough){
    n=fract(n*.1031); n*=n+33.33; n*=n+n;
    return fract(n);
  }
  float bassDelta(float a,float b, float quietClock, texture2d<float> quietRough){return glmod(a-b+3.14159265,bassTau)-3.14159265;}
  float bassBox(float x,float centre,float width,float aa, float quietClock, texture2d<float> quietRough){
    return 1.-smoothstep(width-aa,width+aa,abs(x-centre));
  }
  float bassEdge(float y,float height,float aa, float quietClock, texture2d<float> quietRough){return 1.-smoothstep(height-aa,height+aa,y);}
  float bassStars(float2 grid, float quietClock, texture2d<float> quietRough){
    float2 cell=floor(grid),q=fract(grid);
    float seed=bassHash(cell.x+cell.y*479.13, quietClock, quietRough);
    float2 origin=float2(bassHash(seed*3129., quietClock, quietRough),bassHash(seed*1473., quietClock, quietRough))*.66+.17;
    float d=length(q-origin);
    float aa=min(.27,max(.012,.65*length(fwidth(grid))));
    return step(.969,seed)*(1.-smoothstep(.028,.075+aa,d))*.54;
  }

  // The sun axis is part of the world, not a screen overlay or one of
  // the near roadside assets. The warm/cool composition has a real east
  // and west; a corner reveals different clouds without repositioning it.
  float3 bassSolarAxis(float quietClock, texture2d<float> quietRough){return normalize(float3(.045,.092,-1.));}
  float3 bassMotion(float4 beat, float quietClock, texture2d<float> quietRough){return max(beat.xyz*.68,clamp(quietEnergy,0.,1.));}
  float3 bassPhases(float quietClock, texture2d<float> quietRough){return bassTau*fract(quietPhase);}
  float bassGlow(float distance,float width, float quietClock, texture2d<float> quietRough){return exp(-abs(distance)*width);}
  float bassSlice(float y,float middle,float thick,float aa, float quietClock, texture2d<float> quietRough){return 1.-smoothstep(thick-aa,thick+aa,abs(y-middle));}

  // The auroral curtain is a spatial score, sampled from all sixteen
  // *individual* measured bands. Interpolate adjacent bins continuously:
  // two sounds with identical low/mid/high averages can paint different
  // shapes. No time-based pseudo spectrum, new lookup texture or FFT.
  float bassScore(float t, float quietClock, texture2d<float> quietRough){
    float cell=clamp(t,0.,1.)*15.;
    int i=int(floor(cell));
    return mix(quietBand[i],quietBand[min(15,i+1)],smoothstep(0.,1.,fract(cell)));
  }
  float3 bassSpectralCurtain(float3 sky,float az,float y,float3 e,float3 p,float field, float quietClock, texture2d<float> quietRough){
    if(y<.18 || y>.62 || max(e.x,max(e.y,e.z))<=0.)return sky;
    // A folded ribbon crosses the sky with two distinct edges and a soft
    // underfold. The hem traces the measured spectrum; midrange articulates
    // the folds and high bands comb them into tiny pearl filaments.
    float broad=.328+.062*sin(az*2.-.74)+.029*cos(az*5.+.42);
    if(y<broad-.058 || y>broad+.195)return sky;
    float scroll=az*3.+.24*sin(p.y)*e.y;
    float t=.5+.5*sin(scroll+.32);
    float v=bassScore(t, quietClock, quietRough);
    float pleat=cos(az*24.+3.5*t+e.y*.92*sin(p.y));
    float lowWave=.023*e.x*cos(4.*az-p.x);
    float hem=broad+lowWave+.079*v+(.018+.014*quietAccent.y)*pleat*(.24+.76*v);
    float d=y-hem;
    float width=.022+.036*v+.008*quietAccent.z;
    float aa=max(.0006,.85*fwidth(d));
    float band=smoothstep(-aa,aa,d)*(1.-smoothstep(width-aa,width+aa,d));
    float lip=bassSlice(d,.001,.0028+aa*.35,aa, quietClock, quietRough);
    float ridge=bassSlice(d,width,.0015+aa*.3,aa, quietClock, quietRough);
    float3 silk=mix(float3(.18,.84,1.),float3(.94,.33,.79),.5+.5*pleat);
    float strength=min(1.,.75*v+.31*e.y+.20*e.z+.13*e.x);
    sky=mix(sky,float3(.15,.16,.41),band*strength*(.18+.13*pleat));
    sky+=silk*(band*(.12+.09*pleat+.09*field)+lip*.37+ridge*.25)*strength;
    return sky;
  }

  float3 bassAtmosphere(float3 r,float az,float4 beat, float quietClock, texture2d<float> quietRough){
    float y=r.y;
    float3 pole=bassSolarAxis(quietClock, quietRough);
    float facing=.5+.5*dot(normalize(r.xz+float2(.0001)),normalize(pole.xz));
    float warm=pow(facing,4.4);
    float3 energy=bassMotion(beat, quietClock, quietRough),phase=bassPhases(quietClock, quietRough);
    float slow=quietClock*.045;
    float haze=exp(-max(0.,y+.042)*3.45);
    float3 dusk=mix(float3(.055,.31,.76),float3(.91,.077,.42),warm);
    float3 night=mix(float3(.049,.024,.20),float3(.13,.035,.28),warm);
    float3 sky=mix(night,dusk,.95*haze);
    float solar=max(0.,dot(r,pole));
    // A broad permanent warm sky from the star; preserve saturated dark
    // blues off-axis. The single bass accent does not change exposure.
    sky+=float3(.19,.027,.089)*pow(solar,7.)*(.75+.25*haze);
    sky+=float3(.11,.14,.36)*exp(-abs(y-.38)*4.)*(1.-warm)*.52;
    // Three advecting elongated noise fields, sharing the published grain
    // texture. Different spatial frequencies give believable cloud scales,
    // scalloped strata, grazing light and soft shadow instead of flat bars.
    float2 uv=float2(az/bassTau*3.+fract(slow*.012),y*1.35);
    float3 broad=quietRough.sample(roughSampler,uv+float2(.29,.06)).rgb;
    float3 grain=quietRough.sample(roughSampler,float2(az/bassTau*2.+fract(slow*.021),y*5.7)+float2(.17,.48)).rgb;
    float folds=quietRough.sample(roughSampler,float2(az/bassTau*4.-fract(slow*.016),y*9.3)+float2(.39,.17)).b;
    float curl=sin(az*2.+.72+slow)+.40*sin(az*5.-.7-slow*.5);
    float crest=.345+.052*curl+.028*energy.x*sin(4.*az+phase.x)+.035*(broad.b-.5);
    float cloud=y-crest;
    float field=grain.b*.53+grain.g*.26+folds*.21;
    float deck=exp(-abs(cloud)*(10.5-2.0*energy.x));
    float shadow=deck*smoothstep(.38,.72,field);
    float3 twilight=mix(float3(.14,.25,.58),float3(.49,.05,.30),warm);
    sky=mix(sky,twilight,shadow*.62);
    float ribbons=deck*smoothstep(.46,.69,field);
    float silver=deck*bassGlow(field-.565,29., quietClock, quietRough);
    float3 lit=mix(float3(.13,.74,1.),float3(1.,.18,.52),warm);
    sky+=lit*ribbons*(.40+.13*energy.y)+lit*silver*(.23+.13*energy.z);
    // Long, twisted bright stratum, like a magnetic ribbon grazing the
    // planet's horizon. Bass bends its long curve; mids advect folds and
    // highs animate the thin iridescent filaments rather than flash the sky.
    float wind=.16+.045*sin(az*3.+.6+slow*.43)+.019*sin(az*7.-slow*.38);
    float layer=y-wind+(broad.b-.5)*.069+.018*energy.x*sin(az*4.-phase.x);
    float veil=exp(-abs(layer)*(15.-3.2*energy.x));
    float fiber=.57+.43*sin(az*19.+grain.g*7.+energy.y*.8*sin(phase.y)+slow*.58);
    float iridescence=.5+.5*sin(az*3.+slow*.19+2.6*(broad.g-.5));
    float3 plasma=mix(float3(.69,.17,.95),mix(float3(.19,.85,1.),float3(1.,.29,.70),.26+.54*warm),iridescence);
    sky+=plasma*veil*(.22+.16*energy.x)*(.68+.32*fiber);
    float strand=bassGlow(layer-.020*sin(az*11.+slow*.68+phase.y),57., quietClock, quietRough);
    float needle=bassGlow(layer+.020+.009*sin(az*19.-phase.z),105., quietClock, quietRough);
    sky+=plasma*strand*(.19+.20*energy.y)*(.63+.37*folds);
    sky+=float3(.53,.71,1.)*needle*(.075+.16*energy.z)*(.48+.52*fiber);
    // Distinct opal arc crosses the softer magenta decks. It is an
    // atmospheric front with textured banks, not a second flat halo.
    float aurora=y-(.315+.056*cos(az*2.+.41+slow*.32)+.018*sin(az*5.-slow*.24));
    aurora+=(grain.b-.5)*.069+.018*energy.y*sin(az*7.+phase.y);
    float opalFog=bassGlow(aurora,19., quietClock, quietRough)*smoothstep(.34,.71,field);
    float opalThread=bassGlow(aurora+.018,62., quietClock, quietRough)*(.46+.54*folds);
    float3 opal=mix(float3(.17,.73,1.),float3(.87,.41,1.),.3+.38*warm);
    sky+=opal*(opalFog*(.40+.12*energy.y)+opalThread*(.21+.15*energy.z));
    // Thin stretched upper cirrus marks remain visible at quiet. Their
    // cooler edges help the sun read as a genuinely hot central landmark.
    float highCloud=y-(.56+.048*cos(az*3.-.4+slow*.25));
    float cirrus=exp(-abs(highCloud)*15.)*smoothstep(.42,.73,field);
    sky+=mix(float3(.22,.38,.9),float3(.65,.12,.58),warm)*cirrus*(.38+.10*energy.y);
    float stars=bassStars(float2(az/bassTau*900.,y*300.), quietClock, quietRough);
    sky+=float3(.72,.86,1.)*stars*smoothstep(.17,.48,y)*(1.-shadow*.6)*(.85+.15*energy.z);
    return bassSpectralCurtain(sky,az,y,energy,phase,field, quietClock, quietRough);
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
  float3 bassOrbitalPress(float3 sky,float2 q,float diskRadius,float3 e,float3 p, float quietClock, texture2d<float> quietRough){
    float energy=max(e.x,max(e.y,e.z));
    if(energy<=0. || diskRadius>2.42)return sky;
    float bend=.29+.072*e.y*sin(p.y)+.035*quietAccent.y;
    float2 local=float2(q.x+bend*q.y,q.y-bend*q.x);
    float opening=.38+.122*e.x+.054*e.y*cos(p.y)+.045*quietAccent.x;
    float2 plane=float2(local.x,local.y/opening);
    float radial=length(plane);
    // Keep the expensive angular and fine-grain work inside the orbit.
    if(radial<1.46 || radial>2.22 || (local.y>0. && diskRadius<1.))return sky;
    float phi=atan2(plane.y,plane.x);
    float t=.5+.5*cos(phi+.30*e.y*sin(p.y));
    float ink=bassScore(t, quietClock, quietRough);
    float fundamental=1.67+.12*e.x+.052*e.x*cos(3.*phi-p.x);
    float width=.036+.077*ink+.018*e.y;
    float d=radial-fundamental;
    float aa=max(.003,.72*fwidth(radial));
    float body=bassSlice(d,0.,width,aa, quietClock, quietRough);
    float edge=bassSlice(abs(d),width,.009,aa, quietClock, quietRough);
    // Radial facets and separated recording-head pads. Angular pattern
    // stays periodic at the seam; treble shifts their highlight locally.
    float headPhase=phi*28.+.68*e.z*sin(p.z);
    float facets=.5+.5*cos(headPhase);
    float pads=smoothstep(.22,.38,facets);
    float groove=bassSlice(d,(.31-.38*quietAccent.z)*width,.0055,aa, quietClock, quietRough)*pads;
    float skirt=bassSlice(d,-width-.040-.027*quietAccent.z,.006,aa, quietClock, quietRough);
    float nearSide=.5-.5*sin(phi);
    float3 metal=mix(float3(.29,.10,.46),float3(.38,.47,.74),facets);
    float3 edgeTint=mix(float3(.25,.91,.99),float3(1.,.61,.39),nearSide);
    // The light remains local to the bevel; no exposure change on a beat.
    float gain=smoothstep(0.,.70,energy);
    sky=mix(sky,metal,body*(.35+.35*pads)*gain);
    return sky+gain*edgeTint*(edge*.44+groove*.46+skirt*.28);
  }
  float3 bassSun(float3 sky,float3 r,float4 beat, float quietClock, texture2d<float> quietRough){
    float3 pole=bassSolarAxis(quietClock, quietRough);
    float toward=dot(r,pole);
    if(toward<.81)return sky;
    float3 right=normalize(cross(pole,float3(0.,1.,0.)));
    float3 energy=bassMotion(beat, quietClock, quietRough),phase=bassPhases(quietClock, quietRough);
    float pulse=basslinePulse(quietClock, quietRough),slow=quietClock*.14;
    float expansion=1.+.065*energy.x+.008*pulse;
    // More than twice the old moon's projected area. Keep the low centre
    // above the city, with a bright unobscured equator on the chase view.
    float2 q=float2(dot(r,right),dot(r,cross(right,pole)))/(toward*.245*expansion);
    float d=length(q),aa=max(.0016,.75*fwidth(d));
    float phi=atan2(q.y,q.x),outside=max(0.,d-1.);
    if(d>2.65)return sky;
    float3 ember=float3(1.,.255,.18),gold=float3(1.,.75,.31),pink=float3(1.,.10,.48),violet=float3(.58,.14,1.),ice=float3(.19,.78,1.);
    float3 corona=mix(ember,pink,.5+.5*sin(phi-.45));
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
    float t1=bassGlow(d-ring1,74.-15.*energy.x, quietClock, quietRough),t2=bassGlow(d-ring2,91.-14.*energy.x, quietClock, quietRough);
    float t3=bassGlow(d-ring3,113., quietClock, quietRough);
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
    if(d>1.+aa)return bassOrbitalPress(sky,q,d,energy,phase, quietClock, quietRough);
    float nz=sqrt(max(0.,1.-d*d));
    // The upper plate is incandescent amber, not blue stone. A pair of
    // slowly circulating convection fields creates textured faculae and
    // narrow magnetic filaments in a clean, unmistakable synthwave disc.
    float2 advect=float2(cos(slow*.29),sin(slow*.29))*.035;
    float3 flow=quietRough.sample(roughSampler,q*.41+.52+advect).rgb;
    float3 cell=quietRough.sample(roughSampler,q*.85+.21-advect+float2(.019,.011)*energy.y*sin(phase.y)).rgb;
    float field=flow.b*.66+cell.g*.34;
    float latitude=q.y+.040*sin(q.x*3.+slow)+.012*energy.y*sin(q.x*11.+phase.y);
    float3 face=mix(float3(1.,.095,.38),float3(1.,.52,.095),smoothstep(-.74,.33,latitude));
    face=mix(face,float3(1.,.98,.70),smoothstep(.16,.94,latitude));
    face*=.91+.13*smoothstep(.23,.77,field)+.04*nz;
    float hot=bassGlow(field-.56,31., quietClock, quietRough)*(.30+.70*cell.b);
    face+=gold*hot*(.07+.10*energy.y);
    float loop=sin(phi*5.+4.7*d-2.3*field+slow*.35+energy.y*.6*sin(phase.y));
    face+=float3(.19,.045,.02)*pow(.5+.5*loop,9.)*cell.b;
    face+=float3(1.,.23,.14)*pow(1.-nz,5.)*.26;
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
      face=mix(face,float3(.76,.19,.24),bevel*voice*(.19+.23*beading));
      face+=float3(.065,.085,.064)*voice*(1.-filigree)*beading;
    }

    // Lower chromatic scan slices, curved subtly by convection, rather
    // than the menu's exact flat bands or the previous diagonal moon cuts.
    float cutY=q.y+.027*sin(q.x*3.+slow*.38)+.009*energy.x*sin(q.x*7.+phase.x);
    float rowAA=max(.002,.72*fwidth(cutY));
    float gap=bassSlice(cutY,-.195,.012,rowAA, quietClock, quietRough);
    gap=max(gap,bassSlice(cutY,-.366,.020,rowAA, quietClock, quietRough));
    gap=max(gap,bassSlice(cutY,-.548,.028,rowAA, quietClock, quietRough));
    gap=max(gap,bassSlice(cutY,-.742,.041,rowAA, quietClock, quietRough));
    gap=max(gap,bassSlice(cutY,-.924,.045,rowAA, quietClock, quietRough));
    return bassOrbitalPress(mix(sky,clamp(face,0.,1.),disk*(1.-gap*.97)),q,d,energy,phase, quietClock, quietRough);
  }

  // The farther skyline is lit by the atmospheric veil. Broad silhouettes,
  // terraces, spires and inhabited windows have independent district-band
  // responses, not a repetitive equalizer pattern or synchronized flash.
  float3 bassDistantCity(float3 sky,float az,float y,float4 beat, float quietClock, texture2d<float> quietRough){
    if(y>.267)return sky;
    float g=(az/bassTau+.5)*137.;
    float cell=glmod(floor(g),137.),f=fract(g)-.5;
    float n=bassHash(cell+7., quietClock, quietRough),n2=bassHash(cell+207., quietClock, quietRough);
    float aa=max(.001,.8*fwidth(y));
    float avenue=.51+.49*smoothstep(.21,.60,abs(sin(az-.05)));
    float district=.34+.66*pow(.5+.5*cos(az*7.+.4),.84);
    float footing=-.105+.010*cos(az*9.)+.012*sin(az*5.);
    float rearG=(az/bassTau+.5)*83.;
    float rearCell=glmod(floor(rearG),83.),rearSeed=bassHash(rearCell+619., quietClock, quietRough);
    float rearRoof=footing+.062+.075*rearSeed*district;
    float rear=bassBox(fract(rearG)-.49,0.,.39+.10*rearSeed,max(.004,fwidth(rearG)*.65), quietClock, quietRough)*bassEdge(y,rearRoof,aa, quietClock, quietRough);
    sky=mix(sky,float3(.20,.10,.39)+.07*float3(.13,.45,1.)*beat.w,rear*.84);
    f+=(n2-.5)*.11;
    float roof=footing+(.064+.147*pow(n,1.28))*avenue*district;
    float crown=roof+.021*n2+step(.86,n)*.028;
    float width=.22+.267*n2;
    float px=max(.006,.62*fwidth(g));
    float walls=bassBox(f,0.,width,px, quietClock, quietRough)*bassEdge(y,roof,aa, quietClock, quietRough);
    float base=bassBox(f,0.,width*.98+step(.58,n2)*.10,px, quietClock, quietRough)*bassEdge(y,footing+.033,aa, quietClock, quietRough);
    walls=max(walls,base);
    float top=bassBox(f,(n-.5)*width*.5,width*(.38+.35*n2),px, quietClock, quietRough)*bassEdge(y,crown,aa, quietClock, quietRough);
    float antenna=bassBox(f,.055*n,.026,px, quietClock, quietRough)*bassEdge(y,crown+.022*n,aa, quietClock, quietRough)*step(.78,n2);
    float city=max(max(walls,top),antenna);
    float3 farInk=mix(float3(.085,.075,.25),float3(.18,.085,.29),.5+.5*sin(az));
    sky=mix(sky,farInk,city*.98);
    float2 lattice=float2(f*6.8,(y-footing)*122.);
    float2 wf=abs(fract(lattice)-.5),wi=floor(lattice);
    float family=bassHash(cell+wi.y*3., quietClock, quietRough);
    float lit=step(.49,bassHash(wi.x+wi.y*9.+cell*17., quietClock, quietRough));
    float window=lit*(1.-smoothstep(.16,.28+fwidth(lattice.x),wf.x))*(1.-smoothstep(.11,.23+fwidth(lattice.y),wf.y));
    window*=smoothstep(footing+.008,footing+.015,y)*bassEdge(y,roof-.004,aa, quietClock, quietRough)*walls;
    float flow=.5+.5*cos(az*3.+quietClock*.11+.11*wi.y);
    float light=.49+.17*family+(.19*beat.y+.14*beat.z)*(.46+.54*flow)+.055*basslinePulse(quietClock, quietRough);
    float3 glow=mix(float3(1.,.20,.57),float3(.16,.85,1.),n2);
    sky+=glow*window*light*min(1.,.21/max(.21,fwidth(lattice.x)));
    float trim=exp(-abs(y-roof+.003)*210.)*walls;
    sky+=glow*trim*(.12+.19*beat.z)*step(.78,n);
    return sky;
  }

  // Larger asymmetrical arcologies form landmarks of a vast city. The
  // outline and windows are independent of the physical road mesh.
  float3 bassArcology(float3 sky,float x,float y,float height,float halfwidth,float3 tint,float aa,float style,float4 beat, float quietClock, texture2d<float> quietRough){
    if(abs(x)>halfwidth*1.18||y>height+.021)return sky;
    float z=(y+.138)/(height+.138);
    float side=abs(x)/halfwidth;
    float shoulder=style<.5?1.-.33*smoothstep(.67,.93,z):style<1.5?1.-.48*smoothstep(.32,.44,z)-.23*smoothstep(.74,.82,z):.62+.38*(1.-smoothstep(.68,.92,z));
    float core=bassBox(side,0.,shoulder,max(.003,.67*fwidth(side)), quietClock, quietRough)*bassEdge(y,height,aa, quietClock, quietRough);
    if(style<.5){
      float gap=bassBox(side,0.,.24,max(.004,.6*fwidth(side)), quietClock, quietRough)*smoothstep(.44,.49,z)*(1.-smoothstep(.66,.72,z));
      core*=1.-gap;
    }else if(style<1.5){
      float crossbar=bassBox(side,0.,.93,.014, quietClock, quietRough)*smoothstep(.65,.665,z)*(1.-smoothstep(.704,.72,z));
      float blade=bassBox(side,.24,.036,.012, quietClock, quietRough)*bassEdge(y,height+.016,aa, quietClock, quietRough);
      core=max(core,max(crossbar,blade));
    }else{
      float split=bassBox(side,.0,.14,.012, quietClock, quietRough)*smoothstep(.58,.68,z);
      core*=1.-split;
      core=max(core,bassBox(side,0.,.69,.013, quietClock, quietRough)*smoothstep(.49,.50,z)*(1.-smoothstep(.55,.56,z)));
    }
    float3 ink=mix(float3(.063,.036,.18),float3(.19,.084,.33),smoothstep(-.12,.09,y));
    ink*=.87+.13*step(x,0.);
    sky=mix(sky,ink,core);
    float sill=exp(-abs(z-.41)*155.)+exp(-abs(z-.75)*155.);
    float spine=exp(-abs(side-.37)*122.)*smoothstep(.1,.18,z);
    float top=exp(-abs(y-height+.006)*228.)*bassBox(side,0.,.66,.018, quietClock, quietRough);
    float2 grid=float2(x/halfwidth*6.,z*23.);
    float2 cell=floor(grid),v=abs(fract(grid)-.5);
    float window=step(.53,bassHash(cell.x+17.*cell.y+floor(style*31.), quietClock, quietRough));
    window*=1.-smoothstep(.20,.31+fwidth(grid.x),v.x);
    window*=1.-smoothstep(.10,.22+fwidth(grid.y),v.y);
    float circulation=.5+.5*cos(z*11.-quietClock*.175+style);
    float windows=window*(.38+.28*beat.y*circulation+.12*beat.z);
    return sky+tint*(.29*sill+.37*spine+.51*top*(.83+.17*beat.x)+windows)*core;
  }
  float3 bassSky(float3 r, float quietClock, texture2d<float> quietRough){
    // Behind the lower alluvial platform retain a saturated ink, not an
    // unpainted black horizon. Early-out keeps the road's lower half cheap.
    float3 floorInk=float3(.105,.058,.22);
    if(r.y<=-.18)return floorInk;
    float az=atan2(r.x,-r.z),y=r.y;
    float4 beat=basslineEnergy(quietClock, quietRough);
    float3 sky=bassSun(bassAtmosphere(r,az,beat, quietClock, quietRough),r,beat, quietClock, quietRough);
    sky=bassDistantCity(sky,az,y,beat, quietClock, quietRough);
    if(y<.242){
      float aa=max(.001,.85*fwidth(y));
      sky=bassArcology(sky,bassDelta(az,-.78, quietClock, quietRough),y,.161,.108,float3(1.,.22,.68),aa,0.,beat, quietClock, quietRough);
      sky=bassArcology(sky,bassDelta(az,-1.06, quietClock, quietRough),y,.219,.112,float3(.73,.38,1.),aa,1.,beat, quietClock, quietRough);
      sky=bassArcology(sky,bassDelta(az,.92, quietClock, quietRough),y,.182,.111,float3(.20,.92,1.),aa,2.,beat, quietClock, quietRough);
      sky=bassArcology(sky,bassDelta(az,1.32, quietClock, quietRough),y,.133,.085,float3(.32,.66,1.),aa,1.,beat, quietClock, quietRough);
      sky=bassArcology(sky,bassDelta(az,-2.61, quietClock, quietRough),y,.207,.110,float3(.20,.86,1.),aa,0.,beat, quietClock, quietRough);
      sky=bassArcology(sky,bassDelta(az,2.38, quietClock, quietRough),y,.143,.098,float3(.89,.30,.78),aa,2.,beat, quietClock, quietRough);
    }
    float deck=1.-smoothstep(-.18,-.086,y);
    return mix(min(sky,float3(1.)),floorInk,deck);
  }


fragment float4 basslineQuietSkyFragment(SkyOut in [[stage_in]],constant SceneU&u [[buffer(1)]],texture2d<float> quietRough [[texture(0)]]) {
 float3 r=normalize(in.ray),sky=srgbEOTF(bassSky(r,u.lowClock.w,quietRough));
 float2 coord=float2(in.position.x,u.highHeight.w-in.position.y);
 float noise=fract(52.9829*fract(dot(coord,float2(.06711056,.00583715))))-.5;
 return float4(clamp(sky+noise*.0039*smoothstep(-.18,-.12,r.y),0.,1.),1.);
}
struct RoadU {
    float4x4 clipFromRoad;  // source road-local → native world/camera clip
    float4 eyeRange;       // exact source local eye + original valley range
    float4 horizonDistance;// source sRGB fog/horizon, original distanceM=s%960
    float4 stationTail;   // lapPosition, finishIn, actual body lateral and relative yaw
    float4 lampOrigin;    // true original ZXC source lamp owner
    float4 lampSpreadBrake;// source lampSpread xyz, actual brake
    float4 viewport;      // width,height; other lanes reserved at 0
};
struct RoadOut {float4 position [[position]];float3 local;float2 uv;float along;};
static inline float stripe(float x,float width){float aa=.0005+fwidth(x)*.64;return 1.-smoothstep(width-aa,width+aa,abs(x));}
static inline float repeatStripe(float s,float period,float width,float aa){return 1.-smoothstep(width-aa,width+aa,abs(glmod(s,period)-.5*period));}
static inline float3 rearLight(float2 p,float fleck,float wet,float brake,float4 origin,float3 spread){
    float2 delta=p-origin.xy;if(dot(delta,delta)>196.)return float3(0);
    float back=dot(delta,float2(-origin.w,origin.z));float side=abs(dot(delta,origin.zw)+.07*fleck);float lamp=side-spread.x;
    float bounce=exp(-lamp*lamp*spread.y);bounce=mix(bounce,max(bounce,1.-smoothstep(.63,1.08,side)),spread.z);
    bounce*=exp(-abs(back)*.51)*smoothstep(-.56,.17,back);return float3(1.,.03,.095)*bounce*(.62+.38*wet+.4*fleck+brake*.48);
}
  float basslineBand(float x){
    float cell=clamp((x+4.8)*1.5625,0.,15.);
    int lo=int(floor(cell));
    int hi=min(lo+1,15);
    return mix(quietBand[lo],quietBand[hi],fract(cell))*quietActive;
  }
  constant float visualTau=6.28318530718;
  // All spatial periods divide the rolling 960m longitudinal UV interval,
  // so its wrap cannot teleport a light pattern. Reversing the camera
  // keeps the patterns anchored to the road, not to the screen.
  float basslineWave(float x,float s){
    float phase=s/48.-quietPhase.x-.10*cos(x*.67+visualTau*quietPhase.x);
    return .5+.5*cos(visualTau*phase);
  }
  float basslineTrace(float x,float s,float aa){
    // Midrange travels a succession of etched shoulder chevrons.
    float p=s-32.*quietPhase.y+sign(x)*(abs(x)-4.07)*5.5;
    return repeatStripe(p,8.,.66,max(aa,.64*fwidth(p)));
  }
  // The deck is a playable pressing: recessed diaphragms, enamelled pickup
  // leads, and a sliced frequency ruler under smoke glass. Masks use road
  // metres and measured sound, never camera motion or a synthetic beat.
  // Leave the two divider paint lines and the tyre surface where they are.
  float3 basslineInstrumentDeck(float3 substrate,float3 trim,float x,float s,float eye,
                              float aa,float grain,float spectrum,float carrier){
    float nearDetail=1.-smoothstep(42.,108.,eye);
    if(nearDetail<=.001)return substrate;
    float a=abs(x),side=step(0.,x);
    float low=quietEnergy.x,mid=quietEnergy.y,high=quietEnergy.z;
    // Lay opposed pairs of elliptical speaker wells back into the road.
    // 24m cells stagger by half a cell between sides, and are interleaved
    // between rows, so there is not a single band across the driving line.
    float row=min(2.,floor(a/1.67));
    float station=s+12.*side+8.*row+12.;
    float z=glmod(station,24.)-12.;
    float dx=(a-(row+.5)*1.67)*1.48;
    float2 face=float2(dx,z*.26);
    float edgeAA=clamp(.004+max(.9*fwidth(x),.31*aa),.006,.30);
    float2 facets=abs(face);
    float3 pearl=mix(float3(.91,.51,.30),float3(.72,.67,.95),side);
    float3 outCol=substrate;
    // Most road fragments sit between plates. No new sample or scratch
    // target, and evaluate only the installed transducer inside its bounds.
    if(max(facets.x,facets.y)<1.40){
      float recess,lip;
      float3 under;
      float fan=clamp((face.y-face.x)*.83,-1.,1.);
      float3 metal=float3(.060,.044,.116)+pearl*(.035+.05*(.5+.5*fan))+
                 trim*(.036+.10*grain);
      // Alternate ceramic ribbon transducers and cone transducers on the
      // same embedded foil bus. Reeds stay mechanically separate even when
      // all six lanes hear the same wall of sound.
      if(glmod(floor(station/24.)+row,2.)>.5){
        float shell=max(facets.x*1.12,facets.y*.98)+.13*min(facets.x,facets.y);
        recess=1.-smoothstep(.88-edgeAA,1.02+edgeAA,shell);
        lip=1.-smoothstep(.023,.049+edgeAA,abs(shell-.96));
        float tooth=fract(face.x*3.2+.5);
        float comb=1.-smoothstep(.23,.41+edgeAA,abs(tooth-.5));
        float reach=.37+.30*(1.-facets.x)+.20*mid+.13*quietAccent.y;
        float tongue=(1.-smoothstep(reach-.06,reach+.04+edgeAA,facets.y))*comb;
        float bridge=1.-smoothstep(.036,.066+edgeAA,abs(facets.y-.72));
        under=substrate*.45+metal*.72+pearl*(.26+.11*fan)*lip+
              pearl*.13*bridge+mix(trim,pearl,.42)*tongue*(.13+.14*mid+.07*grain);
      }else{
        float radius=length(face);
        recess=1.-smoothstep(.88-edgeAA,1.08+edgeAA,radius);
        float bezel=max(max(facets.x,facets.y),.7071*(facets.x+facets.y));
        lip=1.-smoothstep(.022,.048+edgeAA,abs(bezel-.96));
        // Treble plucks slide two segmented pickup contacts inward.
        float finger=smoothstep(.22,.80,abs(face.x))*(1.-smoothstep(.18,.51,abs(face.y)));
        float track=1.-smoothstep(.025,.053+edgeAA,abs(radius-(.82-.21*quietAccent.z*finger)));
        // Frequency and incoming transient change the apparent excursion of
        // the flexible cone, rather than modulating the whole road's exposure.
        float travel=.27+.35*low*carrier+.09*quietPulse+.17*quietAccent.x;
        float dist=radius-travel;
        float piston=1.-smoothstep(.048,.080+edgeAA,abs(dist));
        float bell=clamp(1.-abs(dist)*4.,0.,1.);
        under=substrate*.53+metal;
        under+=pearl*(.22+.12*fan)*lip+mix(pearl,trim,.70)*(.16+.20*low)*track;
        under+=pearl*(.14+.24*low+.07*quietPulse)*piston+
               trim*bell*(.022+.08*low)*(.70+.30*fan);
        // Opposed micro-ticks cut the rim; caps and recess still read when
        // muted. Fine scale is faded before any texel-sized moire appears.
        float ticks=max(clamp(1.-facets.x*17.,0.,1.),clamp(1.-facets.y*17.,0.,1.));
        ticks=max(ticks,.65*clamp(1.-abs(facets.x-facets.y)*16.,0.,1.));
        under+=pearl*track*ticks*.28;
        // Shallow grey-violet concentric cuts give the cone a polymer
        // surround; the spun cap catches light on one edge without a flash.
        float cap=1.-smoothstep(.20-edgeAA,.24+edgeAA,radius);
        float flute=clamp(1.-abs(radius-.65)*17.,0.,1.)+clamp(1.-abs(radius-.73)*22.,0.,1.);
        under+=pearl*(.09+.055*fan)*flute;
        under=mix(under,metal+pearl*(.19-.15*fan)*(.65+.35*grain),cap*.74);
      }
      outCol=mix(substrate,under,max(recess,lip));
    }
    // Braided, pressed-foil traces on both sides of each cartridge. The
    // traces open and exchange places with midrange content. The carrier
    // is a pair of straight chamfered ramps, not a time-switched stripe.
    float route=abs(fract(s/32.-quietPhase.y+side*.5+row*.25)*2.-1.);
    float dogleg=smoothstep(.15,.83,route);
    float sweep=mix(.11,.30+.62*dogleg,mid)+.48*quietAccent.y*(1.-dogleg);
    float wire=abs(abs(dx)-(.31+.50*sweep));
    float hair=1.-smoothstep(.017,.041+edgeAA,wire);
    float jacket=1.-smoothstep(.033,.073+edgeAA,wire);
    float mask=1.-smoothstep(.97,1.15,1.85-abs(z)*.25);
    float3 enamel=mix(trim,pearl,.36);
    outCol=mix(outCol,outCol*.58,jacket*mask*.73);
    outCol+=enamel*hair*mask*(.15+.35*mid*(.44+.56*dogleg));
    // The outer strips are shingled read heads: the actual spectrum opens
    // a graduated tongue within each individual engraved ceramic tile.
    float strip=smoothstep(3.50,3.57,a)*(1.-smoothstep(4.26,4.35,a));
    float tile=fract(s*.625+side*.5),distanceToEnd=abs(tile-.50);
    float ridge=(1.-smoothstep(.37,.47,distanceToEnd))*(1.-smoothstep(.07,.22,aa));
    float slot=clamp((a-3.52)/.79,0.,1.);
    float carrierHi=abs(fract(s/16.-quietPhase.z)*2.-1.);
    float reach=.10+.53*spectrum+.16*high*carrierHi+.21*quietAccent.z;
    float readout=(1.-smoothstep(reach-.05,reach+.05,slot))*ridge;
    outCol=mix(outCol,outCol*.56+float3(.035,.024,.06)*ridge,strip*.74);
    outCol+=mix(pearl,trim,.63)*strip*readout*(.105+.20*spectrum+.14*high);
    return mix(substrate,outCol,nearDetail);
  }
  float3 basslineGloss(float3 neon,float x,float s,float wet,float3 grain,float3 grit,float3 local,float3 cameraPosition,float3 horizonColor){
    float3 incoming=normalize(local-cameraPosition);
    float grazing=1.-clamp(abs(incoming.y),0.,1.);
    float fresnel=grazing*grazing*grazing;
    float clearcoat=(.22+.42*wet)*(.46+.54*fresnel);
    // Analytic chromatic night-sky reflection. Full mode reflects the
    // actual sloping deck normal, perturbed by existing asphalt samples;
    // simple mode keeps the cheap horizon sheen on resource-limited phones.
    float3 reflected=float3(incoming.x,abs(incoming.y),incoming.z);
    if(true){
      float3 n=cross(dfdx(local),(-dfdy(local)));
      float lens=max(dot(n,n),.0000001);
      reflected=reflect(incoming,n*rsqrt(lens));
      reflected.y=abs(reflected.y)+(grain.b-.5)*.060;
      reflected.x+=(grit.g-.5)*.049;
    }
    float bearing=.5+.5*clamp(reflected.x,-1.,1.);
    float3 night=mix(float3(.70,.14,.83),float3(.085,.67,.95),bearing);
    float skyBand=exp(-abs(reflected.y-.09)*5.4);
    float arc=5.5*reflected.x;
    float ripple=mix(cos(arc),cos(arc-visualTau*quietPhase.x),quietEnergy.x);
    float veil=exp(-abs(reflected.y-.24-.032*ripple)*18.);
    float3 skylight=mix(horizonColor,night,.66)*skyBand+float3(.32,.23,.79)*veil*(.32+.34*quietEnergy.x);
    // Actual roadside display housings occupy +32m on the left and +84m
    // on the right in every 120m section. Rough specular streaks follow
    // those fixed world positions, not a random screen-space glint.
    float station=x<0.?32.:84.;
    float d=abs(glmod(s-station+60.,120.)-60.);
    float spread=5.8+9.2*fresnel+5.0*wet;
    float streak=exp(-d*d/(spread*spread));
    float shoulder=exp(-abs(abs(x)-4.62)*(.72+.42*(1.-fresnel)));
    float luminous=.54+.28*quietEnergy.x+.20*quietEnergy.y;
    return skylight*clearcoat+neon*shoulder*streak*(.13+.34*wet+.25*fresnel)*luminous;
  }
  
fragment float4 basslineQuietRoadFragment(RoadOut in [[stage_in]],constant RoadU&u [[buffer(1)]],texture2d<float> rough [[texture(0)]]) {
    float x=in.uv.x,h=in.uv.y,a=abs(x),d=in.along,s=d+u.horizonDistance.w;
    float alongAA=.0005+.64*fwidth(d),eye=length(in.local-u.eyeRange.xyz),limit=u.eyeRange.w;
    float2 glCoord=float2(in.position.x,u.viewport.y-in.position.y);float t=threshold(glCoord);
    if(dissolve(abs(d),442.*.81,442.,t)||dissolve(eye,.82*limit,limit,t))discard_fragment();
    float fogEnd=.97*limit,fog=smoothstep(52.,fogEnd,eye),fogMargin=2.*fwidth(eye)+.05;
    if(fog>=1.&&eye>fogEnd+fogMargin)return float4(srgbEOTF(u.horizonDistance.xyz),1);
    float3 neon=mix(float3(.075,.96,1.),float3(1.,.12,.84),step(0.,x)),col;
    if(a>8.3999-3.2&&h>.0001){
        float seam=repeatStripe(s,4.,.044,alongAA);

        // Rounded metal catches the crest; a second segmented optical rib
        // travels independently with the midrange instead of flickering
        // both at the same brightness.
        float mx=x,ms=u.horizonDistance.w+d;
        float band=basslineBand(mx);
        float low=quietEnergy.x,mid=quietEnergy.y,high=quietEnergy.z;
        float energy=quietActive*(.34*low+.26*quietPulse+.15*quietLevel)+.15*band+.10*mid;
        float crest=smoothstep(.32,.82,basslineWave(mx,ms));
        col=float3(.035,.016,.079)*(1.-.53*seam)+float3(.085,.040,.126)*h;
        float expanded=.031+.022*low+.012*quietPulse;
        col+=neon*(.69*stripe(h-.64,expanded)+.23*exp(-abs(h-.64)*8.))*(.86+.25*energy);
        col+=neon*.16*low*crest*exp(-abs(h-.58)*3.2);
        float3 trace=mix(neon,float3(.67,.46,1.),.37);
        col+=trace*(.10+.42*mid*basslineTrace(mx,ms,alongAA))*stripe(h-.36,.041);
        float spark=repeatStripe(ms-16.*quietPhase.z,3.2,.15,alongAA);
        col+=float3(.77,.73,1.)*high*spark*stripe(h-.49,.018)*.34;
        col+=float3(.65,.56,.83)*stripe(h-.15,.032)*repeatStripe(s,10.,.38,alongAA);

    }else{
        float2 uv=float2(x,s);float3 grain=rough.sample(roughSampler,uv*float2(.137,.1125)).rgb,grit=rough.sample(roughSampler,uv*float2(.32,.55)).rgb,puddles=rough.sample(roughSampler,uv*float2(.064,.0375)).rgb;
        float grooves=sin((x+grain.b*.045)*3.30693),wet=smoothstep(.22,.75,puddles.b*.57+puddles.g*.38+grain.g*.22-.08*grooves*grooves);
        float fleck=(grain.r-.5)*.8+(grit.r-.5)+(grain.g-.5);
        float curb=clamp(smoothstep(4.44,4.52,a),0.,1.),tire=1.-smoothstep(.1,.72,abs(abs(a-2.28)-.88));
        float reach=smoothstep(.2,3.8,d)*(1.-smoothstep(8.,39.,d)),light=0.;
        if(reach>0.){float r=abs(x-u.stationTail.z-sin(u.stationTail.w)*d*.42)/(2.3+.04*max(0.,d));light=exp(-r*r)*reach;}

          // Dark amethyst pavement and structured cold/hot light wells.
          // Preserve the actual six lanes, markings and tyre traction. No
          // extra geometry, texture fetch, light object or fake soundtrack.
          float paint=repeatStripe(s,18.,2.7,alongAA);
          float seam=repeatStripe(s,12.,.055,alongAA);
          float mx=x,ms=u.horizonDistance.w+d;
          float band=basslineBand(mx);
          float low=quietEnergy.x,mid=quietEnergy.y,high=quietEnergy.z;
          float energy=quietActive*(.28*low+.18*quietPulse+.24*quietLevel)+.19*band+.11*mid;
          float wave=basslineWave(mx,ms),edgeBleed=exp(-abs(a-4.65)*1.42);
          float3 mineral=float3(.027,.011,.061)+float3(.073,.033,.128)*(grain.g+.33*fleck);
          col=mineral*(1.-.13*tire)*(1.-.22*seam)+float3(.048,.025,.104)*wet;
          col+=float3(.24,.22,.38)*light;
          col+=basslineGloss(neon,mx,ms,wet,grain,grit,in.local,u.eyeRange.xyz,u.horizonDistance.xyz);
          // SUB BASS: a cross-road liquid wave widens under the kick, with
          // curved luminous streams following each lane.
          float crest=smoothstep(.20-.13*quietPulse,.90,wave);
          float waveX=mx-.29*sin(visualTau*(ms/48.-quietPhase.x));
          float laneDistance=min(abs(abs(waveX)-1.67),abs(abs(waveX)-3.34));
          float expansion=.13+.34*low+.16*quietPulse;
          float current=exp(-laneDistance*laneDistance/(expansion*expansion));
          float3 resonance=mix(float3(.34,.20,.94),neon,.70);
          col+=resonance*(.116+.084*wet)*low*crest*(.32+.68*current);
          col+=resonance*(.038+.057*wet)*energy*(.40+.60*crest);
          col+=neon*edgeBleed*(.10+.21*wet+.15*low*crest);
          // MIDRANGE: moving segmented traces, rather than a brightness
          // sinusoid. They do not occupy the driver's directional marks.
          float trace=basslineTrace(mx,ms,alongAA);
          float3 wire=mix(neon,float3(.70,.50,1.),.42);
          // The pressed-in instruments replace the all-over mid/treble
          // streaks; direct that energy into shapes instead of stacking glow.
          col=basslineInstrumentDeck(col,neon,mx,ms,eye,alongAA,grit.g,band,wave);
          // Metallic directional markings remain stable even at maximal
          // audio energy. Their surrounding radiance breathes with music.
          float laneInk=stripe(a-1.67,.039)+stripe(a-3.34,.039);
          float laneHalo=exp(-12.*abs(a-1.67))+exp(-12.*abs(a-3.34));
          float3 marker=mix(float3(.74,.78,.96),mix(neon,float3(.76,.60,1.),.24),.32+.25*band);
          col+=marker*laneInk*paint*(.64+.16*energy*crest);
          col+=neon*laneHalo*paint*(.04+.14*low*crest);
          col+=float3(.77,.60,1.)*(stripe(a-.050,.024)+stripe(a-.142,.024))*.64;
          col+=float3(.68,.24,.92)*.07*exp(-abs(x)*2.8);
          col=mix(col,float3(.094,.042,.18)+float3(.067,.038,.11)*fleck+neon*.06*energy,curb*.84);
          col+=neon*(.64*stripe(a-4.70,.061)+.23*exp(-abs(a-4.70)*3.5))*(.85+.22*energy);
          col+=neon*(.33+.32*low*crest)*stripe(a-4.36,.055)*repeatStripe(s,9.,1.30,alongAA);
          col+=wire*(.24+.38*mid*trace)*stripe(a-4.10,.046)*repeatStripe(s,6.,.48,alongAA);
        if(abs(d+u.stationTail.x)<1.||abs(d+u.stationTail.x-2400.)<1.)col=mix(float3(.05),float3(.99),glmod(floor(2.*x)+floor(2.*s),2.));
        col+=neon*stripe(a-7.99,.052)*.95;
        float finish=u.stationTail.y;if(finish>-200.&&abs(d-finish)<1.6){float checker=glmod(floor(1.5*x)+floor((d-finish)*1.5),2.);col=mix(float3(.069,.026,.153),float3(1.),checker);col+=float3(.03,1.,.75)*step(1.33,abs(d-finish));}
        col+=rearLight(in.local.xz,fleck,wet,u.lampSpreadBrake.w,u.lampOrigin,u.lampSpreadBrake.xyz);
    }
    return float4(srgbEOTF(mix(col,u.horizonDistance.xyz,fog)),1);
}

struct BodyU{float4x4 vp;float4 translationDepth,eyeRange,fogColorNear,fogEndScreen;};
struct BodyVertex{packed_float3 xyz,rgb;};
struct BodyOut{float4 position [[position]];float3 local,relativeEye,color;float viewDepth,material;};
vertex BodyOut basslineQuietBodyVertex(uint i [[vertex_id]],constant BodyU&u [[buffer(1)]],const device BodyVertex*v [[buffer(0)]],const device uchar*tag [[buffer(2)]]){
 BodyOut o;o.local=float3(v[i].xyz);float3 world=o.local+u.translationDepth.xyz;o.position=u.vp*float4(world,1);o.relativeEye=world-u.eyeRange.xyz;o.viewDepth=o.position.w;o.color=float3(v[i].rgb);o.material=floor(float(tag[i])*.0625)/15.;return o;
}
fragment float4 basslineQuietBodyFragment(BodyOut in [[stage_in]],constant BodyU&u [[buffer(1)]]){
 float d=length(in.relativeEye),range=u.eyeRange.w;float2 gc=float2(in.position.x,u.fogEndScreen.y-in.position.y);
 if(dissolve(d,.94*range,.995*range,threshold(gc)))discard_fragment();
 float4 diffuseColor=float4(in.color,1.);float bassMaterial=in.material;float3 bassPosition=in.local,hwEye=in.relativeEye;
          if(bassMaterial>.18){
            float3 raw=cross(dfdx(bassPosition),(-dfdy(bassPosition)));
            float3 normal=raw/max(length(raw),.0001);
            float3 rawView=cross(dfdx(hwEye),(-dfdy(hwEye)));
            float3 nv=rawView/max(length(rawView),.0001);
            float light=abs(dot(normal,normalize(float3(.48,.79,-.38))));
            float side=abs(dot(normal,normalize(float3(-.84,.22,.49))));
            float facing=clamp(abs(dot(nv,normalize(-hwEye))),0.,1.);
            float fresnel=(1.-facing)*(1.-facing)*(1.-facing);
            float gloss=smoothstep(.35,.91,bassMaterial);
            float3 reflection=mix(float3(.055,.075,.19),float3(.24,.065,.028),side);
            diffuseColor.rgb=diffuseColor.rgb*(.82+.31*light+.10*side)
              +reflection*fresnel*(.20+.50*gloss)+reflection*gloss*light*.09;
          }

 diffuseColor.rgb=mix(diffuseColor.rgb,float3(.020,.008,.057),.47*smoothstep(.70*range,.98*range,d));
 float fog=smoothstep(u.fogColorNear.w,u.fogEndScreen.x,in.viewDepth);return float4(mix(diffuseColor.rgb,u.fogColorNear.xyz,fog),1.);
}

struct FarU{float4x4 vp;float4 eyeReach,lap,mistHeight;};
struct FarVertex{packed_float3 xyz,rgb,anchor;float registerTag;};
struct FarOut{float4 position [[position]];float3 world,color,bassLocal;float bassSeed,registerTag;};
vertex FarOut basslineQuietFarVertex(uint i [[vertex_id]],constant FarU&u [[buffer(1)]],const device FarVertex*v [[buffer(0)]]){
 float3 p=float3(v[i].xyz),a=float3(v[i].anchor),lap=u.lap.xyz;float cycle=floor(dot(u.eyeReach.xyz-a,lap)/dot(lap,lap)+.5);
 FarOut o;o.world=p+cycle*lap;o.position=u.vp*float4(o.world,1);o.color=float3(v[i].rgb);o.bassLocal=p-a;o.bassSeed=fract(sin(dot(a.xz,float2(.1271,.3117)))*43758.5453);o.registerTag=v[i].registerTag;return o;
}
static inline float cityHash(float n){n=fract(n*.1031);n*=n+33.33;n*=n+n;return fract(n);}
static inline float cityLine(float a,float width,float aa){return 1.-smoothstep(width,width+max(.003,aa),abs(a));}
fragment float4 basslineQuietFarFragment(FarOut in [[stage_in]],constant FarU&u [[buffer(1)]]){
 float d=length(in.world-u.eyeReach.xyz),farReach=u.eyeReach.w;if(d>=farReach)discard_fragment();float3 bassLocal=in.bassLocal,farMist=u.mistHeight.xyz;float bassSeed=in.bassSeed,registerTag=in.registerTag;float4 diffuseColor=float4(in.color,1.);
      float4 envelope=float4(0.);
      float3 energy=max(envelope.xyz,clamp(quietEnergy,0.,1.));
      float3 phase=fract(quietPhase);
      float kind=floor((registerTag+.01)*.0625),bin=glmod(floor(registerTag+.5),16.);
      float slot=clamp(quietBand[int(bin)],0.,1.);
      float district=cityHash(bassSeed*131.);
      float3 indigo=float3(.11,.08,.28),teal=float3(.025,.43,.70),magenta=float3(.55,.055,.32);
      float3 hue=mix(teal,magenta,smoothstep(.27,.73,district));
      float3 copper=float3(.68,.28,.055),silver=float3(.20,.36,.55);
      // Position derivatives give the actual oriented wall, including the
      // bevels and slanted lofts. This is stable in world metres and does
      // not turn a facade into a screen-aligned equalizer rectangle.
      float3 dx=dfdx(bassLocal),dy=(-dfdy(bassLocal));
      float3 n=cross(dx,dy);n/=max(length(n),.00001);
      float2 along=float2(-n.z,n.x)/max(.001,length(n.xz));
      float forward=dot(bassLocal.xz,along);
      float2 lattice=float2(forward*.26,bassLocal.y*.23);
      float2 fw=max(float2(.003),fwidth(lattice));
      float2 cell=floor(lattice),local=fract(lattice)-.5;
      float resolve=1.-smoothstep(.38,1.04,max(fw.x,fw.y));
      float vertical=smoothstep(.24,.69,1.-abs(n.y));
      float facade=step(.5,kind)*(1.-step(1.5,kind))*vertical;
      float connector=step(1.5,kind)*(1.-step(2.5,kind));
      float beacon=step(2.5,kind);
      float floorDeck=1.-step(.5,kind);
      // Glass bays have their own dark glazing, mullions and warm/cool
      // window occupancy. Less saturated blue-grey glass separates the
      // luminous interiors from the building's violet edge accents.
      float bay=cityLine(local.x,.345,fw.x)*cityLine(local.y,.265,fw.y)*facade;
      float occupancy=cityHash(cell.x*1.73+cell.y*13.9+bassSeed*117.+bin*21.);
      float window=cityLine(local.x,.265,fw.x)*cityLine(local.y,.178,fw.y)*facade*step(.40,occupancy)*resolve;
      float frame=bay*(1.-cityLine(local.x,.284,fw.x)*cityLine(local.y,.213,fw.y));
      float glass=.48+.31*cityHash(floor(cell.x*.5)+bassSeed*61.)+.14*cos(cell.y*.61);
      float facing=.64+.36*abs(dot(n,normalize(float3(.48,.32,.82))));
      float3 midnight=mix(float3(.007,.012,.036),float3(.022,.012,.078),district);
      float3 body=diffuseColor.rgb*.61+midnight+indigo*.055*glass;
      body*=facing;
      body=mix(body,mix(float3(.009,.028,.064),float3(.027,.011,.061),district)*glass,bay*.76);
      body+=silver*frame*.085;
      // Different rows answer different real bins. Phase never advances in
      // this material; no fake time animation when audio is stopped.
      float rowBin=glmod(bin+floor(cell.y*.4)+floor(cell.x*.37),16.);
      float rowBand=clamp(quietBand[int(rowBin)],0.,1.);
      float3 lamp=mix(mix(silver,hue,.70),copper,step(.87,occupancy));
      float floorWave=cityLine(fract(bassLocal.y*.027-phase.y+bassSeed*.38)-.5,.045,.18)*energy.y;
      float room=.36+.17*slot+.26*rowBand+.21*floorWave;
      body+=lamp*window*room;
      // Treble can still trace a few glass lintels when the actual antenna
      // is hidden by the road or camera. No random flash or exposure change.
      float lintel=window*step(.72,occupancy)*cityLine(local.y+.14,.034,fw.y);
      float glint=cityLine(fract(forward*.052+bassLocal.y*.009-phase.z+bassSeed)-.5,.065,.14)*energy.z;
      body+=mix(hue,silver,.46)*lintel*(.06+.24*glint);
      // Extruded ribs, service floors and split luminous spines visually
      // articulate the canted glass towers without new polygons.
      float column=fract(lattice.x*.25);
      float rib=cityLine(column-.09,.035,fw.x*.25)*facade;
      float course=cityLine(fract(lattice.y*.20)-.08,.036,fw.y*.20)*facade;
      float seam=cityLine(fract(lattice.x*.5)-.08,.014,fw.x*.5)*facade;
      // A low-band express elevator runs along the vertical conduit; the
      // mid-band glass floor wave is independent of it. Both are visible
      // to a parked observer, including on the larger silhouettes.
      float scan=cityLine(fract(bassLocal.y*.027-phase.x+bassSeed*.6)-.5,.065,.18)*energy.x;
      float bandRail=cityLine(fract(lattice.y*.20)-.08,.014,fw.y*.20)*facade;
      float leanTrack=cityLine(fract(lattice.x*.19+(district-.5)*lattice.y*.042)-.29,.018,.012+fw.x*.19)*facade;
      body+=hue*(rib*(.105+.32*scan)+bandRail*(.12+.18*floorWave)+leanTrack*(.046+.15*scan)+.022*seam);
      body+=silver*course*.055;
      // The suspended transit deck has its own moving mid-band tracers,
      // independent of the vertical towers and treble crown fin.
      float bridgeEdge=cityLine(fract(bassLocal.y*.30)-.11,.095,.075)*connector;
      float bridgeGlass=cityLine(fract(bassLocal.y*.22)-.5,.27,.12)*connector*vertical;
      float posts=cityLine(fract(forward*.19)-.5,.13,.07);
      float transit=cityLine(fract(forward*.065-phase.y+bassSeed)-.5,.075,.18)*energy.y;
      body+=mix(hue,teal,.68)*(bridgeEdge*(.20+.28*transit+.10*slot)+bridgeGlass*(1.-posts)*(.055+.18*transit));
      float beaconStrip=cityLine(fract(bassLocal.y*.22-phase.z)-.5,.12,.17)*energy.z;
      body+=mix(hue,copper,.26)*beacon*(.115+.28*beaconStrip+.12*slot);
      // Distant terraces collect an understated bass reflection, extending
      // the glow beyond the road but never flashing the whole landscape.
      float reflected=floorDeck*(.012+.036*energy.x)*(.55+.45*district);
      // Acoustic bronze fins have folded seams and three offset flutes;
      // the far plinth is a cut-rock bank carrying a tiered service arcade.
      // These follow rest coordinates, so the detail travels with the metal.
      if(beacon>.5){
        float flute=cityLine(fract(forward*.105+bassLocal.y*.065)-.5,.072,fw.x*.42);
        float patina=.5+.5*dot(n,normalize(float3(.39,.73,-.56)));
        body+=mix(copper,hue,.28)*(.095+.19*patina)+silver*flute*(.095+.18*glint);
      }else if(floorDeck>.5){
        float bench=cityLine(fract((bassLocal.y+23.)*.110)-.07,.052,fw.y*.46);
        float buttress=cityLine(fract(forward*.074)-.5,.065,fw.x*.30);
        float grade=bassLocal.y+23.+3.3*cos(forward*.071+bassSeed*6.);
        float stratum=cityLine(fract(grade*.082)-.34,.10,fw.y*.35);
        float cleft=cityLine(fract(forward*.068+.032*grade)-.13,.052,fw.x*.33);
        float seamWave=cityLine(fract(forward*.023+grade*.011-phase.x+bassSeed)-.5,.075,.15)*energy.x;
        body=mix(body,body*(.59+.20*stratum)+indigo*.055,vertical);
        body+=vertical*(silver*.048*bench+hue*buttress*(.028+.045*scan)+mix(copper,hue,.69)*stratum*(.046+.13*seamWave)+silver*.043*cleft);
      }
      body+=hue*reflected;
      diffuseColor.rgb=mix(body,farMist,.07+.55*smoothstep(135.,farReach,d));
        diffuseColor.a*=1.-smoothstep(392.,farReach,d);
      
 return diffuseColor;
}

struct AuxU{float4x4 vp,view;float4 eyeRange,lap,control;};
// eyeRange.xyz world eye, w valleyRange; control.x atelierReach,
// control.y explicit synthetic visual visibility (default zero), .w viewport height.
struct MeterOut{float4 position [[position]];float3 eye,hue;float2 signal;};
vertex MeterOut basslineQuietMeterVertex(uint i [[vertex_id]],constant AuxU&u [[buffer(1)]],const device packed_float3*xyz [[buffer(0)]],const device packed_float3*color [[buffer(2)]],const device float2*meter [[buffer(3)]],const device packed_float3*anchor [[buffer(4)]]) {
 float3 a=float3(anchor[i]),lap=u.lap.xyz;float cyc=floor(dot(u.eyeRange.xyz-a,lap)/max(dot(lap,lap),1.)+.5);float3 w=float3(xyz[i])+cyc*lap;
 MeterOut o;o.position=u.vp*float4(w,1);o.eye=(u.view*float4(w,1)).xyz;o.hue=float3(color[i]);o.signal=float2(meter[i].y,0);return o;
}
fragment float4 basslineQuietMeterFragment(MeterOut in [[stage_in]],constant AuxU&u [[buffer(1)]]) {
 float3 eye=in.eye,hue=in.hue;float2 signal=in.signal;float valleyRange=u.eyeRange.w,t=threshold(float2(in.position.x,u.control.w-in.position.y));
float d=length(eye);
    if(dissolve(d,.94*valleyRange,.995*valleyRange,t))discard_fragment();
    // The amp is a height, not a screen-wide brightness multiplier. In
    // silence all but the first low-current standby rung remain unlit.
    float row=signal.x*12.;
    float cell=fract(row);
    float gap=smoothstep(.04,.13,cell)*(1.-smoothstep(.82,.93,cell));
    float level=signal.y*11.;
    float on=clamp(level-floor(row)+.12,0.,1.);
    float standby=.07*(1.-smoothstep(0.,1.,row));
    float brightness=(.035+1.08*on+standby)*gap;
    float3 outColor=hue*brightness+float3(.004,.008,.013);
    outColor=mix(outColor,float3(.020,.008,.057),.47*smoothstep(.70*valleyRange,.98*valleyRange,d));
    return float4(outColor,1.);
}

struct KineticOut{float4 position [[position]];float3 eye,hue,engraving;float2 atelierLOD;};
vertex KineticOut basslineQuietKineticVertex(uint i [[vertex_id]],constant AuxU&u [[buffer(1)]],const device packed_float3*xyz [[buffer(0)]],const device ushort*color [[buffer(2)]],const device packed_float3*anchor [[buffer(3)]],const device short2*basis [[buffer(4)]],const device uchar4*signal [[buffer(5)]],const device short4*joint [[buffer(6)]]){
 float3 q=float3(xyz[i]),a=float3(anchor[i]),lap=u.lap.xyz;float4 tag=float4(signal[i]),j=float4(joint[i]);float kind=tag.x,enamel=tag.w/255.,part=j.w;
 // Every original moving amplitude and phase is zero. Retain the old
 // shell/footings and quiet engraved metal, rather than inventing motion.
 if(kind>=5.){float reach=length(q.xz);float2 lever=float2(reach,q.y-j.y/512.);if(reach>.0001)q.xz*=max(0.,lever.x)/reach;q.y=j.y/512.+lever.y;}
 float cy=floor(dot(u.eyeRange.xyz-a,lap)/max(dot(lap,lap),1.)+.5);float2 b=max(float2(-1),float2(basis[i])/32767.);float3 w=a+cy*lap+float3(q.x*b.x+q.z*b.y,q.y,q.x*b.y-q.z*b.x);
 KineticOut o;o.position=u.vp*float4(w,1);o.eye=(u.view*float4(w,1)).xyz;o.hue=float3(color[3*i],color[3*i+1],color[3*i+2])/65535.;o.engraving=float3(dot(float3(xyz[i]),float3(.27,1.,.51)),enamel,kind);o.atelierLOD=float2(distance(u.eyeRange.xyz,a+cy*lap),part<-.5?q.y-.18:100.);return o;
}
fragment float4 basslineQuietKineticFragment(KineticOut in [[stage_in]],constant AuxU&u [[buffer(1)]]){
 float3 eye=in.eye,hue=in.hue,engraving=in.engraving;float2 atelierLOD=in.atelierLOD;float valleyRange=u.eyeRange.w,atelierReach=u.control.x,t=threshold(float2(in.position.x,u.control.w-in.position.y));
// These are larger mid-distance silhouettes rather than foreground road
    // details. Preserve that tier on mobile while dissolving into the valley.
    float d=length(eye),reach=1.35*valleyRange;
    if(dissolve(d,.82*reach,reach,t))discard_fragment();
    // Keep buried footings, but never let the old facets stick through a
    // carved cheek, bell mouth or aperture near the player. A short overlap
    // in the handover accommodates the elevated pivots of the old kit.
    if(atelierReach>0.&&atelierLOD.y>0.&&!dissolve(atelierLOD.x,.60*atelierReach,.84*atelierReach,t))discard_fragment();
    float u=engraving.x*.8;
    float aa=max(fwidth(u),.015);
    float line=(1.-smoothstep(.055,.055+aa,abs(fract(u+.5)-.5)))*(1.-smoothstep(.22,.62,aa));
    // Polished edges catch a rose sky and a cool lower hemisphere.
    // Split the metal/enamel response rather than tinting every face
    // identically. These normals come from the displaced physical shell.
    float3 n=cross(dfdx(eye),(-dfdy(eye)));n*=rsqrt(max(dot(n,n),1.e-10));
    float3 view=normalize(-eye),reflection=reflect(-view,n);
    float grazing=1.-clamp(dot(n,view),0.,1.);grazing*=grazing;
    float chrome=1.-.78*engraving.y;
    float horizon=1.-smoothstep(.05,.46,abs(reflection.y-.12));
    float3 metalSky=mix(float3(.045,.018,.088),float3(.65,.23,.27),smoothstep(.38,1.,reflection.y));
    metalSky+=float3(.26,.39,.61)*horizon;
    float etch=engraving.z<.5?.055:.13+.12*engraving.y;
    float3 coated=hue*(.83+.18*max(n.y,0.)+.19*horizon*chrome)*(1.-line*etch);
    coated+=chrome*(.18+.59*grazing)*metalSky;
    float3 col=mix(coated,float3(.018,.006,.040),.69*smoothstep(.57*reach,reach,d));
    return float4(col,1.);
}

struct AtelierOut{float4 position [[position]];float3 eye,polish,meta;float2 lighting;};
vertex AtelierOut basslineQuietAtelierVertex(uint i [[vertex_id]],uint instance [[instance_id]],constant AuxU&u [[buffer(1)]],const device short*xyz [[buffer(0)]],const device char*norm [[buffer(2)]],const device uchar4*fittings [[buffer(3)]],const device float4*seats [[buffer(4)]],const device float2*bases [[buffer(5)]]) {
 float3 p=float3(xyz[3*i],xyz[3*i+1],xyz[3*i+2])*.01,n=max(float3(-1),float3(norm[3*i],norm[3*i+1],norm[3*i+2])/127.);float4 f=float4(fittings[i]),seat=seats[instance];float2 h=bases[instance];float3 a=seat.xyz;
 // Silence leaves the actual authored impeller, string and piston at
 // rest. No input channel can move them here.
 float3 wp=a+float3(p.x*h.x+p.z*h.y,p.y,p.x*h.y-p.z*h.x)*seat.w,wn=float3(n.x*h.x+n.z*h.y,n.y,n.x*h.y-n.z*h.x);
 AtelierOut o;o.eye=(u.view*float4(wp,1)).xyz;o.polish=(u.view*float4(wn,0)).xyz;o.meta=float3(f.x,f.w/255.,distance(u.eyeRange.xyz,a));o.lighting=float2(0,clamp(o.meta.z/max(u.control.x,.001),0.,1.));o.position=u.vp*float4(wp,1);return o;
}
fragment float4 basslineQuietAtelierFragment(AtelierOut in [[stage_in]],constant AuxU&u [[buffer(1)]]){
 float3 eye=in.eye,polish=in.polish,meta=in.meta;float2 lighting=in.lighting;float t=threshold(float2(in.position.x,u.control.w-in.position.y));
if(dissolve(lighting.y,.78,1.,t))discard_fragment();
    float3 n=normalize(polish),v=normalize(-eye);
    if(dot(n,v)<0.)n=-n;
    float3 r=reflect(-v,n);
    float idx=meta.x;
    float3 base=idx<.5?float3(.060,.049,.12):idx<1.5?float3(.46,.51,.63):
      idx<2.5?float3(.91,.34,.075):idx<3.5?float3(.99,.74,.53):idx<4.5?float3(.92,.032,.17):
      idx<5.5?float3(.012,.78,.73):float3(.021,.014,.045);
    float metal=idx<2.5?.96:idx<3.5?.37:.11;
    float ring=1.-smoothstep(.028,.22,abs(r.y-.13));
    float3 sky=mix(float3(.021,.022,.065),float3(.59,.20,.31),smoothstep(-.1,.94,r.y));
    sky+=float3(.44,.62,.89)*ring+.32*float3(.99,.62,.35)*smoothstep(.32,.89,dot(r,normalize(float3(-.6,.37,.74))));
    float key=.39+.67*max(0.,dot(n,normalize(float3(-.41,.7,.57))));
    float edge=pow(1.-clamp(dot(n,v),0.,1.),2.3);
    float3 col=base*key+metal*(.18+.58*edge)*sky+.24*metal*ring;
    if(idx>3.5&&idx<5.5)col=base*(.79+.96*lighting.x)+(.06+.16*lighting.x)*float3(.72,.58,.68);
    return float4(col,1.);
}

struct DistrictOut{float4 position [[position]];float3 pigment,local,viewPos;float distanceToEye,paintCode;};
vertex DistrictOut basslineQuietDistrictVertex(uint i [[vertex_id]],uint instance [[instance_id]],constant AuxU&u [[buffer(1)]],const device short*xyz [[buffer(0)]],const device uchar*color [[buffer(2)]],const device char4*hinge [[buffer(3)]],const device float4x4*models [[buffer(4)]]) {
 float3 p=.05*float3(xyz[3*i],xyz[3*i+1],xyz[3*i+2]);float4 world=models[instance]*float4(p,1);DistrictOut o;o.position=u.vp*world;o.local=p;o.viewPos=(u.view*world).xyz;o.distanceToEye=length(o.viewPos);o.paintCode=floor(float(hinge[i].w)*.25);o.pigment=float3(color[3*i],color[3*i+1],color[3*i+2])/255.;return o;
}
fragment float4 basslineQuietDistrictFragment(DistrictOut in [[stage_in]]){
 float3 pigment=in.pigment,local=in.local,viewPos=in.viewPos;float distanceToEye=in.distanceToEye,paintCode=in.paintCode,accentLight=0.,lightLane=0.;
float a=1.-smoothstep(312.,398.,distanceToEye);
      if(a<=.007)discard_fragment();
      float3 c=srgbEOTF(pigment)*(1.+accentLight);
      float3 N=normalize(cross(dfdx(local),(-dfdy(local)))),V=normalize(cross(dfdx(viewPos),(-dfdy(viewPos))));
      float east=dot(N,normalize(float3(-.69,.55,.47)));
      float sky=clamp(.27+.67*normalize(reflect(normalize(viewPos),V)).y,0.,1.);
      float ink=floor(.5+paintCode);
      c*=.81+.22*max(0.,east)+.10*abs(N.y);
      // Recessed windows wrap all four faces, also on the silhouette LOD.
      // Bands below a pixel dissolve into steady exposure, not glitter.
      float u=abs(N.x)>abs(N.z)?local.z:local.x;
      float2 uv=float2(u/4.55,local.y/4.45),w=max(fwidth(uv),float2(.01)),f=fract(uv);
      float ribbon=.5+.5*cos(.13*u+local.y*.064+east*3.1);
      // Inset glass reflects sunset and the cool opposite bank. Electroplated
      // parapets catch one side of that gradient rather than reading as grey.
      if(ink>=3.&&ink<=5.){
        float spec=pow(max(0.,.50+.50*dot(V,normalize(float3(-.60,.63,.49)))),4.);
        float3 tint=mix(float3(.46,.19,.61),float3(.13,.60,.69),.5+.5*east);
        c=mix(c,c*(.57+.32*sky)+tint*(.16+.48*spec),.84);
        c+=mix(float3(.39,.052,.18),float3(.082,.27,.39),ribbon)*(.32+.68*spec)*(.27+.66*lightLane);
      }
      if(ink>=7.&&ink<=9.){
        float2 pane=smoothstep(float2(.07)-w,float2(.16)+w,f)*(1.-smoothstep(float2(.88)-w,float2(.96)+w,f));
        float2 cell=floor(uv);
        float lights=fract(sin(dot(cell,float2(23.51,67.17)))*2461.13);
        float panes=pane.x*pane.y*(1.-smoothstep(.21,.55,max(w.x,w.y)));
        float sunset=pow(max(0.,1.-abs(local.y*.018+.17*sin(u*.07)-.61)),5.);
        float3 mirror=mix(float3(.014,.019,.106),float3(.19,.035,.28),sky)+float3(.09,.18,.20)*ribbon*ribbon
          +float3(.36,.059,.12)*sunset;
        c=mix(c*.63,mirror,.56)+panes*(.016+step(.75,lights)*.11)*mix(float3(.49,1.55,1.72),float3(2.40,.81,.26),step(.85,lights));
      }
      c=mix(c,float3(.024,.012,.074),.06+.55*smoothstep(180.,390.,distanceToEye));
      return float4(c,a);
}

struct SoundfieldOut{float4 position [[position]];float3 eye,hue;float edgeV,signalV,crestV,traceV;};
vertex SoundfieldOut basslineQuietVisualRibbonVertex(uint i [[vertex_id]],constant AuxU&u [[buffer(1)]],const device packed_float3*xyz [[buffer(0)]],const device packed_float3*anchor [[buffer(2)]],const device float2*basis [[buffer(3)]],const device packed_float3*signal [[buffer(4)]]) {
 float3 waveSignal=float3(signal[i]);float s=waveSignal.x,k=waveSignal.y,e=waveSignal.z;int lane=int(k+.5);float tau=6.28318530718;
 float slow=tau*s/400.+k*1.58,travel=tau*s/(lane<2?152.:lane==2?96.:56.)+k*.87;
 float cross=sin(slow)*(10.+k*2.9)+cos(slow*2.+k)*2.,y=max(9.2,15.9+k*3.1+3.6*cos(slow));cross+=e*(.31+k*.055);y+=e*.46*cos(travel)*.35+.12*(1.-abs(e));
 float3 a=float3(anchor[i]),lap=u.lap.xyz;float n=floor(dot(u.eyeRange.xyz-a,lap)/max(dot(lap,lap),1.)+.5);float2 b=basis[i];float3 p=float3(xyz[i])+n*lap+float3(cross*b.x,y,cross*b.y);
 float3 warm=float3(.65,.12,.43),cool=float3(.1,.56,.82),gold=float3(.76,.38,.16);SoundfieldOut o;o.hue=k<.5?warm:k<1.5?gold:k<2.5?mix(warm,cool,.45):cool;o.edgeV=e;o.signalV=0.;o.crestV=0.;o.traceV=s+k*18.;o.eye=(u.view*float4(p,1)).xyz;o.position=u.vp*float4(p,1);return o;
}
fragment float4 basslineQuietVisualRibbonFragment(SoundfieldOut in [[stage_in]],constant AuxU&u [[buffer(1)]]) {
 float3 eye=in.eye,hue=in.hue;float edgeV=in.edgeV,signalV=in.signalV,crestV=in.crestV,traceV=in.traceV,valleyRange=u.eyeRange.w;
 if(u.control.y!=1.)discard_fragment(); // no runtime input, explicit private visibility proof only
float dist=length(eye),reach=valleyRange*1.28;
    float fade=1.-smoothstep(.72*reach,reach,dist);
    if(fade<.005)discard_fragment();
    // Soft additive material is analytically anti-aliased; no stippled
    // transparency pattern across the sun, even on a low-res screen.
    float on=1.;
    float x=abs(edgeV),core=exp(-x*x*15.);
    float border=1.-smoothstep(.75,1.,x);
    float threads=pow(.5+.5*cos(x*28.+traceV*.14),4.)*.18;
    float alpha=fade*on*border*(.085+.30*core+.21*signalV+.12*threads+.06*crestV);
    if(alpha<.005)discard_fragment();
    float3 col=hue*(.44+.56*signalV)+hue*core*(.14+.52*signalV)+float3(.17,.18,.22)*threads;
    return float4(col,alpha);
}
