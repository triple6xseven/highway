import * as T from 'three'
import {climbs,approach,crest,entryGate,returnGate} from './climbs.js'
import {ridgePoint,mouthHeight} from './ridge-road.js'
import {wrap} from './atlas.js'

// One transparent disc in the left turnout. The city beyond is drawn
// analytically, without a second viewport, depth texture or screen copy.
// Reuse the same material for the short re-entry wipe inside the tunnel.
export function makeReturnLens(scene){
  const u={tone:{value:new T.Vector3()},clock:{value:0},wipe:{value:0},aspect:{value:1},calm:{value:0},alpine:{value:0},fade:{value:1}}
  const mat=new T.ShaderMaterial({
    uniforms:u,transparent:true,side:T.DoubleSide,depthWrite:false,
    vertexShader:`
      uniform float wipe;
      varying vec2 uv0;
      void main(){
        uv0=uv*2.-1.;
        gl_Position=wipe>0.?vec4(uv0,-.999,1.):projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 uv0;
      uniform float clock,wipe,aspect,calm,alpine,fade;
      uniform vec3 tone;
      float rnd(float n){return fract(sin(n*36.427)*1238.587);}
      float halo(float d,float w){return w/(abs(d)+w);}
      void main(){
        vec2 p=uv0*(wipe>0.?vec2(aspect,1.):vec2(1.34));
        float r=length(p);
        if(wipe<=0.&&r>1.33)discard;
        float a=atan(p.y,p.x+.0001);
        vec3 ice=vec3(.39,.97,1.),gold=vec3(1.,.75,.58);
        vec3 light=mix(tone,ice,.5+.48*cos(a*3.+clock*.93));
        if(wipe>0.){
          float v=(1.-wipe);
          float angular=abs(fract(a*17.507+.22*r)-.5);
          float shafts=pow(max(0.,1.-2.*angular),8.)*(.25+.75*sin(43.*a+r-8.*v));
          vec3 beam=mix(vec3(.39,.41,.69),light,.62)+.48*shafts+.32*halo(r-v*1.6,.15);
          beam=mix(beam,tone*.25+.16,calm);
          float cover=mix(smoothstep(-.05,.72,wipe-.16+.23*r),wipe,calm);
          gl_FragColor=sRGBTransferEOTF(vec4(beam,cover));
          return;
        }
        float w=clock*.85;
        vec2 t=p*(1.+.22*r*r)+.014*vec2(sin(w+p.y*12.),cos(w+p.x*7.));
        vec3 bg=mix(vec3(.76,.24,.63),vec3(.058,.041,.19),smoothstep(.0,.6,t.y));
        float sun=length(t-vec2(0.,.17));
        bg+=gold*exp(-5.*sun)*.86;
        if(sun<.31&&(t.y>.16||fract(t.y*19.)>.24))bg=mix(vec3(1.,.21,.56),vec3(1.,.97,.59),smoothstep(-.08,.46,t.y));
        vec2 block=t*vec2(11.,23.);
        float col=floor(block.x);
        if(t.y<.51*rnd(col+8.)*smoothstep(.11,.69,abs(t.x))){
          bg=vec3(.087,.049,.21)+light*.25*halo(fract(block.x)-.04,.04);
          if(fract(block.y)>.48&&rnd(col*53.+floor(block.y))>.45)bg+=light*.58;
        }
        if(alpine>.5){
          float ridge=.54-abs(.42-abs(t.x))*.67+.023*cos(t.x*22.);
          if(t.y<ridge)bg=mix(vec3(.16,.09,.33),ice,smoothstep(ridge-.12,ridge,t.y)*.86);
          if(t.y<.34-.72*abs(t.x))bg=vec3(.087,.073,.21);
        }
        if(t.y<0.){
          float depth=1./(.032-t.y);
          vec2 uv=vec2(t.x*depth*2.,depth-.65*w);
          vec2 line=abs(fract(uv)-.5);
          bg=vec3(.075,.039,.19)+.2*light*exp(-2.2*abs(t.x));
          bg+=mix(gold,ice,.58)*halo(line.x,.029)+tone*halo(line.y,.019);
          bg+=.33*gold*halo(t.y,.027);
        }
        float bands=cos(a*5.+r*13.-1.4*w)+.53*cos(a*11.-r*18.+w);
        float ring=r+.012*bands;
        float pulse=fract((a+.18*clock)*3.81972);
        vec3 aura=light*(.67*halo(ring-.897,.06)+1.4*halo(ring-.923,.015));
        aura+=vec3(.71,.95,1.)*1.42*halo(r-.884,.007);
        aura+=light*.82*halo(r-1.026,.009)*smoothstep(.18,.25,pulse);
        aura+=gold*halo(r-1.091,.02)*smoothstep(.36,.49,abs(fract(a*1.91-.17*clock)-.5));
        float spokes=sin(41.*a+13.*r+clock)*.46+.54;
        aura+=light*.27*pow(spokes,4.)*halo(ring-.898,.066);
        float edge=smoothstep(.71,.94,r);
        float alpha=fade*(1.-smoothstep(.95,1.30,r));
        gl_FragColor=sRGBTransferEOTF(vec4(bg*(1.-edge)+aura,alpha));
      }`
  })
  mat.forceSinglePass=true
  const mesh=new T.Mesh(new T.PlaneGeometry(13,13),mat)
  mesh.frustumCulled=false
  mesh.visible=false
  scene.add(mesh)
  const q={}
  function show(g,game,camera,reduced,wipe,fade=1,alpine=false){
    mesh.visible=true
    u.alpine.value=+alpine
    u.fade.value=fade
    u.tone.value.set((g.ink>>16)/255,(g.ink>>8&255)/255,(g.ink&255)/255)
    u.clock.value=game.time*(reduced?.14:1)
    u.wipe.value=wipe
    u.aspect.value=camera.aspect
    u.calm.value=+!!reduced
    mesh.renderOrder=wipe?1500:1
    mat.depthTest=!wipe
  }
  function city(g,game,camera,reduced){
    mesh.visible=false
    const p=game.player
    const age=game.returnAt>=0?game.time-game.returnAt:1
    if(g&&age>=0&&age<.52){
      show(g,game,camera,reduced,1-age/.52)
      return
    }
    if(!g){
      // Check just the small approach rectangles. No terrain samples or
      // mountain geometry for the rest of the city.
      for(const gate of climbs){
        if(Math.abs(gate.x-p.x)>44)continue
        const d=(gate.z-p.z)*gate.dir
        if(d>0&&d<105){g=gate;break}
      }
      if(!g)return
    }
    const start=!p.ridge||p.climb<=entryGate.d+3&&p.mz*g.dir>=-.4
    const top=p.climb>crest-160
    if(!top&&!start&&(p.climb<approach-4||p.climb>approach+180||p.mz*g.dir>.1))return
    const k=start?entryGate:top?returnGate:null
    if(start){
      q.x=g.x-entryGate.side*g.dir
      q.z=g.z+g.dir*entryGate.d
      q.y=mouthHeight(g,entryGate.d,q.x)
    }else ridgePoint(g,k?.d??approach,k?.side??0,q)
    const x=wrap(q.x-p.x),z=wrap(q.z-p.z)
    const distance=Math.hypot(x,z)
    const reach=start?105:158
    if(distance>=reach)return
    show(g,game,camera,reduced,0,Math.min(1,(reach-distance)/31),start)
    const scale=start?.55:top?1:1.28
    mesh.scale.setScalar(scale)
    mesh.position.set(p.x+x,q.y+2.48*scale,p.z+z)
    mesh.rotation.y=g.dir>0?Math.PI:0
  }
  function practice(game,camera,reduced,at,index){
    const s=game.player.s,length=game.course.length
    const d=Math.round(s/length)*length-s
    mesh.visible=false
    if(d>168||d<.4||s<length*.5||game.course.direction!==1)return
    show(climbs[index],game,camera,reduced,0,Math.min(1,(168-d)/38,(d-.4)/3.2))
    at(d,0,mesh.position)
    mesh.position.y+=3.14
    mesh.rotation.y=at.yaw(d)
    mesh.scale.setScalar(1.28)
  }
  return {city,practice}
}
