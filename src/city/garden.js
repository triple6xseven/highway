import {ChangedRows} from './instance-rows.js'
import * as T from 'three'
import {hash,street,elevation,wrap,clamp} from './atlas.js'
import {insideSolid,chunks,chunkIndex} from './blocks.js'
import {nearbyCells} from './window.js'
import {block} from './atlas.js'
import {environment} from './paving.js'

const pi=Math.PI,tau=2*pi
const vertex=`
  uniform float tideTime;
  uniform vec4 sonar;
  attribute vec4 tone;
  varying vec3 v,paint;
  varying float neon,ring;
  void main(){
    vec3 root=instanceMatrix[3].xyz;
    vec3 p=position;
    float phase=root.x*.66+root.z*.43;
    float age=tideTime*1.35+phase;
    float dx=length(root.xz-sonar.xy);
    ring=sonar.w*max(0.,1.-abs(dx-sonar.z)*.069);
    float amount=pow(max(0.,p.y*.19),1.25);
    p.x+=sin(age+.72*p.y)*amount*.39+.31*amount+.31*ring;
    p.z+=cos(age*1.46+p.y)*amount*.18;
    v=(instanceMatrix*vec4(p,1.)).xyz;
    paint=tone.rgb/255.;
    neon=tone.w*.00392156*(.74+.26*sin(age+p.y*1.73));
    gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);
  }
`
const fragment=environment+`
  varying vec3 v,paint;
  varying float neon,ring;
  void main(){
    float d=distance(v,cameraPosition);
    vec3 normal=normalize(cross(dFdx(v),dFdy(v)));
    float rim=1.-abs(dot(normal,normalize(v-cameraPosition)));
    float light=.48+.32*normal.y+.24*normal.z-.22*normal.x;
    vec3 tint=paint*(light+rim*.27+.86*neon);
    if(d<70.)tint+=filteredSun(v)*vec3(.17,.56,.67)*(.34+.59*paint.b);
    tint+=neon*neon*vec3(.31,.28,.39);
    tint+=ring*(paint+.5*accent)*(.55+.55*rim+neon);
    gl_FragColor=sRGBTransferEOTF(vec4(fogCity(tint,d),1.));
  }
`

class Garden {
  points=[]
  colors=[]
  index=[]
  face(a,b,c,d,hex,glow=0){
    const first=this.points.length/3
    for(const v of [a,b,c,d]){
      this.points.push(...v)
      this.colors.push(hex>>16,(hex>>8)&255,hex&255,glow)
    }
    this.index.push(first,first+1,first+2,first,first+2,first+3)
  }
  tank(){
    const geo=new T.BufferGeometry()
    geo.setIndex(this.index)
    geo.setAttribute('position',new T.Float32BufferAttribute(this.points,3))
    geo.setAttribute('tone',new T.Uint8BufferAttribute(this.colors,4))
    return geo
  }
  // An octahedral seed with a luminous tip.
  seed(x,y,z,r,h,c){
    const p=(a,d)=>[x+r*a,y,z+r*d]
    const t=[x,y+h,z],b=[x,y-h,z]
    const edge=[p(1,0),p(0,1),p(-1,0),p(0,-1)]
    for(let i=0;i<4;i++)this.face(edge[i],t,edge[(i+1)%4],b,c,234)
  }
}

// Fanned blades of kelp. Alternating the fold direction catches the
// moving light in a different way at every segment.
function kelp(far=false){
  const m=new Garden()
  const sections=far?3:6
  for(let i=0;i<(far?6:8);i++){
    const a=2.4*i,r=.34+.71*hash(i+3),d=hash(i+21)
    const w=.34+.27*hash(i+123)
    const h=3+5.9*hash(i+55)
    function blade(j,side){
      const t=j/sections,phase=a+.61*Math.sin(t*7.9+3*d)
      const width=w*side*(.04+Math.sin(pi*t)*(.81+.2*Math.cos(t*23)))
      const bend=r*(.42+.4*t*t)+t*(.33+1.9*d)
      const x=Math.cos(phase)*width+Math.sin(a)*bend
      const z=-Math.sin(phase)*width+Math.cos(a)*bend
      return [x,t*h-.035,z+(side===0 ? .077 : 0)]
    }
    for(let j=0;j<sections;j++){
      const left=[0x083c52,0x125968,0x137874,0x149587,0x47c695,0x84f6ab][far?j*2+1:j]
      const right=[0x08283e,0x123752,0x0b5b69,0x0c606a,0x1b8c8c,0x3ee9c3][far?j*2+1:j]
      m.face(blade(j,-1),blade(j,0),blade(j+1,0),blade(j+1,-1),left,j>3?31:0)
      m.face(blade(j,0),blade(j,1),blade(j+1,1),blade(j+1,0),right)
    }
    if(!far&&(i===2||i===5))m.seed(...blade(6,0),.081,.143,0x9cff99)
  }
  return m.tank()
}

