import * as T from 'three'
import {fadeBatch,put,flush} from './visibility.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const {smoothstep}=T.MathUtils
const cycle=2520
const gates=[470,1260,2100]
const stages=[false,true,'crown']
export const worldName=stage=>stage==='crown'?'Moonfall':stage?'Neon Deep':'Sunset Isles'
export const nextWorld=stage=>stages[(stages.indexOf(stage)+1)%3]
const hash=n=>{
  let x=Math.imul(n^(n>>>16),0x7feb352d)
  x=Math.imul(x^(x>>>15),0x846ca68b)
  return ((x^(x>>>16))>>>0)/4294967296
}

// Offset each itinerary while keeping the same gates for both players.
function phaseAt(s){
  const m=((s%cycle)+cycle)%cycle
  let phase=0
  for(const g of gates)phase+=smoothstep(m,g-68,g+68)
  return phase
}
export function worldAt(s,start){
  return stages[(Math.round(phaseAt(s))+stages.indexOf(start))%3]
}
function phaseWeight(phase,id){
  const offset=Math.abs((phase+3-id)%3)
  return Math.max(0,1-Math.min(offset,3-offset))
}
const weight=(s,start,id)=>phaseWeight(phaseAt(s)+stages.indexOf(start),id)
export const magicAt=(s,start)=>weight(s,start,2)
export const depthAt=(s,start)=>1-weight(s,start,0)

// The radio and zone banner consume the same horizontal sample. Reuse
// caller-owned storage instead of scanning the three gates for each signal.
export function routeAtmosphere(s,start,out){
  const base=phaseAt(s),offset=stages.indexOf(start),phase=base+offset
  out.stage=stages[(Math.round(base)+offset)%3]
  out.sea=1-phaseWeight(phase,0)
  out.magic=phaseWeight(phase,2)
  return out
}

function portal(){
  const parts=[]
  for(const [radius,thickness,color,z] of [[13,.48,0x211144,0],[12.45,.16,0x63fff4,.28],[13.62,.11,0xf534af,-.19],[12.15,.06,0xffffff,.44]]){
    const g=new T.TorusGeometry(radius,thickness,6,56,Math.PI).translate(0,0,z)
    const rgb=new Float32Array(g.attributes.position.count*3)
    const c=new T.Color(color)
    for(let i=0;i<rgb.length;i+=3)c.toArray(rgb,i)
    g.setAttribute('color',new T.BufferAttribute(rgb,3))
    parts.push(g)
  }
  return mergeGeometries(parts)
}

function basalt(){
  const g=new T.IcosahedronGeometry(1,2)
  const p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i), y=p.getY(i), z=p.getZ(i)
    const r=1+.088*Math.sin(8*x+7*z)+.08*Math.sin(17*y-6*z)
    p.setXYZ(i,x*r,Math.min(.25,y*r)*.94,z*r)
  }
  g.computeVertexNormals()
  return g
}

