import * as T from 'three'
import {fadeBatch,put,flush} from './visibility.js'

// All pieces are authored in metres. Bake their colours and lamp circuits
// into the geometry so an entire viaduct costs one instanced draw.
const asphalt=0x171432, dusk=0x38315e, edge=0x75658f
const mint=0x47ffdf, rose=0xff347d, ice=0xe6fcff
const sides=[-1,1]
function kit(){
  const pos=[],tint=[],index=[]
  function face(a,b,c,d,hex,circuit=0,light=1){
    const first=pos.length/3
    for(const v of [a,b,c,d]){
      pos.push(...v)
      tint.push((hex>>16)*light/255,((hex>>8)&255)*light/255,(hex&255)*light/255,circuit)
    }
    index.push(first,first+1,first+2,first,first+2,first+3)
  }
  function block(x,y,z,w,h,l,color,circuit=0,lean=0){
    const bottom=y-h/2,top=y+h/2,a=x-w/2,b=x+w/2,f=z+l/2,r=z-l/2
    const A=[a,bottom,f], B=[b,bottom,f], C=[b+lean,top,f], D=[a+lean,top,f]
    const E=[a,bottom,r], F=[b,bottom,r], G=[b+lean,top,r], H=[a+lean,top,r]
    face(A,B,C,D,color,circuit)
    face(F,E,H,G,color,circuit,.84)
    face(D,C,G,H,color,circuit,1.08)
    face(E,F,B,A,color,circuit,.51)
    face(E,A,D,H,color,circuit,.70)
    face(B,F,G,C,color,circuit,.88)
  }
  function finish(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('tone',new T.Float32BufferAttribute(tint,4))
    g.setIndex(index)
    return g
  }
  return {block,face,finish}
}

function flyover(){
  const {block,finish}=kit()
  block(0,-.55,0,158,1.1,8.35,asphalt)
  block(0,-.18,0,158,.26,8.56,edge)
  block(0,-.91,0,158,.17,8.53,dusk)
  block(0,-.53,4.21,158,.094,.1,mint,1)
  block(0,-1.15,3.8,158,.12,.17,rose,1)
  for(const sign of sides){
    const x=sign*20.8
    block(x,-14.5,0,1.72,27,6.1,dusk)
    block(x,-14.5,3.1,.2,27,.13,sign<0?rose:mint,1)
    block(x,-2,0,5.75,1,7.68,dusk)
    block(x,-3.9,0,1.73,3.8,5.9,dusk,0,sign*2.7)
    block(x,-3.9,0,1.73,3.8,5.9,dusk,0,-sign*2.7)
    block(sign*47,-14.5,0,2,27,6.1,asphalt)
    block(0,.15,sign*4,158,.24,.18,dusk)
    for(const dx of [-5,5])block(sign*8+dx,-1.64,4, .14,1.27,.23,edge)
    block(sign*8,-2.16,4.35,11.9,2.77,.27,asphalt)
  }
  for(let i=-6;i<=6;i++){
    block(i*3,-1.118,0,.063,.055,7.4,ice,2)
    block(i*3,-.56,4.24,1.95,.18,.075,ice,2)
  }
  for(let i=-2;i<=2;i++){
    const x=i*26
    block(x,2.19,-4,.12,4.38,.13,dusk)
    block(x,4.4,-3.18,.15,.13,1.87,ice,1)
  }
  return finish()
}

// Low-poly cross traffic moves in opposite directions on the upper deck.
function shuttle(){
  const {block,face,finish}=kit()
  block(0,.52,0,4.26,.59,1.8,0xffffff,3)
  block(.21,.22,0,3.6,.15,1.78,asphalt)
  block(-.27,1.02,0,1.92,.52,1.69,0x151433)
  block(-.28,1.31,0,2.03,.099,1.71,0xffffff,3)
  for(const s of sides){
    const z=s*.85
    face([-1.85,.81,z],[1.49,.81,z],[.71,1.27,z],[-1.28,1.27,z],0x22234b)
    block(-.26,1.03,z,.097,.46,.057,asphalt)
    block(2.07,.62,z,.24,.2,.19,ice,1)
    block(-2.04,.62,z,.27,.25,.19,rose,1)
    for(const x of [-1.4,1.36]){
      block(x,.31,z,.62,.62,.21,0x080c20)
      block(x,.3,s*.965,.31,.3,.04,edge)
    }
  }
  return finish()
}

function beacon(){
  const {block,finish}=kit()
  block(0,-1.44,0,.39,6.9,.45,asphalt)
  block(0,1.42,.24,.11,1.14,.051,mint,1)
  block(0,2.12,0,.57,.27,.58,ice,2)
  for(let i=0;i<2;i++){
    const y=2.49+.68*i
    block(-.32,y,0,.33,.32,.28,mint,2,.32)
    block(.32,y,0,.33,.32,.28,rose,2,-.32)
  }
  return finish()
}