function fan(far=false){
  const m=new Garden()
  function branch(x,y,z,a,h,r,level,i){
    const X=x+h*Math.sin(a),Y=y+h*Math.cos(a),Z=z+.16*Math.cos(2.4*i)
    const w=r*.6
    const dye=[0xff80a6,0xec558e,0x9c387f,0x52216e][level]
    m.face([x-r,y,z],[x+r,y,z],[X+w,Y,Z],[X-w,Y,Z],dye,level?66:109)
    m.face([x,y,z-r],[x,y,z+r],[X,Y,Z+w],[X,Y,Z-w],dye,level?41:112)
    if(!level){
      if(!far)m.seed(X,Y,Z,.073,.136,0xffaf79)
    }else for(const s of [-1,1]){
      branch(X,Y,Z,a*.84+s*(.21+hash(i*41+s)*.56),h*(.62+.21*hash(i+s)),w,level-1,i*3+s)
    }
  }
  for(const s of [-1,0,1])branch(0,-.08,s*.08,s*.94,(s?1.12:1.55)*(far?1.15:1),.231,far?2:3,14+s)
  return m.tank()
}

function polyps(far=false){
  const m=new Garden()
  for(let j=0;j<(far?5:8);j++){
    const a=j*2.39
    const x=Math.sin(a)*j*.22,z=Math.cos(a)*j*.22
    const h=.53+hash(j+31)*1.24,w=.154+hash(j)*.214
    const tilt=Math.sin(j)*.43
    const pt=(i,t,r)=>[x+Math.cos(i)*w*r+tilt*t,h*t-.05,z+Math.sin(i)*w*r]
    const c=j%3?0xff9365:0xb886ff
    const sides=far?4:6
    for(let i=0;i<sides;i++){
      const u=i*tau/sides,v=(i+1)*tau/sides
      m.face(pt(u,0,.52),pt(v,0,.52),pt(v,.91,1),pt(u,.91,1),j%3?0xd85b71:0x6844a6)
      m.face(pt(u,.91,1),pt(v,.91,1),pt(v,1,.71),pt(u,1,.71),c,187)
      m.face(pt(u,1,.71),pt(v,1,.71),pt(v,.67,0),pt(u,.67,0),0x6a2853)
    }
  }
  return m.tank()
}

