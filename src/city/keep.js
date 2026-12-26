import * as T from 'three'
import {abbeyKit} from '../abbey.js'
import {fadeBatch,opacityAt} from '../visibility.js'
import {ChangedRows} from './instance-rows.js'
import {size,hash,wrap,smooth,eventById} from './atlas.js'
import {lights} from './nightlife.js'
import {keep,bells} from './keep-plan.js'
import {galleryLamp} from './gallery-lamps.js'

const {rock,slate,brass,light,lancet,rose}=abbeyKit
const signs=[-1,1]
const pi=Math.PI
const amber=0xffac53,iris=0xdb71ff,seaglass=0x44fff6

// A peaked portal with a stained-glass drum and two stair towers. The
// stone lintel and piers leave a full road through the gate at grade.
function gatehouse(){
  const {column,rib,glass,pinnacle,quad,tri,finish}=abbeyKit.sculpture()
  column(0,20,0,29,17,6.6,rock)
  column(0,36.8,0,31,.71,7.3,slate)
  column(0,37.51,0,31,.22,7.44,brass)
  for(const s of signs){
    const x=s*13
    column(x,-2,0,4.7,30,7.7,slate,.77,8)
    column(x,27.7,0,4.39,1,7.98,brass,1,8)
    column(x,28.7,0,3.98,13.7,6.68,rock,.91,8)
    for(const z of signs){
      glass(x,4,3.96*z,2.52,17,lancet)
      glass(x,29,3.57*z,2.2,12,lancet)
      for(let j=0;j<3;j++){
        const xx=(10.7+1.48*j)*s
        column(xx,-1,4.16*z,.59,22+1.22*j,.62,slate)
        column(xx,2.4,4.16*z,.87,.22,.93,brass)
        pinnacle(xx,21+j*1.22,4.16*z,.72,5.7)
      }
      for(let j=0;j<3;j++){
        const xx=s*(6.55+1.81*j)
        glass(xx,21.5,3.52*z,1.52,13.72)
        column(xx-.87*s,20.23,3.43*z,.27,16.3,.77,brass)
      }
    }
    pinnacle(x,42.4,0,4.52,18.42)
    column(s*10.91,0,0,.79,10.15,8.35,brass)
    column(s*11.3,.23,0,1.91,.54,9.12,slate)
    for(const z of signs){
      const zz=z*3.4
      tri([0,47,zz],[s*14.36,37.75,zz],[0,37.75,zz],slate)
      if(z>0)quad([0,47,-3.4],[0,47,3.4],[s*14.36,37.75,3.4],[s*14.36,37.75,-3.4],slate)
      quad([0,47.55,zz],[0,47,zz],[s*14.36,37.75,zz],[s*14.36,38.3,zz],brass)
    }
    for(let i=0;i<5;i++)pinnacle((i+1)*s*2.08,45.55-i*1.34,0,.51,3.7)
  }
  for(const z of signs){
    glass(0,21.77,3.59*z,11.86,11.86,rose)
    glass(0,36.43,3.62*z,5.44,5.44,rose)
    rib(0,10.1,3.81*z,10.64,10.22,.93,.61,slate,16)
    rib(0,10.1,4.59*z,10.7,10.28,.116,0,light,16)
    rib(0,28.13,3.77*z,5.91,8.41,.4,.14,brass,12)
  }
  // Facing the underside of the arch, the bell is visible from both ends.
  column(0,16.47,0,4.31,2.8,4.31,brass,.55,12)
  column(0,16.4,0,4.61,.26,4.61,light,1,12)
  column(0,19.27,0,1.26,.94,1.26,slate,1,8)
  column(0,15.54,0,.35,1.75,.35,brass,1,6)
  column(0,15.48,0,.95,.77,.95,light,.59,8)
  pinnacle(0,47,0,1.87,11.37)
  return finish()
}

