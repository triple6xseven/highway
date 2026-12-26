import {shareCityBake} from './immutable-bake.js'
import {trailVertex} from './trails.js'
import * as T from 'three'
import {ocean} from './ocean.js'
import {coverageGLSL} from '../visibility.js'
import {biomes,influence} from './biomes.js'
import {cityPockets,pocketShader} from './pockets.js'
import {surfaceTileSteps} from './surface-tiles.js'
import {size,block,half,district,cell,tiles,heights,bends} from './atlas.js'
import {reflection} from '../illumination.js'
import {installPcCitySurface,pcCityAsphaltGLSL} from './pc-surface.js'
import {pcShadowGLSL} from '../pc-shadows.js'
import {localLightGLSL,localLightUniforms} from '../pc-local-light.js'
import {headlightSurfaceGLSL,headlightSurfaceUniforms} from '../pc-headlight-surface.js'
import {glasslineBypass,glasslineBlockedCrossings} from './glassline-roads.js'
import {basilicaGalleryBypass} from './basilica-roads.js'

const terrain=`
  uniform sampler2D heightField,bendField;
  const float extent=${size}.;
  vec2 fieldUV(vec2 p){
    return (p+${half}.+${cell*.5})/extent;
  }
`
export const environment=coverageGLSL+ocean+`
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
`
const vertex=terrain+trailVertex+`
  attribute vec2 tileOrigin;
  varying vec3 v;
  varying float laneShift;
  flat varying int hasDistrictFinish;
  varying vec4 localInk;
  varying vec2 trailMark;
  uniform sampler2D gardens;
  void main(){
    // Tile bounds, not interpolated vertex classifications. A settled tile is
    // block/2 wide at every LOD; allow a metre beyond its half width for the
    // wrapped translation. An entire primitive takes the same material path.
    const float pad=${block/4+1}.;
    vec2 center=tileOrigin;
    vec2 central=mod(center+${half}.,extent)-${half}.;
    // These three footprints (including pad) end before the map seam.
    vec2 court=central-${district}.;
    float temple=central.x+${district}.;
    hasDistrictFinish=int((abs(central.x)<73.+pad&&abs(central.y)<73.+pad)
      ||(abs(court.x)<218.+pad&&abs(court.y)<249.+pad)
      ||(abs(temple)<19.43+pad&&abs(central.y)<247.+pad));
    vec4 p=vec4(position,1.);
    p.xz+=tileOrigin;
    vec2 uv=fieldUV(p.xz);
    p.y=texture2D(heightField,uv).r;
    v=p.xyz;
    trailMark=dirtRoute(p.xz);
    localInk=texture2D(gardens,p.xz/extent+.5);
    laneShift=texture2D(bendField,vec2(uv.y,.5)).r;
    gl_Position=projectionMatrix*viewMatrix*p;
  }
`
// The pavement and signs use one signed through route. Keep some lane
// guidance at the two northern frontage mouths, not leading into the wall.
const glMetres=value=>value.toFixed(2)
const {westX,eastX,blockedZ,bypassZ}=glasslineBypass
const laneCuts=[
  {z:blockedZ,fromX:westX+10,toX:eastX-10},
  ...glasslineBlockedCrossings.filter(crossing=>crossing.z!==blockedZ)
    .map(({z,fromX,toX})=>({z,fromX:fromX-54,toX:toX+54}))
]
const glasslinePaint=`
  float glasslineLaneGuide(vec2 p){
    if(p.y<${glMetres(Math.min(...laneCuts.map(c=>c.z))-11)}||
      p.y>${glMetres(Math.max(...laneCuts.map(c=>c.z))+11)})return 1.;
    ${laneCuts.map(({z,fromX,toX})=>`
      if(abs(p.y-(${glMetres(z)}))<11.)
        return max(1.-smoothstep(${glMetres(fromX)},${glMetres(fromX+8)},p.x),
          smoothstep(${glMetres(toX-8)},${glMetres(toX)},p.x));`).join('')}
    return 1.;
  }
  float glasslineBypassArrow(vec2 p,float alongAA,float lateralAA,float dist){
    float lane=p.y-${glMetres(bypassZ)};
    float side=abs(lane)-7.12;
    if(abs(side)>.98+lateralAA||dist>100.)return 0.;
    float along=p.x-(p.x<${glMetres((westX+eastX)*.5)}?${glMetres(westX+36)}:${glMetres(eastX-36)});
    if(abs(along)>2.24+alongAA)return 0.;
    along*=sign(lane);
    float shaft=edgeInk(along+.59,1.53,alongAA)*edgeInk(side,.156,lateralAA);
    float width=.81*clamp((2.08-along)/1.52,0.,1.);
    float head=edgeInk(along-1.32,.76,alongAA)*edgeInk(side,width,lateralAA);
    return max(shaft,head)*(1.-smoothstep(65.,100.,dist));
  }
`
function groundShader(pc=false){return pocketShader+environment+reflection+glasslinePaint+(pc?pcCityAsphaltGLSL+pcShadowGLSL+localLightGLSL+headlightSurfaceGLSL+'\nuniform float pcSurfaceDetail;\n':'')+`
  uniform vec4 sonar;
  uniform float choirChord;
  varying vec3 v;
  varying float laneShift;
  flat varying int hasDistrictFinish;
  varying vec4 localInk;
  varying vec2 trailMark;
  uniform vec3 groundTint;
  uniform sampler2D cityInk;
  uniform vec3 carEye;
  uniform float lift,courtPulse,shadowRange,playerShadow;
  void main(){
    const float span=${size}.,edge=${half}.,area=${district}.,pitch=${block}.;
    vec2 coord=v.xz,p=coord;
${pc?`    vec2 reliefUV=coord*.125,duX=dFdx(reliefUV),duY=dFdy(reliefUV);
    vec3 dpX=dFdx(v),dpY=dFdy(v);
`:''}    float dist=length(v-cameraPosition);
    #ifndef INSIDE_ROAD
      if(dissolve(dist,.79*reach,reach))discard;
    #endif
    float phase=mod(p.x+edge+area,span)-edge;
    vec2 lane=abs(mod(p+pitch*.5,pitch)-pitch*.5);
    if(abs(phase)<pitch*1.5){
      lane.x=min(abs(phase-laneShift),abs(abs(phase)-pitch));
      if(abs(phase-laneShift)<abs(abs(phase)-pitch))p.x-=laneShift;
    }
    float a=min(lane.x,lane.y);
    float s=lane.x<lane.y?p.y:p.x;
    vec2 local=mod(coord+edge,span)-edge;
    vec2 greek=vec2(phase,local.y),cathedral=vec2(0.);
    float focus=0.,radius=0.,plaza=0.,orbit=0.,track=0.,path=0.,court=0.,yard=0.;
    if(hasDistrictFinish!=0){
      cathedral=mod(coord-area+edge,span)-edge;
      focus=length(local);
      radius=length(cathedral);
      plaza=1.-smoothstep(72.,73.,focus);
      orbit=1.-smoothstep(135.,136.,radius);
      track=1.-smoothstep(19.,19.43,abs(greek.x));
      track*=1.-smoothstep(197.,247.,abs(greek.y));
      yard=max(max(plaza,orbit),track);
      path=abs(cathedral.x);
      court=(1.-smoothstep(153.,218.,path))*(1.-smoothstep(213.,249.,abs(cathedral.y)));
    }
    float road=1.-smoothstep(10.47,10.64,a);
    #ifdef DESKTOP_CITY_SURFACE
      vec2 stoneFootprint=.001+.56*fwidth(v.xz);
    #endif
    vec3 n=texture2D(rough,coord/30.).rgb;
    float wet=texture2D(rough,coord/vec2(80.,160.)+vec2(.003*clock,0.)).g;
    float fleck=n.r-.47;
    float grain=max(0.,1.-abs(n.g-.48)*2.);
    float glow=grain*grain*grain;
    vec4 lighting=texture2D(cityInk,coord/span+.5);
    vec3 ink=lighting.rgb;
    // The court replaces the full street finish. Only its blend band
    // needs both materials. Road interiors skip the sidewalk pattern.
    float glancing=1.-clamp((cameraPosition.y-v.y)/max(dist,.001),0.,1.);
    float shine=glancing*glancing*glancing;
    vec2 farUV=coord/vec2(30.,240.);
    float pools=fullMirror>.5?texture2D(rough,farUV+vec2(.035*n.g,0.)).g:.23+.24*n.b;
    vec3 color=vec3(0.);
    if(court<1.){
      float seal=max(yard,road);
      vec3 stone=vec3(0.);
      if(seal<1.){
        stone=groundTint*(.27+.29*n.g+.21*wet+.21*fleck);
        stone+=accent*.083*stripe(p.x+p.y,4.,.025);
        float grid=max(stripe(p.x,4.,.031),stripe(p.y,4.,.031));
        stone*=1.-.48*grid;
        float coast=(1.-smoothstep(143.,233.,abs(local.x)))*(1.-smoothstep(143.,233.,abs(abs(local.y)-area)));
        float woods=(1.-smoothstep(151.,236.,abs(local.x+area)))*(1.-smoothstep(147.,230.,abs(abs(local.y)-area)));
        if(coast>.01){
          float tide=sin(.59*local.y+.3*clock+13.*wet);
          float gleam=smoothstep(.57,.98,tide)*smoothstep(.41,.7,n.b);
          vec3 pools=mix(zenith*.34,haze*.82,.19+.64*wet+.11*tide)+.31*gleam*accent;
          stone=mix(stone,pools,coast*smoothstep(12.,16.,a));
        }
        if(woods>.01){
          vec3 soil=mix(vec3(.066,.043,.15),accent*.35,n.b*n.b);
          soil+=.18*groundTint*glow+.21*accent*smoothstep(.66,.83,n.g);
          stone=mix(stone,soil,woods*smoothstep(10.9,13.,a));
        }
        float curb=1.-smoothstep(11.,13.,a);
        stone=mix(stone,haze*.52+.21*fleck,curb*.7);
        if(a>10.42&&a<22.&&dist<110.){
          // Alternating offset paving stones, bevels and slotted storm drains.
          float path=(1.-max(coast,woods))*(1.-smoothstep(15.,22.,a))*(1.-smoothstep(55.,110.,dist));
          float row=floor((a-10.87)*1.5);
          float u=s+row*.742;
          float seam=max(stripe(a-10.87,.66667,.014),stripe(u,1.484,.012));
          float rim=max(stripe(a-10.89,.66667,.016),stripe(u+.018,1.484,.011));
          vec3 slab=groundTint*(.57+.24*fleck)+.16*haze+.041*glow;
          slab*=.95+.054*sin(row*132.+floor(u/1.484)*13.);
          slab+=.13*rim;
          slab*=1.-.74*seam;
          float gutter=line(a-11.02,.16)*stripe(s-4.,12.,.67);
          slab=mix(slab,vec3(.039,.042,.082)+.24*stripe(s,.091,.014),gutter);
          slab+=line(a-11.55,.064)*stripe(s,3.,.5)*vec3(.85,.51,.19);
          stone=mix(stone,slab,path);
        }
      }
      vec3 neon=mix(vec3(.98,.093,.48),vec3(.078,.93,1.),step(pitch*.5,mod(lane.x<lane.y?p.x:p.y,pitch)));
      // Blend floor and edge lighting at terrain vertices. Use the existing
      // roughness samples for ground variation rather than a new fragment read.
      float living=dot(localInk,vec4(1.));
      if(living>.005){
        vec3 localHue=localInk.x*vec3(.89,.55,.31)+localInk.y*vec3(.39,.92,.99)
          +localInk.z*vec3(1.,.34,.1)+localInk.w*vec3(.88,.52,.92);
        neon=neon*(1.-living*.69)+localHue*.69;
        vec3 bed=vec3(.086,.25,.23)*localInk.x+vec3(.23,.18,.38)*localInk.y+vec3(.21,.081,.12)*localInk.z+vec3(.077,.25,.36)*localInk.w;
        vec3 landscape=bed*(.48+.85*wet)+localHue*(.17*glow+.26*smoothstep(.71,.91,n.b));
        float side=smoothstep(11.,20.,a);
        stone=stone*(1.-side*living*.92)+landscape*side;
      }
      vec3 pocketInk=pocketGround(local);
      float pocketCover=dot(pocketInk,vec3(1.));
      if(pocketCover>0.){
        // Refinish the existing verge strips; leave white/yellow guidance alone.
        // On each side the second tone stays distinct without more emitters.
        float side=step(pitch*.5,mod(lane.x<lane.y?p.x:p.y,pitch));
        vec3 rim=pocketInk.x*mix(vec3(.31,.66,.54),vec3(.19,.49,.59),side)
          +pocketInk.y*mix(vec3(.81,.31,.16),vec3(.76,.48,.21),side)
          +pocketInk.z*mix(vec3(.58,.47,.77),vec3(.31,.45,.75),side);
        neon=neon*(1.-.77*pocketCover)+.77*rim;
      }
      if(pocketCover>0.&&a>12.){
        // Slate bedding, leaf litter and chalk crust share the resident surface reads.
        // Fade microcontrast before it becomes crawl at the far/mobile LOD.
        vec3 soil=${cityPockets.map((b,i)=>`pocketInk[${i}]*vec3(${b.soil.join(',')})`).join('+')};
        vec3 mineral=soil*(.56+.54*n.r+.29*n.b)+.15*ink*pocketCover;
        float nearby=1.-smoothstep(27.,93.,dist);
        vec3 weathering=vec3(
          smoothstep(.34,.66,.54*n.r+.46*n.b)-.5,
          smoothstep(.42,.71,.67*n.b+.33*n.r)-.44,
          smoothstep(.45,.70,.70*n.g+.30*n.r)-.38);
        mineral*=1.+nearby*.43*dot(pocketInk,weathering);
        float falloff=smoothstep(12.,21.,a);
        stone=stone*(1.-.91*min(1.,pocketCover)*falloff)+mineral*.91*falloff;
      }
      float suburb=(1.-yard)*smoothstep(10.3,12.7,max(lane.x,lane.y));
      vec3 asphalt=vec3(0.);
      if(seal>0.){
        float lamp=exp(-abs(a-10.38)*.7);
        asphalt=mix(vec3(.096,.071,.172),vec3(.025,.092,.146),submerged);
        asphalt+=.16*fleck+.13*wet+.04*n.g;
        asphalt+=haze*shine*(.14+.49*pools+.13*wet);
        asphalt+=neon*lamp*(.4+.49*n.g);
        asphalt+=mix(haze,accent,pools)*.11*glow;
        if(storm.y>.001&&fullMirror>.5){
          float smear=pow(max(0.,pools+.25*wet),3.);
          vec3 mirror=mix(neon,accent,.19)*(.32*exp(-abs(a-7.24))+.17*smear);
          asphalt=mix(asphalt,asphalt*.72+mirror+vec3(.14,.28,.46)*smear*shine,storm.y);
        }
        float tracks=exp(-abs(abs(a-4.9)-.92)*1.6);
        asphalt*=1.-tracks*.13;
        if(pocketCover>0.){
          // Broad aggregate at the verge and rubbed wheel tracks, no fine stripes.
          float apron=smoothstep(7.5,10.45,a)*(.36+.64*n.b);
          float surface=pocketCover*(1.-smoothstep(25.,83.,dist));
          vec3 dust=pocketInk.x*vec3(.11,.15,.15)+pocketInk.y*vec3(.20,.126,.063)
            +pocketInk.z*vec3(.19,.186,.21);
          asphalt=asphalt*(1.-surface*.12*tracks)+dust*(.17*apron*surface);
        }
${pc?`        // Only ordinary asphalt. The authored courts/parks and their
        // ceremonial finishes are not asphalt, even where they replace roads.
        float relief=road*(1.-yard);
        if(pcSurfaceDetail>.5&&relief>.001)
          asphalt=mix(asphalt,cityAsphalt(asphalt,reliefUV,dpX,dpY,duX,duY,v,dist,clamp(.35*wet+.65*storm.y,0.,1.)),relief);
`:''}        // A sequence of repaired joints and a recessed gutter break up the
        // regular asphalt tiles. Use signed metres so it stays stable at speed.
        float repair=stripe(s+8.,29.,1.4)*stripe(a+.21,2.61,.51);
        float seams=line(abs(a-9.78),.092);
        asphalt*=1.-suburb*(.13*repair+.32*seams);
        asphalt+=suburb*stripe(s-1.4,6.6,.38)*line(a-9.95,.13)*vec3(.39,.28,.23);
      }
      stone*=1.-suburb*.22*line(a-10.7,.76);
      color=mix(stone,asphalt,seal);
      #ifdef DESKTOP_CITY_SURFACE
        // Frame the temple avenue with wide dressed stone, not finer noise.
        // Leave the road inlays, junctions and tyre contact geometry unchanged.
        float side=abs(greek.x);
        if(detail>.5&&side>18.1&&side<31.&&abs(greek.y)<237.&&lane.y>10.55&&dist<94.){
          float walk=smoothstep(18.14,18.86,side)*(1.-smoothstep(28.,30.6,side));
          walk*=smoothstep(10.6,13.2,lane.y)*(1.-smoothstep(197.,235.,abs(greek.y)));
          float soft=1.-smoothstep(51.,93.,dist);
          float panel=floor((side-19.65)/2.3);
          float offset=mod(panel,2.)*1.95;
          float joints=max(dashInk(side-19.65,2.3,.047,stoneFootprint.x),
            dashInk(greek.y+offset,3.9,.05,stoneFootprint.y));
          float edge=1.-smoothstep(.10,.49,abs(side-19.27));
          float trench=1.-smoothstep(.08,.38,abs(side-18.65));
          float key=step(0.,greek.x);
          vec3 tile=(.8*groundTint+vec3(.135,.091,.080))*(.84+.12*n.g+.12*n.r);
          tile*=1.-soft*joints*(.27-.13*storm.y)-.36*trench;
          tile+=mix(vec3(.44,.25,.13),haze,.24)*edge*(.19+.055*key);
          tile=mix(tile,tile*.78+haze*shine*.24*(.55+pools),storm.y);
          // Keep the existing baked shadow between this finish and emission.
          color=mix(color,tile,walk*soft);
        }
      #endif
      color*=1.-.56*ink.r;
      color+=(vec3(1.,.017,.38)*ink.g+vec3(.024,.63,.94)*ink.b)*(.18+.43*pools+.15*fleck);
      float inter=smoothstep(10.,11.,max(lane.x,lane.y));
      float markings=inter*(1.-yard);
      if(trailMark.y>.82&&a>10.){
        // Use the surface atlas for gravel grains and two worn wheel ruts.
        float q=abs(trailMark.x+n.r*.17-.085);
        float verge=1.-smoothstep(8.,13.4,q+1.6*n.b);
        vec3 rock=trailMark.y<1.5?vec3(.29,.103,.112):
          trailMark.y<2.5?vec3(.227,.118,.292):vec3(.4,.226,.199);
        float grooves=smoothstep(.35,1.3,abs(q-2.1));
        vec3 path=rock*(.43+.75*n.r+.36*n.g+.25*grooves);
        path+=rock*max(0.,n.b-.61)*1.85+vec3(.36,.195,.24)*(1.-smoothstep(.055,.21+.002*dist,abs(q-7.))) * (1.-smoothstep(42.,86.,dist));
        // Close trail finishes share the existing atlas, mesh and pass.
        // Leave the far response and paved crossings on their old path.
        if(dist<99. && q<13.4 && a>12.){
          float closeGrain=(1.-smoothstep(38.,99.,dist))*smoothstep(12.,17.,a);
          if(trailMark.y<1.5){
            // Cinder: charcoal ash with warm, angular grains between the tracks.
            float shale=smoothstep(.57,.84,n.b)*smoothstep(.36,.66,n.g);
            vec3 cinder=mix(vec3(.105,.078,.092),vec3(.30,.135,.088),n.r);
            cinder+=vec3(.29,.10,.045)*shale*(.64+.36*grooves);
            path=mix(path,cinder,.72*closeGrain);
          }else if(trailMark.y<2.5){
            // Orchid: damp violet gravel and shallow pale wash in the ruts.
            float runoff=(1.-grooves)*smoothstep(.40,.79,wet);
            vec3 washed=mix(vec3(.173,.118,.218),vec3(.28,.225,.32),n.g);
            washed+=vec3(.077,.16,.17)*runoff+vec3(.123,.078,.20)*smoothstep(.64,.89,n.r);
            path=mix(path,washed,.68*closeGrain);
          }else{
            // Siren: continuous wind ripples soften where tyres compress the sand.
            float dune=.5+.5*cos(coord.y*1.52+coord.x*.36+2.7*n.g);
            vec3 sand=mix(vec3(.328,.206,.175),vec3(.56,.39,.272),n.r);
            sand+=vec3(.085,.044,.020)*dune*(.33+.67*grooves);
            path=mix(path,sand,.73*closeGrain);
          }
        }
        color=mix(color,path,verge*smoothstep(10.,15.,a));
      }
      // Compute footprints before branching. The broad pixel footprint
      // at a grazing angle may still reach a stripe outside the road.
      float da=fwidth(a);
      float ds=.001+.51*fwidth(s);
      float aa=.001+.62*da;
      float repeatAA=.001+.51*da;
      float across=lane.x<lane.y?p.x:p.y;
      float acrossAA=.001+.51*fwidth(across);
      float crossAA=.001+.62*fwidth(max(lane.x,lane.y));
      if(markings>0.){
        float guide=1.;
        if(lane.y<lane.x&&local.x>${glMetres(westX)}&&local.x<${glMetres(eastX)})
          guide=glasslineLaneGuide(local);
        if(abs(a-10.26)<.75+aa){
          color+=edgeInk(a-10.32,.095,aa)*neon*markings*1.1;
          color+=edgeInk(a-9.69,.105,aa)*vec3(.66,.83,.97)*markings;
          color+=neon*edgeInk(a-10.,.15,aa)*dashInk(s,3.2,.43,ds)*markings;
          color+=neon*edgeInk(a-10.87,.13,aa)*dashInk(s,6.4,.74,ds)*markings;
        }
        if(min(abs(a-9.2),abs(a-54.2))<.33+repeatAA)
          color*=1.-(.34-.18*glow)*dashInk(a-9.2,45.,.33,repeatAA)*dashInk(s,1.1,.29,ds)*markings;
        if(abs(a-5.)<.077+aa)
          color+=edgeInk(a-5.,.077,aa)*dashInk(s,11.,2.15,ds)*vec3(.62,.67,.91)*markings*guide;
        color+=edgeInk(a-.166,.058,aa)*vec3(1.,.72,.23)*markings*guide;
      }
      if(lane.y<lane.x&&abs(local.y-${glMetres(bypassZ)})<10.&&
        local.x>${glMetres(westX)}&&local.x<${glMetres(eastX)}){
        float arrow=glasslineBypassArrow(local,ds,acrossAA,dist);
        vec3 enamel=vec3(.82,.62,.34)*(1.-.36*ink.r-.16*storm.y);
        color=mix(color,enamel,arrow*.93);
      }
      float crossDist=max(lane.x,lane.y)-12.;
      if(road>0.&&abs(crossDist)<1.62+crossAA){
        #ifdef DESKTOP_CITY_SURFACE
          if(detail>.5&&dist<92.&&abyss<.2){
            float bar=edgeInk(crossDist,1.62,crossAA),gap=dashInk(across,1.3,.34,acrossAA);
            float zebra=bar*gap*road*(1.-yard);
            vec3 legacy=color+vec3(.59,.62,.65)*bar*gap*road*(1.-yard);
            if(zebra>.001){
              // Reflective paint follows the street light and contact shadow.
              // Broad tyre transfer reads as wear without new fine detail.
              float worn=(1.-smoothstep(.42,1.28,abs(a-4.9)))*(.47+.53*n.b);
              vec3 paint=vec3(.75,.78,.81)*(.94+.12*n.g-.1*worn-.4*ink.r);
              paint=mix(paint,paint*.76+haze*(.12+.22*shine*pools),storm.y);
              // Keep the guided gold centre line and LED kerb in front of paint.
              float fixture=smoothstep(.22,.62,a)*(1.-smoothstep(9.25,9.78,a));
              float finish=fixture*(1.-smoothstep(52.,92.,dist))*(1.-smoothstep(.05,.2,abyss));
              color=mix(legacy,mix(color,paint,zebra*(.96-.13*worn)),finish);
            }else color=legacy;
          }else
        #endif
          color+=vec3(.59,.62,.65)*edgeInk(crossDist,1.62,crossAA)*dashInk(across,1.3,.34,acrossAA)*road*(1.-yard);
      }
      if(plaza>0.){
        float arc=atan(coord.y,coord.x);
        float dy=abs(focus-44.);
        color+=accent*plaza*(.48*line(dy-2.,.114)+.5*line(dy-1.6,.062)+
          .72*line(dy-2.7,.34)*stripe(arc*44.,1.7,.09)+.53*line(focus-70.,.19));
        color+=vec3(1.,.29,.49)*plaza*(line(focus-21.,.224)+.63*line(focus-21.7,.082));
      }
      if(hasDistrictFinish!=0){
        color+=vec3(1.,.67,.31)*line(abs(greek.x)-17.,.19)*track;
        color+=accent*line(abs(radius-108.)-6.,.18)*orbit;
      }
    }
    // The Drowned Court has a mirror-wet night procession inlaid with
    // brass. The bearing and repeating seams use the same local metres as
    // the crossing judge, including on the far side of the map boundary.
    if(court>.0){
      float hall=1.-smoothstep(10.,12.,path);
      float nave=max(1.-smoothstep(99.,138.,radius),hall);
      float x=cathedral.x+.18*fleck+.16*wet;
      float z=cathedral.y+.48*fleck;
      vec2 block=vec2(x+2.*floor(z/2.),z);
      float seam=max(stripe(block.x,4.,.026),stripe(block.y,2.,.026));
      float ripple=texture2D(rough,vec2(x/24.,z/94.)+.047*n.rg).b;
      vec3 pavement=vec3(.044,.018,.112)+.033*fleck+vec3(.045,.018,.09)*glow;
      pavement+=vec3(.025,.076,.139)*ripple;
      pavement*=(1.-.44*seam);
      float gleam=.23+.4*shine+.62*pools+.31*n.g;
      float bands=abs(x+fleck*.71);
      float soaked=(.66+.48*cos(z*.3927-1.6*wet))*gleam;
      pavement+=vec3(.72,.19,.68)*exp(-abs(bands-7.9)*.81)*soaked;
      pavement+=vec3(.03,.54,.88)*exp(-abs(bands-5.8)*.89)*gleam*.58;
      pavement+=vec3(.82,.36,.19)*exp(-abs(x)*.94)*(.12+.37*glow)*shine;
      pavement+=vec3(.31,.28,.54)*pow(max(0.,2.*pools-1.),3.)*.52;
      float trim=line(path-9.47,.098)+.48*line(path-9.06,.044)+.67*line(path-8.67,.031);
      float chain=abs(1.-abs(path-8.98)-abs(mod(cathedral.y+1.6,3.2)-1.6));
      vec3 gold=vec3(1.,.59,.182);
      vec3 cool=vec3(.31,.89,1.);
      pavement+=gold*(trim+.68*line(chain,.074))*.87;
      float mid=abs(mod(cathedral.y+16.,32.)-16.);
      float orb=length(vec2(path,mid));
      float fold=abs(atan(path,mid+.001));
      float petal=2.62+.51*cos(12.*fold);
      float emblem=line(orb-petal,.052)+line(orb-3.54,.02)+line(orb-3.65,.057)+.58*line(orb-1.24,.037);
      emblem+=line(path,.058)*smoothstep(3.66,4.2,orb)*.88;
      pavement+=mix(gold,cool,.46+.38*cos(.11*clock-z*.11))*emblem*(.55+1.8*courtPulse);
      float echo=exp(-abs(mod(z+8.-clock*4.,16.)-8.)*2.);
      pavement+=vec3(.46,.22,.71)*echo*(.23+courtPulse)*glow;
      vec3 moat=mix(vec3(.015,.039,.096),vec3(.12,.19,.34),ripple);
      moat+=vec3(.046,.37,.45)*pow(max(0.,2.*wet-.25),3.)*.11;
      moat+=vec3(.42,.095,.33)*pow(abs(.5+.5*cos(.7*x+.41*n.g)),8.)*pools;
      // The gallery's side wings are masonry, not a through street.
      // Keep the open flank avenues and the central nave unchanged.
      float gallery=(1.-smoothstep(10.,15.,abs(cathedral.y-(${glMetres(basilicaGalleryBypass.blockedZ-basilicaGalleryBypass.courtCenter)}))))
        *smoothstep(13.,20.,path)*(1.-smoothstep(101.,108.,path));
      float causeway=max((1.-smoothstep(11.,14.,a))*(1.-gallery),nave);
      color=mix(color,mix(moat,pavement,causeway)*(1.-.47*ink.r),court);
      color+=court*cool*(.56*line(radius-45.,.113)+.33*line(radius-42.,.061)+.74*line(radius-73.,.181));
      color+=court*gold*line(radius-44.,.06);
    }
${pc?`    color*=pcShadow(v);
`:''}    // Warm lamps use the remaining channel of the existing shadow atlas.
    color+=vec3(1.,.55,.144)*lighting.a*(.175+.4*pools+.16*wet+.25*shine)*(1.+.33*storm.y);
    const float shoreHandoff=.38;
    if(abyss>.006){
      // Global shore depth moves continuously, but its two road finishes
      // used to swap in one frame. Preserve the caustic motifs on either side.
      float reefAlpha=smoothstep(.006,.043,abyss);
      float seabed=abyss*reefAlpha;
      float ripple=filteredSun(v);
      // Route inlays use the existing surface pass. Marks continue across
      // the periodic seam and fade out before the pressure wall.
      float lane=abs(local.x)-120.;
      if(abs(lane)<10. && abs(local.y)>610.){
        float edgeLight=1.-smoothstep(.08,.27,abs(abs(lane)-8.65));
        float marks=1.-smoothstep(.1,.34,abs(mod(local.y-abs(lane)*.54,12.)-6.));
        vec3 hue=local.x<0.?vec3(1.,.61,.12):vec3(1.,.11,.48);
        color+=hue*seabed*(edgeLight+.46*marks*(1.-smoothstep(1.,2.,abs(lane))))*
          smoothstep(610.,670.,abs(local.y))*(1.-smoothstep(62.,145.,dist));
      }
      // Share the roughness read between both finishes. Through the overlap
      // the submerged shimmer uses n.b, already sampled for the street.
      float liquid=n.b;
      if(abyss>shoreHandoff)
        liquid=mix(liquid,texture2D(rough,coord/22.+clock*vec2(.011,-.016)).b,smoothstep(shoreHandoff,.68,abyss));
      color*=mix(vec3(1.),vec3(.53,.71,.83),seabed);
      color+=seabed*vec3(.27,.96,1.)*ripple*(.39+.38*liquid)*(1.-.33*road)*(1.-smoothstep(42.,122.,dist));
      color+=seabed*vec3(.013,.18,.195)*glow*liquid;
      float echo=abs(distance(v.xz,sonar.xy)-sonar.z);
      color+=reefAlpha*sonar.w*(.44*exp(-echo*1.6)+.14*exp(-echo*.21))*vec3(.32,.98,1.);
      color+=reefAlpha*choirChord*.42*vec3(.85,.21,.76)*(.53+ripple);
    }
    if(submerged>.15&&abyss<shoreHandoff){
      float shallow=1.-smoothstep(.006,shoreHandoff,abyss);
      // Wet land may already have this layer. Don't pop it in abruptly
      // when a dry approach first acquires its wetness from the reef.
      shallow*=mix(1.,smoothstep(.15,.24,submerged),smoothstep(.006,.14,abyss));
      float wave=texture2D(rough,coord/40.+vec2(.001,.007)*clock).b;
      float caustic=abs(sin(3.2*wave+.33*coord.x+.5*clock)+cos(.45*coord.y+5.*n.g+.27*clock));
      color+=vec3(.19,.89,1.)*shallow*pow(submerged,2.)*(.25*exp(-caustic*6.)+.059*glow);
    }
    if(squall.x>.002&&abyss<.1){
      float powder=squall.x*smoothstep(.23,.87,wet+.47*fleck);
      // Slush gathers beyond the tyre paths. Keep signs and lanes visible.
      float bank=mix(.78,.14+.14*smoothstep(6.,10.,a),road);
      color=mix(color,vec3(.63,.73,.92)*(.8+.15*n.b)+.19*ink,powder*bank);
    }
    vec2 delta=coord-lampOrigin.xy;
    float front=-(delta.y*lampOrigin.z-delta.x*lampOrigin.w)-2.15;
    float side=abs(dot(delta,lampOrigin.zw));
    if(front>1.)color+=vec3(.78,.93,1.)*exp(-.073*front-abs(side-.72)/max(.4,.1*front+.32))*smoothstep(1.,3.,front)*(.29+.29*twilight)*exp(-lift);
    color+=rearLight(coord,fleck,wet,carEye.x,lift);
    if(storm.z>.002){
      float cone=1.-smoothstep(.56,1.,side/(2.4+max(0.,front)*.33));
      color+=storm.z*(vec3(.13,.21,.25)*cone*smoothstep(.5,6.,front)*(1.-smoothstep(8.,32.,front))+.36*ink);
    }
    // Keep an anchor on the actual terrain through the arc of a jump.
    // The projected contact softens and spreads with wheel clearance.
    if(playerShadow>.5&&lift>=.1&&lift<18.&&shadowRange>0.){
      float blur=.86+.31*lift;
      vec2 patchDist=max(vec2(side,abs(front+2.15))-vec2(.68,1.63),vec2(0.));
      float shade=(1.-smoothstep(.06,blur,length(patchDist)))*.77*exp(-.158*lift);
      color*=1.-shade*(1.-smoothstep(10.,18.,lift));
    }
    gl_FragColor=sRGBTransferEOTF(vec4(veil(fogCity(color,dist),dist,v),1.));
${pc?`    if((localLightNear(v)||headlightSurfaceNear(v))&&abyss<.1&&dist<76.){
      vec3 normal=normalize(cross(dpX,dpY));normal*=normal.y<0.?-1.:1.;
      vec3 base=sRGBTransferEOTF(vec4(color,1.)).rgb,eye=normalize(cameraPosition-v);
      float rough=mix(.76,.27,wet);
      vec3 direct=localDirectLight(base,v,normal,eye,rough,0.)+headlightSurface(base,v,normal,eye,rough);
      gl_FragColor.rgb+=direct*(1.-smoothstep(.20*reach,.65*reach,dist));
    }
`:''}
  }
`}
const fragment=groundShader()
let pcFragment
const pcVariant=()=>pcFragment??=groundShader(true)

