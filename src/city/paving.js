import * as T from 'three'
import {coverageGLSL} from '../visibility.js'
import {chunks} from './blocks.js'
import {wrap} from './atlas.js'
import {reflection} from '../illumination.js'

const terrain=`
  float wrap(float x){return mod(x+960.,1920.)-960.;}
  float peak(float v,float a,float b){return 1.-smoothstep(a,b,abs(v));}
  float heightAt(vec2 xy){
    float x=wrap(xy.x),z=wrap(xy.y);
    float y=peak(wrap(x+640.),70.,315.)*peak(wrap(z-792.),12.,313.)*64.;
    float road=mod(x+80.,160.)-80.;
    float garden=peak(wrap(x+587.),0.,406.)*peak(wrap(z+603.),0.,324.);
    float swells=peak(x,0.,320.)*peak(wrap(z-636.),0.,315.);
    return y+garden*(9.+6.*sin(.028*x)*cos(.025*z))+
      swells*(.5+.5*cos(.037*z))*(2.5+3.*sin(.025*x))*smoothstep(17.,70.,abs(road));
  }
  float hairpin(float z){
    float u=clamp((wrap(z)-480.)/391.,0.,1.);
    float wave=sin(u*3.141593);
    return sin(u*12.56637)*wave*wave*83.;
  }
`
export const environment=coverageGLSL+`
  uniform vec4 storm;
  uniform vec3 zenith,haze,accent,marker;
  uniform float clock,submerged,reach,horizonRange,twilight,detail;
  uniform sampler2D rough;
  vec3 fogCity(vec3 c, float range){
    float r=reach*(1.-.44*storm.z);
    return mix(c,haze,smoothstep(r*.23,r*.91,range)*.85+smoothstep(r*.68,r,range)*.15);
  }
  float line(float d,float w){
    float aa=.001+.62*fwidth(d);
    return 1.-smoothstep(w-aa,w+aa,abs(d));
  }
  float stripe(float a,float period,float width){
    float c=abs(mod(a+.5*period,period)-.5*period);
    float aa=.001+.51*fwidth(a);
    return (1.-smoothstep(width-aa,width+aa,c))*min(1.,width*2./aa);
  }
`
const vertex=terrain+`
  varying vec3 v;
  varying vec2 coord;
  varying float laneShift;
  void main(){
    vec4 p=instanceMatrix*vec4(position,1.);
    p.y=heightAt(p.xz);
    v=p.xyz;
    coord=p.xz;
    laneShift=hairpin(p.z);
    gl_Position=projectionMatrix*viewMatrix*p;
  }
`
const fragment=environment+reflection+`
  varying vec3 v;
  varying vec2 coord;
  varying float laneShift;
  uniform vec3 groundTint;
  uniform sampler2D cityInk;
  uniform vec3 carEye;
  uniform float lift,flow,nitro,courtPulse;
  void main(){
    vec2 p=coord;
    float dist=length(v-cameraPosition);
    if(dist>reach||dissolve(dist,.79*reach,reach))discard;
    float phase=mod(p.x+960.,1920.)-320.;
    if(abs(phase)<113.)p.x-=laneShift;
    vec2 lane=abs(mod(p+80.,160.)-80.);
    float a=min(lane.x,lane.y);
    float s=lane.x<lane.y?p.y:p.x;
    float focus=length(mod(coord+960.,1920.)-960.);
    float radius=length(mod(coord-640.+960.,1920.)-960.);
    vec2 greek=mod(coord+vec2(1600.,960.),1920.)-960.;
    float plaza=1.-smoothstep(72.,73.,focus);
    float orbit=1.-smoothstep(135.,136.,radius);
    float track=1.-smoothstep(19.,19.43,abs(greek.x));
    track*=1.-smoothstep(197.,247.,abs(greek.y));
    float yard=max(max(plaza,orbit),track);
    float road=1.-smoothstep(10.47,10.64,a);
    vec3 n=texture2D(rough,coord/30.).rgb;
    float wet=texture2D(rough,coord/vec2(80.,160.)+vec2(.003*clock,0.)).g;
    float fleck=n.r-.47;
    float glow=pow(max(0.,1.-abs(n.g-.48)*2.),3.);
    vec4 lighting=texture2D(cityInk,coord/1920.+.5);
    vec3 ink=lighting.rgb;
    vec3 stone=groundTint*(.27+.29*n.g+.21*wet+.21*fleck);
    stone+=accent*.083*stripe(p.x+p.y,4.,.025);
    float grid=max(stripe(p.x,4.,.031),stripe(p.y,4.,.031));
    stone*=1.-.48*grid;
    vec2 local=mod(coord+960.,1920.)-960.;
    float coast=(1.-smoothstep(193.,314.,abs(local.x)))*(1.-smoothstep(193.,314.,abs(abs(local.y)-640.)));
    float woods=(1.-smoothstep(185.,308.,abs(local.x+640.)))*(1.-smoothstep(195.,312.,abs(abs(local.y)-640.)));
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
    vec3 neon=mix(vec3(.98,.093,.48),vec3(.078,.93,1.),step(80.,mod(lane.x<lane.y?p.x:p.y,160.)));
    float lamp=exp(-abs(a-10.38)*.7);
    vec3 asphalt=mix(vec3(.096,.071,.172),vec3(.025,.092,.146),submerged);
    vec3 view=normalize(cameraPosition-v);
    float shine=pow(1.-clamp(view.y,0.,1.),3.);
    vec2 farUV=coord/vec2(30.,240.);
    float pools=texture2D(rough,farUV+vec2(.035*n.g,0.)).g;
    asphalt+=.16*fleck+.13*wet+.04*n.g;
    asphalt+=haze*shine*(.14+.49*pools+.13*wet);
    asphalt+=neon*lamp*(.4+.49*n.g);
    asphalt+=mix(haze,accent,pools)*.11*glow;
    if(storm.y>.001){
      float smear=pow(max(0.,pools+.25*wet),3.);
      vec3 mirror=mix(neon,accent,.19)*(.32*exp(-abs(a-7.24))+.17*smear);
      asphalt=mix(asphalt,asphalt*.72+mirror+vec3(.14,.28,.46)*smear*shine,storm.y);
    }
    float tracks=exp(-abs(abs(a-4.9)-.92)*1.6);
    asphalt*=1.-tracks*.13;
    vec3 color=mix(stone,asphalt,max(yard,road));
    color*=1.-.56*ink.r;
    color+=(vec3(1.,.017,.38)*ink.g+vec3(.024,.63,.94)*ink.b)*(.18+.43*pools+.15*fleck);
    float inter=smoothstep(10.,11.,max(lane.x,lane.y));
    float markings=inter*(1.-yard);
    color+=line(a-10.32,.095)*neon*markings*1.1;
    color+=line(a-9.69,.105)*vec3(.66,.83,.97)*markings;
    color+=neon*line(a-10.,.15)*stripe(s,3.2,.43)*markings;
    color+=neon*line(a-10.87,.13)*stripe(s,6.4,.74)*markings;
    color*=1.-(.34-.18*glow)*stripe(a-9.2,45.,.33)*stripe(s,1.1,.29)*markings;
    color+=line(a-5.,.077)*stripe(s,11.,2.15)*vec3(.62,.67,.91)*markings;
    color+=line(a-.166,.058)*vec3(1.,.72,.23)*markings;
    float crossing=line(max(lane.x,lane.y)-12.,1.62)*stripe(lane.x<lane.y?p.x:p.y,1.3,.34)*road;
    color+=vec3(.59,.62,.65)*crossing*(1.-yard);
    float arc=atan(coord.y,coord.x);
    float dy=abs(focus-44.);
    color+=accent*plaza*(.48*line(dy-2.,.114)+.5*line(dy-1.6,.062)+
      .72*line(dy-2.7,.34)*stripe(arc*44.,1.7,.09)+.53*line(focus-70.,.19));
    color+=vec3(1.,.29,.49)*plaza*(line(focus-21.,.224)+.63*line(focus-21.7,.082));
    color+=vec3(1.,.67,.31)*line(abs(greek.x)-17.,.19)*track;
    color+=accent*line(abs(radius-108.)-6.,.18)*orbit;
    // The Drowned Court has a mirror-wet night procession inlaid with
    // brass. The bearing and repeating seams use the same local metres as
    // the crossing judge, including on the far side of the map boundary.
    vec2 cathedral=mod(coord+320.,1920.)-960.;
    float path=abs(cathedral.x),along=abs(cathedral.y);
    float court=(1.-smoothstep(153.,218.,path))*(1.-smoothstep(240.,312.,along));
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
      float edge=line(path-9.47,.098)+.48*line(path-9.06,.044)+.67*line(path-8.67,.031);
      float chain=abs(1.-abs(path-8.98)-abs(mod(cathedral.y+1.6,3.2)-1.6));
      vec3 gold=vec3(1.,.59,.182);
      vec3 cool=vec3(.31,.89,1.);
      pavement+=gold*(edge+.68*line(chain,.074))*.87;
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
      float causeway=max(1.-smoothstep(11.,14.,a),nave);
      color=mix(color,mix(moat,pavement,causeway)*(1.-.47*ink.r),court);
      color+=court*cool*(.56*line(radius-45.,.113)+.33*line(radius-42.,.061)+.74*line(radius-73.,.181));
      color+=court*gold*line(radius-44.,.06);
    }
    // Warm lamps use the remaining channel of the existing shadow atlas.
    color+=vec3(1.,.55,.144)*lighting.a*(.175+.4*pools+.16*wet+.25*shine)*(1.+.33*storm.y);
    if(submerged>.15){
      float wave=texture2D(rough,coord/40.+vec2(.001,.007)*clock).b;
      float caustic=abs(sin(3.2*wave+.33*coord.x+.5*clock)+cos(.45*coord.y+5.*n.g+.27*clock));
      color+=vec3(.19,.89,1.)*pow(submerged,2.)*(.25*exp(-caustic*6.)+.059*glow);
    }
    vec2 delta=coord-lampOrigin.xy;
    float front=-(delta.y*lampOrigin.z-delta.x*lampOrigin.w)-2.15;
    float side=abs(dot(delta,lampOrigin.zw));
    color+=vec3(.78,.93,1.)*exp(-.073*abs(front)-abs(side-.72)/max(.4,.1*front+.32))*smoothstep(1.,3.,front)*(.29+.29*twilight)*exp(-lift);
    color+=rearLight(coord,fleck,wet,carEye.x,lift,flow+nitro*.88);
    gl_FragColor=sRGBTransferEOTF(vec4(fogCity(color,dist),1.));
  }
`

export function makeGround(scene,u){
  const grid=new T.PlaneGeometry(160,160,40,40).rotateX(-Math.PI*.5)
  const material=new T.ShaderMaterial({uniforms:u,vertexShader:vertex,fragmentShader:fragment})
  const mesh=new T.InstancedMesh(grid,material,64)
  mesh.frustumCulled=false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const matrix=new T.Matrix4(),sphere=new T.Sphere(new T.Vector3(),121)
  scene.add(mesh)
  return (p,frustum)=>{
    mesh.count=0
    for(const c of chunks){
      const x=wrap(c.x-p.x),z=wrap(c.z-p.z)
      if(x*x+z*z>(u.reach.value+120)**2)continue
      sphere.center.set(p.x+x,26,p.z+z)
      if(frustum.intersectsSphere(sphere)&&mesh.count<64){
        mesh.setMatrixAt(mesh.count++,matrix.makeTranslation(p.x+x,0,p.z+z))
      }
    }
    mesh.instanceMatrix.needsUpdate=true
  }
}
