import * as T from 'three'
import {fadeBatch,put,flush} from './visibility.js'

// Each stone, pointed arch and sheet of glass is baked into the prototype.
// The glass carries its own local coordinates for the cut lead and tracery.
const rock=0,slate=1,brass=2,light=3,lancet=4,rose=5
function sculpture(){
  const xyz=[],panel=[]
  function tri(a,b,c,finish){
    for(const v of [a,b,c]){
      xyz.push(v[0],v[1],v[2])
      panel.push(v[3]||0,v[4]||0,finish)
    }
  }
  function quad(a,b,c,d,finish){
    tri(a,b,d,finish)
    tri(b,c,d,finish)
  }
  function column(x,y,z,w,h,d,finish=rock,taper=1,n=4){
    const point=(i,k)=>{
      const a=(i-.5)*Math.PI*2/n
      const radius=.5*(k?taper:1)/Math.cos(Math.PI/n)
      return [x+radius*w*Math.sin(a),y+k*h,z+radius*d*Math.cos(a)]
    }
    for(let i=0;i<n;i++){
      const a=point(i,0),b=point(i+1,0),c=point(i+1,1),e=point(i,1)
      if(taper)quad(a,b,c,e,finish)
      else tri(a,b,c,finish)
      if(taper&&i>0&&i<n-1)tri(point(0,1),e,c,finish)
    }
  }
  // A pair of slightly offset circles gives a pointed, rather than round,
  // rib. The inset ribbon of metal follows exactly the same profile.
  function rib(x,y,z,r,h,w,d,finish,segments=8){
    for(const side of [-1,1]){
      function p(i,edge,front){
        const a=i/segments*Math.PI/3
        return [x+side*((2*r+edge)*Math.cos(a)-r),y+(h/.8660254+edge)*Math.sin(a),z+front]
      }
      for(let i=0;i<segments;i++){
        quad(p(i,0,d),p(i+1,0,d),p(i+1,w,d),p(i,w,d),finish)
        if(d>0){
          quad(p(i,0,0),p(i+1,0,0),p(i+1,0,d),p(i,0,d),finish)
          quad(p(i,w,0),p(i,w,d),p(i+1,w,d),p(i+1,w,0),finish)
          quad(p(i,0,0),p(i,w,0),p(i+1,w,0),p(i+1,0,0),finish)
        }
      }
    }
  }
  function glass(x,y,z,w,h,kind=lancet,side=0){
    const p=(u,v)=>[x+(side?0:u*w*.5),y+v*h,z+(side?u*w*.5:0),u,v]
    quad(p(-1,0),p(1,0),p(1,1),p(-1,1),kind)
  }
  function pinnacle(x,y,z,w,h){
    column(x,y,z,w*1.35,.17*w,w*1.35,brass)
    column(x,y+.17*w,z,w,.73*h,w,slate,.12,6)
    column(x,y+.73*h,z,.24*w,h*.27,.24*w,light,0)
  }
  function finish(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    g.setAttribute('panel',new T.Float32BufferAttribute(panel,3))
    g.computeVertexNormals()
    return g
  }
  return {column,rib,glass,pinnacle,quad,tri,finish}
}