// Repeating galleries form a drive-through nave. A stone ceiling, transverse
// vaults and ribs in perspective keep the inside distinct from the facade.
export function gallery(){
  const {column,rib,glass,quad,pinnacle,finish}=abbeyKit.sculpture()
  // Modules repeat every 16 m. Keep the end lancets inside their own
  // bay; the old ±7 m centers overlapped their neighbors on one plane.
  const zz=[-6.57,-3.54,0,3.54,6.57]
  for(const s of signs){
    column(s*13.85,-1,0,3.77,24,16,rock)
    column(s*12.18,.21,0,1.29,.88,16,slate)
    column(s*12,1.05,0,1.58,.21,16,brass)
    column(s*12.04,15.67,0,1.09,.49,16,brass)
    // The inside stone face is at |x|=11.965. A few centimetres of
    // clearance disappear in depth quantization on long views.
    for(const z of zz)glass(s*11.74,2.12,z,2.64,12.41,lancet,s)
    for(let j=0;j<=4;j++){
      const z=4*j-8
      column(11.51*s,0,z,.68,13.21,.68,slate,.85,6)
      column(11.51*s,9.61,z,.72,.26,.72,brass,1,6)
      if(j===2){
        const {offset,y,width,height,taper,n}=galleryLamp
        column(s*offset,y,z,width,height,width,brass,taper,n)
        column(s*10.94,4.51,z,1.33,.32,1.33,light,.85,6)
      }
    }
    for(let j=0;j<9;j++){
      const p=(a,z)=>[s*(23.5*Math.cos(a*pi/27)-11.75),10+15*Math.sin(a*pi/27),z]
      quad(p(j,-8),p(j,8),p(j+1,8),p(j+1,-8),rock)
      for(const z of signs){
        const edge=i=>z*8*(1-i/9)
        const inner=(i,a)=>{const v=p(i,a);v[1]-=.12;return v}
        quad(inner(j,edge(j)-.29),inner(j,edge(j)+.29),inner(j+1,edge(j+1)+.29),inner(j+1,edge(j+1)-.29),brass)
      }
    }
    pinnacle(12.05*s,22.58,1,1.77,8.11)
    column(s*6.37,10.32,0,.061,12,.061,brass)
    column(s*6.37,10.14,0,.37,1.44,.37,light,.7,6)
  }
  rib(0,10,-8,11.1,12.2,.72,.82,slate,13)
  rib(0,10,-7.16,11.13,12.16,.09,0,light,13)
  return finish()
}

// Keep the collidable spire's full-sized stone shaft and skyline on Eco.
// Reuse the main belfry silhouette, but omit gallery glass, tiny buttresses
// and corner pinnacles. The twelve spires own a single instanced batch.
function leanSpire(){
  const {column,pinnacle,finish}=abbeyKit.sculpture()
  column(0,-7,0,6.3,21,6.3,rock,.77,8)
  column(0,14,0,5.9,.8,5.9,slate,1,8)
  column(0,14.8,0,5.25,.25,5.25,brass,1,8)
  column(0,15.05,0,4.8,6.65,4.8,rock,1,8)
  pinnacle(0,21.7,0,4.48,15.75)
  return finish()
}

