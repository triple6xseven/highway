import * as T from 'three'
import {ocean} from './ocean.js'
import {hash,half,district,wrap,reefCenter,zones,smooth,clamp,oceanDepth} from './atlas.js'
import {makeWraiths} from '../wraiths.js'
import {makeFauna} from '../fauna.js'

const dome=ocean+`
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
    col+=mix(vec3(.14,.028,.102),vec3(.04,.17,.22),deep)*(clouds-.44)*glow;
    float stars=star(uv*230.)+.41*star(uv*345.);
    col+=vec3(.79,.88,1.)*stars*(.61+.28*cos(t*1.3+ray.x*900.))*smoothstep(.035,.31,h);
    vec3 axis=normalize(vec3(-.171,.19,-1.));
    float r=length(ray-axis);
    float phase=atan(ray.y-axis.y,ray.x-axis.x);
    float disk=1.-smoothstep(.175,.177,r);
    float sunY=(ray.y-axis.y)*2.87+.5;
    float cut=mix(.54,-.05,smoothstep(.0,.56,sunY));
    float bars=smoothstep(cut-.026,cut+.026,fract(sunY*12.));
    // A striped dusk sun cools to a thin lunar crescent in night districts.
    vec3 sun=mix(vec3(.94,.025,.35),vec3(1.,.51,.49),smoothstep(.05,.94,sunY));
    float shade=length(ray-(axis+vec3(.053,.038,0.)));
    float crescent=smoothstep(.165,.17,shade);
    vec3 lunar=mix(vec3(.096,.071,.21),vec3(.72,.86,1.),crescent);
    vec3 rimLight=mix(vec3(1.,.12,.35),vec3(.32,.43,1.),twilight);
    col+=rimLight*(.23*exp(-6.*r)+.52*exp(-34.*abs(r-.175)))*(1.-deep);
    col=mix(col,mix(mix(col,sun,bars),lunar,twilight),disk*(1.-deep));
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
    if(abyss>.002){
      // Project rays through the underside of a slowly heaving ceiling.
      float lift=1./max(.067,h+.021);
      vec2 point=cameraPosition.xz+ray.xz*(39.-min(30.,cameraPosition.y))*lift;
      vec3 warp=waterPattern(point*.64);
      float swell=noise(point*.003+vec2(.01,-.007)*tideTime);
      float membrane=pow(clamp(.7*warp.g+.36*swell+.45*warp.r,0.,1.),2.);
      float through=smoothstep(.04,.77,h);
      vec3 water=mix(vec3(.015,.092,.225),vec3(.11,.52,.71),through);
      water+=vec3(.05,.46,.44)*(.53*swell+.65*membrane);
      water+=vec3(.23,.71,.87)*membrane*through;
      float aperture=1.-smoothstep(.067,.18,r);
      float tide=abyss*smoothstep(.045,.32,h)*(1.-.78*aperture);
      col=mix(col,water*vec3(.67,.69,.8),tide*.88);
      col+=abyss*vec3(.12,.52,.67)*membrane*through;
      col+=abyss*vec3(.1,.51,.57)*exp(-17.*abs(r-.175));
    }
    gl_FragColor=sRGBTransferEOTF(vec4(col,1.));
  }
`

