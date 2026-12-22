import * as T from 'three'
import {vehicleParts} from '../cars.js'
import {bike,heli,rideValid} from './test-rides.js'

const {Panels,bodyMaterial,paint,trim,contact,black,carbon,steel,silver,tire,red,lamp}=vehicleParts
// Flight canopies are already circular sweeps and have no car seat projection.
const glass=trim(0x080d1b,.57)
const tau=2*Math.PI,both=[-1,1]
const ice=trim(0x56fffc),rose=trim(0xff478f),gold=trim(0xffbe55),indigo=trim(0x462e78,.28)
const ivory=trim(0xfff0d7,.14),leather=trim(0x24102e,.12),marine=trim(0x102548,.42)
const blueglass=trim(0x137ba9,.62),visor=trim(0xfc4d85,.55)

// The longitudinal profiles run from nose (-Z) to tail (+Z).
// Elongated sections and lofted shells stay inside one body buffer.
function shell(p,rows,m,n=16){
  const ring=rows.map(([z,y,w,h,x=0])=>Array.from({length:n+1},(_,i)=>{
    const a=i*tau/n
    return [x+w*Math.sin(a),y+h*Math.cos(a),z]
  }))
  p.sweep(ring,Array.from({length:n},(_,i)=>typeof m==='function'?m(i):m))
}
function oval(p,m,x,y,z,w,h,d,n=12){
  const a=[]
  for(let i=0;i<=8;i++){
    const u=Math.PI*i/8,r=Math.max(.006,Math.sin(u))
    a.push([z-d*Math.cos(u),y,w*r,h*r,x])
  }
  shell(p,a,m,n)
}
function tube(p,m,a,b,r,t=r,n=7){
  const u=new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a)).normalize()
  const v=new T.Vector3().crossVectors(u,Math.abs(u.y)>.9?sideAxis:upAxis).normalize()
  const w=new T.Vector3().crossVectors(v,u)
  const ring=(pt,scale)=>Array.from({length:n+1},(_,i)=>{
    const c=scale*Math.cos(i*tau/n),s=scale*Math.sin(i*tau/n)
    return [pt[0]+v.x*c+w.x*s,pt[1]+v.y*c+w.y*s,pt[2]+v.z*c+w.z*s]
  })
  p.sweep([ring(a,r),ring(b,t)],Array(n).fill(m))
}
const upAxis=new T.Vector3(0,1,0),sideAxis=new T.Vector3(1,0,0)
// Tapered, closed metalwork. Fan blades and fins share these sections.
function blade(p,rows,m,edge=ice){
  p.sweep(rows.map(([x,y,z,cord,thick])=>[
    [x,y,z-cord*.5],[x,y+thick,z-cord*.29],[x,y+thick*.68,z+cord*.41],
    [x,y,z+cord*.5],[x,y-thick*.6,z+cord*.23],[x,y-thick*.65,z-cord*.33],[x,y,z-cord*.5]
  ]),[edge,m,edge,steel,carbon,m])
}
function turbine(p,m,x,y,z,r){
  shell(p,[[z-.16,y,r,r,x],[z+.01,y,r*.92,r*.92,x]],steel,14)
  shell(p,[[z,y,r*.93,r*.93,x],[z+.042,y,r*.81,r*.81,x],[z+.046,y,r*.65,r*.65,x]],m,14)
  shell(p,[[z+.046,y,r*.65,r*.65,x],[z+.012,y,.001,.001,x]],black,14)
  oval(p,silver,x,y,z+.031,r*.26,r*.26,r*.18,8)
}
function wheel(m,width){
  const p=new Panels()
  const point=(x,r,i)=>[x,r*Math.sin(i*tau/32),r*Math.cos(i*tau/32)]
  const ring=[[0,.37],[.61,.361],[.93,.323],[1,.275],[1,.246],[.94,.229],[.28,.219],[.28,.19]]
  for(const s of both){
    p.sweep(Array.from({length:33},(_,i)=>ring.map(([x,r])=>point(x*s*width,r,i))),[tire,tire,tire,m,steel,black,silver])
    for(let i=0;i<32;i++){
      const mat=i%4===0?m:carbon
      p.quad(mat,point(s*.049,.043,i),point(s*.048,.185,i+2),point(s*.048,.188,i+3),point(s*.049,.045,i+1))
      if(i%4===0)p.quad(steel,point(s*.064,.077,i),point(s*.066,.211,i+2),point(s*.066,.218,i+3),point(s*.064,.07,i+.7))
    }
    tube(p,silver,[0,0,0],[s*width*1.25,0,0],.076,.064,10)
    oval(p,m,s*width*1.26,0,0,.019,.053,.053,8)
  }
  return p.geometry()
}

