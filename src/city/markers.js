import {ChangedRows} from './instance-rows.js'
import {posts} from './street-plan.js'
import {regrow,challengeGatesActive} from './street.js'
import * as T from 'three'
import {Geometry} from './prop-geometry.js'
import {gates,category,elevation,wrap,clamp} from './atlas.js'
import {environment} from './paving.js'

const pi=Math.PI
const metal=0x211730,edge=0xb998ce
const palette={radar:0x5ffef9,seeds:0xff9adc,seals:0xbb7eff,drift:0xffb451,slalom:0x63ffe1,pulse:0xff68ba,choir:0x37e8ff,lyra:0xff693d}
const light=0xfaffec
// Thin strips and faceted solids are batched by gate type. Only a small
// local set of transparent strips receives additive blending.
class Shape extends Geometry{
  side=0
  supports=[]
  quad(...args){
    super.quad(...args)
    for(let i=0;i<4;i++)this.supports.push(this.side)
  }
  strip(a,b,w,color,style=1){
    const dx=b[0]-a[0],dy=b[1]-a[1],s=w*.5/Math.hypot(dx,dy)
    const corner=([x,y,z],k)=>[x-dy*s*k,y+dx*s*k,z]
    this.quad(corner(a,-1),corner(b,-1),corner(b,1),corner(a,1),color,style)
  }
  arc(x,y,z,rx,ry,w,attr,color,start=0,end=2*pi,n=36){
    const point=(a,s)=>[x+(rx+s)*Math.cos(a),y+(ry+s)*Math.sin(a),z]
    for(let i=0;i<n;i++){
      const a=start+(end-start)*i/n,b=start+(end-start)*(i+1)/n
      this.quad(point(a,-w),point(b,-w),point(b,w),point(a,w),color,attr)
    }
  }
  jewel(x,y,z,w,h,color,style=1,n=7){
    const point=a=>[x+w*Math.cos(a),y,z+w*Math.sin(a)]
    for(let i=0;i<n;i++){
      this.quad(point(2*pi*i/n),[x,y-h,z],point(2*pi*(i+1)/n),[x,y+h,z],color,style)
    }
  }
  halo(x,y,z,w,h,color,k=10){
    this.quad([x-w,y-h,z],[x+w,y-h,z],[x+w,y+h,z],[x-w,y+h,z],color,k)
  }
  finish(){
    const geo=super.finish(),uv=new Float32Array(this.p.length/3*2)
    for(let i=0;i<uv.length;i+=8)uv.set([-1,-1,1,-1,1,1,-1,1],i)
    geo.setAttribute('support',new T.Float32BufferAttribute(this.supports,1))
    geo.setAttribute('uv',new T.BufferAttribute(uv,2))
    return geo
  }
}
function makeShape(type,width){
  const m=new Shape(),glow=new Shape(),c=palette[type],x=width*.5
  const trail=type==='lyra'?3.1:5
  if(type==='seeds'||type==='seals'){
    const moon=type==='seals'
    m.arc(0,3.8,0,2.4,2.4,.066,2,c)
    m.arc(0,3.8,0,2.7,2.7,.039,2,light,.3,4.4)
    m.arc(0,3.8,-.25,2.9,2.9,.038,2,c,4.55,5.89,12)
    m.jewel(0,3.8,0,1.1,1.9,moon?0x6150b3:0xf378db,2)
    m.jewel(0,3.8,.46,.74,1.35,light,2)
    for(const dir of [-1,1])m.jewel(2.42*dir,3.8,0,.37,.73,c,2)
    glow.halo(0,3.8,.8,4,4,c,10)
    glow.halo(0,1.6,0,1.22,5,c,10)
  }else if(type==='radar'){
    // A hovering iris, three concentric rings and a sweeping fan of light.
    m.arc(0,7.2,0,2.9,2.9,.24,0,metal)
    m.arc(0,7.2,.27,2.92,2.92,.06,1,c)
    m.arc(0,7.2,-.25,2.52,2.52,.08,1,0xff51ac)
    m.arc(0,7.2,0,2.16,2.16,.19,1,0x336a8f)
    m.arc(0,7.2,0,1.87,1.87,.065,1,light)
    m.jewel(0,7.2,0,1.72,1.76,0x172842,0,12)
    m.jewel(0,7.2,1.49,.62,1.36,c,3)
    m.jewel(0,7.2,-1.49,.62,1.36,c,3)
    for(let i=0;i<16;i++){
      const a=pi*i/8,r=i%4?3.14:3.72
      m.strip([2.95*Math.sin(a),7.2+2.95*Math.cos(a),.31],[r*Math.sin(a),7.2+r*Math.cos(a),.31],.13,light)
    }
    for(const side of [-1,1]){
      const mid=[side*3.1,7.2,0],tip=[side*8.6,9.3,.14]
      m.quad(mid,tip,[side*6,7.2,0],[side*3.4,6.6,0],0x773967)
      m.strip(mid,tip,.16,c)
      m.strip([side*3.5,6.47,0],[side*7.7,7.65,0],.09,0xff598f)
      m.jewel(side*6,7.7,.25,.52,.9,light,1)
      glow.halo(side*6,7.7,.3,1.8,1.8,c)
    }
    glow.quad([-x,.05,0],[x,.05,0],[.5,6.7,0],[-.5,6.7,0],c,11)
    glow.halo(0,7.2,2,4.8,4.8,c,10)
  }else if(type==='choir'){
    for(let n=-2;n<=2;n++){
      const y=5.1+Math.cos(n*.78)*.97
      m.jewel(n*1.12,y,0,.42,n===0?2.36:1.75,c,2)
      m.jewel(n*1.12,y-.34,.17,.23,1.06,light,2)
      glow.halo(n*1.12,y,.21,1.2,3.5,c)
    }
    m.arc(0,2,0,x,x,.11,1,c,-.38,pi+.38)
    m.arc(0,2,.07,x+.38,x+.38,.047,1,light,0,pi)
  }else if(type==='drift'){
    for(const side of [-1,1]){
      const x0=side*x
      m.side=side
      m.box(x0,0,0,.84,5.7,.96,metal)
      m.box(x0,5.55,0,1.5,.4,1.3,edge)
      m.box(x0-.34*side,.22,0,.15,5.22,1,c,1)
      m.jewel(x0,6.56,0,.57,1.15,c,1)
      m.side=0
      m.strip([x0,5.65,0],[0,8.5,0],.3,0xdd8856)
      m.strip([x0,5.98,.12],[0,8.83,.12],.086,light)
      for(let j=0;j<3;j++){
        m.strip([side*(2.6-j*.72),6.74,0],[side*(2-j*.72),6.28,0],.17,c)
        m.strip([side*(2.6-j*.72),5.82,0],[side*(2-j*.72),6.28,0],.17,c)
      }
    }
    m.jewel(0,6.4,0,.63,1.42,c,2)
    glow.halo(0,6.4,.5,2.6,3,c)
  }else if(type==='lyra'){
    for(const side of [-1,1]){
      const x0=side*x
      m.side=glow.side=side
      m.box(x0,-2,0,.31,7,.32,metal)
      m.box(x0-side*.75,4.9,0,2.16,.22,.35,0xbd5145)
      m.jewel(x0-side*1.44,3.75,0,.78,1.2,c,2)
      m.jewel(x0-side*1.44,3.75,.28,.52,.88,light,2)
      glow.halo(x0-side*1.44,3.75,.63,2.2,3,c)
      m.side=glow.side=0
    }
  }else{
    for(const side of [-1,1]){
      const sx=x*side,a=[sx,4.36,0],b=[sx-side*1.31,5.76,0]
      m.side=side
      m.box(sx,0,0,.32,4.6,.38,metal)
      m.side=0
      m.strip(a,b,.42,c)
      m.strip([sx-side*1.31,5.76,0],[side*.12,5.76,0],.19,c)
      for(let i=0;i<3;i++){
        const d=.67*i,y=2.24
        m.strip([sx+side*d,y-.51,.3],[sx+side*(d-.48),y,.3],.134,light)
        m.strip([sx+side*d,y+.51,.3],[sx+side*(d-.48),y,.3],.134,light)
      }
    }
    m.jewel(0,5.78,.07,.5,.75,light)
    glow.halo(0,5.78,.31,1.92,1.35,c)
  }
  if(!['seeds','seals','lyra'].includes(type))for(const side of [-1,1]){
    const a=side*x
    m.side=glow.side=side
    m.box(a,0,0,.16,4.62,.24,c,1)
    m.jewel(a,.4,0,.46,.59,light,1)
    glow.halo(a,2.13,.37,1,4,c)
    m.side=glow.side=0
    glow.quad([a-1.6,.09,-trail],[a+1.6,.09,-trail],[a+1.6,.09,trail],[a-1.6,.09,trail],c,10)
  }
  if(type!=='lyra'){
    m.quad([-x,.052,-.09],[x,.052,-.09],[x,.052,.09],[-x,.052,.09],c,1)
    glow.quad([-x,.078,-2],[x,.078,-2],[x,.078,2],[-x,.078,2],c,12)
  }
  return [m.finish(),glow.finish()]
}

