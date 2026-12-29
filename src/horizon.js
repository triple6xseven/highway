import * as T from 'three'
import {attachPcSea} from './pc-sea.js'
import {pcCloudCanopyGLSL} from './pc-cloud-canopy.js'
import {waveGrid,makeSeaGeometry,prepareSeaWindow} from './sea-window.js'

const vars=`
  uniform float wide, detail, horizon, sun, scale, aspect, clock, distanceM, run, flow, dusk, submerged, magic, dream;
  uniform vec2 resolution;
  uniform vec3 horizonColor;
  uniform sampler2D rough;
  float noise(vec2 p){return texture2D(rough,p).b;}
  float sharp(vec2 p){return texture2D(rough,p).g;}
`
const vertex=`
  varying vec3 vWorld;
  void main(){
    vec4 world=modelMatrix*vec4(position,1.);
    vWorld=world.xyz;
    gl_Position=projectionMatrix*viewMatrix*world;
  }`

// Keep the decorative horizon behind all playable geometry. A large sun
// or a tall ridge no longer clips approaching buildings with its depth.
function backdrop(depth){
  return vertex.replace('viewMatrix*world;', 'viewMatrix*world; gl_Position.z='+depth+'*gl_Position.w;')
}
// The sky shell, mountains, solar sphere and wave mesh have separate depth.
// Clouds advect independently of the camera and the water ripples below it.
export function makeHorizon(scene,u){
  u.pcAerialFx??={value:0}
  u.storm??={value:new T.Vector4()}
  const pcVisualSun={value:new T.Vector3()},pcCloudTravel={value:0}
  u.pcVisualSun=pcVisualSun;u.pcCloudTravel=pcCloudTravel
  const sky=new T.Mesh(new T.SphereGeometry(490,36,24),new T.ShaderMaterial({
    // The dome is drawn last. Its curved depth used to cut circular holes
    // through the two flat ranges and the sun as the menu camera panned.
    uniforms:u,side:T.BackSide,depthWrite:false,vertexShader:backdrop('1.0'),
    fragmentShader:vars+pcCloudCanopyGLSL+`
    uniform vec3 pcVisualSun;
    uniform vec4 storm;
    uniform float pcCloudTravel;
    varying vec3 vWorld;
    void main(){
      vec2 uv=gl_FragCoord.xy/resolution;
      vec2 p=vec2((uv.x-sun)*aspect,uv.y-horizon)/scale;
      vec3 ray=normalize(vWorld-cameraPosition);
      vec2 n=ray.xy/(.4+abs(ray.z));
      // This is a draw-wide world blend, not screen-space coverage. Skip
      // the world with zero contribution without breaking mip gradients at
      // an edge or allocating another shader when the ride crosses water.
      float stars=0.;
      if(submerged<1.||magic>.001)stars=texture2D(rough,1.08*n,-1.).r;
      vec3 col=vec3(0.);
      if(submerged<1.){
        float a=length(p-vec2(0.,.047));
        float solar=exp(-6.9*a);
        float y=max(0.,p.y);
        col=mix(vec3(.99,.31,.51),vec3(.69,.055,.47),smoothstep(.0,.148,y));
        col=mix(col,vec3(.17,.035,.43),smoothstep(.09,.236,y));
        col=mix(col,vec3(.023,.018,.17),smoothstep(.17,.34,y));
        col+=solar*solar*vec3(1.,.51,.02);
        vec2 q=vec2(n.x*.25+clock*.00084,n.y*1.35);
        float c=noise(q)*.65+sharp(.68*q)*.35;
        float wisps=smoothstep(.43,.64,c)*smoothstep(.05,.13,a);
        col+=wisps*vec3(.6,.21,.23)*(.35+1.6*solar);
        col-=smoothstep(.59,.76,c)*vec3(.42,.17,.13);
        if(detail>.5){
          vec2 stretch=n*vec2(.28,3.8)+vec2(clock*.002,0.);
          float folds=noise(stretch)+.5*sharp(stretch*1.14)+.25*sharp(stretch*2.35);
          col+=vec3(.53,.18,.135)*smoothstep(.915,1.18,folds)*smoothstep(.03,.135,a);
          col+=vec3(.49,.26,.17)*exp(-abs(folds-1.09)*28.)*smoothstep(.03,.13,a);
        }
        col+=smoothstep(.81,.985,stars)*smoothstep(.12,.32,y)*vec3(.77,.74,1.);
        col=mix(col,col*vec3(.81,.69,1.14)+vec3(.04,.015,.11),dusk*.56);
        if(magic<.1)col=pcCloudCanopy(col,ray,pcVisualSun,clock,pcCloudTravel,dusk,max(storm.z,.55*storm.x));
        if(submerged==0.){
          gl_FragColor=sRGBTransferEOTF(vec4(col,1.));
          return;
        }
      }
      vec2 drift=n*vec2(.73,.081);
      float rays=pow(smoothstep(.34,.8,noise(drift+clock*.001)),2.);
      vec3 deep=vec3(0.);
      if(magic<1.){
        float depth=smoothstep(-.012,.21,p.y);
        deep=mix(vec3(.13,.065,.37),vec3(.014,.22,.46),depth);
        deep+=vec3(.01,.58,.58)*smoothstep(.15,.43,p.y);
        deep+=vec3(.15,.68,.77)*(depth+.18)*rays*.52;
        deep+=vec3(.16,.76,.96)*exp(-length((p-vec2(0.,.28))*vec2(1.7,2.1))*4.2);
        deep+=vec3(.55,.02,.54)*exp(-abs(p.y)*17.)*.42;
        vec2 ocean=ray.xz/(max(.03,ray.y)+.07);
        float surface=noise(ocean*.13+clock*.003)+sharp(ocean*.089-clock*.004);
        deep+=vec3(.17,.55,.72)*smoothstep(.17,.72,ray.y)*pow(1.-min(1.,abs(surface-1.)),6.);
        float shaft=noise(vec2(ray.x*.97,ray.z*.192)+vec2(.006*clock,.0));
        deep+=vec3(.028,.12,.19)*smoothstep(.37,.72,shaft)*depth;
      }
      if(magic>.001){
        // A rotating ocean seen from below. Ripples pull the light into a
        // vortex while the occultation and the stars stay in focus.
        vec2 l=p-vec2(0.,.086);
        float r=length(l);
        float phi=atan(l.y,l.x);
        float turn=3.1*sqrt(r)+dream*.036;
        mat2 spin=mat2(cos(turn),sin(turn),-sin(turn),cos(turn));
        vec2 v=spin*l;
        vec2 bend=vec2(noise(v*1.41+dream*.004),noise(v*1.83-dream*.003))-.5;
        float w=noise(v*1.25+.39*bend)+.56*sharp(2.15*v-.16*bend);
        w+=.21*sharp(4.7*v+bend*.29);
        vec3 voidSky=mix(vec3(.006,.018,.08),vec3(.024,.23,.38),smoothstep(.48,1.08,w));
        voidSky+=vec3(.02,.61,.57)*smoothstep(.83,1.19,w);
        voidSky+=vec3(.53,.21,.92)*pow(1.-smoothstep(.0,.21,abs(w-.69)),4.)*.43;
        voidSky+=vec3(.27,.69,.79)*smoothstep(.75,.963,stars);
        voidSky+=vec3(.025,.24,.25)*rays;
        voidSky*=.55+.45*smoothstep(-.05,.08,p.y);
        voidSky+=vec3(.06,.68,.94)*exp(-r*14.);
        voidSky+=vec3(.64,.94,.98)*exp(-abs(r-.047)*61.);
        // Brass orbits, mirrored glyphs and a refracted halo.
        float ring=abs(r-.071-.0008*sin(12.*phi+dream*.3));
        float jewel=pow(.5+.5*cos(phi*12.+dream*.42),84.);
        float ticks=pow(.5+.5*cos(phi*84.+dream*.18),3.);
        vec3 gold=vec3(1.,.74,.34);
        voidSky+=gold*(exp(-ring*740.)+exp(-abs(r-.075)*360.)*(.44*ticks+1.6*jewel));
        voidSky+=vec3(.48,.16,.79)*exp(-abs(r-.101)*90.)*pow(.5+.5*sin(phi*6.-dream*.24),3.);
        voidSky+=vec3(.55,.38,.16)*exp(-abs(p.y)*38.);
        deep=mix(deep,voidSky,magic);
      }
      gl_FragColor=sRGBTransferEOTF(vec4(mix(col,deep,submerged),1.));
    }`
  }))
  sky.renderOrder=90
  const sun=new T.Mesh(new T.SphereGeometry(1,72,48),new T.ShaderMaterial({
    uniforms:u,vertexShader:backdrop(.99999),
    fragmentShader:vars+`
    varying vec3 vWorld;
    void main(){
      vec2 uv=gl_FragCoord.xy/resolution;
      float y=(uv.y-horizon)/scale;
      if(magic>.5){
        vec2 q=vec2((uv.x-sun)*aspect/scale,y-.086)/.047;
        vec2 uvMoon=q*.13+vec2(.24,.19);
        float shell=noise(uvMoon)+.59*sharp(q*.49);
        float rim=smoothstep(.35,1.05,length(q));
        float shadow=smoothstep(.47,1.02,length(q-vec2(-.42,.39)));
        vec3 pearl=mix(vec3(.028,.088,.21),vec3(.71,.99,1.),shadow*.93);
        pearl+=vec3(.28,.2,.17)*(shell-.71);
        pearl+=vec3(.48,.8,.82)*rim*rim;
        pearl=mix(vec3(.038,.2,.32),pearl,smoothstep(.5,.93,magic));
        gl_FragColor=sRGBTransferEOTF(vec4(pearl,1.));
        return;
      }
      float cycle=(y+.002)*73.;
      float gap=clamp(.54-y*6.8,0.,.66);
      if(y<.066 && fract(cycle)<gap)discard;
      vec3 disc=mix(vec3(1.,.04,.45),vec3(1.,.55,.03),smoothstep(.005,.084,y));
      disc=mix(disc,vec3(1.,.99,.74),smoothstep(.065,.15,y));
      disc=mix(disc,vec3(.89,.22,.93)+vec3(.05,.65,.1)*smoothstep(.025,.16,y),dusk*.31);
      disc=mix(disc,vec3(.22,.85,1.),submerged*.92);
      gl_FragColor=sRGBTransferEOTF(vec4(disc,1.));
    }`
  }))
  sun.frustumCulled=false
  const waves=makeSeaGeometry()
  const trimSea=prepareSeaWindow(waves)
  const sea=new T.Mesh(waves,new T.ShaderMaterial({
    uniforms:u,side:T.DoubleSide,
    vertexShader:vars+`
      varying vec3 vWorld;
      uniform float direction;
      void main(){
        vec3 p=position;
        p.z-=${waveGrid.offset}.*direction;
        float t=p.z-run;
        p.y=${waveGrid.level}-${waveGrid.arcadeDrop}.*wide+sin(t*.58904862+clock*1.54+p.x*.18)*${waveGrid.swell}
          +sin(t*.19634954+p.x*.45-clock*1.2)*${waveGrid.chop};
        vWorld=p;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:vars+`
      varying vec3 vWorld;
      void main(){
        vec2 uv=gl_FragCoord.xy/resolution;
        vec2 p=vec2(vWorld.x,vWorld.z-run);
        float a=noise(p*vec2(.004,.015625)+vec2(0.,clock*.004));
        float b=sharp(p*vec2(.004,.015625)-vec2(.002*clock,.001*clock));
        float c=sharp(p*vec2(.01,.03125));
        float blend=a*.54+b*.28+c*.18;
        if(detail>.5)blend+=.22*(sharp(p*vec2(.021,.0625)-vec2(.001,.012)*clock)-.5);
        float light=exp(-max(0.,abs(uv.x-sun)-.034)*13.);
        float d=distance(vWorld,cameraPosition);
        vec3 col=mix(vec3(.045,.037,.19),vec3(.38,.09,.43),smoothstep(.27,.61,blend));
        col+=vec3(.67,.14,.35)*smoothstep(.52,.595,blend);
        col+=vec3(.95,.33,.15)*light*smoothstep(.23,.61,blend);
        col+=vec3(.45,.32,.49)*smoothstep(.63,.75,blend);
        vec3 deep=vec3(.008,.025,.17)+vec3(.035,.46,.64)*pow(blend,3.);
        if(magic>.0){
          float lace=abs(a+b+.16*c-1.071);
          float foam=exp(-19.*lace);
          vec3 seaDark=vec3(.012,.053,.102)+vec3(.0,.35,.37)*blend;
          seaDark+=vec3(.16,.88,.84)*foam*(.32+.68*smoothstep(.35,.68,c));
          seaDark+=vec3(.53,.94,1.)*light*(.15+.93*foam);
          deep=mix(deep,seaDark,magic);
        }
        col=mix(col,deep,submerged);
        gl_FragColor=sRGBTransferEOTF(vec4(mix(col,horizonColor,smoothstep(40.,370.,d)),1.));
      }`
  }))
  sea.frustumCulled=false
  const updatePcSea=attachPcSea(sea,u)
  const ranges=[]
  for(let i=0;i<2;i++){
    const g=new T.PlaneGeometry(960,1,420,1)
    const v=g.attributes.position
    for(let j=0;j<v.count;j++){
      const x=v.getX(j)
      const w=Math.min(1,Math.abs(x)/164)
      const a=26+13*Math.sin(x*.043+i*3)+8*Math.cos(x*.1)+3*Math.cos(x*.54)+2*Math.sin(x*5.2)
      v.setY(j,v.getY(j)>0 ? 1+w*a : -13)
    }
    const ridge=new T.Mesh(g,new T.ShaderMaterial({
      uniforms:u,side:T.DoubleSide,vertexShader:backdrop(i?.999956:.999975),
      fragmentShader:vars+`
        varying vec3 vWorld;
        void main(){
          float t=smoothstep(0.,41.,vWorld.y);
          vec3 high=mix(vec3(.29,.067,.38),mix(vec3(.055,.078,.27),vec3(.014,.092,.146),magic),submerged);
          vec3 col=mix(horizonColor,high,.14+t*.86);
          col+=.048*sin(vWorld.x*.17+vWorld.y*.3);
          gl_FragColor=sRGBTransferEOTF(vec4(col,1.));
        }`
    }))
    ranges.push(ridge)
    scene.add(ridge)
  }
  scene.add(sky,sun,sea)
  const dir=new T.Vector3(), right=new T.Vector3(),up=new T.Vector3(),visualSun=pcVisualSun.value
  function update(camera,s,allowPcSea=true){
    trimSea(camera,u.direction.value,u.wide.value)
    const water=u.pcWaterFx?!!u.pcWaterFx.value:!!(u.pcHeavyEffects??u.pcEffects)?.value&&u.fullMirror?.value!==0
    if(!allowPcSea&&water)updatePcSea.park()
    else updatePcSea(water)
    sky.position.copy(camera.position)
    const base=2*Math.tan(camera.fov*Math.PI/360)
    const k=338*base
    const view=camera.view
    const x0=.5-view.offsetX/view.fullWidth
    dir.set(0,0,-1).applyQuaternion(camera.quaternion)
    right.set(1,0,0).applyQuaternion(camera.quaternion)
    up.set(0,1,0).applyQuaternion(camera.quaternion)
    const moon=u.magic.value>.5
    const size=k*u.scale.value*(moon?.047:.099)
    sun.position.copy(camera.position).addScaledVector(dir,338)
      .addScaledVector(right,(u.sun.value-x0)*k*camera.aspect)
      .addScaledVector(up,k*u.scale.value*(moon?.086:.046+.24*u.submerged.value))
    sun.scale.setScalar(size*(moon?1:1-.46*u.submerged.value))
    sun.visible=moon||u.submerged.value<.998
    pcCloudTravel.value=s
    if(moon||!sun.visible)visualSun.set(0,0,0)
    else visualSun.copy(sun.position).sub(camera.position).normalize()
    for(let i=0;i<ranges.length;i++){
      ranges[i].position.x=sun.position.x*.81+Math.sin(s*.00091+i)*32
      ranges[i].position.z=(-290+i*47)*u.direction.value
    }
  }
  update.sunDirection=()=>visualSun
  update.releasePc=()=>updatePcSea(false)
  update.parkPc=()=>updatePcSea.park()
  return update
}
