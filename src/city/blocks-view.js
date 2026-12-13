import * as T from 'three'
import {chunks,obstacles} from './blocks.js'
import {wrap,hash,elevation,ramps,rampLevel} from './atlas.js'
import {environment} from './paving.js'

// Both levels converge on the same shaded silhouette. Distant buildings
// are cheap, opaque and present before a detailed street tile is submitted.
const skyline=environment+`
  vec3 skylinePaint(vec3 n,float d){
    float facing=.48+.14*n.z-.1*n.x+.16*n.y;
    vec3 base=zenith*.62+vec3(.023,.011,.078)+accent*.065;
    return mix(base,haze,mix(facing,1.,smoothstep(.59*reach,horizonRange,d)));
  }
`
function distantCity(scene,u){
  const mat=new T.ShaderMaterial({uniforms:u,vertexShader:`
    varying vec3 v,n;
    void main(){
      v=(instanceMatrix*vec4(position,1.)).xyz;
      v.xz+=1920.*floor((cameraPosition.xz-instanceMatrix[3].xz)/1920.+.5);
      n=normal;
      gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);
    }`,fragmentShader:skyline+`
    varying vec3 v,n;
    void main(){
      float dist=length(v-cameraPosition);
      if(dist<reach*.55||dissolve(dist,.76*horizonRange,horizonRange))discard;
      gl_FragColor=sRGBTransferEOTF(vec4(skylinePaint(n,dist),1.));
    }`})
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),mat,obstacles.length)
  mesh.count=0
  mesh.frustumCulled=false
  const transform=new T.Matrix4()
  for(const b of obstacles){
    if(b.top<5)continue
    transform.makeScale(b.w*.997,b.h*.998,b.d*.997).setPosition(b.x,b.y+b.h*.5,b.z)
    mesh.setMatrixAt(mesh.count++,transform)
  }
  // Draw last to let the depth buffer reject covered fragments.
  mesh.renderOrder=3
  scene.add(mesh)
}
const fragment=skyline+`
  varying vec3 v,paint;
  varying vec2 streetUV;
  flat varying float kind;
  void main(){
    float dist=length(v-cameraPosition);
    vec3 n=normalize(cross(dFdx(v),dFdy(v)));
    vec3 color=paint;
    float light=.54+.3*n.y+.18*n.z-.12*n.x;
    vec2 wall=vec2(abs(n.z)>.5?streetUV.x:streetUV.y,v.y);
    float rim=1.-abs(dot(n,normalize(cameraPosition-v)));
    if(kind<.5)color*=light;
    else if(kind<1.5){
      color=color*light+.12*zenith+.16*haze*rim;
      if(abs(n.y)<.5){
        vec2 uv=wall/vec2(2.4,3.8);
        float a=fract(52.982*fract(dot(floor(uv),vec2(.06711056,.00583715))));
        float glass=stripe(wall.x,2.4,.78)*stripe(wall.y,3.8,1.);
        color+=mix(accent,vec3(1.,.51,.77),step(.74,a))*glass*(.055+.42*step(.61,a));
        color+=paint*stripe(wall.y,3.8,.12)*.57;
      }
    }else if(kind<2.5)color*=1.22;
    else if(kind<3.5){
      float dx=abs(mod(v.x+80.,160.)-80.);
      float stripe=1.-smoothstep(.085,.35,abs(mod(v.z-.59*dx+clock*4.,4.)-2.));
      color+=vec3(.31,.98,1.)*stripe*(1.-smoothstep(3.,4.,dx));
      color+=vec3(.81,.23,.55)*line(dx-6.57,.14);
    }else color*=light+.13*texture2D(rough,wall/24.).g;
    bool structure=kind==1.||kind==4.||kind==0.;
    float cutoff=structure?reach:.88*reach;
    if(dissolve(dist,cutoff*.76,cutoff))discard;
    vec3 silhouette=structure?skylinePaint(n,dist):haze;
    vec3 lit=mix(color,silhouette,smoothstep(reach*.22,cutoff*.94,dist));
    gl_FragColor=sRGBTransferEOTF(vec4(lit,1.));
  }
`
export class Geometry {
  p=[]
  c=[]
  index=[]
  quad(a,b,c,d,hex,mode=0){
    const i=this.p.length/3
    for(const pt of [a,b,c,d]){
      this.p.push(...pt)
      this.c.push(hex>>16,(hex>>8)&255,hex&255,mode)
    }
    this.index.push(i,i+1,i+2,i,i+2,i+3)
  }
  box(x,y,z,w,h,d,hex,k=0){
    const l=x-w*.5,r=x+w*.5,a=z-d*.5,b=z+d*.5,t=y+h
    const base=[[l,y,a],[l,y,b],[r,y,b],[r,y,a]],top=base.map(v=>[v[0],t,v[2]])
    for(let i=0;i<4;i++){const j=(i+1)%4;this.quad(base[i],base[j],top[j],top[i],hex,k)}
    this.quad(...top,hex,k)
    this.quad(...base,hex,k)
  }
  finish(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3))
    g.setAttribute('tint',new T.Uint8BufferAttribute(this.c,4))
    g.setIndex(this.index)
    return g
  }
}
function obstacle(m,b){
  const {x,y,z,w,d,h,kind,top:t,serial:i}=b
  const neon=[0xff538e,0x68ffed,0xffbc62,0x66ccff,0xd18aff][i%5]
  const stone=kind==='column'||kind==='marble'
  const city=['tower','crown','rib','roof','atrium'].includes(kind)
  if(stone){
    m.box(x,y,z,w,h,d,0xffe6d1,4)
    for(const a of [y+.12,t-.8])m.box(x,a,z,w+1,.84,d+1,0xecc298)
    m.box(x,t-.99,z,w+.14,.21,d+.14,0xffcd7f,2)
  }else if(city){
    m.box(x,y,z,w,h,d,[0x30285d,0x301b49,0x143457,0x1e2346][i%4],1)
    m.box(x,t-.49,z,w+.12,.38,d+.12,neon,2)
    if(kind==='crown'||kind==='tower'){
      m.box(x,t,z,w*.63,4,d*.78,0x28214b,1)
      m.box(x,t+4,z,.3,7,.3,neon,2)
    }
    for(const side of [-1,1]){
      m.box(x+side*(w/2-.57),y,z,.28,h,d+.1,neon,2)
      if(kind==='rib'){
        for(let i=0;i<9;i++)m.box(x+side*w/2,y,z-d*.5+i*d/8,.27,h,.25,0x79ffeb,2)
        for(const y0 of [y+.58,t-1])m.box(x+side*w/2,y0,z,.21,.23,d,0xf2619f,2)
      }
    }
    if(kind==='atrium'||kind==='roof'){
      m.box(x,t-.09,z,w,.1,d,0x281e47)
      for(const s of [-1,1])m.box(x+6.6*s,t+.013,z,.22,.02,d,0xffc247,2)
    }
  }else{
    m.box(x,y,z,w,h,d,0x354070)
    m.box(x,t,z,.7*w,.28*h,.7*d,0x2d1f58)
    m.box(x,t,z,w+.08,.45,d+.08,neon,2)
  }
}
function jump(m,r){
  const dark=0x291e55
  for(let i=0;i<18;i++){
    const a=r.z+i*r.d/18,b=r.z+(i+1)*r.d/18
    const ya=rampLevel(r,a),yb=rampLevel(r,b)
    const l=r.x-r.w/2,h=r.x+r.w/2
    m.quad([l,ya,a],[l,yb,b],[h,yb,b],[h,ya,a],dark,3)
    for(const x of [l,h]){
      m.quad([x,ya,a],[x,yb,b],[x,r.base,b],[x,r.base,a],dark,1)
      m.quad([x,ya+.19,a],[x,yb+.19,b],[x,yb-.05,b],[x,ya-.05,a],0x57ffe9,2)
    }
  }
  m.box(r.x,r.base,r.z,r.w,r.h,.14,0x152151)
}
export function makeBlocks(scene,u){
  distantCity(scene,u)
  const mat=new T.ShaderMaterial({uniforms:u,side:T.DoubleSide,
    vertexShader:`attribute vec4 tint;
      varying vec3 v,paint;
      varying vec2 streetUV;
      flat varying float kind;
      void main(){
        v=(modelMatrix*vec4(position,1.)).xyz;
        streetUV=position.xz;
        paint=tint.rgb/255.;
        kind=tint.w;
        gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);
      }`,fragmentShader:fragment})
  const list=chunks.map(c=>{
    const mesh=new Geometry()
    for(const b of c.solids)obstacle(mesh,b)
    for(const r of ramps)if(r.x>=c.x-80&&r.x<c.x+80&&r.z>=c.z-80&&r.z<c.z+80)jump(mesh,r)
    for(let i=0;i<4;i++){
      const side=i%2?1:-1
      const x=c.x+side*67.5,z=c.z+(i<2?41:-41)
      if(x< -500&&z>390)continue
      const y=elevation(x,z)
      mesh.box(x,y,z,.19,7,.19,0x211549)
      mesh.box(x,y+7,z,.22,.14,3,side===1?0x48fbff:0xff408e,2)
    }
    const item=new T.Mesh(mesh.finish(),mat)
    item.geometry.computeBoundingSphere()
    scene.add(item)
    return item
  })
  return p=>{
    for(let i=0;i<chunks.length;i++){
      const c=chunks[i],mesh=list[i]
      const dx=wrap(c.x-p.x),dz=wrap(c.z-p.z)
      const sphere=mesh.geometry.boundingSphere
      mesh.position.set(p.x+dx-c.x,0,p.z+dz-c.z)
      const x=dx+sphere.center.x-c.x,z=dz+sphere.center.z-c.z
      mesh.visible=x*x+z*z<(u.reach.value+sphere.radius+13)**2
    }
  }
}
