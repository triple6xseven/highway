import {
  AdditiveBlending,BackSide,BoxGeometry,BufferGeometry,Color,CylinderGeometry,
  Float32BufferAttribute,Group,Mesh,MeshBasicMaterial,PerspectiveCamera,Points,
  PointsMaterial,Scene,ShaderMaterial,SphereGeometry
} from 'three'
import {groundHeight,obstaclePose,platformAt} from './engine.js'
import {earthTexture} from './earth.js'

const ink={
  deck:0x263346,steel:0x536e87,panel:0x344961,dark:0x142232,white:0xe9f3f5,
  yellow:0xf9bd57,amber:0xff9f50,blue:0x72d9ff,mint:0x7ff5d3,red:0xff654b
}
const roomPaint=[0x5bc4f3,0xfcba65,0x88e9c9,0xfc9b78,0x94bff9,0x79f7e0]
const values=Object.values(ink)
const palette=new Map([...values,...roomPaint].map(key=>[key,new Color(key)]))
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))
const exp=(base,value,blend)=>base+(value-base)*blend
const limit=(a,fallback=0)=>Number.isFinite(a)?a:fallback

// Positions are track-relative [x, y, positive station], converted exactly
// once to Three coordinates. Opaque platform sections stay a single draw.
function faces(){
  const coords=[],tones=[]
  function vertex([x,y,s],paint,shade){
    coords.push(x,y,-s)
    const dye=palette.get(paint)??new Color(paint)
    tones.push(dye.r*shade,dye.g*shade,dye.b*shade)
  }
  function quad(a,b,c,d,paint,shade=1){
    for(const p of [a,b,c,a,c,d])vertex(p,paint,shade)
  }
  function box(x,y,s,w,h,d,color){
    const l=x-w*.5,r=x+w*.5,b=y-h*.5,t=y+h*.5,f=s-d*.5,k=s+d*.5
    quad([l,t,f],[r,t,f],[r,t,k],[l,t,k],color,1.10)
    quad([l,b,k],[r,b,k],[r,b,f],[l,b,f],color,.61)
    quad([l,b,f],[r,b,f],[r,t,f],[l,t,f],color,.90)
    quad([r,b,k],[l,b,k],[l,t,k],[r,t,k],color,.78)
    quad([l,b,k],[l,b,f],[l,t,f],[l,t,k],color,.65)
    quad([r,b,f],[r,b,k],[r,t,k],[r,t,f],color,.98)
  }
  function bevel(x,y,s,w,h,d,color){
    const l=x-w*.5,r=x+w*.5,f=s-d*.5,k=s+d*.5
    const a=[l+.20,y,f],b=[r-.20,y,f],c=[r,y,k-.20],dd=[l,y,k-.20]
    const A=[l+.45,y+h*.68,f+.32],B=[r-.45,y+h*.68,f+.32],
      C=[r-.32,y+h,k-.28],D=[l+.32,y+h,k-.28]
    quad(A,B,C,D,color,1.12)
    quad(a,b,B,A,color,.89)
    quad(c,dd,D,C,color,.75)
    quad(dd,a,A,D,color,.78)
    quad(b,c,C,B,color,.94)
  }
  function mesh(name){
    const geo=new BufferGeometry()
    geo.setAttribute('position',new Float32BufferAttribute(coords,3))
    geo.setAttribute('color',new Float32BufferAttribute(tones,3))
    return Object.assign(new Mesh(geo,new MeshBasicMaterial({vertexColors:true,toneMapped:false})),{name})
  }
  return {quad,box,bevel,mesh}
}
function deckMesh(track){
  const half=track.width*.5
  const body=faces()
  for(const [index,platform] of track.platforms.entries()){
    const color=roomPaint[index%roomPaint.length]
    const y=s=>groundHeight(track,s,platform)
    const p=(s,x,h=0)=>[x,y(s)+h,s]
    const band=(s,t,x,r,h,dye)=>body.quad(p(s,x,h),p(s,r,h),p(t,r,h),p(t,x,h),dye)
    const r=track.ramps.find(item=>item.from>=platform.from&&item.to<=platform.to)
    // Split only at physical slope or module boundaries. Marking surfaces
    // are on the same station samples as the tyre contact, not a flat decal.
    const all=new Set([platform.from,platform.to])
    for(let s=platform.from+6;s<platform.to;s+=6)all.add(s)
    if(r){all.add(r.from);all.add(r.to)}
    const stations=[...all].sort((a,b)=>a-b)
    for(let i=1;i<stations.length;i++){
      const s=stations[i-1],t=stations[i],ramp=r&&s>=r.from&&t<=r.to
      const end=(t>=platform.to-10&&index<track.platforms.length-1)
      const floor=ramp?0x4b504a:i%4===0?ink.panel:ink.deck
      band(s,t,-half,half,0,floor)
      for(const sign of [-1,1]){
        const x=sign*half,inset=sign*(half-.27)
        const left=Math.min(x,inset),right=Math.max(x,inset)
        band(s,t,left,right,.027,end?ink.amber:color)
        body.quad(p(s,x,-.92),p(t,x,-.92),p(t,x,0),p(s,x,0),ink.steel)
        body.quad(p(t,x,-.92),p(s,x,-.92),p(s,x,0),p(t,x,0),ink.steel)
      }
      body.quad(p(s,half,-.88),p(s,-half,-.88),p(t,-half,-.88),p(t,half,-.88),ink.dark)
      if(!ramp&&i%2===0)band(s+.15,Math.min(t,s+2.55),-.067,.067,.030,color)
      if(!ramp&&i%3===0){
        // Recessed-looking access grates and thin edge runway dashes.
        // Keep the rubbered centre of the runway plain for hazard silhouettes.
        for(const k of [-1,1]){
          const x=k*(half-.80)
          band(s+.23,Math.min(t,s+1.88),x-.12,x+.12,.028,ink.steel)
          band(s+.36,Math.min(t,s+.66),x-.18,x+.18,.030,ink.white)
        }
      }
    }
    for(const [s,k] of [[platform.from,-1],[platform.to,1]]){
      const ps=[p(s,-half,-.90),p(s,half,-.90),p(s,half,0),p(s,-half,0)]
      if(k<0)ps.reverse()
      body.quad(...ps,k===1?ink.amber:color)
      // Broad, clearly separated landing stripes at every gap.
      const a=k===-1?s+.15:s-1.42,b=k===-1?s+1.30:s-.13
      for(let x=-half+.25;x<half-.28;x+=.92)band(a,b,x,Math.min(half-.25,x+.58),.033,k===1?ink.yellow:ink.white)
    }
    if(r){
      for(let s=r.from+2.4;s<r.to-2.0;s+=3.8)for(const k of [-1,1]){
        const x=k*(half-1.25)
        const a=p(s,x-.68,.042),b=p(s,x+.68,.042),c=p(s+1.12,x+.67,.042),d=p(s+1.76,x,.042)
        body.quad(a,b,c,d,ink.yellow)
        body.quad(d,c,p(s+2.04,x+.67,.042),p(s+2.65,x,.042),ink.yellow,.95)
      }
    }
    // Segment-specific station silhouette above the safety edge. These
    // structures are entirely off the simulated deck, not pretend obstacles.
    const st=platform.from+(index===0?14:index===5?50:34), h=y(st)
    const k=index%2===0?-1:1, x=k*(half+4.8)
    body.box(x,h-1.31,st,7.8,1.03,13,ink.dark)
    body.box(x,h+1.5,st,5.25,4.52,10.2,ink.steel)
    body.box(x,h+4.02,st,5.86,.51,10.6,ink.white)
    body.box(x-k*2.7,h+2.86,st,.22,.71,8.92,color)
    body.box(x,h+4.59,st,1.17,.71,3.8,ink.dark)
    if(index===0){
      // Low folded solar wings are recognizably orbital equipment rather
      // than city boxes silhouetted against the planet.
      for(const sign of [-1,1]){
        const u=x+k*4.22,z=st+sign*5.58,w=7.8,d=5.28,y=h+2.94
        body.box(u,y-.28,z,w*.95,.48,.48,ink.steel)
        body.quad([u-w/2,y,z-d/2],[u+w/2,y-.26,z-d/2],[u+w/2,y+1.28,z+d/2],
          [u-w/2,y+1.54,z+d/2],0x284d79)
        for(let i=0;i<5;i++){
          const a=u-w/2+.24+i*1.52
          body.quad([a,y+.06,z-d/2],[a+.09,y+.055,z-d/2],[a+.09,y+1.58,z+d/2],
            [a,y+1.585,z+d/2],color)
        }
      }
      body.box(x,h+6.6,st,1.12,6.04,1.06,ink.steel)
      body.box(x,h+9.72,st,1.42,.51,1.30,color)
      body.box(x,h+10.80,st,.22,2.4,.28,ink.white)
    }else if(index===1||index===4){
      for(const side of [-1,1]){
        const u=x+side*2.67,z=st+side*3.1
        body.box(u,h+5.23,z,3.79,.16,7.1,0x264f78)
        for(let a=-2;a<=2;a++)body.box(u,h+5.33,z+1.31*a,3.82,.048,.077,color)
      }
    }else if(index===3){
      for(const side of [-1,1]){
        const u=k*(half+9.4),z=st+side*5.7
        body.box(u,h+5.5,z,.63,14.4,.78,ink.steel)
        body.box(u-k*3.0,h+11.72,z,6.45,.38,.54,ink.yellow)
        body.box(u-k*6.05,h+10.3,z,.41,2.52,.5,color)
      }
    }else{
      body.box(x,h+6.6,st,1.21,6.04,1.18,ink.steel)
      body.box(x,h+9.72,st,1.52,.62,1.48,color)
      body.box(x,h+10.80,st,.26,2.4,.28,ink.white)
    }
    const braces=[platform.from+8,(platform.from+platform.to)*.5,platform.to-10]
    for(const s of braces){
      const h=y(s)
      body.box(0,h-1.23,s,half*1.95,.42,1.62,ink.steel)
      for(const k of [-1,1]){
        body.box(k*(half-1.87),h-2.78,s,1.95,2.91,1.36,ink.steel)
        body.box(k*(half-1.05),h-3.63,s,2.25,.42,1.57,color)
      }
    }
  }
  function gate(s,color,finish=false){
    const platform=platformAt(track,s)
    if(!platform)return
    const y=groundHeight(track,s,platform)
    for(const sign of [-1,1]){
      const x=sign*(half+.70)
      body.box(x,y+3.01,s,.70,6.46,.90,ink.steel)
      body.box(x-sign*.37,y+3.46,s,.15,4.37,1.03,color)
      body.box(x,y+5.87,s,.99,.73,1.28,color)
    }
    body.box(0,y+6.40,s,half*2+2.07,.73,.96,ink.dark)
    body.box(0,y+6.39,s-.52,half*2+.71,.24,.14,color)
    if(finish){
      for(let x=-half;x<half;x+=.7){
        const i=Math.round((x+half)/.7)
        for(let j=0;j<2;j++)body.quad([x,y+.025,s+j*.60],[Math.min(half,x+.70),y+.025,s+j*.60],
          [Math.min(half,x+.70),y+.025,s+.60+j*.60],[x,y+.025,s+.60+j*.60],(i+j)%2?ink.dark:ink.white)
      }
    }
  }
  for(const {s} of track.checkpoints)gate(s,ink.mint)
  gate(track.finish,ink.blue,true)
  return body.mesh('ORBIT · opaque station decks')
}
function hazardMesh(item){
  const m=faces(),{width:w,depth:d,height:h}=item
  const outer=item.style==='sweep'?ink.red:ink.amber
  const top=item.style==='scanner'?ink.yellow:outer
  m.box(0,h*.40,0,w,h*.80,d,outer)
  m.box(0,h*.90,0,w*.87,h*.20,d*.82,top)
  m.box(0,h*.46,-d*.506,w*.87,h*.20,.031,ink.dark)
  m.box(0,h*.46,d*.506,w*.87,h*.20,.031,ink.dark)
  for(const s of [-d*.53,d*.53]){
    for(const a of [-.365,-.16,.045,.25])m.box(w*a,h*.49,s,w*.124,h*.18,.026,ink.yellow)
  }
  for(const k of [-1,1]){
    m.box(w*k*.464,h*.75,0,w*.11,h*.16,d*.84,ink.yellow)
    if(item.style==='pod')m.box(w*k*.367,h*1.02,0,w*.085,.056,d*.57,ink.white)
    else if(item.style==='scanner'){
      m.box(w*k*.32,h*.89,0,w*.22,h*.11,d*.70,ink.dark)
      m.box(w*k*.32,h*.95,-d*.17,w*.19,h*.094,d*.36,ink.red)
    }else m.box(w*k*.49,h*.46,0,.044,h*.38,d*1.03,ink.dark)
  }
  return m.mesh('ORBIT · '+(item.style??'hazard')+' '+item.s)
}
function driverMesh(){
  const root=new Group()
  const chassis=faces()
  chassis.bevel(0,.29,0,1.28,.22,2.18,ink.white)
  chassis.bevel(0,.51,.025,.87,.40,1.02,0x47638c)
  chassis.box(0,.36,-1.082,1.04,.13,.09,ink.dark)
  chassis.box(0,.32,1.072,.96,.16,.09,ink.dark)
  chassis.box(0,.42,-.92,1.24,.076,.20,ink.blue)
  chassis.box(0,.42,.90,.30,.080,.41,ink.yellow)
  for(const k of [-1,1]){
    chassis.box(k*.43,.48,-1.044,.24,.11,.095,ink.red)
    chassis.box(k*.43,.36,1.045,.24,.10,.079,ink.white)
    chassis.box(k*.59,.37,0,.12,.17,1.07,ink.blue)
  }
  root.add(chassis.mesh('ORBIT · ceramic courier'))
  const tyre=new CylinderGeometry(.265,.265,.22,10)
  tyre.rotateZ(Math.PI/2)
  const tyres=new MeshBasicMaterial({color:0x141d2a,toneMapped:false})
  for(const x of [-.57,.57])for(const z of [-.63,.67]){
    const wheel=new Mesh(tyre,tyres)
    wheel.position.set(x,.265,z)
    root.add(wheel)
  }
  root.name='ORBIT · local driver'
  return root
}
function starfield(){
  const p=[],t=[]
  let seed=3187
  const next=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let i=0;i<850;i++){
    const a=next()*Math.PI*2,y=2*next()-1,r=Math.sqrt(1-y*y),d=14_000+next()*1100
    p.push(r*Math.cos(a)*d,y*d,r*Math.sin(a)*d)
    const l=.26+.74*next()**3
    t.push(l*.67,l*.79,l)
  }
  const geo=new BufferGeometry()
  geo.setAttribute('position',new Float32BufferAttribute(p,3))
  geo.setAttribute('color',new Float32BufferAttribute(t,3))
  return Object.assign(new Points(geo,new PointsMaterial({size:1.55,sizeAttenuation:false,vertexColors:true,toneMapped:false})),
    {name:'ORBIT · fixed star field',frustumCulled:false})
}
function globe(){
  const earth=new Group()
  earth.name='ORBIT · Earth'
  const spin=new SphereGeometry(3600,72,48)
  const land=new Mesh(spin,new MeshBasicMaterial({map:earthTexture(),toneMapped:false}))
  land.name='ORBIT · continents'
  land.rotation.y=-1.60
  const haze=new Mesh(spin,new ShaderMaterial({side:BackSide,transparent:true,depthWrite:false,blending:AdditiveBlending,
    vertexShader:`
    varying vec3 normalView;
    varying vec3 view;
    void main(){
      vec4 p=modelViewMatrix*vec4(position,1.);
      normalView=normalMatrix*normal;
      view=-p.xyz;
      gl_Position=projectionMatrix*p;
    }`,
    fragmentShader:`
    varying vec3 normalView;
    varying vec3 view;
    void main(){
      float edge=pow(1.-abs(dot(normalize(normalView),normalize(view))),4.8);
      gl_FragColor=vec4(.16,.58,.98,edge*.76);
    }`}))
  haze.name='ORBIT · atmosphere'
  haze.scale.setScalar(1.014)
  earth.add(land,haze)
  return {earth,land}
}