const res=96
const gardenPixels=shareCityBake(function* (sliced){
  // One 36 KiB, immutable periodic atlas. Only the ground vertex shader
  // samples it, so higher device pixel ratios do not multiply its cost.
  const mask=new Uint8Array(res*res*4)
  for(let i=0;i<res*res;i++){
    const x=(i%res+.5)*size/res-half,z=(Math.floor(i/res)+.5)*size/res-half
    for(let k=0;k<biomes.length;k++){
      const b=biomes[k]
      mask[4*i+k]=Math.round(255*influence(x,z,b.x,b.z))
    }
    if(sliced&&(i+1)%(8*res)===0)yield
  }
  return mask
})

export function makeGround(scene,u,desktop=false){
  return groundSteps(scene,u,desktop,false).next().value
}
export function* groundSteps(scene,u,desktop=false,sliced=true){
  localLightUniforms(u)
  headlightSurfaceUniforms(u)
  function field(data,height){
    const t=new T.DataTexture(data,tiles,height,T.RedFormat,T.FloatType)
    t.wrapS=t.wrapT=T.RepeatWrapping
    t.needsUpdate=true
    return {value:t}
  }
  const mask=yield* gardenPixels(sliced)
  const gardens=new T.DataTexture(mask,res,res)
  gardens.magFilter=gardens.minFilter=T.LinearFilter
  gardens.wrapS=gardens.wrapT=T.RepeatWrapping
  gardens.needsUpdate=true
  u.gardens={value:gardens}
  u.playerShadow??={value:1} // standalone scene builders default to the prior contract
  u.heightField=field(heights,tiles)
  u.bendField=field(bends,1)
  const defines=desktop?{DESKTOP_CITY_SURFACE:1}:{}
  const make=defines=>installPcCitySurface(u,
    new T.ShaderMaterial({uniforms:u,defines,vertexShader:vertex,fragmentShader:fragment}),pcVariant)
  const material=make(defines),inner=make({...defines,INSIDE_ROAD:1})
  return yield* surfaceTileSteps(scene,material,u,inner,sliced)
}