function basilica(){
  const {column,rib,glass,pinnacle,finish}=sculpture()
  column(0,-7,0,13,9,16)
  column(0,2,0,11.8,13.8,15)
  column(0,15.8,0,12.4,.4,15.4,brass)
  column(0,16.2,0,12,8.4,15,slate,.05)
  column(0,24.5,.1,.76,4.4,.76,brass,0)
  glass(0,9.3,7.67,6.1,6.1,rose)
  // Four heavy buttresses along the nave carry the pinnacles.
  for(const side of [-1,1]){
    for(let i=0;i<4;i++){
      const z=7-i*4.68
      column(6*side,-6,z,1.66,18,1.14,rock,.6)
      column(6*side,12,z,.76,4.5,.83,slate)
      pinnacle(6*side,16.5,z,.86,4.8)
      if(i<3)glass(6.07*side,3.8,z-2.27,3,10.6,lancet,side)
    }
    const x=side*4.5
    column(x,-5,7.28,2.38,24,2.65)
    column(x,18.75,7.28,2.85,.64,3.15,slate)
    column(x,19.39,7.28,2.04,3.8,2.3)
    glass(x,19.55,8.47,1.33,3.32)
    glass(x,4,8.67,1.44,12)
    pinnacle(x,23.19,7.28,2.4,10.5)
    column(2.5*side,-2,7.92,.34,7,.6,slate)
    column(2.5*side,4.8,7.92,.54,.24,.84,brass)
    glass(1.34*side,1,7.64,1.7,5.25)
  }
  glass(0,1,7.64,.86,6.82)
  rib(0,5,7.53,2.28,4,.45,.75,slate)
  rib(0,5,8.3,2.35,4.06,.08,0,brass)
  rib(0,13.1,7.53,3.08,4.4,.46,.54,slate)
  return finish()
}

function belfry(){
  const {column,glass,pinnacle,finish}=sculpture()
  column(0,-7,0,6.3,21,6.3,rock,.77,8)
  column(0,14,0,5.9,.8,5.9,slate,1,8)
  column(0,14.8,0,5.25,.25,5.25,brass,1,8)
  column(0,15.05,0,4.8,6.65,4.8,rock,1,8)
  // The face is at |x/z|=2.4. Keep enough relief for the smaller city
  // instances at the cinematic camera's .1 m near plane.
  glass(0,15.41,2.64,1.85,5.72)
  for(const s of [-1,1]){
    glass(s*2.64,15.41,0,1.85,5.72,lancet,s)
    for(const t of [-1,1]){
      column(s*1.98,12,t*1.98,.49,9.91,.49,slate)
      pinnacle(s*1.98,21.91,t*1.98,.78,5)
    }
  }
  pinnacle(0,21.7,0,4.48,15.75)
  return finish()
}

function choir(){
  const {column,glass,rib,pinnacle,finish}=sculpture()
  for(const s of [-1,1]){
    const x=s*13
    column(x,-8,0,3.08,20,3.08,rock,.69,6)
    column(x,12,0,2.8,.46,2.8,brass,1,6)
    column(x,12.46,0,2.2,7.5,2.2)
    glass(x,2,1.55,1.54,8.5)
    glass(x,13,1.33,1.57,6.4)
    pinnacle(x,19.96,0,2.7,10)
    for(let i=0;i<3;i++){
      const dx=s*(11.22-i*1.72)
      column(dx,16+i*1.83,0,.29,5.4-i*.38,.36,slate)
      pinnacle(dx,21.4+i*1.45,0,.52,3.7)
    }
  }
  rib(0,12,-.57,12.6,12.6,.81,1.14,slate,16)
  rib(0,12,.62,12.73,12.73,.14,0,light,16)
  rib(0,12,0,12.35,11.35,.23,.26,brass,16)
  rib(0,16,0,12.94,15,.34,.25,slate,16)
  glass(0,24.9,.66,5.6,5.6,rose)
  pinnacle(0,30.5,0,.81,5.7)
  return finish()
}