function volt(){
  const p=new Panels()
  shell(p,[[-1.11,.75,.023,.012],[-.96,.79,.22,.11],[-.66,.758,.338,.195],
    [-.45,.627,.34,.344],[-.12,.534,.303,.332],[.2,.51,.26,.23],[.55,.61,.163,.1],[.68,.64,.04,.05]],
    i=>i>5&&i<10?carbon:paint(1.05))
  shell(p,[[-.944,.887,.19,.018],[-.68,1.077,.189,.098],[-.56,1.118,.162,.04]],glass)
  shell(p,[[-.53,.81,.213,.04],[-.32,.877,.259,.175],[-.05,.803,.217,.132],[.16,.733,.185,.049]],paint(1.16))
  shell(p,[[.088,.735,.15,.058],[.31,.768,.195,.065],[.61,.915,.219,.079],[1.121,1.014,.14,.037]],carbon)
  shell(p,[[.34,.717,.161,.064],[.616,.842,.205,.117],[1.115,1,.141,.032]],paint(.92))
  for(const s of both){
    const P=(x,y,z)=>[x*s,y,z]
    tube(p,steel,P(.146,.351,-.813),P(.18,.955,-.586),.043,.051)
    tube(p,gold,P(.153,.563,-.728),P(.178,.919,-.606),.047)
    tube(p,carbon,P(.151,.37,.802),P(.21,.552,.115),.052,.067)
    tube(p,ice,P(.171,.398,.757),P(.23,.532,.211),.012)
    tube(p,silver,P(.176,.864,-.58),P(.324,.938,-.493),.023)
    p.quad(ice,P(.026,.777,-1.106),P(.185,.845,-.988),P(.198,.866,-.983),P(.034,.804,-1.099))
    p.quad(rose,P(.323,.591,-.527),P(.336,.467,-.364),P(.28,.382,.143),P(.336,.51,-.323))
    p.quad(ice,P(.305,.665,-.585),P(.343,.541,-.381),P(.284,.472,.133),P(.342,.577,-.36))
    p.quad(red,P(.016,.984,1.11),P(.177,.921,.906),P(.174,.971,.906),P(.021,1.017,1.125))
    turbine(p,rose,.193*s,.81,.818,.079)
    tube(p,carbon,P(.19,.807,.711),P(.278,.298,-.054),.084,.049,8)
    // Tucked leather suit, articulated knees, forearms, gloves and boots.
    tube(p,leather,P(.115,.889,.246),P(.278,.601,-.17),.132,.107,9)
    tube(p,black,P(.28,.627,-.157),P(.251,.339,.21),.106,.074,9)
    tube(p,rose,P(.28,.6,-.17),P(.273,.504,-.068),.109,.091)
    oval(p,carbon,s*.253,.343,.142,.094,.084,.162,9)
    const hand=P(.312,.934,-.489),elbow=P(.304,.933,-.104)
    tube(p,leather,P(.153,1.165,-.161),elbow,.092,.073,9)
    tube(p,indigo,elbow,hand,.079,.047,8)
    oval(p,carbon,...hand,.076,.068,.071,8)
    tube(p,ice,P(.317,.976,-.309),P(.315,.983,-.417),.022)
    tube(p,indigo,P(.14,.838,.246),P(.185,1.165,-.108),.049,.069)
  }
  shell(p,[[-.36,1.18,.047,.061],[-.183,1.128,.237,.159],[.003,1.052,.204,.167],
    [.207,.928,.18,.146],[.307,.87,.153,.104],[.36,.836,.094,.051]],leather)
  tube(p,steel,[0,1.05,.246],[0,1.301,-.137],.065,.104,9)
  tube(p,ice,[0,1.112,.215],[0,1.349,-.134],.023)
  oval(p,carbon,0,1.234,-.312,.183,.194,.207,16)
  shell(p,[[-.533,1.238,.01,.012],[-.478,1.243,.146,.094],[-.363,1.24,.188,.113],[-.307,1.228,.163,.061]],visor)
  oval(p,indigo,0,1.339,-.302,.18,.116,.193,14)
  for(const s of both){
    tube(p,ice,[s*.157,1.32,-.38],[s*.128,1.298,-.153],.016)
    tube(p,rose,[s*.148,1.301,-.153],[s*.014,1.254,-.101],.014)
    tube(p,ivory,[s*.087,1.128,.14],[s*.188,1.234,-.1],.022)
  }
  return {body:p.geometry(),front:wheel(ice,.105),rear:wheel(rose,.122)}
}