const rgb=c=>new T.Vector3((c>>16)/255,(c>>8&255)/255,(c&255)/255)
const waterTint=[.37,0,0,0,0,.21,0,0,.77],moonlight=[0,1,1,0,0,1,1,0,1]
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
  // Opaque roads and buildings now reject covered sky pixels by depth.
  sky.renderOrder=90
  sky.frustumCulled=false
  scene.add(sky)
  const quarterSky=[[0x101947,0x829dcf,0xffcf78,0xc0d6ed],[0x181044,0x478880,0xff99ca,0x115358],[0x160e39,0xcf573e,0xffcb70,0x61365a]].map(row=>row.map(rgb))
  const flakes=new Float32Array(384*3)
  for(let i=0;i<flakes.length;i++)flakes[i]=hash(i+7531)
  const snowGeo=new T.BufferGeometry()
  snowGeo.setAttribute('position',new T.BufferAttribute(flakes,3))
  const snow=new T.Points(snowGeo,new T.ShaderMaterial({
    uniforms:{clock:u.clock,fade:{value:0}},depthWrite:false,transparent:true,
    vertexShader:`uniform float clock; varying float alpha;
      void main(){
        vec3 p=position*vec3(54.,24.,54.)-vec3(27.,12.,27.);
        p.x+=sin(clock+position.y*60.)*1.6;
        p.y-=clock*(1.8+position.x);
        p=mod(p-cameraPosition+vec3(27.,12.,27.),vec3(54.,24.,54.))-vec3(27.,12.,27.);
        alpha=1.-smoothstep(8.,12.,abs(p.y));
        alpha*=1.-smoothstep(16.,26.,length(p.xz));
        gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+p,1.);
        gl_PointSize=clamp(36./max(1.,gl_Position.w),1.,5.);
      }`,
    fragmentShader:`uniform float fade; varying float alpha;
      void main(){gl_FragColor=vec4(.9,.96,1.,alpha*fade*(1.-smoothstep(.2,.5,length(gl_PointCoord-.5))));}`
  }))
  snow.frustumCulled=false
  scene.add(snow)
  const shoal=new T.Group()
  scene.add(shoal)
  // Reuse the sculpted creatures from Moonfall in fixed world space.
  const at=(d,x,to)=>to.set(x*1.52,5,-d)
  const clock={...u,clock:u.tideTime}
  const medusae=makeWraiths(shoal,clock,at)
  const flock=makeFauna(shoal,clock,at,true)
  const oceanHaze=rgb(0x085d86)
  const diver={s:0,nitro:0,airY:0}
  const blend=[u.zenith.value,u.haze.value,u.accent.value,u.groundTint.value]
  return (p,camera,eco)=>{
    sky.position.copy(camera.position)
    let wet=0,night=0
    for(const c of blend)c.setScalar(0)
    const ax=skyAxis(p.x),az=skyAxis(p.z)
    const col0=Math.floor(ax),row0=Math.floor(az)
    const fx=smooth(.23,.77,ax-col0),fz=smooth(.23,.77,az-row0)
    for(let i=0;i<4;i++){
      const n=(col0+i%2+4)%3+3*((row0+(i>>1)+4)%3)
      const w=(i%2?fx:1-fx)*(i>1?fz:1-fz)
      for(let j=0;j<blend.length;j++)blend[j].addScaledVector(colours[n][j],w)
      wet+=w*waterTint[n]
      night+=w*moonlight[n]
    }
    const q=Math.max(0,Math.min(2,Math.round((p.z+660)/720)))
    const strength=1-smooth(112,202,Math.max(Math.abs(wrap(p.x-900)),Math.abs(wrap(p.z+660-720*q))))
    if(strength)for(let j=0;j<4;j++)blend[j].lerp(quarterSky[q][j],strength)
    snow.visible=q===0&&strength>.01
    if(snow.visible){
      snow.material.uniforms.fade.value=strength
      snowGeo.setDrawRange(0,eco?128:384)
    }
    const depth=u.abyss.value=oceanDepth(p.x,p.z)
    const cloud=u.storm.value
    u.haze.value.lerp(oceanHaze,depth*.84)
    wet=Math.max(wet,depth)
    // Grade ambient light only. Headlights, signs and water retain their emission.
    const dusk=.34+.66*night
    u.zenith.value.multiplyScalar((.54-.18*dusk)*(1-.48*cloud.w))
    const fog=u.haze.value
    fog.set(fog.x*(.52-.26*dusk)+.014,fog.y*(.36-.10*dusk)+.025,fog.z*(.5-.14*dusk)+.085)
    u.groundTint.value.multiplyScalar(.64-.17*dusk)
    u.haze.value.lerp(u.accent.value,.18*cloud.z).multiplyScalar(1-.22*cloud.w)
    u.submerged.value=wet
    u.magic.value=clamp(wet*1.24,0,1)
    u.twilight.value=dusk
    u.horizonColor.value.copy(u.haze.value)
    const presence=depth
    shoal.visible=presence>.002
    if(shoal.visible){
      diver.s=175+reefCenter-wrap(p.z+reefCenter)
      diver.x=wrap(p.x)
      diver.nitro=p.nitro||0
      diver.airY=p.airY||0
      shoal.position.set(p.x-wrap(p.x),0,p.z)
      medusae(diver,presence,eco,false)
      flock(diver,presence*.88,eco,false)
    }
  }
}

function skyAxis(x){
  return Math.abs(x)<=district?x/district:Math.sign(x)*(1+.5*(Math.abs(x)-district)/(half-district))
}