const vertex=`
  attribute vec3 panel;
  varying vec3 pane, normalV, world;
  void main(){
    world=(instanceMatrix*vec4(position,1.)).xyz;
    normalV=normalize(mat3(instanceMatrix)*normal);
    pane=panel;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
  }
`
const fragment=`
  varying vec3 pane, normalV, world;
  uniform vec3 horizonColor;
  uniform float strength,clock,range,detail;
  #ifdef DROWNED_COURT
  uniform float bellStrike;
  #endif
  uniform sampler2D rough;
  void main(){
    float dist=length(world-cameraPosition);
    vec3 n=gl_FrontFacing?normalV:-normalV;
    if(dot(n,cameraPosition-world)<0.)n=-n;
    float moon=max(0.,dot(n,normalize(vec3(-.69,.55,-.52))));
    float rim=1.-abs(dot(n,normalize(world-cameraPosition)));
    vec3 gold=vec3(1.,.69,.24),aqua=vec3(.11,.92,.97);
    vec3 color=vec3(.028,.039,.096)+moon*vec3(.105,.286,.323);
    color+=rim*rim*vec3(.052,.15,.23);
    if(pane.z<2.5){
      vec2 uv=vec2(world.x+world.z,world.y);
      float stone=texture2D(rough,uv*.046).g;
      color*=.62+.77*stone;
      if(pane.z>.5)color+=vec3(.04,.081,.12);
      if(pane.z>1.5)color=gold*(.31+.46*moon+.41*rim);
      if(detail>.5){
        float shimmer=texture2D(rough,uv*vec2(.028,.058)+clock*.008).g;
        color+=aqua*.115*exp(-abs(shimmer-.52)*31.);
      }
    }else if(pane.z<3.5)color=mix(gold,aqua,moon);
    else {
      vec2 p=pane.xy;
      float footprint=length(fwidth(p));
      float aa=max(.013,footprint);
      float lead=0.,hot=0.,edge=0.;
      if(pane.z<4.5){
        float x=abs(p.x);
        float a=length(vec2(x+1.,max(0.,p.y-.69)*5.59));
        if(a>2.)discard;
        float frame=2.-a;
        float yy=p.y*5.4;
        float lozenge=abs(2.*abs(fract(yy)-.5)+abs(x-.5)*1.8-1.);
        lead=min(min(x,abs(x-.63)),lozenge);
        hot=smoothstep(.13,.41,.42-abs(x-.36))*pow(.5+.5*cos(yy*6.283),2.);
        edge=min(frame,p.y*5.);
      }else{
        p.y=2.*p.y-1.;
        float r=length(p);
        if(r>1.)discard;
        float a=atan(p.y,p.x);
        float petal=abs(sin(a*6.));
        float star=.6+.19*cos(a*12.);
        lead=min(abs(r-star),min(r*petal,abs(r-.31)));
        hot=smoothstep(.1,.91,petal)+1.-smoothstep(.0,.28,r);
        edge=1.-r;
      }
      // When tracery is smaller than a pixel, converge to the tint of the
      // panel instead of alternating between individual lead lines.
      float pattern=1.-smoothstep(.055,.185,footprint);
      float paneLight=smoothstep(.025-aa,.052+aa,lead);
      color=mix(aqua,vec3(.5,.32,1.),.19+.23*sin(23.*p.y));
      color=mix(color,gold,mix(.32,min(1.,hot),pattern));
      float glow=.64+.33*mix(.68,paneLight,pattern);
      #ifndef DROWNED_COURT
        glow+=.14*sin(clock*1.21+world.y*.82);
      #endif
      color*=glow;
      color=mix(color,vec3(1.,.89,.51),1.-smoothstep(.015,.065+aa,edge));
      color*=mix(.78,.39+.61*smoothstep(.014-aa,.026+aa,lead),pattern);
    }
    #ifdef DROWNED_COURT
      float v=.5+.5*cos(.097*world.y+clock*.4);
      float lantern=pow(max(0.,1.-abs(world.y-3.)/12.),2.)*(.54+.46*cos(world.z*.39269));
      if(pane.z<2.5){
        vec2 uv=vec2(world.x+world.z,world.y)*vec2(.52,.98);
        uv.x+=.5*mod(floor(uv.y),2.);
        vec2 edge=abs(fract(uv)-.5);
        color*=1.-.33*smoothstep(.441,.505,max(edge.x,edge.y))*(1.-smoothstep(16.,65.,dist));
        color+=vec3(.11,.031,.13)*rim+vec3(.12,.02,.15)*v*.39;
        color+=vec3(.33,.145,.041)*lantern;
      }else if(pane.z>3.5){
        float stain=.39+.23*cos(.097*world.y);
        color=mix(color,vec3(color.b,color.r*.43,color.g),stain);
        color+=vec3(.31,.18,.23)*bellStrike;
      }else color+=vec3(.93,.43,.13)*(.26+bellStrike);
    #endif
    float fog=smoothstep(14.,range,dist);
    vec3 sky=mix(color,horizonColor,1.-strength*(1.-fog));
    gl_FragColor=sRGBTransferEOTF(vec4(sky,1.));
  }
`