function rotor(radius,count,target){
  const p=new Panels()
  const at=(d,h,a,off)=>target==='y'?[Math.cos(a)*d-Math.sin(a)*off,h,Math.sin(a)*d+Math.cos(a)*off]:
    target==='z'?[Math.cos(a)*d,Math.sin(a)*d,h].map((v,i)=>i===0?v-Math.sin(a)*off:i===1?v+Math.cos(a)*off:v):
    [h,Math.cos(a)*d-Math.sin(a)*off,Math.sin(a)*d+Math.cos(a)*off]
  for(let n=0;n<count;n++){
    const a=tau*n/count
    const width=Math.min(.13,radius*.135)
    p.sweep([[.021,0,.24],[.14,.005,.7],[.78,.02,.94],[.976,.037,1],[1,.04,.48]].map(([r,v,w])=>{
      const pt=(h,t)=>at(r*radius,(h+v)*width,a,t*width*w+(r>.8?.086:0))
      return [pt(-.23,-1),pt(.05,-.96),pt(.23,.66),pt(.22,1),pt(-.15,.42),pt(-.23,-1)]
    }),[silver,carbon,steel,black,carbon])
    const tip=(r,k)=>at(radius*r,.32*width,a,k*width+.086)
    p.quad(n%2?rose:ice,tip(.875,-.88),tip(.949,-.88),tip(.949,.88),tip(.875,.88))
  }
  oval(p,steel,0,0,0,.125,.11,.125,12)
  return p.geometry()
}