export function makeOrbitView(track){
  const scene=new Scene()
  scene.name='ORBIT PASS'
  scene.background=new Color(0x040a18)
  const camera=new PerspectiveCamera(65,1,.20,18000)
  const planet=globe(),stars=starfield(),car=driverMesh(),deck=deckMesh(track)
  const movers=track.obstacles.map(data=>({data,mesh:hazardMesh(data)}))
  scene.add(stars,planet.earth,deck,car,...movers.map(({mesh})=>mesh))
  const pose={}
  let lastStation=null,lastHearts=null,disposed=false
  function update(snapshot,dt=0,viewport){
    if(disposed)return
    const x=limit(snapshot.x),s=limit(snapshot.s),y=limit(snapshot.y),v=limit(snapshot.vs),vx=limit(snapshot.vx),time=limit(snapshot.elapsed)
    const width=viewport?.width??viewport?.x,height=viewport?.height??viewport?.y
    if(width>0&&height>0){
      const aspect=width/height,fov=aspect<1?71:61
      if(camera.aspect!==aspect||camera.fov!==fov){
        camera.aspect=aspect
        camera.fov=fov
        camera.updateProjectionMatrix()
      }
    }
    const blend=lastStation===null||lastHearts!==snapshot.hearts||Math.abs(lastStation-s)>16?
      1:1-Math.exp(-11*clamp(limit(dt,1/60),1/240,.12))
    lastStation=s;lastHearts=snapshot.hearts
    const floor=groundHeight(track,s)
    const anchorY=Math.max(y,floor??y,-5)
    car.position.set(x,y+.012,-s)
    car.rotation.y=clamp(-vx*.020,-.23,.23)
    car.rotation.z=clamp(-vx*.011,-.14,.14)
    car.rotation.x=snapshot.airborne?clamp(limit(snapshot.vy)*.016,-.17,.23):floor===null?0:
      Math.atan(((groundHeight(track,s+.24)??floor)-floor)/.24)
    camera.position.set(exp(camera.position.x,x*.66,blend),exp(camera.position.y,anchorY+6.45,blend),
      exp(camera.position.z,-s+9.9+Math.min(v*.044,1.35),blend))
    camera.lookAt(x*.42,Math.max(-2,anchorY-.65),-s-19.8)
    planet.earth.position.set(-1590,-2540,-5630-s*.58)
    planet.land.rotation.y=-1.60+time*.0018
    for(const {data,mesh} of movers){
      obstaclePose(track,data,time,pose)
      mesh.position.set(pose.x,pose.y,-pose.s)
      mesh.visible=pose.s>=s-35&&pose.s<=s+194
    }
  }
  function dispose(){
    if(disposed)return
    disposed=true
    const geometries=new Set(),materials=new Set(),textures=new Set()
    scene.traverse(o=>{
      if(o.geometry)geometries.add(o.geometry)
      if(o.material){materials.add(o.material);if(o.material.map)textures.add(o.material.map)}
    })
    for(const g of geometries)g.dispose()
    for(const m of materials)m.dispose()
    for(const t of textures)t.dispose()
    scene.clear()
  }
  update({x:0,s:0,y:0,elapsed:0},0)
  return {scene,camera,update,dispose}
}