// Long, tapered ribbons of water peel off the levitating islands. A second
// curved surface rises in a crest on either side of the road.
function curtain(){
  const g=new T.PlaneGeometry(1,1,10,23)
  const p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const t=.5-p.getY(i),a=p.getX(i)
    p.setXYZ(i,a*(.72+.65*t),-t,.125*Math.sin(t*5.2)+Math.sin(a*16)*.08-.26*t*t)
  }
  return g
}
function crest(){
  const g=new T.PlaneGeometry(1,1,28,40)
  const p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const z=p.getX(i), t=.5+p.getY(i), theta=t*3.37-1.54
    const radius=.92+.083*Math.cos(z*16)+.081*Math.sin(z*30)+t*.048*Math.cos(z*52)
    p.setXYZ(i,radius*Math.cos(theta),1.2+radius*Math.sin(theta)-.83*z*z,z*2.7+.3*t)
  }
  return g
}
const base=`
  uniform float clock,submerged,nitro,detail,roadRange;
  uniform vec3 horizonColor;
  uniform sampler2D rough;
  varying vec2 coord;
  varying vec3 vLocal, normalV;
  varying float depth;
  varying vec3 center;
`
function shader(u,body,offset=''){
  return new T.ShaderMaterial({uniforms:u,side:T.DoubleSide,
    vertexShader:base+`
    void main(){
      vec3 p=position;
      center=instanceMatrix[3].xyz;
      coord=uv;
      normalV=mat3(instanceMatrix)*normal;
      vLocal=p;
      ${offset}
      gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);
      depth=gl_Position.w;
    }`,
    fragmentShader:base+`
    // Integrate a repeating stripe over the pixel, including subpixel windows.
    float litArea(float x,float width){
      return floor(x)*width+min(fract(x),width);
    }
    float bars(float x,float start,float width){
      float dx=max(.001,fwidth(x));
      float a=x-start-.5*dx;
      return clamp((litArea(a+dx,width)-litArea(a,width))/dx,0.,1.);
    }
    void main(){
      vec3 color=vec3(0.);
      ${body}
      float haze=smoothstep(33.,roadRange,depth);
      gl_FragColor=sRGBTransferEOTF(vec4(mix(color,horizonColor,haze),1.));
    }`})
}
const water=`
  vec2 q=vec2(coord.x*.67,coord.y*.062+clock*.18);
  float foam=texture2D(rough,q).g;
  float spray=texture2D(rough,q*vec2(.45,1.4)).b;
  float shine=smoothstep(.43,.69,foam*.5+spray*.5);
  color=mix(vec3(.13,.21,.56),vec3(.06,.91,.98),.17+.77*shine);
  color+=vec3(.91,.42,.71)*pow(1.-coord.x,3.);
  color+=vec3(.62,.54,.67)*smoothstep(.59,.72,foam);
  color+=.31*pow(coord.y,6.);
  float thread=texture2D(rough,q*vec2(2.2,.65)+vec2(.1*spray,clock*.13)).g;
  color+=vec3(.21,.56,.57)*smoothstep(.48,.71,thread);
  color*=vec3(.68,1.,1.);
  color+=vec3(.21,.36,.53)*smoothstep(.67,.84,abs(coord.x-.5)*2.);
  if(detail>.5){
    float froth=texture2D(rough,coord*vec2(.85,.51)+vec2(.0,clock*.25)).g;
    color+=vec3(.51,.68,.69)*smoothstep(.55,.79,.58*froth+.42*thread);
  }
`