function halcyon(){
  const p=new Panels()
  // Bubble canopy with a deep tinted lower sill and a split nacelle.
  shell(p,[[-2.44,1,.028,.028],[-2.31,.959,.437,.327],[-1.95,1.008,.788,.589],
    [-1.46,1.065,.882,.81],[-.65,1.047,.888,.893],[.23,1.095,.84,.82],
    [.86,1.22,.661,.576],[1.39,1.285,.332,.367],[1.65,1.32,.206,.229]],
    j=>j<4||j>11?marine:j===4||j===11?ice:j===7||j===8?steel:paint(1.05))
  shell(p,[[-2.49,1.017,.042,.024],[-2.33,1.085,.508,.348],[-2.013,1.223,.762,.564],
    [-1.5,1.234,.899,.699],[-.93,1.251,.909,.746],[-.755,1.245,.822,.705]],
    i=>i===0||i===15?blueglass:glass)
  tube(p,steel,[0,1.975,-.935],[0,1.849,-1.835],.029)
  tube(p,steel,[0,1.849,-1.835],[0,1.436,-2.324],.029)
  tube(p,ice,[0,1.436,-2.324],[0,1.013,-2.477],.021)
  shell(p,[[.68,1.324,.517,.433],[1.396,1.382,.391,.301],[2.5,1.543,.18,.196],
    [3.577,1.77,.106,.157],[3.784,1.84,.086,.093]],i=>i===4||i===11?rose:i<6||i>=10?paint(1.2):carbon)
  for(const s of both){
    const P=(x,y,z)=>[x*s,y,z]
    tube(p,carbon,P(.83,1.34,-.792),P(.817,.634,-.724),.074,.042)
    tube(p,steel,P(.9,1.27,-.874),P(.851,1.27,.287),.042)
    tube(p,ice,P(.87,1.125,-.808),P(.858,1.15,.205),.019)
    tube(p,steel,P(.912,1.328,-.712),P(.793,1.744,-.721),.032)
    tube(p,steel,P(.795,1.746,-.72),P(.129,1.982,-.855),.048,.039)
    tube(p,steel,P(.719,.667,-1.25),P(.952,.099,-.988),.052)
    tube(p,steel,P(.643,.776,.408),P(.952,.099,.614),.052)
    tube(p,carbon,P(.955,.082,-1.706),P(.955,.082,1.125),.077,.06,10)
    tube(p,ice,P(1.022,.094,-1.576),P(1.022,.094,.866),.019,.016)
    tube(p,steel,P(.955,.082,-1.714),P(.955,.229,-1.99),.076,.042)
    oval(p,lamp,s*.388,.808,-2.269,.118,.074,.11)
    shell(p,[[-.56,1.782,.14,.12,s*.45],[-.224,1.796,.271,.217,s*.476],
      [.467,1.759,.304,.252,s*.486],[1.127,1.608,.239,.205,s*.435]],
      i=>i<5||i>10?paint(.96):carbon,14)
    turbine(p,rose,.435*s,1.608,1.17,.23)
    for(let i=0;i<5;i++){
      const z=.03+i*.105
      tube(p,steel,P(.729,1.89,z),P(.773,1.717,z+.039),.022)
    }
    blade(p,[[s*.094,1.64,2.81,.49,.072],[s*.748,1.625,3.073,.347,.075],
      [s*.983,1.74,3.243,.244,.044]],paint(.9),s>0?rose:ice)
    oval(p,s>0?rose:ice,s*.97,1.739,3.247,.037,.049,.119,8)
    p.quad(paint(1.25),P(.068,1.47,3.236),P(.114,2.435,3.815),P(.083,2.48,4.023),P(.041,1.461,3.788))
    p.quad(rose,P(.119,2.325,3.747),P(.119,2.429,3.804),P(.09,2.485,4.026),P(.09,2.364,4))
    p.quad(carbon,P(.07,1.63,3.39),P(.041,.923,3.929),P(.044,.959,4.03),P(.071,1.817,3.785))
    oval(p,red,s*.761,.986,.62,.034,.052,.134,8)
  }
  tube(p,silver,[0,1.84,-.212],[0,2.347,-.212],.146,.092,12)
  oval(p,steel,0,2.144,-.212,.305,.066,.305)
  oval(p,rose,0,2.401,-.212,.089,.056,.089)
  tube(p,steel,[-.27,1.806,3.686],[.21,1.806,3.686],.089)
  return {body:p.geometry(),front:rotor(3.84,4,'y'),rear:rotor(.606,5,'x')}
}