const vertexShader=`
  uniform float markerTime;
  attribute vec4 tint,fx;
  attribute float support;
  varying vec3 paint,v;
  varying vec2 uv0;
  flat varying float kind;
  varying vec3 state;
  void main(){
    paint=tint.rgb/255.;
    if(fx.w>1.5&&paint.g>paint.r+.14)paint=vec3(1.,.32,.71);
    vec3 local=position;
    kind=tint.w;
    float phase=markerTime*2.+fx.w;
    if(kind==2.)local.y+=.23*sin(phase);
    if(kind==3.)local.x+=.77*sin(.82*phase);
    if(kind==11.)local.z+=.7*sin(phase)*(7.-local.y);
    if(support!=0.){
      // Two spare matrix entries carry independent signed fall phases.
      float fall=support<0.?instanceMatrix[0].w:instanceMatrix[1].w;
      float theta=clamp(fall,-1.,1.)*1.53;
      local.yz=mat2(cos(theta),sin(theta),-sin(theta),cos(theta))*local.yz;
      local.y-=max(0.,abs(fall)-1.)*12.;
    }
    v=(instanceMatrix*vec4(local,1.)).xyz;
    uv0=uv;
    state=fx.xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);
  }
`
const varying=`
  varying vec3 v,paint,state;
  varying vec2 uv0;
  flat varying float kind;
  uniform float markerTime;
`
const solidFragment=environment+varying+`
  void main(){
    float d=distance(cameraPosition,v);
    if(dissolve(d,reach*.72,reach))discard;
    vec3 n=normalize(cross(dFdx(v),dFdy(v)));
    float light=kind==0.?.45+.32*n.y+.2*n.x:1.05+.12*n.y+.24*state.x;
    vec3 hue=mix(paint*light,vec3(.88,1.,.89),state.y*.94);
    hue=mix(hue,vec3(.14,.20,.27),state.z*.7);
    gl_FragColor=sRGBTransferEOTF(vec4(fogCity(hue,d),1.));
  }
`
const auraFragment=environment+varying+`
  void main(){
    float d=distance(cameraPosition,v);
    float a=1.-smoothstep(reach*.42,reach*.81,d);
    a*=.68+.26*state.x+state.y*.85;
    a*=1.-state.z;
    if(kind==11.)a*=.42*(.6-.4*uv0.y)*(.74+.26*sin(v.y*7.+markerTime*5.));
    else if(kind==12.)a*=.36*pow(max(0.,1.-abs(uv0.y)),3.);
    else a*=.72*pow(max(0.,1.-length(uv0)),2.);
    gl_FragColor=vec4(paint*paint,a);
  }
`
export function makeMarkers(scene,uniforms){
  const u={...uniforms,markerTime:{value:0}}
  const core=new T.ShaderMaterial({uniforms:u,side:T.DoubleSide,vertexShader,fragmentShader:solidFragment})
  const aura=new T.ShaderMaterial({uniforms:u,side:T.DoubleSide,vertexShader,fragmentShader:auraFragment,
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,forceSinglePass:true})
  const types=Object.keys(palette).map(id=>{
    const nodes=gates.filter(g=>category(g.event)===id).map(g=>({...g,y:elevation(g.x,g.z)}))
    const shape=makeShape(id,nodes[0].width)
    const state=new T.InstancedBufferAttribute(new Float32Array(nodes.length*4),4).setUsage(T.DynamicDrawUsage)
    const models=shape.map((geo,i)=>{
      geo.setAttribute('fx',state)
      const mesh=new T.InstancedMesh(geo,i?aura:core,nodes.length)
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.frustumCulled=false
      scene.add(mesh)
      return mesh
    })
    models[1].instanceMatrix=models[0].instanceMatrix
    return {nodes,models,state,poses:new ChangedRows(models[0].instanceMatrix),fx:new ChangedRows(state)}
  })
  const sphere=new T.Sphere(new T.Vector3(),17)
  return (game,frustum,eco,reduced)=>{
    const events=game.events,p=game.player
    function phase(id){
      const hit=game.streets?.active.get(id)
      if(!hit)return 0
      const age=game.time-hit.at
      if(age<0||age>=regrow)return 0
      return (hit.vz<0?-1:1)*(reduced?2:Math.min(2,age*2.7))
    }
    const focus=game.daily?.status==='ready'||game.daily?.status==='running'?game.daily.target:events?.focus()
    if(!reduced)u.markerTime.value=uniforms.clock.value
    const enabled=challengeGatesActive(p,events?.enabled)
    for(const {nodes,models,state,poses,fx} of types){
      let count=0
      if(enabled)for(const g of nodes){
        const x=wrap(g.x-p.x),z=wrap(g.z-p.z)
        if(x*x+z*z>(u.reach.value+14)**2)continue
        sphere.center.set(p.x+x,g.y+3,p.z+z)
        if(!frustum.intersectsSphere(sphere))continue
        const elapsed=game.time-events.pulses[g.index]
        const solved=g.event==='seals'||g.event==='seeds'?!!(events[g.event]&(1<<g.order)):elapsed<1.6
        if(solved&&elapsed>.5&&(g.event==='seals'||g.event==='seeds'))continue
        const focusFlag=focus?.index===g.index?1:0,glow=Math.fround(clamp(1-2*elapsed,0,1))
        const fade=solved?Math.fround(clamp(elapsed*2,0,1)):0
        const beat=Math.fround(g.event==='slalom'?2*(g.order%2):g.order*.23)
        if(state.getX(count)!==focusFlag||state.getY(count)!==glow||state.getZ(count)!==fade||state.getW(count)!==beat){
          state.setXYZW(count,focusFlag,glow,fade,beat)
          fx.mark(count)
        }
        const ids=posts.get(g.index)
        const left=ids?Math.fround(phase(ids[0])):0,right=ids?Math.fround(phase(ids[1])):0
        const wx=Math.fround(sphere.center.x),wz=Math.fround(sphere.center.z),wy=Math.fround(g.y)
        const a=poses.field.array,j=count*16
        if(a[j+12]!==wx||a[j+13]!==wy||a[j+14]!==wz||a[j+3]!==left||a[j+7]!==right){
          a[j+12]=wx;a[j+13]=wy;a[j+14]=wz
          a[j+3]=left;a[j+7]=right
          poses.mark(count)
        }
        count++
      }
      poses.flush()
      fx.flush()
      for(let i=0;i<2;i++){
        const m=models[i]
        m.count=count
        m.visible=count>0&&(!i||!eco)
      }
    }
  }
}