// The two directions are built from the same sculpture, so an entrance can
// also be an exit. Only visible instances inside the horizon enter the batch.
export function* makeKeep(scene,u,brush){
  u.courtPulse={value:0}
  const uniforms={...u,strength:{value:1},range:{value:446},bellStrike:{value:0}}
  const mat=new T.ShaderMaterial({uniforms,side:T.DoubleSide,defines:{DROWNED_COURT:1},
    vertexShader:abbeyKit.vertex,fragmentShader:abbeyKit.fragment})
  const pools=[]
  function batch(geometry,n){
    const mesh=fadeBatch(new T.InstancedMesh(geometry,mat,n))
    mesh.frustumCulled=false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(mesh)
    mesh.placements=new Array(n)
    mesh.transforms=new ChangedRows(mesh.instanceMatrix)
    mesh.coverage=new ChangedRows(mesh.geometry.attributes.hwOpacity)
    pools.push(mesh)
    return mesh
  }
  const tower=batch(abbeyKit.belfry(),64)
  const models={tower,spire:tower,inverted:tower,nave:batch(abbeyKit.basilica(),33),arch:batch(abbeyKit.choir(),6)}
  yield
  models.gate=batch(gatehouse(),3)
  yield
  models.vault=batch(gallery(),8)
  const ecoSpire=batch(leanSpire(),keep.filter(site=>site.model==='spire').length)
  ecoSpire.geometry.computeBoundingBox()
  yield
  const candles=lights(scene,u)
  const glint=candles.glow
  for(const s of signs){
    for(let i=0;i<8;i++){
      const z=272+i*16
      glint(480+10.94*s,4.73,z,amber,9)
      glint(480+6.37*s,10.66,z,amber,7)
      brush(480+s*9.41,z,6,9,3,.99)
      brush(480+s*6.5,z+6,3,7,2,.81)
    }
    for(const z of bells){
      if(z!==329&&z!==480)glint(480+11*s,7.3,z+2,iris,18)
      brush(480+8*s,z,6,12,2,.9)
    }
    for(const z of [264,392,606]){
      glint(480,27.8,z+s*4.77,iris,44)
      glint(480,16.54,z+s*2.4,amber,16)
      glint(480+13*s,42.52,z,seaglass,23)
    }
  }
  const aura=candles.finish()
  const bounds=new T.Box3(),m=new T.Object3D()
  const sites=keep.map(site=>{
    const mesh=models[site.model]
    if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox()
    m.rotation.set(0,site.turn,site.model==='inverted'?pi:0,'YXZ')
    m.scale.setScalar(site.scale)
    m.updateMatrix()
    // An inverted spire is very tall but only a few metres wide.
    // Test its rotated envelope instead of a sphere the size of a block.
    const extent=mesh.geometry.boundingBox.clone().applyMatrix4(m.matrix).expandByScalar(.04)
    const ecoExtent=site.model==='spire'?
      ecoSpire.geometry.boundingBox.clone().applyMatrix4(m.matrix).expandByScalar(.04):null
    return {...site,mesh,basis:m.matrix.clone(),extent,ecoExtent}
  })
  const motes=makeMotes(scene,u)
  return (g,frustum,eco,reduced)=>{
    const p=g.player
    const radius=Math.min(546,u.reach.value*1.23)
    const dx=wrap(480-p.x),dz=wrap(480-p.z)
    const near=Math.abs(dx)<radius+201&&Math.abs(dz)<radius+284
    const local=near&&Math.abs(dx)<244&&Math.abs(dz)<379
    aura.visible=local
    motes(g,local&&!reduced,eco)
    for(const pool of pools){pool.count=0;pool.visible=false}
    if(!near){u.courtPulse.value=0;return}
    uniforms.range.value=radius
    const score=g.events
    let bell=0
    if(score?.enabled)for(const gate of eventById.keep.gates){
      const ago=g.time-score.pulses[gate.index]
      if(ago>=0&&ago<1.6)bell=Math.max(bell,Math.exp(-2.7*ago))
    }
    uniforms.bellStrike.value=u.courtPulse.value=reduced?0:bell
    for(const site of sites){
      const {x,z,scale,model,rise}=site
      const lean=eco&&model==='spire'
      const mesh=lean?ecoSpire:site.mesh
      const a=wrap(x-p.x),b=wrap(z-p.z)
      const dist=Math.sqrt(a*a+b*b)
      if(dist>radius)continue
      const invert=model==='inverted'
      const height=invert?133+Math.sin(g.time*.47+z)*3:0
      const lower=reduced?0:smooth(77,Math.min(269,radius*.84),dist)
      const y=height+(invert?19:-33)*scale*rise*lower*lower
      m.position.set(p.x+a,y,p.z+b)
      if(!frustum.intersectsBox(bounds.copy(lean?site.ecoExtent:site.extent).translate(m.position)))continue
      const coverage=opacityAt(dist,radius)
      if(!coverage||mesh.count>=mesh.instanceMatrix.count)continue
      const row=mesh.count++,i=row*16+12,data=mesh.instanceMatrix.array
      mesh.coverage.scalar(row,coverage)
      const wx=Math.fround(p.x+a),wy=Math.fround(y),wz=Math.fround(p.z+b)
      if(mesh.placements[row]!==site){
        mesh.placements[row]=site
        mesh.setMatrixAt(row,site.basis)
      }else if(data[i]===wx&&data[i+1]===wy&&data[i+2]===wz)continue
      data[i]=wx
      data[i+1]=wy
      data[i+2]=wz
      mesh.transforms.mark(row)
    }
    for(const pool of pools){
      pool.visible=pool.count>0
      pool.transforms.flush()
      pool.coverage.flush()
    }
  }
}

function makeMotes(scene,u){
  const n=472,coords=new Float32Array(3*n)
  for(let i=0;i<n;i++){
    coords[3*i]=hash(73*i+3)
    coords[3*i+1]=hash(37*i+63)
    coords[3*i+2]=hash(13*i+800)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(coords,3))
  const material=new T.ShaderMaterial({uniforms:{...u,ritual:{value:0}},depthWrite:false,transparent:true,
    blending:T.AdditiveBlending,vertexShader:`
      uniform float ritual;
      uniform vec2 resolution;
      varying vec3 hue;
      void main(){
        float t=ritual;
        float f=fract(position.z+t*(.031+.041*position.y));
        vec3 p=vec3(480.+(position.x-.5)*36.+2.*sin(t+position.y*106.),21.*f,240.+position.y*459.);
        p.xz+=${size}.*floor((cameraPosition.xz-p.xz)/${size}.+.5);
        vec4 v=viewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*v;
        float fade=(1.-smoothstep(37.,113.,-v.z))*smoothstep(.0,.11,f)*(1.-smoothstep(.7,1.,f));
        hue=mix(vec3(.16,.71,1.),vec3(1.,.51,.13),step(.65,position.y))*fade*(.75+.25*sin(5.*t+position.y*173.));
        gl_PointSize=clamp(.19*resolution.y/max(2.,-v.z),1.,22.);
      }`,fragmentShader:`
      varying vec3 hue;
      void main(){
        float r=length(gl_PointCoord-.5);
        gl_FragColor=vec4(hue,1.-smoothstep(.04,.48,r));
      }`})
  const mesh=new T.Points(geo,material)
  mesh.frustumCulled=false
  scene.add(mesh)
  return (g,active,eco)=>{
    mesh.visible=active
    material.uniforms.ritual.value=g.time
    geo.setDrawRange(0,eco?190:n)
  }
}