function comet(){
  const p=new Panels()
  shell(p,[[-2.61,.91,.222,.229],[-2.48,.91,.377,.383],[-2.099,.943,.472,.447],
    [-1.186,.936,.519,.539],[-.536,.925,.558,.54],[.177,.949,.516,.521],
    [.671,.949,.426,.453],[1.6,.982,.267,.277],[2.67,1.006,.123,.155],[2.986,1.047,.046,.069]],
    i=>i===4||i===11?gold:i===5||i===10?ivory:i>=6&&i<=9?marine:paint(1.1))
  shell(p,[[-1.215,1.352,.183,.081],[-.774,1.45,.336,.262],[-.243,1.478,.398,.364],
    [.068,1.471,.375,.327],[.639,1.311,.332,.244],[1.097,1.175,.143,.098]],i=>i===1||i===14?blueglass:glass)
  for(const s of both){
    const P=(x,y,z)=>[x*s,y,z]
    tube(p,steel,P(.325,1.382,.328),P(.243,1.709,.014),.028)
    tube(p,steel,P(.243,1.709,.014),[0,1.821,.014],.028)
    blade(p,[[s*.287,.777,-.467,1.88,.161],[s*.985,.788,-.434,1.768,.149],
      [s*2.861,.917,-.226,1.101,.092],[s*3.539,1.052,-.014,.694,.057],
      [s*3.837,1.224,.119,.458,.028]],paint(1.05),gold)
    for(let i=0;i<3;i++){
      const x=1.745+i*.355
      const line=(u,v)=>P(u,.916+.048*(u-1.6),-.307+v*(1.164-.32*(u-1.7)))
      p.quad(i===1?ivory:indigo,line(x,-.45),line(x+.21,-.415),line(x+.449,.46),line(x+.28,.5))
    }
    tube(p,steel,P(.981,.829,.288),P(2.802,.975,.248),.017)
    tube(p,ice,P(2.936,.919,.296),P(3.72,1.19,.345),.016)
    oval(p,s>0?ice:rose,s*3.82,1.211,.123,.059,.058,.182,9)
    blade(p,[[s*.031,1.055,2.204,.921,.091],[s*1.163,1.121,2.452,.591,.061],
      [s*1.446,1.242,2.653,.257,.029]],paint(.97),ivory)
    p.quad(paint(1.09),P(.07,1.064,1.613),P(.052,2.052,2.646),P(.051,1.953,2.881),P(.041,1.05,2.854))
    p.quad(ivory,P(.072,1.438,2.002),P(.067,1.589,2.151),P(.062,1.424,2.856),P(.065,1.317,2.851))
    p.quad(gold,P(.064,1.887,2.446),P(.064,2.052,2.646),P(.062,1.96,2.884),P(.065,1.827,2.884))
    tube(p,carbon,P(.338,.714,-1.159),P(.868,.19,-1.073),.047)
    oval(p,carbon,s*.881,.164,-1.074,.086,.164,.164,10)
    oval(p,paint(1.08),s*.883,.245,-1.119,.114,.139,.283)
    turbine(p,rose,.426*s,.826,-.228,.12)
    for(let i=0;i<5;i++)p.box(carbon,s*.479,1.024,-1.964+.105*i,.036,.152,.04)
  }
  oval(p,tire,0,.122,2.214,.062,.123,.123)
  tube(p,silver,[0,.09,2.21],[0,.965,2.314],.032)
  oval(p,rose,0,1.079,2.978,.036,.038,.058,8)
  oval(p,gold,0,.91,-2.744,.207,.207,.334)
  return {body:p.geometry(),front:rotor(1.062,3,'z')}
}

