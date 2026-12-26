import {eclipseForkWarningSpans} from './course-design/eclipse-cathedral-contract.js'
import {blackSunRoadGLSL} from './black-sun-road.js'
import {orbitalRoadGLSL} from './orbital-road.js'
import { coverageGLSL } from './visibility.js'
import { reflection } from './illumination.js'
import * as T from 'three'
import { arcadeHeight } from './arcade-track.js'
import { mountainRibbon } from './touge-track.js'
import { driftRibbon } from './drift-track.js'
import {asphalt,asphaltRelief} from './asphalt.js'
import {pcShadowGLSL} from './pc-shadows.js'
import {headlightSurfaceGLSL,headlightSurfaceUniforms} from './pc-headlight-surface.js'

const common=`
  uniform float submerged, nitro, run, magic, dream, finishIn;
  uniform sampler2D rough;
  uniform float detail, lift, wide, fullMirror;
  uniform vec4 storm;
  uniform float horizon, sun, scale, aspect, clock, distanceM, flow, dusk;
  uniform vec2 resolution;
  uniform vec3 tail;
  ${reflection}
  uniform vec3 horizonColor;
  vec3 sky(vec2 screen){
    vec2 p=vec2((screen.x-sun)*aspect,screen.y-horizon)/scale;
    float sunMask=1.-smoothstep(.085,.13,length(p-vec2(0.,.047)));
    vec3 fill=mix(vec3(.96,.16,.48),vec3(.076,.03,.35),smoothstep(.0,.29,p.y));
    fill+=vec3(.54,.42,.12)*sunMask;
    return mix(fill,vec3(.024,.19,.64)+vec3(.1,.77,.94)*sunMask,submerged);
  }
`

