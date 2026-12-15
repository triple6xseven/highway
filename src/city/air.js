import * as T from 'three'
import {district,wrap,region,zones,smooth,clamp} from './atlas.js'
import {makeWraiths} from '../wraiths.js'
import {makeFauna} from '../fauna.js'

const dome=`
  uniform float clock,submerged,magic;
  uniform vec3 zenith,haze,accent;
  uniform float twilight;
  uniform sampler2D rough;
  varying vec3 v;
  float noise(vec2 p){return texture2D(rough,p).b;}
  float star(vec2 uv){
    vec2 h=floor(uv);
    float n=fract(52.982*fract(dot(h,vec2(.06711056,.00583715))));
    float l=length(fract(uv)-.5);
    return smoothstep(.986,1.,n)*(1.-smoothstep(.012,.205,l));
  }
  void main(){
    vec3 ray=normalize(v);
    float t=clock;
    float deep=submerged;
    float h=max(.0,ray.y);
    vec3 col=mix(haze,zenith,smoothstep(.005,.51,h));
    vec2 uv=ray.xz/(1.1+h);
    float clouds=noise(.36*uv+vec2(.001*t,0.))+.5*noise(.92*uv+vec2(.0017*t,0.));
    float glow=pow(max(0.,1.-1.59*abs(.25-h+clouds*.07)),4.);
    col+=mix(vec3(.25,.034,.122),vec3(.04,.21,.23),deep)*(clouds-.44)*glow;
    float stars=star(uv*230.)+.41*star(uv*345.);
    col+=vec3(.79,.88,1.)*stars*(.61+.28*cos(t*1.3+ray.x*900.))*smoothstep(.05,.4,h);
    vec3 axis=normalize(vec3(-.171,.19,-1.));
    float r=length(ray-axis);
    float phase=atan(ray.y-axis.y,ray.x-axis.x);
    float disk=1.-smoothstep(.175,.177,r);
    float sunY=(ray.y-axis.y)*2.87+.5;
    float cut=mix(.54,-.05,smoothstep(.0,.56,sunY));
    float bars=smoothstep(cut-.026,cut+.026,fract(sunY*12.));
    vec3 sun=mix(vec3(1.,.017,.38),vec3(1.,.968,.45),smoothstep(.05,.94,sunY));
    col+=vec3(1.,.24,.17)*(.32*exp(-5.*r)+.52*exp(-20.*abs(r-.175)))*(1.-deep);
    col=mix(col,sun,disk*bars*(1.-deep));
    // Cyan corona with a slowly circulating veil of suspended particles.
    if(deep>.001){
      float a=noise(vec2(phase*.158,.6*r-.024*t));
      float b=noise(vec2(-phase*.32,.94*r-.017*t));
      float rim=abs(r-.166+.004*sin(phase*13.+t)+.008*(a-.6));
      vec3 corona=mix(vec3(.07,.55,.98),vec3(.13,1.,.94),a);
      vec3 halo=corona*(.97*exp(-rim*20.)+(.32+.55*b)*exp(-rim*6.));
      halo+=vec3(.89,1.,1.)*(.44*exp(-rim*91.)+1.24*exp(-rim*370.));
      halo+=vec3(.27,.65,.99)*smoothstep(.59,.83,b+a*.17)*exp(-rim*4.);
      vec3 voidSky=mix(col,vec3(.012,.019,.084),1.-smoothstep(.081,.18,r));
      vec2 top=ray.xz/(.08+abs(ray.y));
      float shafts=noise(.23*uv+.02*vec2(sin(t*.09),cos(t*.16)));
      voidSky+=vec3(.066,.33,.41)*pow(max(0.,shafts),3.)*(.56+.44*clouds);
      voidSky+=vec3(.13,.5,.56)*smoothstep(.63,.91,noise(top*.17+vec2(.006*t,0.)))*h;
      col=mix(col,voidSky+halo,deep);
    }
    // A second thin, inclined orbit runs across the entire sky dome.
    float lat=dot(ray,vec3(.19,1.,.31));
    float arc=abs(lat-.205);
    col+=accent*(.38*exp(-arc*77.)+.64*exp(-arc*710.)+.73*exp(-abs(arc-.014)*650.))*(.25+.75*twilight);
    float ridge=sin(uv.x*52.)*.011+sin(uv.y*26.)*.026+sin(uv.x*19.)*.038+.039;
    col=mix(col,haze*.69,smoothstep(h-.004,h+.004,ridge)*.73);
    col=mix(haze,col,smoothstep(-.075,.055,ray.y));
    gl_FragColor=sRGBTransferEOTF(vec4(col,1.));
  }
`

const rgb=c=>new T.Vector3((c>>16)/255,(c>>8&255)/255,(c&255)/255)
const colours=zones.map(z=>[rgb(z.sky),rgb(z.haze),rgb(parseInt(z.color.slice(1),16)),rgb(z.land)])
export function makeAtmosphere(scene,u){
  Object.assign(u,{zenith:{value:new T.Vector3()},haze:{value:new T.Vector3()},accent:{value:new T.Vector3()},
    twilight:{value:0},horizonRange:{value:780},reach:{value:380},marker:{value:new T.Vector3()},stunt:{value:0}})
  const sky=new T.Mesh(new T.SphereGeometry(875,32,14),new T.ShaderMaterial({
    uniforms:u,side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 v;
      void main(){
        v=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
        gl_Position.z=gl_Position.w;
      }`,
    fragmentShader:dome
  }))
  sky.renderOrder=90
  sky.frustumCulled=false
  scene.add(sky)
  const shoal=new T.Group()
  scene.add(shoal)
  // Reuse the sculpted creatures from Moonfall in fixed world space.
  const at=(d,x,to)=>to.set(x*1.52,5,-d)
  const medusae=makeWraiths(shoal,u,at)
  const flock=makeFauna(shoal,u,at)
  const diver={s:0,nitro:0,airY:0}
  const blend=[u.zenith.value,u.haze.value,u.accent.value,u.groundTint.value]
  return (p,camera,eco)=>{
    sky.position.copy(camera.position)
    let wet=0,night=0
    for(const c of blend)c.setScalar(0)
    const col0=Math.floor(p.x/district),row0=Math.floor(p.z/district)
    const fx=smooth(.23,.77,p.x/district-col0),fz=smooth(.23,.77,p.z/district-row0)
    for(let i=0;i<4;i++){
      const n=region((col0+i%2)*district,(row0+(i>>1))*district)
      const w=(i%2?fx:1-fx)*(i>1?fz:1-fz)
      for(let j=0;j<blend.length;j++)blend[j].addScaledVector(colours[n][j],w)
      wet+=w*(n===1?1:n===8?.77:n===0?.37:n===5?.21:0)
      night+=w*([1,2,5,6,8].includes(n)?1:0)
    }
    const cloud=u.storm.value
    u.zenith.value.multiplyScalar(1-.48*cloud.w)
    u.haze.value.lerp(u.accent.value,.18*cloud.z).multiplyScalar(1-.22*cloud.w)
    u.submerged.value=wet
    u.magic.value=clamp(wet*1.24,0,1)
    u.twilight.value=night
    u.horizonColor.value.copy(u.haze.value)
    const presence=1-smooth(155,284,Math.hypot(wrap(p.x),wrap(p.z+district)))
    shoal.visible=presence>.002
    if(shoal.visible){
      diver.s=655-wrap(p.z+district)
      shoal.position.set(p.x-wrap(p.x),0,p.z)
      medusae(diver,presence,eco,false)
      flock(diver,presence*.88,eco,false)
    }
  }
}