export function makeGarden(scene,u,brush){
  const kinds=[kelp(),fan(),polyps(),kelp(true),fan(true),polyps(true)]
  const mat=new T.ShaderMaterial({uniforms:u,side:T.DoubleSide,vertexShader:vertex,fragmentShader:fragment})
  const batches=kinds.map(geo=>{
    const mesh=new T.InstancedMesh(geo,mat,130)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.rows=new ChangedRows(mesh.instanceMatrix)
    mesh.beds=new Array(mesh.instanceMatrix.count)
    mesh.count=0
    mesh.frustumCulled=false
    scene.add(mesh)
    return mesh
  })
  const beds=chunks.map(()=>[]),nearby=nearbyCells(block)
  function plant(x,z,big,tag,type,scale=1){
    if(street(x,z)<11.46||insideSolid(x,elevation(x,z)+1.2,z,1.8))return
    const a=hash(tag)*tau
    const group=clamp(.65+.25*Math.sin(.169*z)+.27*Math.cos(z*.135+x*.207),.31,1.19)
    const r=(.57+hash(tag+53)*.91)*(big?1.61:1)*scale*(type===0?group:1)
    const h=[9.4,4.81,2.1][type]*r
    beds[chunkIndex(x,z)].push({x,z,y:elevation(x,z)-.13,h,type,r,sn:r*Math.sin(a),cs:r*Math.cos(a)})
    brush(x,z,r*3.1,r*2.8,0,.83)
    if(type!==0)brush(x,z,r*3.3,r*3.3,type===1?1:2,.71)
  }
  for(let i=0;i<136;i++){
    const z=-256-i*3.34
    for(const s of [-1,1]){
      const seed=s*997+i*73
      const x=s*(12.67+8.38*hash(seed+91))
      plant(x,z,false,seed,i%5===3?0:i%3===0?2:1)
      if(i%3!==0&&hash(seed+109)>.21)plant(x+s*4.4,z+1,true,seed+101,0)
      if(i%4===0)plant(s*14.64,z-.75,false,seed+3,2,.81)
    }
  }
  for(let i=0;i<906;i++){
    const x=(hash(327*i+91)-.5)*427,z=-480+(hash(i*71+5)-.5)*468
    if(Math.abs(x)<27)continue
    for(let j=0;j<2;j++)plant(x+j*2,z+2*j,j===0,i*127+j,j===0?0:1+(i%2),1.23)
  }
  // Coral shelves fringe the two new outer boulevards. Leave the road clear.
  for(let i=0;i<1660;i++){
    const seed=90001+i*31,side=i%2?1:-1
    const z=wrap(-319-hash(seed)*1038)
    const x=side*(196+hash(seed+1)*142)
    const species=hash(seed+4)<.36?2:side===1?1:0
    plant(x,z,true,seed,species,1.15)
    plant(x+3,z+1,false,seed+7,2,1.4)
  }
  // Render only the part of the reef that can enter the view, even at
  // the map seam. Shrinking tips under the silt keep the perimeter soft.
  // Cull whole beds of vegetation first, preserving their original order
  // (each LOD batch has a fixed visible capacity). Neighbouring cells
  // are always within a few hundred metres of the eye, so every plant
  // in one cell shares its periodic image along Z.
  const sphere=new T.Sphere(),bounds=new T.Box3(),matrix=new T.Matrix4()
  const groups=beds.map((plants,i)=>{
    if(!plants.length)return null
    const box=new T.Box3(),chunk=chunks[i]
    let radius=0
    for(const {x,y,z,h} of plants){
      box.expandByPoint(sphere.center.set(x,y+.5*h,wrap(z-chunk.z)))
      radius=Math.max(radius,h*.81+2)
    }
    return {box:box.expandByScalar(radius+.001),plants,chunk}
  })
  return (cam,frustum,eco)=>{
    const range=eco?76:136
    for(const mesh of batches)mesh.count=0
    if(u.abyss.value>.003)for(const i of nearby(cam,range)){
      const group=groups[i]
      if(!group)continue
      const {chunk,box,plants}=group,offset=wrap(chunk.z-cam.z)
      const dx=Math.max(0,Math.abs(chunk.x-cam.x)-block*.5)
      const dz=Math.max(0,Math.abs(offset)-block*.5)
      if(dx*dx+dz*dz>range*range+.001)continue
      bounds.copy(box)
      const image=cam.z+offset
      bounds.min.z+=image;bounds.max.z+=image
      if(!frustum.intersectsBox(bounds))continue
      for(const bed of plants){
        const dx=bed.x-cam.x,dz=wrap(bed.z-cam.z)
        const d2=dx*dx+dz*dz
        if(d2>range*range)continue
        const {x,h,y,r,sn,cs}=bed,z=cam.z+dz
        sphere.center.set(x,y+.5*h,z)
        sphere.radius=h*.81+2
        if(!frustum.intersectsSphere(sphere))continue
        const reach=(eco?25:44)+h
        const mesh=batches[bed.type+(d2>reach*reach?3:0)]
        if(mesh.count>=mesh.instanceMatrix.count)continue
        const f=clamp((1-d2/(range*range))*2.41,0,1)*clamp(u.abyss.value*2.57,0,1)
        const row=mesh.count++,a=mesh.instanceMatrix.array,at=row*16
        const scale=Math.fround(r*f),wz=Math.fround(z)
        if(mesh.beds[row]===bed&&a[at+5]===scale&&a[at+14]===wz)continue
        matrix.set(cs,0,sn,x,0,scale,0,y,-sn,0,cs,wz,0,0,0,1)
        mesh.setMatrixAt(row,matrix)
        mesh.beds[row]=bed
        mesh.rows.mark(row)
      }
    }
    for(const mesh of batches){
      mesh.visible=mesh.count>0
      mesh.rows.flush()
    }
  }
}