// Eight rows of tiny dot-matrix lettering. The remaining half holds the
// digits for kilometre markers, all signs share the same 8 KiB atlas.
const destinations=['SUNSET','AURORA','CORAL BAY','EAST END','NOVA','SKY PORT','TIDAL','DREAMS']
function atlas(){
  const font={
    A:'EHHVHHH',B:'UHHUHHU',C:'FGGGGGF',D:'UHHHHHU',E:'VGGUGGV',G:'EGGJHHF',
    I:'E44444E',K:'HIKOKIH',L:'GGGGGGV',M:'HRLLHHH',N:'HPNLJHH',O:'EHHHHHE',
    P:'UHHUGGG',R:'UHHUKIH',S:'FGGE11U',T:'V444444',U:'HHHHHHE',V:'HHHHHA4',
    X:'HHA4AHH',Y:'HHA4444',
    0:'EHJLNHE',1:'4C4444E',2:'EH1248V',3:'U11E11U',4:'26AIV22',5:'VGGU11U',
    6:'EGGUHHE',7:'V122444',8:'EHHEHHE',9:'EHHF11E'
  }
  const pixels=new Uint8Array(64*128)
  function glyph(char,left,y){
    if(char===' ')return
    const letter=font[char]
    for(let i=0;i<7;i++){
      const mask=parseInt(letter[i],32)
      for(let j=0;j<5;j++)if(mask&(16>>j))pixels[(y+6-i)*64+left+j]=255
    }
  }
  destinations.forEach((name,row)=>{
    for(let j=0;j<name.length;j++)glyph(name[j],32-name.length*3+6*j,row*8)
  })
  for(let i=0;i<10;i++)glyph(String(i),6*i,64)
  glyph('K',0,72)
  glyph('M',6,72)
  const map=new T.DataTexture(pixels,64,128,T.RedFormat)
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  return map
}