export function makeDistricts(scene,u,at,palmGeometry,visibility){
  const pools=[]
  function batch(geometry,material,count){
    const mesh=new T.InstancedMesh(geometry,material,count)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.count=0
    mesh.frustumCulled=false
    scene.add(mesh)
    pools.push(fadeBatch(mesh))
    return mesh
  }
  const palms=batch(palmGeometry,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),54)
  const rings=batch(portal(),new T.MeshBasicMaterial({vertexColors:true}),5)
  const cliffs=batch(basalt(),shader(u,`
    vec3 n=normalize(normalV);
    float lit=dot(n,normalize(vec3(.64,.37,.45)))*.5+.5;
    color=mix(vec3(.077,.035,.23),vec3(.385,.075,.39),lit);
    color+=vec3(.58,.14,.19)*pow(lit,6.);
    float terrace=smoothstep(.115,.24,vLocal.y);
    color=mix(color,vec3(.045,.15,.27)+lit*vec3(.07,.26,.23),terrace);
    color+=vec3(.03,.61,.89)*smoothstep(.213,.231,vLocal.y);
  `),52)
  const falls=batch(curtain(),shader(u,water+`
    if(foam+.2<abs(coord.x-.5)*.98)discard;
  `,`p.x+=.027*sin(clock*1.1+coord.y*6.28);`),52)
  const waves=batch(crest(),shader(u,water+`
    float lip=texture2D(rough,vec2(coord.x*.31+clock*.009,.0)).g;
    float froth=texture2D(rough,coord*vec2(.76,.19)+vec2(0.,-.06*clock)).g;
    float edge=.71+.27*lip+froth*.12-coord.y;
    if(edge<0.)discard;
    color*=vec3(.67,.96,1.)*(.92+.83*froth);
    color+=vec3(.71,.91,1.)*smoothstep(.59,.83,froth+.16*(1.-smoothstep(.0,.32,edge)));
    color+=vec3(.73,.65,.95)*exp(-23.*edge);
    color+=vec3(.63,.5,.5)*smoothstep(.65,.97,coord.y);
    color*=.62+.54*coord.y;
  `,`p.y+=.043*sin(8.*p.z+clock*2.35);`),12)
  const towers=batch(new T.BoxGeometry(1,1,1),shader(u,`
    float face=step(abs(normalV.z),.1);
    vec3 glow=mix(vec3(.07,.93,.99),vec3(1.,.04,.59),step(.0,center.x));
    float edge=abs(coord.x-.5)*2.;
    vec2 facade=coord*vec2(5.,20.);
    float level=fract(facade.y);
    float port=fract(facade.x);
    float window=bars(facade.y,.51,.49)*bars(facade.x,.38,.62);
    float off=textureLod(rough,floor(facade)*.045,0.).g;
    float fade=smoothstep(.35,1.12,length(fwidth(facade)));
    color=vec3(.035,.024,.134)+vec3(.025,.055,.12)*face;
    color+=glow*window*mix(step(.47,off),.6,fade)*.59;
    if(detail>.5){
      color+=glow*mix(exp(-abs(port-.41)*21.),.095,fade)*.28;
      color+=glow*mix(pow(max(0.,1.-abs(level-.805)*3.25),3.)*off,.074,fade)*.51;
      vec2 grid=vec2(16.,62.)*coord;
      float w=textureLod(rough,floor(grid)*.0195,0.).r;
      float lamp=mix(step(.66,w),.34,smoothstep(.24,.9,length(fwidth(grid))));
      color+=vec3(.26,.26,.45)*lamp*bars(grid.y,.54,.46)*bars(grid.x,.34,.66);
    }
    color+=glow*(smoothstep(.937,.96,edge)+step(.982,coord.y));
    color+=vec3(.83,.38,.84)*bars(facade.y,.966,.034)*.48;
    color+=glow*exp(-abs(coord.y-.86)*47.);
  `),544)
  const billboards=batch(new T.BoxGeometry(1,1,.28),shader(u,`
    vec2 p=coord-.5;
    vec3 glow=mix(vec3(1.,.028,.45),vec3(.11,.91,1.),step(.0,center.x));
    color=vec3(.047,.014,.134)+glow*.19;
    float frame=max(abs(p.x),abs(p.y));
    float chevrons=(p.y+.15*abs(p.x))*4.3+clock*1.8;
    float aa=max(.001,fwidth(frame)*.6);
    color+=glow*bars(chevrons,.37,.31)*(1.-smoothstep(.352-aa,.352+aa,frame));
    color+=glow*(1.-smoothstep(.028-aa,.028+aa,abs(frame-.452)));
    color+=glow*nitro*.33;
  `),75)
  const bubbles=batch(new T.IcosahedronGeometry(1,0),shader(u,`
    vec3 n=normalize(normalV);
    color=mix(vec3(.086,.38,.68),vec3(.37,1.,1.),1.-abs(n.z));
    color+=vec3(.8,.19,.41)*pow(max(0.,n.y),5.);
  `),242)
  const obj=new T.Object3D()
  function place(mesh,d,x,y,w,h=w,l=w,yaw=0,end=visibility.road,gain=1){
    const depth=at.depth(d)
    if(d< -42||depth>=end||mesh.count>=mesh.instanceMatrix.count)return
    at(d,x,obj.position)
    obj.position.y+=y
    obj.scale.set(mesh===rings&&u.wide.value?w*1.85:w,h,l)
    obj.rotation.y=yaw+at.yaw(d)
    obj.updateMatrix()
    put(mesh,obj.matrix,depth,end,gain)
  }
  return function update(p,abyss,menu,eco){
    const s=p.s
    for(const pool of pools)pool.count=0
    const t=u.clock.value
    const end=visibility.road
    const middle=smoothstep(visibility.detail,.05,.95)
    const high=menu?1:smoothstep(visibility.detail,1.05,1.95)
    const ultra=smoothstep(visibility.detail,2.05,2.95)
    for(let i=Math.floor((s-42)/35);i*35<s+end+15;i++){
      const d=i*35-s
      const wet=depthAt(i*35,abyss)
      const neon=weight(i*35,abyss,1)
      for(const sign of [-1,1]){
        const index=i*569+sign*811
        const n=hash(index+4)
        if(wet>.2){
          const rise=smoothstep(neon,.1,.97)
          for(let j=0;rise>0&&j<(ultra?9:middle?6:3);j++){
            const alpha=j<3?1:j<6?middle:ultra
            const rand=hash(index+j*31)
            const x=sign*(19+rand*19+j*6)
            const height=(14+hash(index+j*41)*56)*rise
            const width=3+rand*8
            const z=d+hash(index+31*j)*34
            place(towers,z,x,height*.5-6,width,height,width*(.56+.61*n),0,end,alpha)
            place(towers,z,x,height-6,width*(.19+.45*rand),2+rand*17,width*(.77-.48*rand),0,end,alpha)
            if(j===0||j===2)place(billboards,z-width*.44-.1,x,height*.53-5,width*.58,Math.min(height*.49,16),1)
          }
          if(at.depth(d)<190){
            for(let j=0;j<(eco?6:14);j++){
              const ht=(hash(index*11+j)*20+t*1.75)%22
              const x=sign*(9.6+hash(index*7+j)*6)+.8*Math.sin(ht)
              place(bubbles,d+j*2,x,ht-1,.035+.126*hash(index*3+j),undefined,undefined,0,158)
            }
          }
        }
        if(wet<.6 && i%2!==0){
          const z=d+9*hash(index+8)
          const x=sign*(31+hash(index+9)*44)
          if(menu && sign===1 && i>3)continue
          const h=11+14*n+Math.sin(t*.51+i)*.78
          const radius=7+hash(index+13)*7
          place(cliffs,z,x,h,radius,radius*(.79+.26*n),radius*(.54+.44*n))
          place(cliffs,z+3,x+radius*.42,h-2,radius*.54,radius*.87,radius*.46)
          place(palms,z,x-1,h+.16*radius,1.05,1.05,1.05,0,169+visibility.factor*242)
          if(high){
            place(palms,z+2,x+radius*.42,h+.2*radius,.76,.76,.76,2.4,end,high)
            place(palms,z,x-radius*.52,h+.19*radius,.56,.56,.56,1.7,end,high)
            place(cliffs,z+5,x-1.25*radius,h*.74,radius*.21,radius*.47,radius*.27,0,end,high)
          }
          for(let k=0;k<3;k++){
            const dx=(k-1)*radius*.29
            place(falls,z-radius*.69,x+dx,h+.214*radius,radius*(k===1?.4:.145),h+9,4)
          }
          if(i%4===1)place(waves,z+17,x+sign*10,-10,sign*19,16+7*n,17,sign*-.29)
        }
      }
    }
    const start=Math.floor(s/cycle)*cycle
    for(const trigger of [start+470,start+1260,start+2100,start+cycle+470]){
      for(let j=-1;j<=1;j++)place(rings,trigger-s+j*7.5,0,0,1)
    }
    for(const pool of pools)flush(pool)
  }
}
