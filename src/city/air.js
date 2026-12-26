import * as T from 'three'
import {ocean} from './ocean.js'
import {biomes,influence,warpX,warpZ} from './biomes.js'
import {cityPockets,pocketWeight} from './pockets.js'
import {hash,half,district,wrap,reefCenter,zones,smooth,clamp,oceanDepth} from './atlas.js'
import {makeWraiths} from '../wraiths.js'
import {makeFauna} from '../fauna.js'
import {BiomeAir} from './biome-air.js'
import {lyraShrines} from './site-solids.js'
import {pcCloudCanopyGLSL} from '../pc-cloud-canopy.js'

const dome=ocean+`
  uniform float clock,submerged,magic;
  uniform vec3 zenith,haze,accent;
  uniform float twilight;
  uniform vec4 storm,squall;
  uniform sampler2D rough;
  varying vec3 v;
  ${pcCloudCanopyGLSL}
  const float hazeFloor=-.075;
  float noise(vec2 p){return texture2D(rough,p).b;}
  float star(vec2 uv){
    vec2 h=floor(uv);
    float n=fract(52.982*fract(dot(h,vec2(.06711056,.00583715))));
    // Almost every lattice cell has identically zero star weight.
    if(n<=.986)return 0.;
    float l=length(fract(uv)-.5);
    return smoothstep(.986,1.,n)*(1.-smoothstep(.012,.205,l));
  }
  vec3 weatherHaze(vec3 col,float h,float clouds){
    if(storm.z+squall.w>.001){
      float sea=1.-smoothstep(.0,.39,h);
      col=mix(col,haze,(.77*storm.z*sea+.13*squall.w)*(.91+.14*clouds));
      col*=1.-squall.w*(.14+.24*clouds);
    }
    return col;
  }
  void main(){
    vec3 ray=normalize(v);
    float t=clock;
    float deep=submerged;
    float h=max(.0,ray.y);
    vec3 col=mix(haze,zenith,smoothstep(.005,.51,h));
    vec2 uv=ray.xz/(1.1+h);
    float clouds=noise(.36*uv+vec2(.001*t,0.))+.5*noise(.92*uv+vec2(.0017*t,0.));
    // Below hazeFloor all the sky detail is overwritten by haze. Keep the
    // implicit mip gradients of both cloud taps before the nonuniform exit.
    // The later wet/weather texture paths cannot run in the dry branch.
    if(cameraPosition.y>24.&&ray.y<=hazeFloor&&deep<=.001&&abyss<=.002&&
        max(storm.x,max(storm.y,squall.x))<=.001&&storm.z+squall.w<=.001&&squall.y<=.002){
      gl_FragColor=sRGBTransferEOTF(vec4(haze,1.));
      return;
    }
    // These rays also become pure haze in wet weather before fog grading.
    // Keep the cloud taps and weather tint, not the overwritten stars,
    // sun, or halo. Active lightning and reef water still need the full sky.
    if(cameraPosition.y>24.&&ray.y<=hazeFloor&&deep<=.001&&abyss<=.002&&squall.y<=.002){
      gl_FragColor=sRGBTransferEOTF(vec4(weatherHaze(haze,h,clouds),1.));
      return;
    }
    float glow=pow(max(0.,1.-1.59*abs(.25-h+clouds*.07)),4.);
    col+=mix(vec3(.14,.028,.102),vec3(.04,.17,.22),deep)*(clouds-.44)*glow;
    if(h>.035){
      float stars=star(uv*230.)+.41*star(uv*345.);
      if(stars>0.)col+=vec3(.79,.88,1.)*stars*(.61+.28*cos(t*1.3+ray.x*900.))*smoothstep(.035,.31,h);
    }
    vec3 axis=normalize(vec3(-.171,.19,-1.));
    float r=length(ray-axis);
    if(deep<.05&&abyss<.05)col=pcCloudCanopy(col,ray,axis,clock,0.,smoothstep(.45,.95,twilight),max(storm.z,.55*storm.x));
    // The dry halo is identically zero at full submersion; the cyan
    // eclipse below is independent. Outside the disk only its halo is lit.
    if(deep<1.){
      col+=vec3(1.,.24,.17)*(.32*exp(-5.*r)+.52*exp(-20.*abs(r-.175)))*(1.-deep);
      if(r<.177){
        float disk=1.-smoothstep(.175,.177,r);
        float sunY=(ray.y-axis.y)*2.87+.5;
        float cut=mix(.54,-.05,smoothstep(.0,.56,sunY));
        float bars=smoothstep(cut-.026,cut+.026,fract(sunY*12.));
        vec3 sun=mix(vec3(1.,.017,.38),vec3(1.,.968,.45),smoothstep(.05,.94,sunY));
        col=mix(col,sun,disk*bars*(1.-deep));
      }
    }
    // Cyan corona with a slowly circulating veil of suspended particles.
    if(deep>.001){
      float phase=atan(ray.y-axis.y,ray.x-axis.x);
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
    // The ridge cannot exceed .114 (sum of its amplitudes and offset).
    // Above .12 the original fade is exactly zero, including its AA margin.
    if(h<.12){
      float ridge=sin(uv.x*52.)*.011+sin(uv.y*26.)*.026+sin(uv.x*19.)*.038+.039;
      col=mix(col,haze*.69,smoothstep(h-.004,h+.004,ridge)*.73);
    }
    col=mix(haze,col,smoothstep(hazeFloor,.055,ray.y));
    col=weatherHaze(col,h,clouds);
    if(squall.y>.002&&deep<.7){
      vec2 bearing=vec2(sin(squall.z),-cos(squall.z));
      float side=dot(ray.xz,vec2(-bearing.y,bearing.x));
      float facing=max(0.,dot(ray.xz,bearing));
      // A room-wide bearing. A thin hot trunk splits near the skyline.
      float fill=.23+facing*facing*(.27+.54*clouds);
      float bolt=0.;
      if(facing>.56&&abs(side)<.36){
        float kink=sin(21.*h+squall.z)*.027+sin(62.*h)*.012+sin(135.*h)*.007+sin(284.*h)*.003;
        float branch=.17-h*.54;
        float d=abs(side+kink);
        float fork=abs(side+kink*.72+branch+.01*sin(72.*h));
        float hot=exp(-196.*d)+.34*exp(-49.*d)+.57*exp(-264.*fork)*(1.-smoothstep(.23,.31,h));
        bolt=hot*smoothstep(.04,.1,h)*(1.-smoothstep(.38,.57,h));
      }
      col+=vec3(.64,.74,1.)*squall.y*(fill+1.6*bolt);
    }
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
const localSky=biomes.map(b=>b.palette.map(rgb))
const pocketSky=cityPockets.map(b=>b.palette.map(rgb))
const colours=zones.map(z=>[rgb(z.sky),rgb(z.haze),rgb(parseInt(z.color.slice(1),16)),rgb(z.land)])
export function makeAtmosphere(scene,u){
  u.pcAerialFx??={value:0}
  Object.assign(u,{zenith:{value:new T.Vector3()},haze:{value:new T.Vector3()},accent:{value:new T.Vector3()},
    twilight:{value:0},horizonRange:{value:780},reach:{value:380},marker:{value:new T.Vector3()},stunt:{value:0}})
  // Share the live local palette and the already painted gems of the
  // three Lyra torii (monuments.shrine). The compact scattering pass asks
  // only while enabled; there is no PointLight or scan of street props.
  scene.userData.pcAirHaze=u.haze.value
  scene.userData.pcAirBeacon=(car,out)=>{
    const x=wrap(car.x),z=wrap(car.z)
    if(Math.abs(x+480)>142||z<260||z>737)return
    for(const shrine of lyraShrines){
      const dx=shrine.x-x,dz=shrine.z+1-z,dist2=dx*dx+dz*dz
      // Markedly shorter than the gap between shrines: never switches
      // sources while visible, including at the boundary of the City tile.
      if(dist2>=70*70)continue
      out.set(car.x+dx,shrine.y+8.8,car.z+dz,1-smooth(48*48,70*70,dist2))
      return
    }
  }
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
  // Snow, drifting sparks and bioluminescence share a single point buffer.
  const flakes=new Float32Array(384*3)
  for(let i=0;i<flakes.length;i++)flakes[i]=hash(i+7531)
  const snowGeo=new T.BufferGeometry()
  snowGeo.setAttribute('position',new T.BufferAttribute(flakes,3))
  const snow=new T.Points(snowGeo,new T.ShaderMaterial({
    uniforms:{clock:u.clock,fade:{value:0},phase:{value:0},flicker:{value:0},shade:{value:new T.Vector3()}},depthWrite:false,transparent:true,
    vertexShader:`uniform float clock,phase,flicker; varying float alpha;
      void main(){
        vec3 p=position*vec3(54.,24.,54.)-vec3(27.,12.,27.);
        p.x+=sin(clock+position.y*60.)*1.6;
        p.y+=phase;
        p=mod(p-cameraPosition+vec3(27.,12.,27.),vec3(54.,24.,54.))-vec3(27.,12.,27.);
        alpha=1.-smoothstep(8.,12.,abs(p.y));
        alpha*=1.-smoothstep(16.,26.,length(p.xz));
        gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+p,1.);
        if(flicker>0.)alpha*=mix(1.,.6+.4*sin(2.4*clock+position.x*50.),flicker);
        gl_PointSize=clamp(mix(36.,61.,flicker)/max(1.,gl_Position.w),1.,6.);
      }`,
    fragmentShader:`uniform float fade;uniform vec3 shade; varying float alpha;
      void main(){gl_FragColor=vec4(shade,alpha*fade*(1.-smoothstep(.2,.5,length(gl_PointCoord-.5))));}`
  }))
  snow.frustumCulled=false
  scene.add(snow)
  const shoal=new T.Group()
  scene.add(shoal)
  // Reuse the sculpted creatures from Moonfall in fixed world space.
  const at=(d,x,to)=>to.set(x*1.52,5,-d)
  const clock={...u,clock:u.tideTime}
  const medusae=makeWraiths(shoal,clock,at,true)
  const flock=makeFauna(shoal,clock,at,true)
  const oceanHaze=rgb(0x085d86)
  const diver={s:0,nitro:0,airY:0}
  const blend=[u.zenith.value,u.haze.value,u.accent.value,u.groundTint.value]
  const particleAir=new BiomeAir()
  return (p,camera,eco)=>{
    sky.position.copy(camera.position)
    let wet=0,night=0
    for(const c of blend)c.setScalar(0)
    const ax=skyAxis(wrap(p.x+warpX(p.x,p.z))),az=skyAxis(wrap(p.z+warpZ(p.x,p.z)))
    const col0=Math.floor(ax),row0=Math.floor(az)
    const fx=smooth(.105,.895,ax-col0),fz=smooth(.105,.895,az-row0)
    for(let i=0;i<4;i++){
      const n=(col0+i%2+4)%3+3*((row0+(i>>1)+4)%3)
      const w=(i%2?fx:1-fx)*(i>1?fz:1-fz)
      for(let j=0;j<blend.length;j++)blend[j].addScaledVector(colours[n][j],w)
      wet+=w*waterTint[n]
      night+=w*moonlight[n]
    }
    const q=((Math.round((p.z+660)/720)%3)+3)%3
    const strength=influence(p.x,p.z,900,-660+720*q,238,270)
    if(strength)for(let j=0;j<4;j++)blend[j].lerp(quarterSky[q][j],strength)
    particleAir.begin()
    if(q===0)particleAir.add(strength,.9,.96,1,-2.2,0)
    const motion=snow.material.uniforms
    for(let i=0;i<biomes.length;i++){
      const b=biomes[i],f=influence(p.x,p.z,b.x,b.z)
      if(f<=0)continue
      for(let j=0;j<4;j++)blend[j].lerp(localSky[i][j],f)
      night+=(b.night-night)*f
      const {x:r,y:g,z:blue}=localSky[i][2]
      particleAir.add(f,r,g,blue,b.id==='kiln'?1.92:b.id==='fen'?.34:.95,1)
    }
    // Blend these viewpoints into the existing atmosphere. Do not add a
    // particle emitter or override the local weather simulation.
    for(let i=0;i<cityPockets.length;i++){
      const weight=pocketWeight(p.x,p.z,cityPockets[i])
      if(weight>0)for(let j=0;j<blend.length;j++)blend[j].lerp(pocketSky[i][j],weight*.85)
    }
    particleAir.update(u.clock.value)
    snow.visible=particleAir.fade>.01
    if(snow.visible){
      motion.fade.value=particleAir.fade
      motion.shade.value.fromArray(particleAir.color)
      motion.phase.value=particleAir.phase
      motion.flicker.value=particleAir.flicker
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