export function makeArcadeCity(scene,u,at,visibility){
  const uniforms={
    clock:u.clock,magic:u.magic,submerged:u.submerged,horizonColor:u.horizonColor,
    boost:{value:0},calm:{value:0},haze:{value:300},letters:{value:atlas()}
  }
  const shade=new T.ShaderMaterial({
    uniforms,side:T.DoubleSide,
    vertexShader:`
      attribute vec4 tone;
      uniform float clock,magic,submerged,boost,calm,haze;
      uniform vec3 horizonColor;
      varying vec3 paint;
      void main(){
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
        vec3 col=tone.rgb;
        if(tone.a>2.5){
          float t=fract(float(gl_InstanceID)*.618);
          col*=mix(vec3(1.,.26,.4),vec3(.06,.97,1.),t);
          if(t>.79)col=vec3(1.,.68,.17);
        }else if(tone.a>.5){
          float wave=.5+.5*cos(instanceMatrix[3].z*.14+position.y*1.35+clock*3.);
          if(tone.a>1.5)col*=mix(.45+.54*wave,.9,calm);
          col=mix(col,vec3(.16,.76,1.),submerged*.28);
          col=mix(col,vec3(1.,.76,.36),magic*.59);
          col+=boost*.34*vec3(.3,1.,.94);
        }
        paint=mix(col,horizonColor,smoothstep(42.,haze,gl_Position.w));
      }`,
    fragmentShader:`
      varying vec3 paint;
      void main(){gl_FragColor=sRGBTransferEOTF(vec4(paint,1.));}`
  })
  const signage=new T.ShaderMaterial({
    uniforms,
    vertexShader:`
      attribute vec4 board;
      varying vec4 style;
      varying vec2 coord;
      varying float range;
      void main(){
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
        style=board;
        coord=uv;
        range=gl_Position.w;
      }`,
    fragmentShader:`
      uniform sampler2D letters;
      uniform vec3 horizonColor;
      uniform float magic,haze;
      varying vec4 style;
      varying vec2 coord;
      varying float range;
      void main(){
        vec3 lamp=mix(vec3(.32,1.,.96),vec3(1.,.53,.81),style.y);
        lamp=mix(lamp,vec3(1.,.78,.44),magic);
        vec3 col=mix(vec3(.025,.11,.21),vec3(.17,.04,.22),style.y);
        vec2 q=coord-.5;
        float mark=0.;
        if(style.z<.5){
          vec2 pos=vec2(32.,3.5)+vec2(q.x+.064,q.y)*vec2(70.,14.);
          float stripe=step(.845,coord.x);
          if(pos.x>0.&&pos.x<64.&&pos.y>0.&&pos.y<7.&&stripe<.5){
            mark=texture2D(letters,(pos+vec2(0.,style.x*8.))/vec2(64.,128.)).r;
          }
          vec2 p=vec2((coord.x-.922)*4.65,q.y);
          float shaft=1.-smoothstep(.043,.056,abs(p.x));
          float chevron=1.-smoothstep(.045,.065,abs(p.y+abs(p.x)-.24));
          float arrow=max(shaft*step(p.y,.19)*step(-.23,p.y),chevron*step(abs(p.x),.206));
          col=mix(col,mix(lamp,vec3(.04,.04,.17),arrow),stripe);
        }else{
          // Four scrolling decimal places, sharing the glyph strip.
          float x=coord.x*7.-.5;
          float y=(q.y+.02)*14.+3.5;
          if(x>=0.&&x<6.&&y>=0.&&y<7.){
            float j=floor(x);
            float divisor=pow(10.,5.-j);
            float glyph=j<2.?j:floor(mod(style.w/divisor,10.));
            if(j<2.||j>=4.||style.w>=divisor)
              mark=texture2D(letters,vec2(6.*(fract(x)+glyph)/64.,(y+(j<2.?72.:64.))/128.)).r;
          }
        }
        col=mix(col,vec3(1.),smoothstep(.15,.83,mark));
        vec2 edge=abs(q)*vec2(4.5,1.);
        if(edge.x>2.19||edge.y>.452)col=lamp;
        col=mix(col,horizonColor,smoothstep(50.,haze,range));
        gl_FragColor=sRGBTransferEOTF(vec4(col,1.));
      }`
  })
  const pools=[]
  function batch(geometry,material,size){
    const mesh=new T.InstancedMesh(geometry,material,size)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.count=0
    mesh.visible=mesh.frustumCulled=false
    scene.add(mesh)
    pools.push(fadeBatch(mesh))
    return mesh
  }
  const deck=batch(flyover(),shade,3)
  const cars=batch(shuttle(),shade,60)
  const lights=batch(beacon(),shade,64)
  const plates=batch(new T.PlaneGeometry(),signage,8)
  const plateInfo=new T.InstancedBufferAttribute(new Float32Array(4*8),4)
  plates.geometry.setAttribute('board',plateInfo.setUsage(T.DynamicDrawUsage))
  const transform=new T.Object3D(),base=new T.Vector3()
  let depth
  function anchor(d){
    depth=at.depth(d)
    at(d,0,base)
  }
  function place(mesh,x,y,z,yaw=0,w=1,h=1,reverse=false,gain=1){
    const c=Math.cos(yaw),s=Math.sin(yaw)
    transform.position.set(base.x+c*x+s*z,base.y+y,base.z-s*x+c*z)
    transform.rotation.y=reverse?yaw+Math.PI:yaw
    transform.scale.set(w,h,1)
    transform.updateMatrix()
    put(mesh,transform.matrix,depth,visibility.road,gain)
  }
  return function update(player,enabled,eco,reduced){
    if(!enabled){
      for(const mesh of pools)mesh.visible=false
      return
    }
    const s=player.s
    const end=visibility.road
    const regular=T.MathUtils.smoothstep(visibility.detail,.03,.96)
    uniforms.haze.value=end
    uniforms.boost.value=reduced?0:player.nitro||0
    uniforms.calm.value=Number(reduced)
    for(const mesh of pools)mesh.count=0
    for(let i=Math.max(0,Math.floor((s-250)/350));i*350<s+end;i++){
      const d=161+350*i+48*Math.sin(i*9.137)-s
      if(d< -27||d>end)continue
      anchor(d)
      const yaw=.122*Math.sin(i*2.7+.61)
      const y=13.1+(i%3)*1.44
      place(deck,0,y,0,yaw)
      for(const side of sides){
        const row=(i*3+(side<0?0:1))%destinations.length
        plateInfo.setXYZW(plates.count,row,side>0?1:0,0,0)
        place(plates,side*8,y-2.16,4.52,yaw,11.52,2.52)
        const n=10
        const speed=(side>0?19:24)*(reduced?.65:1)
        for(let j=0;j<n;j++){
          if(!regular&&j%2)continue
          const phase=(j+.21*Math.sin(j*23+side*7))*152/n
          const x=((phase+u.clock.value*speed+152+i*61+3*side)%152-76)*side
          place(cars,x,y,side*1.74,yaw,1,1,side<0,j%2?regular:1)
        }
      }
    }
    // Clusters, gaps and stretched intervals give a changing sense of speed.
    for(let i=Math.floor((s-18)/13);i*13<s+end;i++){
      const d=i*13-s
      if(i<0||i%15>9||!regular&&i%2===1)continue
      anchor(d)
      for(const side of sides)place(lights,side*16.72,0,0,0,1,1,false,i%2?regular:1)
    }
    const km=Math.max(1,Math.ceil((s-18)/1000))
    const d=km*1000-s
    if(d<end){
      anchor(d)
      const side=km%2===0?-1:1
      place(lights,side*18.6,-.36,0)
      plateInfo.setXYZW(plates.count,0,Number(side>0),1,km%10000)
      place(plates,side*18.6,2.37,.64,-side*.29,4.8,1.74)
    }
    if(plates.count)plateInfo.needsUpdate=true
    for(const mesh of pools)flush(mesh)
  }
}
