import * as T from 'three'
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
export const environment=`
  uniform vec3 zenith,haze,accent,marker;
  uniform float clock,submerged,reach,horizonRange,twilight,detail;
  uniform sampler2D rough;
  vec3 fogCity(vec3 c, float range){
    return mix(c,haze,smoothstep(reach*.23,reach*.91,range)*.85+smoothstep(reach*.68,reach,range)*.15);
  }
  // Fade fine features into fog without transparency sorting or extra passes.
  // Interleaved gradient noise is stationary in screen space, including in MSAA.
  bool dissolve(float distanceM,float start,float end){
    float fade=smoothstep(start,end,distanceM);
    return fade>fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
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
  uniform vec3 carEye;
  uniform float lift,flow,nitro;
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
    vec3 stone=groundTint*(.45+.33*n.g+.23*wet+.25*fleck);
    stone+=accent*.083*stripe(p.x+p.y,4.,.025);
    stone*=1.-.33*max(stripe(p.x,4.,.022),stripe(p.y,4.,.023));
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
    float tracks=exp(-abs(abs(a-4.9)-.92)*1.6);
    asphalt*=1.-tracks*.13;
    vec3 color=mix(stone,asphalt,max(yard,road));
    float inter=smoothstep(10.,11.,max(lane.x,lane.y));
    float markings=inter*(1.-yard);
    color+=line(a-10.32,.095)*neon*markings*1.1;
    color+=line(a-9.69,.105)*vec3(.66,.83,.97)*markings;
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