// The ordinary garage never builds these meshes. All worlds share the
// immutable CPU payload; each renderer gets its own Three disposal handles.
const fleet=[]
function borrowGeometry(source){
  function attribute(part){
    const copy=new T.BufferAttribute(part.array,part.itemSize,part.normalized)
    // The paint stream stores literal half-float bits, not uint16 values.
    if(part.isFloat16BufferAttribute)copy.isFloat16BufferAttribute=true
    return copy
  }
  const geo=new T.BufferGeometry()
  geo.setIndex(attribute(source.index))
  for(const [name,part] of Object.entries(source.attributes))geo.setAttribute(name,attribute(part))
  geo.boundingSphere=source.boundingSphere.clone()
  return geo
}
function assemble(kind,u,geo){
  const root=new T.Group(),pivot=new T.Group()
  const mat=bodyMaterial(0xffffff,u)
  const part=(g,x,y,z)=>{
    const mesh=new T.Mesh(g,mat)
    mesh.position.set(x,y,z)
    pivot.add(mesh)
    return mesh
  }
  const shade=contact()
  root.add(pivot,shade)
  const ride=kind===bike,rotorcraft=kind===heli
  const centre=ride?0:rotorcraft?1.1:.99
  part(geo.body,0,0,0)
  pivot.position.y=centre
  for(const node of pivot.children)node.position.y-=centre
  const nose=ride?part(geo.front,0,.37,-.813):rotorcraft?part(geo.front,0,2.32-centre,-.212):part(geo.front,0,.91-centre,-2.712)
  const tail=ride?part(geo.rear,0,.37,.802):rotorcraft?part(geo.rear,-.248,1.806-centre,3.686):null
  shade.scale.set(ride?.45:1.04,1,ride?.56:1.25)
  let spin=0
  root.userData.place=(p,color,x,z,dt,coverage)=>{
    mat.uniforms.paintColor.value.copy(color)
    mat.uniforms.braking.value=p.brake||0
    mat.uniforms.coverage.value.set(0,coverage)
    root.position.set(x,p.altitude,z)
    root.rotation.y=-p.azimuth
    const pitch=p.airPitch+(ride?p.pitch:0)
    const lean=ride?p.bank+p.roll:p.bank
    pivot.position.y=centre+(ride?Math.sin(p.pitch)*.8+p.strut*.52:0)
    pivot.rotation.set(pitch,0,lean,'XYZ')
    if(ride){
      spin=(spin-p.v*dt/.37)%tau
      nose.rotation.set(spin,-p.steer*(p.v>7?.105:.38),0,'YXZ')
      tail.rotation.x=spin
    }else if(rotorcraft){
      spin=(spin+(18+p.v*.14)*dt)%tau
      nose.rotation.y=spin
      tail.rotation.x=spin*3
    }else{
      spin=(spin+dt*(18+p.v*.81))%tau
      nose.rotation.z=spin
    }
    shade.visible=coverage>.9&&p.airY<.45&&u.shadowRange.value>0
    shade.rotation.x=p.grade||0
    shade.position.y=.024-Math.min(.45,p.airY)
    root.visible=coverage>.001
  }
  return root
}
export function hangarView(scene,u){
  const models=[[],[],[],[]],paintColor=new T.Color(),local=[],resident=new Set()
  let count=0,warmed=new WeakSet()
  function parts(type){
    if(local[type])return local[type]
    const source=fleet[type]??=(type===bike?volt():type===heli?halcyon():comet())
    const owned={}
    for(const [key,geometry] of Object.entries(source))owned[key]=borrowGeometry(geometry)
    return local[type]=owned
  }
  function modelFor(slot,type){
    let model=models[slot][type]
    if(!model){
      model=assemble(type,u,parts(type))
      model.visible=false
      models[slot][type]=model
      scene.add(model)
    }
    return model
  }
  function warm(type,upload){
    if(!rideValid(type))return
    const model=models[0][type]
    if(!model){modelFor(0,type);return}
    // Separate CPU assembly from buffer work. Use the same immutable parts
    // as the actual local craft, never advance its rotors or clear a bay.
    for(const part of model.children[0].children){
      const geometry=part.geometry
      if(warmed.has(geometry))continue
      if(upload(geometry)){
        warmed.add(geometry)
        resident.add(type)
      }
      return
    }
  }
  function begin(){
    count=0
    for(const bay of models)for(const model of bay)if(model)model.visible=false
  }
  function place(slot,p,color,x,z,dt,opacity=1){
    const model=modelFor(slot,p.prototype)
    model.userData.place(p,typeof color==='number'?paintColor.setHex(color):color,x,z,dt,opacity)
    if(model.visible){count++;resident.add(p.prototype)}
    return model
  }
  function resetGPU(){warmed=new WeakSet();resident.clear()}
  function parkGPU(){
    // Release only this renderer's submissions. Keep model pose/rotor
    // phase, CPU arrays and the other split view's uploaded buffers.
    for(const type of resident)for(const geometry of Object.values(local[type]))geometry.dispose()
    resetGPU()
  }
  return {begin,place,warm,parkGPU,resetGPU,visible:()=>count}
}