// A distinct program: legacy quality modes never allocate this map, execute
// these fetches, or require its extra sampler. Coordinates follow road metres,
// not camera or screen; the 8m tile repeats exactly at the 960m station wrap.
const pcRoadGLSL=`
  uniform sampler2D pcAsphalt;
  uniform float pcSurfaceDetail,pcNormalMap,pcRoughnessMap,pcMaterialAO,pcParallaxFx;
  vec2 pcParallax(vec2 uv,vec2 stride){
    // March through the height field until the ray is below the surface,
    // then linearly intersect the last bracket instead of snapping layers.
    float before=1.-textureLod(rough,uv,2.).g;
    for(int i=1;i<=6;i++){
      uv-=stride;
      float after=(1.-textureLod(rough,uv,2.).g)-float(i)/6.;
      if(after<=0.)return uv+stride*clamp(-after/max(before-after,.0001),0.,1.);
      before=after;
    }
    return uv;
  }
  vec3 pcShadeAsphalt(vec3 col,vec2 uv,vec3 dpX,vec3 dpY,vec2 duX,vec2 duY,float eye,float wet){
    // The blend is exactly zero on bright emitters and beyond the
    // authored range. No relief texture or tangent work can affect them.
    if(eye>=62.||max(col.r,max(col.g,col.b))>=.85)return col;
    float det=duX.x*duY.y-duX.y*duY.x;
    if(abs(det)<1.e-12)return col;
    vec3 T=normalize((dpX*duY.y-dpY*duX.y)*sign(det));
    vec3 B=(dpY*duX.x-dpX*duY.x)*sign(det);
    B=normalize(B-T*dot(B,T));
    vec3 N=normalize(cross(T,B));N*=N.y<0.?-1.:1.;
    vec3 V=(cameraPosition-local)/max(eye,.001);
    float footprint=max(length(duX),length(duY))*128.;
    float close=(1.-smoothstep(8.,24.,eye))*(1.-smoothstep(.75,2.,footprint));
    bool maps=pcNormalMap>.5||pcRoughnessMap>.5||pcMaterialAO>.5;
    if(maps&&pcParallaxFx>.5&&close>.001){
      // Clamp at grazing angles. Never displace geometry, paint UVs or
      // driveable boundaries. Explicit LOD is safe inside a divergent march.
      vec2 stepUV=vec2(dot(V,T),dot(V,B))*(.16/8./6.)/max(dot(V,N),.24);
      uv=pcParallax(uv,stepUV*close);
    }
    vec4 mat=maps?textureGrad(pcAsphalt,uv,duX,duY):vec4(.5,.5,.65,1.);
    vec2 xy=mat.rg*2.-1.;
    vec3 normal=pcNormalMap>.5?normalize(T*xy.x+B*xy.y+N*sqrt(max(.001,1.-dot(xy,xy)))):N;
    vec3 L=normalize(vec3(-.44,.39,-.81)),H=normalize(V+L);
    float baseRough=pcRoughnessMap>.5?mat.b:.65;
    float roughness=mix(baseRough,max(.20,baseRough*.60),wet);
    float gloss=pow(max(0.,dot(H,normal)),mix(78.,6.,roughness*roughness));
    float diffuse=clamp(dot(normal,L)-dot(N,L),-.6,.6);
    float weight=(1.-smoothstep(35.,62.,eye))*(1.-smoothstep(.38,.85,max(col.r,max(col.g,col.b))));
    vec3 lit=col*(1.+.62*diffuse)*mix(.45,1.,pcMaterialAO>.5?mat.a:1.)+vec3(.09,.064,.08)*gloss*(1.-roughness);
    return mix(col,lit,weight);
  }
`
// Keep the classic road shader independent of music. The
// extra spectrum analysis lives in a route-16-only program (same material,
// geometry, draw and textures), so shader compiler changes cannot affect
// precision or performance on another course.
function makeRoadShader(reactive,pc=false){return common+coverageGLSL+`
  uniform float roadRange,valleyRange;
  varying float along;
  uniform float circuit, lapPosition, direction, passRoad, plaza;
  uniform float eclipseStation,eclipseDirection;
${reactive?`  uniform float passPaint,musicPulse,musicBass,musicLevel,musicActive;
  uniform float musicBands[16],musicRoadStation,musicRoadDirection;
  uniform vec3 musicEnergy,musicPhase,musicAccent;
`:`  uniform float passPaint,musicPulse;
`}  varying vec2 crossSection;
  varying vec3 local;
  float stripe(float x,float width){
    float aa=.0005+fwidth(x)*.64;
    return 1.-smoothstep(width-aa,width+aa,abs(x));
  }
  // Differentiate the continuous road coordinate, not mod(s,period).
  // A quad crossing a repeat boundary otherwise sees a whole-period
  // derivative and paints a false bright stripe halfway between marks.
  float repeatStripe(float s,float period,float width,float aa){
    return 1.-smoothstep(width-aa,width+aa,abs(mod(s,period)-.5*period));
${reactive?`  }
  // Painting follows the actual 16 log-mapped frequency bins. Sample a
  // continuous across-road coordinate so adjacent lanes have related colour
  // but no hard pixel seam. Time alone cannot cause a travelling beat.
  float basslineBand(float x){
    float cell=clamp((x+4.8)*1.5625,0.,15.);
    int lo=int(floor(cell));
    int hi=min(lo+1,15);
    return mix(musicBands[lo],musicBands[hi],fract(cell))*musicActive;
  }
  const float musicTau=6.28318530718;
  // All spatial periods divide the rolling 960m longitudinal UV interval,
  // so its wrap cannot teleport a light pattern. Reversing the camera
  // keeps the patterns anchored to the road, not to the screen.
  float basslineWave(float x,float s){
    float phase=s/48.-musicPhase.x-.10*cos(x*.67+musicTau*musicPhase.x);
    return .5+.5*cos(musicTau*phase);
  }
  float basslineTrace(float x,float s,float aa){
    // Midrange travels a succession of etched shoulder chevrons.
    float p=s-32.*musicPhase.y+sign(x)*(abs(x)-4.07)*5.5;
    return repeatStripe(p,8.,.66,max(aa,.64*fwidth(p)));
  }
  // The deck is a playable pressing: recessed diaphragms, enamelled pickup
  // leads, and a sliced frequency ruler under smoke glass. Masks use road
  // metres and measured sound, never camera motion or a synthetic beat.
  // Leave the two divider paint lines and the tyre surface where they are.
  vec3 basslineInstrumentDeck(vec3 substrate,vec3 trim,float x,float s,float eye,
                              float aa,float grain,float spectrum,float carrier){
    float nearDetail=1.-smoothstep(42.,108.,eye);
    if(nearDetail<=.001)return substrate;
    float a=abs(x),side=step(0.,x);
    float low=musicEnergy.x,mid=musicEnergy.y,high=musicEnergy.z;
    // Lay opposed pairs of elliptical speaker wells back into the road.
    // 24m cells stagger by half a cell between sides, and are interleaved
    // between rows, so there is not a single band across the driving line.
    float row=min(2.,floor(a/1.67));
    float station=s+12.*side+8.*row+12.;
    float z=mod(station,24.)-12.;
    float dx=(a-(row+.5)*1.67)*1.48;
    vec2 face=vec2(dx,z*.26);
    float edgeAA=clamp(.004+max(.9*fwidth(x),.31*aa),.006,.30);
    vec2 facets=abs(face);
    vec3 pearl=mix(vec3(.91,.51,.30),vec3(.72,.67,.95),side);
    vec3 outCol=substrate;
    // Most road fragments sit between plates. No new sample or scratch
    // target, and evaluate only the installed transducer inside its bounds.
    if(max(facets.x,facets.y)<1.40){
      float recess,lip;
      vec3 under;
      float fan=clamp((face.y-face.x)*.83,-1.,1.);
      vec3 metal=vec3(.060,.044,.116)+pearl*(.035+.05*(.5+.5*fan))+
                 trim*(.036+.10*grain);
      // Alternate ceramic ribbon transducers and cone transducers on the
      // same embedded foil bus. Reeds stay mechanically separate even when
      // all six lanes hear the same wall of sound.
      if(mod(floor(station/24.)+row,2.)>.5){
        float shell=max(facets.x*1.12,facets.y*.98)+.13*min(facets.x,facets.y);
        recess=1.-smoothstep(.88-edgeAA,1.02+edgeAA,shell);
        lip=1.-smoothstep(.023,.049+edgeAA,abs(shell-.96));
        float tooth=fract(face.x*3.2+.5);
        float comb=1.-smoothstep(.23,.41+edgeAA,abs(tooth-.5));
        float reach=.37+.30*(1.-facets.x)+.20*mid+.13*musicAccent.y;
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
        float track=1.-smoothstep(.025,.053+edgeAA,abs(radius-(.82-.21*musicAccent.z*finger)));
        // Frequency and incoming transient change the apparent excursion of
        // the flexible cone, rather than modulating the whole road's exposure.
        float travel=.27+.35*low*carrier+.09*musicPulse+.17*musicAccent.x;
        float dist=radius-travel;
        float piston=1.-smoothstep(.048,.080+edgeAA,abs(dist));
        float bell=clamp(1.-abs(dist)*4.,0.,1.);
        under=substrate*.53+metal;
        under+=pearl*(.22+.12*fan)*lip+mix(pearl,trim,.70)*(.16+.20*low)*track;
        under+=pearl*(.14+.24*low+.07*musicPulse)*piston+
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
    float route=abs(fract(s/32.-musicPhase.y+side*.5+row*.25)*2.-1.);
    float dogleg=smoothstep(.15,.83,route);
    float sweep=mix(.11,.30+.62*dogleg,mid)+.48*musicAccent.y*(1.-dogleg);
    float wire=abs(abs(dx)-(.31+.50*sweep));
    float hair=1.-smoothstep(.017,.041+edgeAA,wire);
    float jacket=1.-smoothstep(.033,.073+edgeAA,wire);
    float mask=1.-smoothstep(.97,1.15,1.85-abs(z)*.25);
    vec3 enamel=mix(trim,pearl,.36);
    outCol=mix(outCol,outCol*.58,jacket*mask*.73);
    outCol+=enamel*hair*mask*(.15+.35*mid*(.44+.56*dogleg));
    // The outer strips are shingled read heads: the actual spectrum opens
    // a graduated tongue within each individual engraved ceramic tile.
    float strip=smoothstep(3.50,3.57,a)*(1.-smoothstep(4.26,4.35,a));
    float tile=fract(s*.625+side*.5),distanceToEnd=abs(tile-.50);
    float ridge=(1.-smoothstep(.37,.47,distanceToEnd))*(1.-smoothstep(.07,.22,aa));
    float slot=clamp((a-3.52)/.79,0.,1.);
    float carrierHi=abs(fract(s/16.-musicPhase.z)*2.-1.);
    float reach=.10+.53*spectrum+.16*high*carrierHi+.21*musicAccent.z;
    float readout=(1.-smoothstep(reach-.05,reach+.05,slot))*ridge;
    outCol=mix(outCol,outCol*.56+vec3(.035,.024,.06)*ridge,strip*.74);
    outCol+=mix(pearl,trim,.63)*strip*readout*(.105+.20*spectrum+.14*high);
    return mix(substrate,outCol,nearDetail);
  }
  vec3 basslineGloss(vec3 neon,float x,float s,float wet,vec3 grain,vec3 grit){
    vec3 incoming=normalize(local-cameraPosition);
    float grazing=1.-clamp(abs(incoming.y),0.,1.);
    float fresnel=grazing*grazing*grazing;
    float clearcoat=(.22+.42*wet)*(.46+.54*fresnel);
    // Analytic chromatic night-sky reflection. Full mode reflects the
    // actual sloping deck normal, perturbed by existing asphalt samples;
    // simple mode keeps the cheap horizon sheen on resource-limited phones.
    vec3 reflected=vec3(incoming.x,abs(incoming.y),incoming.z);
    if(fullMirror>.5){
      vec3 n=cross(dFdx(local),dFdy(local));
      float lens=max(dot(n,n),.0000001);
      reflected=reflect(incoming,n*inversesqrt(lens));
      reflected.y=abs(reflected.y)+(grain.b-.5)*.060;
      reflected.x+=(grit.g-.5)*.049;
    }
    float bearing=.5+.5*clamp(reflected.x,-1.,1.);
    vec3 night=mix(vec3(.70,.14,.83),vec3(.085,.67,.95),bearing);
    float skyBand=exp(-abs(reflected.y-.09)*5.4);
    float arc=5.5*reflected.x;
    float ripple=mix(cos(arc),cos(arc-musicTau*musicPhase.x),musicEnergy.x);
    float veil=exp(-abs(reflected.y-.24-.032*ripple)*18.);
    vec3 skylight=mix(horizonColor,night,.66)*skyBand+vec3(.32,.23,.79)*veil*(.32+.34*musicEnergy.x);
    // Actual roadside display housings occupy +32m on the left and +84m
    // on the right in every 120m section. Rough specular streaks follow
    // those fixed world positions, not a random screen-space glint.
    float station=x<0.?32.:84.;
    float d=abs(mod(s-station+60.,120.)-60.);
    float spread=5.8+9.2*fresnel+5.0*wet;
    float streak=exp(-d*d/(spread*spread));
    float shoulder=exp(-abs(abs(x)-4.62)*(.72+.42*(1.-fresnel)));
    float luminous=.54+.28*musicEnergy.x+.20*musicEnergy.y;
    return skylight*clearcoat+neon*shoulder*streak*(.13+.34*wet+.25*fresnel)*luminous;
`:``}  }
${pc?pcRoadGLSL+pcShadowGLSL+headlightSurfaceGLSL:''}  ${blackSunRoadGLSL}
  ${orbitalRoadGLSL}
  void main(){
    // The widened Cathedral has a 19m nominal lane pitch; keep each
    // branch's optical markings in its original ten-unit coordinate.
    float x=crossSection.x*(passPaint==5.?10./19.:1.);
    float h=crossSection.y;
    float a=abs(x);
    float d=along;
    float s=d+distanceM;
${pc?`    vec2 pcUv=vec2(crossSection.x,s)*.125;
    vec2 duX=dFdx(pcUv),duY=dFdy(pcUv);
    vec3 dpX=dFdx(local),dpY=dFdy(local);
`:''}    float alongAA=.0005+.64*fwidth(d);
    vec2 scr=gl_FragCoord.xy/resolution;
    // Flow is a draw-wide uniform. No oscillation is visible at zero.
    float beat=flow>0.?sin(.327249235*s-clock*4.5):0.;
    float deep=submerged;
    // On a hairpin, a distant station can be right across the valley.
    float eye=length(local-cameraPosition);
    float limit=mix(roadRange,valleyRange,passRoad);
    float dist=mix(abs(d),eye,passRoad);
    float end=mix(roadRange,442.,passRoad);
    if(dissolve(abs(d),end*.81,end) || (passRoad>.5 && dissolve(eye,.82*limit,limit)))discard;
    float fogEnd=(.97-.47*storm.z)*limit;
    float fog=smoothstep(52.-34.*storm.z,fogEnd,dist);
    // Keep an extra two quad widths of fully fogged pixels before the
    // early return so derivatives on the visible fog boundary are intact.
    float fogMargin=2.*fwidth(dist)+.05;
    if(fog>=1.&&dist>fogEnd+fogMargin){
      gl_FragColor=sRGBTransferEOTF(vec4(horizonColor,1.));return;
    }
    // The paint is a draw-wide uniform. Only evaluate the selected palette.
    vec3 neon;
    if(passPaint==1.)neon=mix(vec3(1.,.26,.46),vec3(.31,.91,1.),float(x>0.));
    else if(passPaint==2.)neon=vec3(.81,.59,.35);
    else if(passPaint==3.)neon=mix(vec3(.67,.37,1.),vec3(.20,.80,1.),step(0.,x));
    else if(passPaint==4.)neon=vec3(.30,.73,.96);
    else if(passPaint==5.)neon=x< -5.?vec3(.77,.52,.24):x>5.?vec3(.28,.65,.95):vec3(.91,.25,.58);
${reactive?`    else if(passPaint==6.)neon=mix(vec3(.075,.96,1.),vec3(1.,.12,.84),step(0.,x));
`:`    else if(passPaint==6.)neon=mix(vec3(.16,.88,.94),vec3(.91,.27,.87),step(0.,x));
`}    else if(passRoad>.5)neon=mix(vec3(.96,.24,.25),vec3(.39,.75,.99),float(x>0.));
    else{
      neon=mix(vec3(1.,.045,.4),vec3(.035,.87,1.),float(x>0.));
      neon=mix(neon,mix(vec3(.94,.58,.21),vec3(.11,.99,.84),float(x>0.)),magic);
      if(nitro>0.){
        float lights=1.-smoothstep(.0,.32,abs(sin(.9817477*s)));
        neon+=nitro*(.2+.65*lights)*vec3(.3,.75,1.);
      }
      if(flow>0.)neon=mix(neon,vec3(.18,1.,.84),flow*(.63+.32*beat));
    }
    vec3 col;
${pc?`    float headWet=storm.y;
`: ''}    if ((passPaint==5.||a>8.3999+7.6*wide-3.2*passRoad)&&h>.0001){
      // The vertical rail shares the continuous footprint with the curb.
      float seam=repeatStripe(s,4.,.044,alongAA);
      if(passPaint==6.){
${reactive?`        // Rounded metal catches the crest; a second segmented optical rib
        // travels independently with the midrange instead of flickering
        // both at the same brightness.
        float mx=x*musicRoadDirection,ms=musicRoadStation+d*musicRoadDirection;
        float band=basslineBand(mx);
        float low=musicEnergy.x,mid=musicEnergy.y,high=musicEnergy.z;
        float energy=musicActive*(.34*low+.26*musicPulse+.15*musicLevel)+.15*band+.10*mid;
        float crest=smoothstep(.32,.82,basslineWave(mx,ms));
        col=vec3(.035,.016,.079)*(1.-.53*seam)+vec3(.085,.040,.126)*h;
        float expanded=.031+.022*low+.012*musicPulse;
        col+=neon*(.69*stripe(h-.64,expanded)+.23*exp(-abs(h-.64)*8.))*(.86+.25*energy);
        col+=neon*.16*low*crest*exp(-abs(h-.58)*3.2);
        vec3 trace=mix(neon,vec3(.67,.46,1.),.37);
        col+=trace*(.10+.42*mid*basslineTrace(mx,ms,alongAA))*stripe(h-.36,.041);
        float spark=repeatStripe(ms-16.*musicPhase.z,3.2,.15,alongAA);
        col+=vec3(.77,.73,1.)*high*spark*stripe(h-.49,.018)*.34;
        col+=vec3(.65,.56,.83)*stripe(h-.15,.032)*repeatStripe(s,10.,.38,alongAA);
`:`        // Brushed-black express rail, thin lighting in its recessed metal.
        // Energy is local to the strip; never flash the entire roadway.
        col=vec3(.057,.071,.112)*(1.-.48*seam)+vec3(.04,.04,.06)*h;
        col+=neon*(.44*stripe(h-.64,.031)+.10*exp(-abs(h-.64)*11.))*(.88+.22*musicPulse);
        col+=vec3(.62,.67,.73)*stripe(h-.16,.033)*repeatStripe(s,10.,.38,alongAA);
`}      }else if(passPaint==5.){
        col=vec3(.067,.041,.086)*(1.-.52*seam)+vec3(.04,.035,.057)*h;
        col+=neon*(.55*stripe(h-.64,.035)+.08*exp(-abs(h-.64)*11.));
        col+=vec3(.72,.58,.47)*stripe(h-.17,.04)*repeatStripe(s,10.,.38,alongAA);
      }else if(passPaint==1.){
        col=vec3(.16,.084,.173)*(1.-.33*seam);
        col+=neon*(.75*stripe(h-.64,.029)+.13*exp(-abs(h-.64)*8.));
        col+=vec3(.94,.68,.77)*stripe(h-.11,.048)*repeatStripe(s,8.,.31,alongAA);
      }else if(passPaint==2.){
        col=(vec3(.134,.161,.163)+.037*sin(h*40.))*(1.-.50*seam);
        col+=vec3(.78,.65,.46)*stripe(h-.24,.035)*repeatStripe(s,12.,.41,alongAA);
        col+=vec3(.106,.111,.094)*stripe(h-.71,.033);
      }else if(passPaint==3.){
        col=vec3(.079,.045,.147)*(1.-.47*seam)+vec3(.036,.024,.065)*h;
        col+=neon*(.68*stripe(h-.68,.025)+.13*exp(-abs(h-.66)*9.));
        col+=vec3(.91,.67,.40)*stripe(h-.23,.036)*repeatStripe(s,12.,.40,alongAA);
      }else if(passPaint==4.){
        col=vec3(.127,.196,.277)*(1.-.58*seam)+vec3(.055,.078,.112)*h;
        col+=neon*(.68*stripe(h-.68,.033)+.13*exp(-abs(h-.67)*8.));
        col+=vec3(.94,.64,.31)*stripe(h-.19,.041)*repeatStripe(s,8.,.36,alongAA);
      }else{
        col=vec3(.105,.077,.202)+.048*sin(h*31.);
        col+=vec3(.34,.18,.25)*smoothstep(.76,.80,h);
        col+=stripe(h-.325,.02)*vec3(.5,.32,.6);
        col+=neon*(.15+.16*flow)*exp(-abs(h-.64)*6.);
        col*=1.-seam*.82;
        col+=(.85*neon+.26)*stripe(h-.675,.04);
        col+=stripe(h-.11,.048)*repeatStripe(s,6.,.36,alongAA)*vec3(.85,.55,.49);
      }
    }else{
      vec2 uv=vec2(x,s);
      vec3 grain=texture2D(rough,uv*vec2(.137,.1125)).rgb;
      vec3 grit=texture2D(rough,uv*vec2(.32,.55)).rgb;
      vec3 puddles=texture2D(rough,uv*vec2(.064,.0375)).rgb;
      float grooves=sin((x+grain.b*.045)*3.30693);
      float wet=smoothstep(.22,.75,puddles.b*.57+puddles.g*.38+grain.g*.22-.08*grooves*grooves);
      float fleck=(grain.r-.5)*.8+(grit.r-.5)+(grain.g-.5);
      wet=mix(wet,1.,storm.y*.79);
${pc?`      headWet=wet;
`: ''}
      float lane=abs(a-3.8*clamp(floor(a/3.8+.5),1.,1.+2.*wide));
      if(passRoad>.5){
        float curb=clamp(smoothstep(4.44,4.52,a),0.,1.);
        float tire=1.-smoothstep(.1,.72,abs(abs(a-2.28)-.88));
        float reach=smoothstep(.2,3.8,d)*(1.-smoothstep(8.,39.,d));
        float light=0.;
        if(reach>0.)light=exp(-pow(abs(x-tail.x-sin(tail.y)*d*.42)/(2.3+.04*max(0.,d)),2.))*reach;
        if(passPaint==6.){
${reactive?`          // Dark amethyst pavement and structured cold/hot light wells.
          // Preserve the actual six lanes, markings and tyre traction. No
          // extra geometry, texture fetch, light object or fake soundtrack.
`:`          // Six wide lanes: polished midnight asphalt, dark anodised
          // shoulders, fine metallic lane inlays and a separate beat strip.
`}          float paint=repeatStripe(s,18.,2.7,alongAA);
          float seam=repeatStripe(s,12.,.055,alongAA);
${reactive?`          float mx=x*musicRoadDirection,ms=musicRoadStation+d*musicRoadDirection;
          float band=basslineBand(mx);
          float low=musicEnergy.x,mid=musicEnergy.y,high=musicEnergy.z;
          float energy=musicActive*(.28*low+.18*musicPulse+.24*musicLevel)+.19*band+.11*mid;
          float wave=basslineWave(mx,ms),edgeBleed=exp(-abs(a-4.65)*1.42);
          vec3 mineral=vec3(.027,.011,.061)+vec3(.073,.033,.128)*(grain.g+.33*fleck);
          col=mineral*(1.-.13*tire)*(1.-.22*seam)+vec3(.048,.025,.104)*wet;
          col+=vec3(.24,.22,.38)*light;
          col+=basslineGloss(neon,mx,ms,wet,grain,grit);
          // SUB BASS: a cross-road liquid wave widens under the kick, with
          // curved luminous streams following each lane.
          float crest=smoothstep(.20-.13*musicPulse,.90,wave);
          float waveX=mx-.29*sin(musicTau*(ms/48.-musicPhase.x));
          float laneDistance=min(abs(abs(waveX)-1.67),abs(abs(waveX)-3.34));
          float expansion=.13+.34*low+.16*musicPulse;
          float current=exp(-laneDistance*laneDistance/(expansion*expansion));
          vec3 resonance=mix(vec3(.34,.20,.94),neon,.70);
          col+=resonance*(.116+.084*wet)*low*crest*(.32+.68*current);
          col+=resonance*(.038+.057*wet)*energy*(.40+.60*crest);
          col+=neon*edgeBleed*(.10+.21*wet+.15*low*crest);
          // MIDRANGE: moving segmented traces, rather than a brightness
          // sinusoid. They do not occupy the driver's directional marks.
          float trace=basslineTrace(mx,ms,alongAA);
          vec3 wire=mix(neon,vec3(.70,.50,1.),.42);
          // The pressed-in instruments replace the all-over mid/treble
          // streaks; direct that energy into shapes instead of stacking glow.
          col=basslineInstrumentDeck(col,neon,mx,ms,eye,alongAA,grit.g,band,wave);
          // Metallic directional markings remain stable even at maximal
          // audio energy. Their surrounding radiance breathes with music.
          float laneInk=stripe(a-1.67,.039)+stripe(a-3.34,.039);
          float laneHalo=exp(-12.*abs(a-1.67))+exp(-12.*abs(a-3.34));
          vec3 marker=mix(vec3(.74,.78,.96),mix(neon,vec3(.76,.60,1.),.24),.32+.25*band);
          col+=marker*laneInk*paint*(.64+.16*energy*crest);
          col+=neon*laneHalo*paint*(.04+.14*low*crest);
          col+=vec3(.77,.60,1.)*(stripe(a-.050,.024)+stripe(a-.142,.024))*.64;
          col+=vec3(.68,.24,.92)*.07*exp(-abs(x)*2.8);
          col=mix(col,vec3(.094,.042,.18)+vec3(.067,.038,.11)*fleck+neon*.06*energy,curb*.84);
          col+=neon*(.64*stripe(a-4.70,.061)+.23*exp(-abs(a-4.70)*3.5))*(.85+.22*energy);
          col+=neon*(.33+.32*low*crest)*stripe(a-4.36,.055)*repeatStripe(s,9.,1.30,alongAA);
          col+=wire*(.24+.38*mid*trace)*stripe(a-4.10,.046)*repeatStripe(s,6.,.48,alongAA);
`:`          vec3 mineral=vec3(.068,.086,.129)+vec3(.071,.077,.102)*(grain.g+.33*fleck);
          col=mineral*(1.-.13*tire)*(1.-.19*seam)+vec3(.081,.109,.166)*wet;
          col+=vec3(.24,.27,.34)*light;
          col+=vec3(.76,.80,.85)*(stripe(a-1.67,.031)+stripe(a-3.34,.031))*paint*.76;
          col+=vec3(.82,.67,.83)*(stripe(a-.048,.025)+stripe(a-.14,.025))*.65;
          col=mix(col,vec3(.13,.15,.23)+.09*fleck,curb*.88);
          col+=neon*(.35*stripe(a-4.70,.052)+.10*exp(-abs(a-4.70)*3.3));
          col+=neon*(.20+.22*musicPulse)*stripe(a-4.35,.043)*repeatStripe(s,9.,1.15,alongAA);
          col+=vec3(.65,.75,.80)*stripe(a-4.04,.032)*repeatStripe(s,6.,.32,alongAA)*.52;
`}        }else if(passPaint==5.){
          // Physically separated locations, not three paint stripes on a
          // single platform. Each authored branch has its own road material.
          float center=x< -5.?-10.:x>5.?10.:0.;
          float lane=abs(x-center);
          float dash=repeatStripe(s,18.,2.8,alongAA);
          float seam=repeatStripe(s,8.,.065,alongAA);
          if(x< -5.){
            // Weathered basalt sett joints and brass route guides in the
            // Gothic valley; subtle masonry, not featureless grey road.
            float joint=repeatStripe(s,2.7,.045,alongAA);
            float across=repeatStripe(x+floor(s/2.7)*.34,.83,.035,.64*fwidth(x));
            col=vec3(.103,.082,.114)+vec3(.093,.074,.092)*(grain.g+.23*fleck);
            col*=1.-.19*max(joint,across);
            col+=vec3(.16,.12,.17)*wet+vec3(.32,.23,.22)*light;
            col+=vec3(.86,.61,.34)*stripe(lane-4.15,.048)*.43;
            col+=vec3(.73,.65,.56)*stripe(x-center,.045)*dash*.75;
          }else if(x>5.){
            // Obsidian mineral deck with faint crystalline tessellation,
            // cold inlays at the edges and paired specimen LEDs.
            float facets=repeatStripe(s,8.,.04,alongAA);
            col=vec3(.045,.054,.107)+vec3(.065,.067,.117)*(grain.g+.40*fleck);
            col*=1.-.22*seam;
            col+=vec3(.101,.104,.178)*wet+vec3(.25,.22,.35)*light;
            col+=vec3(.43,.64,.98)*stripe(lane-4.15,.072)*(.46+.25*wet);
            col+=vec3(.69,.77,.98)*stripe(x-center,.035)*dash*.54;
            col+=vec3(.60,.42,.90)*stripe(lane-3.68,.038)*facets*.66;
          }else{
            // The Neon valley uses polished midnight expressway asphalt,
            // white lane markers, alternating magenta/cyan border inlay.
            col=vec3(.070,.073,.131)+vec3(.074,.081,.128)*(grain.g+.36*fleck);
            col*=1.-.17*seam;
            col+=vec3(.13,.11,.21)*wet+vec3(.27,.20,.31)*light;
            col+=vec3(.78,.80,.89)*stripe(x-center,.038)*dash*.72;
            vec3 tint=x<center?vec3(.22,.90,.96):vec3(.97,.31,.72);
            col+=tint*(.48*stripe(lane-4.12,.061)+.09*exp(-abs(lane-4.12)*2.8));
            col+=tint*stripe(lane-3.65,.041)*repeatStripe(s,10.,.65,alongAA)*.49;
          }
          // Common plaza still has clear, consistent directional guidance.
          col+=neon*.20*stripe(lane-4.65,.07)*repeatStripe(s,14.,.44,alongAA);
          // High-contrast, stationary divider paint on the exact internal
          // strips, not the outer rails. No added geometry or texture tap.
          float physical=mod(eclipseStation+d*eclipseDirection,2400.);
          bool warning=${eclipseForkWarningSpans.map(([lo,hi])=>`(physical>=${lo}.&&physical<${hi}.)`).join('||')};
          if(warning&&(center==0.||(x-center)*center<0.)){
            float guide=stripe(lane-4.61,.14);
            float hatch=stripe(lane-4.20,.12)*repeatStripe(physical,8.,1.7,alongAA);
            col=mix(col,vec3(.99,.78,.26),max(guide,hatch)*.92);
          }
        }else if(passPaint==1.){
          // Analog expressway: two lanes per direction, dashed white ink
          // and separate cyan/rose shoulder strips. No extra texture taps.
          float contrast=.64+.32*wet+.16*grain.g;
          vec3 pink=vec3(.58,.14,.30)*exp(-abs(x+.72)*.66);
          vec3 blueInk=vec3(.16,.31,.52)*exp(-abs(x-3.)*.86);
          col=vec3(.119,.081,.171)+vec3(.095,.064,.107)*(grain.g+fleck*.50);
          col+=(pink*.32+blueInk*.47)*contrast+vec3(.17,.135,.18)*light;
          col=mix(col,vec3(.21,.132,.231)+.12*fleck,curb*.88);
          col+=neon*stripe(a-4.74,.083)*(.53+.26*wet);
          col+=neon*.31*exp(-abs(a-4.76)*2.65)*contrast;
          col+=vec3(.86,.79,.87)*stripe(a-2.19,.041)*repeatStripe(s,16.,2.2,alongAA)*.88;
          col+=vec3(.98,.65,.62)*stripe(a-.10,.036);
          col+=neon*curb*.22*repeatStripe(s,8.,1.4,alongAA);
          // Frosted ceramic margins and inlaid runway studs. These are
          // stripes on the existing road, not new meshes or tire surfaces.
          float joint=repeatStripe(s,6.,.055,alongAA);
          col-=curb*joint*vec3(.125,.076,.134);
          col+=vec3(.93,.65,.82)*stripe(a-4.39,.053)*repeatStripe(s,12.,.20,alongAA);
        }else if(passPaint==2.){
          // Worn mineral pavement, paired roadside reflectors and headlight
          // spill. Warm guidance never floods the cold foreground.
          col=vec3(.119,.156,.168)+vec3(.085,.090,.079)*(grain.g+fleck*.45);
          col*=1.-.15*tire;
          col+=vec3(.068,.102,.127)*(.32+.45*wet)+vec3(.29,.25,.16)*light;
          col+=vec3(.65,.57,.40)*stripe(a-4.16,.045)*.68;
          col+=vec3(.81,.71,.50)*stripe(x,.045)*repeatStripe(s,15.,1.72,alongAA)*.83;
          col=mix(col,vec3(.235,.235,.216)+.12*fleck,.79*curb);
          col+=vec3(.64,.42,.20)*stripe(a-4.79,.079)*repeatStripe(s,12.,.20,alongAA);
        }else if(passPaint==3.){
          col=blackSunAsphalt(x,s,grain.g,grit.r,fleck,wet,light,tire,curb,alongAA,neon);
        }else if(passPaint==4.){
          col=orbitalDeck(x,s,grain.g,grit.r,fleck,wet,light,tire,curb,alongAA,neon);
        }else{
          // Worn twin amber lines, rumble paint and passing pools of lantern light.
          float blue=exp(-abs(x+.7)*.8)*.16;
          float red=exp(-abs(x-3.65)*1.32)*.28;
          float shine=.48+.65*wet+.33*fleck;
          float lantern=pow(max(0.,cos(s*.392699)),6.);
          vec3 rock=vec3(.068,.056,.12)+vec3(.075,.086,.117)*(grain.g+fleck*.55);
          vec3 ice=vec3(.17,.34,.61)*(.23+blue+.15*wet);
          vec3 ember=vec3(.88,.16,.28)*red;
          col=rock+(ice+ember)*shine+vec3(.159,.175,.157)*light;
          col*=1.-.19*tire;
          col+=neon*exp(-abs(a-4.81)*1.21)*shine*(.36+.56*lantern);
          col+=vec3(.97,.37,.11)*stripe(a-.12,.045)*(.81+.19*grain.g);
          col+=vec3(.65,.77,.94)*stripe(a-4.26,.072);
          col=mix(col,vec3(.21,.17,.27)+.14*fleck,.67*curb);
          col+=curb*repeatStripe(s,4.,.64,alongAA)*neon*.47;
          col+=stripe(a-.30,.04)*repeatStripe(s,9.,.18,alongAA)*vec3(1.,.86,.52);
        }
        if(abs(d+lapPosition)<1.||abs(d+lapPosition-2400.)<1.)
          col=mix(vec3(.05),vec3(.99),mod(floor(2.*x)+floor(2.*s),2.));
      }else{
        // The pass paints its own asphalt. Do not shade the highway surface
        // (including its two Ultra detail taps) underneath that replacement.
        float glare=exp(-abs(scr.x-sun)*aspect*5.);
        vec2 reflected=vec2(scr.x+(grit.g-.5)*.12+(grain.g-.5)*.047,
          2.*horizon-scr.y+.084*fleck);
        vec3 reflection=fullMirror>.5?sky(reflected):horizonColor*(.56+.21*glare);
        col=vec3(.069,.065,.139)+vec3(.073,.071,.105)*grain.g;
        col+=vec3(.06,.046,.09)*(grooves*.27+fleck+grit.g);
        float gleam=.085+.33*wet+.285*max(.0,1.-(horizon-scr.y)*5.);
        col+=reflection*gleam*vec3(.93,.73,1.)*(.76+fleck*.55);
        col+=glare*vec3(.73,.18,.08)*(.12+wet*.28+fleck*.18);
        col=mix(col,col*vec3(.38,.82,1.15)+vec3(.0,.075,.16)*wet,deep);
        if(deep>0.)col+=deep*vec3(.08,.47,.69)*pow(1.-abs(grit.b+grain.b-1.),17.)*.46;
        if(magic>.001){
          // Moving caustic lace with violet shadows, a silver path to the moon
          // and a second interference pattern that opens up under boost.
          vec2 water=vec2(x*.065,s*.0375)+.043*(puddles.gb-.5);
          float ripple=texture2D(rough,water+vec2(.023,-.012)*dream).g;
          float crossWave=texture2D(rough,water.yx*1.5+vec2(.004,.019)*dream).b;
          float crest=abs(ripple+.83*crossWave-.92);
          float focus=exp(-crest*27.);
          float glint=exp(-abs(scr.x-sun+.031*fleck)*aspect*8.);
          vec3 moonlight=mix(vec3(.018,.032,.097),vec3(.014,.22,.25),wet);
          moonlight+=vec3(.024,.68,.61)*focus*(.36+.56*wet+.25*nitro);
          moonlight+=vec3(.38,.095,.64)*smoothstep(.19,.42,crest);
          moonlight+=vec3(.46,.79,.92)*glint*(.16+.56*wet+.4*fleck);
          moonlight+=neon*exp(-abs(a-6.82-7.6*wide)*1.48)*(.2+.26*wet);
          col=mix(col,moonlight,magic);
        }
        col+=neon*exp(-abs(a-8.06-7.6*wide)*1.12)*(.27+.67*wet+.35*fleck);
        // Resolve metallic flecks and the streaks cast by roadside windows.
        if(detail>.5){
          float fine=texture2D(rough,uv*vec2(.65,.9375)).r;
          float shimmer=smoothstep(.72,.93,fine+.096*grit.b);
          col+=vec3(.54,.42,.32)*shimmer*wet;
          float bands=texture2D(rough,vec2(.37*x+grain.g*.046,s*.00625)).g;
          float glass=pow(smoothstep(.41,.78,bands),2.)*wet;
          col+=neon*glass*(.17+.34*deep)*smoothstep(1.3,7.8,a);
          float tire=1.-smoothstep(.03,.16,abs(abs(mod(x,3.8)-1.9)-.89));
          col*=1.-tire*.13;
        }
        float dash=repeatStripe(s+5.,10.,1.89,alongAA);
        float marks=max(stripe(min(a,lane),.072)*dash,stripe(a-7.66-7.6*wide,.08));
        col=mix(col,vec3(.97,.82,.8)+.22*fleck+.16*neon,marks*(.84+.16*wet)*(1.-circuit));
        if(plaza>.5 && s<28.){
          // Numbered light bays are painted in stable road coordinates.
          float rear=1.-smoothstep(3.2,3.8,abs(s));
          float tile=abs(mod(x,3.8)-1.9);
          float outer=stripe(tile-1.54,.038)*rear;
          float bracket=(1.-smoothstep(1.48,1.58,tile))*stripe(abs(s)-3.21,.055)*smoothstep(.42,.51,tile);
          vec3 hue=mix(vec3(.99,.16,.52),vec3(.16,.91,.93),step(0.,x));
          vec3 deck=vec3(.069,.061,.14)+.065*fleck+grit.g*.08;
          float grid=max(stripe(mod(s,2.)-1.,.017),stripe(mod(x,1.9)-.95,.016));
          deck*=1.-.52*grid;
          deck+=hue*(.14+.26*wet+.08*fleck)*exp(-abs(tile-1.54)*2.1);
          deck+=vec3(.75,.31,.48)*(.3+.23*fleck)*exp(-abs(abs(s)-6.)*1.35);
          deck+=hue*(.64+.27*grain.r)*(bracket+outer);
          deck+=hue*stripe(abs(s)-10.,.082)*.65;
          float arrows=stripe(mod(s+tile*.65,3.)-1.5,.115);
          deck+=arrows*(.21+.53*max(0.,sin(s*.7-clock*2.7)))*hue*
            smoothstep(5.,6.,s)*(1.-smoothstep(.96,1.01,tile));
          col=mix(deck,col,smoothstep(12.,28.,abs(s)));
        }
        if(circuit>.5){
          float edge=smoothstep(7.11,7.16,a);
          vec3 curb=mix(vec3(.99,.06,.33),vec3(.98,.95,1.),stripe(mod(s,4.)-2.,1.));
          col=mix(col,curb*(.75+fleck*.12),edge*.95);
          col+=vec3(.9,.91,.85)*stripe(a-6.93,.074);
          col*=1.-.225*stripe(abs(a-4.4),.15);
          float flag=mod(floor(2.*x)+floor(2.*s),2.);
          if(abs(d+lapPosition)<1.||abs(d+lapPosition-1680.)<1.)col=mix(vec3(.05),vec3(.99),flag);
        }
      }
      col+=neon*stripe(a-7.99-7.6*wide,.052)*.95;
      if(finishIn>-200. && abs(d-finishIn)<1.6){
        float checker=mod(floor(1.5*x)+floor((d-finishIn)*1.5),2.);
        col=mix(vec3(.069,.026,.153),vec3(1.),checker);
        col+=vec3(.03,1.,.75)*step(1.33,abs(d-finishIn));
      }
      if(flow>0.)col+=neon*flow*exp(-abs(lane-1.10)*5.)*max(beat,0.)*.29;
      // Wet tarmac catches the two tail lamps and the underbody.
      if(storm.y>.001){
        float spark=pow(max(0.,grain.b-.16),3.);
        vec3 reflections=neon*exp(-abs(a-4.32-7.6*wide)*.53);
        col=mix(col,col*.76+reflections*(.16+.2*wet)+vec3(.19,.47,.74)*spark,storm.y);
      }
${pc?`      if(pcSurfaceDetail>.5)col=pcShadeAsphalt(col,pcUv,dpX,dpY,duX,duY,eye,wet);
      col*=pcShadow(local);
`:''}      col+=rearLight(local.xz,fleck,wet,tail.z,lift);
      // The rear camera sees the pair of lights spilling onto wet asphalt.
      if(direction<0. && d>1.8 && d<8.){
        float offset=abs(x-tail.x-sin(tail.y)*d+.09*fleck)-.61;
        float beam=exp(-offset*offset*11.-(d-1.8)*.72-lift);
        col+=vec3(.77,.94,1.)*beam*(.27+.54*wet+.25*fleck);
      }
    }
    gl_FragColor=sRGBTransferEOTF(vec4(mix(col,horizonColor,fog),1.));
${pc?`    if(headlightSurfaceNear(local)){
      vec3 N=normalize(cross(dpX,dpY)),V=normalize(cameraPosition-local);
      N*=abs(N.y)>.2?(N.y<0.?-1.:1.):(dot(N,V)<0.?-1.:1.);
      gl_FragColor.rgb+=headlightSurface(sRGBTransferEOTF(vec4(col,1.)).rgb,local,N,V,mix(.76,.27,headWet))*(1.-fog);
    }
`:''}
  }
`}
const roadShader=makeRoadShader(false),basslineRoadShader=makeRoadShader(true)
let pcRoadShader,pcBasslineRoadShader

// The road, architecture and sky borrow these exact uniform objects. A
// frame cannot leave a last-loud value behind on a paused or different ride.
const musicUnit=value=>Number.isFinite(value)?Math.min(1,Math.max(0,value)):0
export function applyMusicScene(u,spectrum,enabled,dt=0){
  const active=enabled===true&&spectrum?.active===true&&spectrum.bands?.length===16
  if(active){
    const bins=u.musicBands.value
    // Accents are measured short-lived spectral changes, separate from the
    // level. A dense chorus can stay near the top of a level meter while
    // still having very clear attacks in different frequency ranges.
    const accents=spectrum.accents?.length===16?spectrum.accents:null
    let low=0,mid=0,high=0,lowAccent=0,midAccent=0,highAccent=0
    for(let i=0;i<16;i++){
      const n=bins[i]=musicUnit(spectrum.bands[i])
      const attack=accents?musicUnit(accents[i]):0
      if(i<4){low+=n;lowAccent=Math.max(lowAccent,attack)}
      else if(i<10){mid+=n;midAccent=Math.max(midAccent,attack)}
      else{high+=n;highAccent=Math.max(highAccent,attack)}
    }
    u.musicBass.value=musicUnit(spectrum.bass)
    u.musicPulse.value=musicUnit(spectrum.pulse)
    u.musicLevel.value=musicUnit(spectrum.level)
    u.musicActive.value=1
    low=Math.max(u.musicBass.value,low*.25);mid/=6;high/=6
    u.musicEnergy?.value.set(low,mid,high)
    u.musicAccent?.value.set(lowAccent,midAccent,highAccent)
    // Render delta is not a metronome: actual frequency energy determines
    // movement. An idle frequency cannot move its own motif, and a suspended
    // device never catches up with a sudden jump.
    const elapsed=Number.isFinite(dt)&&dt>0&&dt<=.25?dt:0
    const phase=u.musicPhase?.value
    if(phase&&elapsed){
      phase.x=(phase.x+elapsed*(.25*low+.10*u.musicPulse.value))%1
      phase.y=(phase.y+elapsed*.42*mid)%1
      phase.z=(phase.z+elapsed*.84*high)%1
    }
  }else if(u.musicActive.value){
    u.musicBands.value.fill(0)
    u.musicBass.value=u.musicPulse.value=u.musicLevel.value=u.musicActive.value=0
    u.musicEnergy?.value.set(0,0,0)
    u.musicAccent?.value.set(0,0,0)
    u.musicPhase?.value.set(0,0,0)
  }
  return active
}

export function surface(scene,wasm,grain=asphalt()){
  const u={}
  for(const [name,value] of Object.entries({
    abyss:0,tideTime:0,tideMap:null,
    passRoad:0,passPaint:0,eclipseStation:0,eclipseDirection:1,musicPulse:0,musicBass:0,musicLevel:0,musicActive:0,musicBands:new Float32Array(16),musicEnergy:new T.Vector3(),musicPhase:new T.Vector3(),musicAccent:new T.Vector3(),musicRoadStation:0,musicRoadDirection:1,plaza:0,wide:0,magic:0,dream:0,finishIn:-200,circuit:0,lapPosition:0,lift:0,detail:0,rough:grain,horizonColor:new T.Vector3(),submerged:0,nitro:0,run:0,resolution:new T.Vector2(),aspect:1,clock:0,horizon:.5,sun:.5,
    fullMirror:1,shadowRange:116,lampOrigin:new T.Vector4(),lampSpread:new T.Vector3(),
    scale:1,distanceM:0,flow:0,tail:new T.Vector3(),dusk:0,direction:1
  }))u[name]={value}
  const n=wasm.columns(), rows=wasm.rows()
  const data=new Float32Array(wasm.memory.buffer,wasm.update(0,0),n*rows*5)
  // Stretch the flat span only. Keep both rail profiles and metre UVs intact.
  const wide=data.slice()
  function eightLanes(s){
    const base=arcadeHeight(s)
    for(let row=0;row<rows;row++){
      const d=(2*row-32)*u.direction.value
      const h=arcadeHeight(s+d)-base
      for(let i=0,k=row*n*5;i<n;i++,k+=5){
        const off=i<n/2?-7.6:7.6
        wide[k]=data[k]+off
        wide[k+1]=h+data[k+4]
        wide[k+2]=-d
        wide[k+3]=data[k+3]+off
      }
    }
  }
  const track=driftRibbon(data,n,rows)
  let mountain=null,active=track,mountainMesh=null,mountainPositions=null,mountainDivided=false
  const strip=new T.InterleavedBuffer(data,5).setUsage(T.DynamicDrawUsage)
  const ribbon=new T.BufferGeometry()
  const longitudinal=Float32Array.from({length:rows*n},(_,i)=>Math.floor(i/n)*2-32)
  ribbon.setAttribute('station',new T.BufferAttribute(longitudinal,1))
  ribbon.setAttribute('position',new T.InterleavedBufferAttribute(strip,3,0))
  ribbon.setAttribute('uv',new T.InterleavedBufferAttribute(strip,2,3))
  const indices=[]
  for(let i=0;i<rows-1;i++){
    for(let j=0;j<n-1;j++){
      const k=i*n+j
      indices.push(k,k+1,k+n,k+n,k+1,k+n+1)
    }
  }
  ribbon.setIndex(indices)
  const road=new T.Mesh(ribbon,new T.ShaderMaterial({
    uniforms:u,side:T.DoubleSide,
    vertexShader:`
      attribute float station;
      uniform float direction;
      varying float along;
      varying vec2 crossSection;
      varying vec3 local;
      void main(){
        along=station*direction;
        crossSection=uv;
        local=position;
        gl_Position=projectionMatrix * modelViewMatrix * vec4(position,1.);
      }
    `,fragmentShader:roadShader
  }))
  road.frustumCulled=false
  scene.add(road)

  function at(d,x,out){
    if(u.circuit.value)return active.at(d,x,out)
    const row=(d*u.direction.value+32)*.5
    const a=Math.max(0,Math.min(rows-2,Math.floor(row)))
    const i=5*(a*n+n/2), j=i+n*5, t=row-a
    const q=strip.array
    return out.set(x-q[i+3]+q[i]+(q[j]-q[i])*t,q[i+1]+(q[j+1]-q[i+1])*t,-d)
  }
  at.history=(d,x,out,anchor)=>u.circuit.value&&active===mountain?mountain.atHistory(d,x,out,anchor):at(d,x,out)
  at.yaw=d=>u.circuit.value?active.yaw(d):0
  let lastStation=NaN,lastSeed,lastRear,lastDrift,lastArcade,validRows=0,musicRoad=false
  let pc=false
  function selectRoadShader(){
    road.material.fragmentShader=pc
      ?(musicRoad?(pcBasslineRoadShader??=makeRoadShader(true,true)):(pcRoadShader??=makeRoadShader(false,true)))
      :(musicRoad?basslineRoadShader:roadShader)
    road.material.needsUpdate=true
  }
  // The world disposes its grain when suspending GPU resources. Keep its
  // companion in the same lifecycle; Three uploads both on the next draw.
  const parkPcAsphalt=()=>u.pcAsphalt?.value.dispose()
  function setPcEffects(enabled){
    const next=enabled===true
    if(next===pc)return
    if(next){
      u.pcAsphalt={value:asphaltRelief(grain)}
      headlightSurfaceUniforms(u)
      for(const key of ['pcSurfaceDetail','pcNormalMap','pcRoughnessMap','pcMaterialAO','pcParallaxFx'])u[key]??={value:1}
      // Independent surface fixtures have no shadow owner; keep the
      // PC receiver inactive without allocating a render target.
      if(!u.pcShadowReady)Object.assign(u,{pcShadowReady:{value:0},pcShadowNear:{value:null},pcShadowFar:{value:null},
        pcShadowNearView:{value:new T.Matrix4()},pcShadowFarView:{value:new T.Matrix4()}})
      grain.addEventListener('dispose',parkPcAsphalt)
    }else{
      grain.removeEventListener('dispose',parkPcAsphalt)
      parkPcAsphalt();delete u.pcAsphalt
    }
    pc=next
    selectRoadShader()
  }
  strip.onUpload(()=>{
    // Three 0.187 initializes a new GL buffer with the entire array and
    // leaves ranges intact; a partial re-upload consumes/clears its range.
    if(strip.updateRanges.length){validRows=rows;strip.clearUpdateRanges()}
  })
  // A pose change invalidates every row. At an unchanged station a wider
  // view may need just the previously unprepared suffix. Merge a still-
  // pending upload rather than losing it before Three consumes the range.
  function finishMountain(eye=null){
    if(!mountain||active!==mountain)return
    const limit=eye?mountain.visibleRows(eye,u.valleyRange?.value??Infinity):rows
    mountainMesh.setDrawRange(0,eye?(limit-1)*(mountain.rowIndexCount??(n-1)*6):Infinity)
    const first=mountain.write(limit)
    if(first<0)return
    const pitch=(mountain.columns??n)*3
    const start=Math.min(first*pitch,mountainPositions.updateRanges[0]?.start??Infinity)
    mountainPositions.clearUpdateRanges()
    mountainPositions.addUpdateRange(start,limit*pitch-start)
    mountainPositions.needsUpdate=true
  }
  return {u,at,finishMountain,setPcEffects,update(s,seed,drift=false,arcade=false,rear=false,course=null,deferMountain=false){
    u.direction.value=rear?-1:1
    u.wide.value=Number(arcade)
    u.circuit.value=Number(drift)
    u.passRoad.value=course?1:0
    const pass=course?.index,newMusicRoad=pass===16
    if(newMusicRoad!==musicRoad){
      musicRoad=newMusicRoad
      selectRoadShader()
    }
    u.passPaint.value=pass>=11&&pass<=16?pass-10:0
    if(pass===15){
      u.eclipseStation.value=((course.station(s)%2400)+2400)%2400
      u.eclipseDirection.value=course.direction
    }
    if(musicRoad){
      u.musicRoadStation.value=((course.station(s)%960)+960)%960
      u.musicRoadDirection.value=course.direction
    }
    u.lapPosition.value=s%(course?.length??1680)
    if(drift&&course){
      const divided=pass===15
      if(!mountain||mountainDivided!==divided){
        mountainMesh?.dispose()
        mountainDivided=divided
        // Downhill cross-section coordinates never move. Keep them on a
        // static attribute and stream only XYZ through the rolling ribbon.
        mountain=mountainRibbon(data,n,rows,true,divided)
        mountainMesh=new T.BufferGeometry()
        mountainPositions=new T.BufferAttribute(mountain.vertices,3).setUsage(T.DynamicDrawUsage)
        mountainPositions.onUpload(()=>mountainPositions.clearUpdateRanges())
        mountainMesh.setIndex(divided?new T.BufferAttribute(mountain.indices,1):ribbon.index)
        mountainMesh.setAttribute('station',divided?new T.BufferAttribute(Float32Array.from({length:rows*mountain.columns},(_,i)=>Math.floor(i/mountain.columns)*2-32),1):ribbon.attributes.station)
        mountainMesh.setAttribute('position',mountainPositions)
        mountainMesh.setAttribute('uv',new T.BufferAttribute(mountain.uv,2))
      }
      active=mountain
      mountain.select(s,course,rear)
      if(!deferMountain)finishMountain()
      if(road.geometry!==mountainMesh)road.geometry=mountainMesh
    }else if(road.geometry!==ribbon||!Object.is(s,lastStation)||seed!==lastSeed||
      rear!==lastRear||drift!==lastDrift||arcade!==lastArcade){
      // A parked car can still redraw for animated lights, weather and
      // camera motion. Those uniforms need no new geometry or GPU upload.
      lastStation=s;lastSeed=seed;lastRear=rear;lastDrift=drift;lastArcade=arcade
      active=track
      if(drift)active.update(s,course,rear)
      else wasm.update(s,seed,Number(rear))
      if(arcade)eightLanes(s)
      if(road.geometry!==ribbon)road.geometry=ribbon
      strip.array=drift?active.vertices:arcade?wide:data
      validRows=0
    }
    if(road.geometry===ribbon){
      // Every vertex in a row shares its station. Beyond roadRange the
      // fragment shader always discards; retain a whole extra row even
      // when the fade ends exactly on a two-metre boundary. Do not apply
      // this linear bound to the folded valley: distant hairpins can be near.
      const limit=u.roadRange?.value??Infinity
      const bands=Math.min(rows-1,Math.floor((limit+32)/2)+1)
      ribbon.setDrawRange(0,bands*(n-1)*6)
      const needed=bands+1
      if(needed>validRows){
        // Driving refreshed the CPU ribbon above, resetting validRows.
        // Widening the range while parked only needs its previously unsent
        // suffix, but an undrawn update may still be pending in Three.
        const pitch=n*strip.stride
        const start=validRows?(strip.updateRanges[0]?.start??validRows*pitch):0
        strip.clearUpdateRanges()
        strip.addUpdateRange(start,needed*pitch-start)
        strip.needsUpdate=true
        validRows=needed
      }
    }
    // 960 is a common multiple of the longitudinal texture and stripe periods.
    u.distanceM.value=s%960
    u.run.value=s%4096
  }}
}