// City landmarks use the same stonework, tracery and lighting as Moonfall.
// These sculptures are immutable. fadeBatch gives every instance group
// its own visibility attribute while keeping the large vertex arrays shared.
function sharedStone(build){
  let geometry
  return ()=>geometry??=build()
}
export const abbeyKit={sculpture,basilica:sharedStone(basilica),belfry:sharedStone(belfry),choir:sharedStone(choir),
  vertex,fragment,rock,slate,brass,light,lancet,rose}

export function makeAbbey(scene,u,at){
  const uniforms={...u,strength:{value:0},range:{value:249}}
  const material=new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide})
  const pools=[]
  function batch(g,n){
    const mesh=new T.InstancedMesh(g,material,n)
    mesh.frustumCulled=false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    pools.push(fadeBatch(mesh))
    scene.add(mesh)
    return mesh
  }
  const nave=batch(abbeyKit.basilica(),22),tower=batch(abbeyKit.belfry(),52),arch=batch(abbeyKit.choir(),4)
  const matrix=new T.Object3D()
  let far=0,lift=0
  function place(mesh,d,x,h,w,yaw,roll=0){
    if(d< -20||d>far||mesh.count>=mesh.instanceMatrix.count)return
    at(d,x,matrix.position)
    matrix.position.y+=h+lift
    matrix.rotation.set(0,yaw+at.yaw(d),roll,'YXZ')
    matrix.scale.setScalar(w)
    if(mesh===arch&&u.wide.value)matrix.scale.x*=1.85
    matrix.updateMatrix()
    put(mesh,matrix.matrix,at.depth(d),far)
  }
  return function update(player,strength,eco,menu,range){
    for(const mesh of pools){mesh.count=0;mesh.visible=strength>.002}
    if(strength<=.002)return
    uniforms.strength.value=strength
    uniforms.range.value=far=range
    lift=-53*(1-strength)*(1-strength)
    const s=player.s
    if(menu){
      for(let side=-1;side<=1;side+=2){
        place(nave,side===1?38:44,side*27,0,.99,-side*.28)
        place(tower,side===1?22:34,side*16,-4,.79,-side*.19)
        place(tower,72,side*49,-2,1.72,-side*.27)
        place(nave,91,side===1?52:side*25,-2,1.43,-side*.45)
      }
    }else{
      for(let i=Math.floor((s-52)/39);i*39<s+far+16;i++){
        for(let side=-1;side<=1;side+=2){
          const d=i*39+side*7-s
          const r=.5+.5*Math.sin(i*17.64+side*3.86)
          const spire=.5+.5*Math.cos(i*2.35-side*.96)
          place(nave,d,side*(24+8*r),-2+3*spire,.86+.37*r,-side*(.18+r*.39))
          place(tower,d+19,side*(16.8+4*r),-4+5*spire,.66+.45*spire,-side*(.14+.43*r))
          if(!eco){
            place(tower,d-7,side*(44+r*9),-3,1.23+r*.86,-side*.28)
            if((i+side)%3===0)place(tower,d+5,side*31,65+8*r,.91,-side*.37,Math.PI)
          }
        }
        if(i%4===2||i%4===-2)place(arch,i*39+15-s,0,0,1,0)
      }
    }
    for(const mesh of pools)flush(mesh)
  }
}
