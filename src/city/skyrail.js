import {ChangedRows} from './instance-rows.js'
import * as T from 'three'
import {block,size,wrap} from './atlas.js'

// Every line follows an open boulevard. Cars use the same periodic profile
// as the station canopy and guide lights, including across the city seam.
const spacing=size/3,tau=2*Math.PI
export const lines=[
  {vertical:false,street:120,station:300,base:15.5,lift:1.55,period:36,phase:.083,ink:0xff839d},
  {vertical:true,street:720,station:-660,base:25,lift:2,period:41,phase:.25,ink:0x84f5ff},
  {vertical:false,street:-360,station:-180,base:17,lift:1.7,period:32,phase:.44,ink:0x89ffe6},
  {vertical:true,street:-720,station:60,base:24,lift:2,period:39,phase:.64,ink:0xffb05f}
]
export const skyHeight=(line,d)=>line.base+line.lift*(1-Math.cos((d-line.station)*tau/spacing))
const hue=0x65feeb,hull=0xd4cddf,night=0x211d42,glazed=0x191436,steel=0x59527c
export function stations(m,tile){
  for(const l of lines){
    const {vertical,street,station,ink}=l
    const a=vertical?tile.z:tile.x,b=vertical?tile.x:tile.z
    if(b!==street+block/2)continue
    const y=skyHeight(l,a)
    const box=(along,up,across,w,h,d,c,k=0)=>vertical?
      m.box(street+across,y+up,a+along,d,h,w,c,k):m.box(a+along,y+up,street+across,w,h,d,c,k)
    const lamp=(s,h,span)=>vertical?m.glow(street+s,y+h,a,ink,span):m.glow(a,y+h,street+s,ink,span)
    // Floating ceramic hoops form open-sided transit bays. No street piers.
    if((a-station)%spacing===0){
      for(const sign of [-1,1]){
        const side=sign*5.25
        box(0,-.65,side,48,.65,3.8,night,4)
        box(0,-.55,sign*7.18,47,.11,.08,ink,2)
        box(0,-.21,sign*3.31,46,.13,.11,hue,2)
        box(0,4.76,side,46,.32,4.9,hull)
        box(0,4.7,sign*7.76,46,.14,.12,ink,2)
        box(0,1.93,sign*7.03,34,.21,.17,steel)
        for(let i=-2;i<=2;i++){
          box(i*9,0,sign*6.8,.29,4.77,.27,steel)
          box(i*9,.25,sign*6.62,.12,4,.09,hue,2)
          box(i*9,4.35,side,.5,.38,4,steel)
        }
        for(const x of [-21,21]){
          box(x,-.95,side,3,.32,3.39,steel)
          box(x,-1.2,side,2.4,.28,2.08,ink,2)
        }
        lamp(side,-1,7)
      }
      for(const x of [-18,0,18]){
        box(x,5,0,.62,.56,14,steel)
        box(x,4.95,0,.32,.11,13,ink,2)
      }
    }else{
      for(const s of [-1,1]){
        box(0,-1.32,s*3.5,3.75,.6,.77,steel)
        box(0,-1.36,s*3.5,2.86,.09,.49,ink,2)
        box(0,-.74,s*3.81,.32,2.29,.34,hull)
        box(0,1.49,s*3.81,.28,.39,.29,ink,2)
      }
      box(0,-1.1,0,.5,.22,6.7,steel)
    }
  }
}

function carriage(m){
  // A continuous bevelled shell with a raked driver canopy. One carriage
  // has 11 m between couplers. The same geometry draws every moving train.
  const profile=[[-1.02,.08],[-1.32,.42],[-1.32,2.22],[-.96,2.64],[.96,2.64],[1.32,2.22],[1.32,.42],[1.02,.08]]
  const section=(x,w,h,lean=0)=>profile.map(([z,y])=>[x-y*lean,y*h,z*w])
  const rings=[section(-5.41,.84,.91),section(-4.77,1,1),section(4.19,1,1),section(5.43,.78,.85,.39)]
  for(let i=1;i<rings.length;i++)for(let j=0;j<8;j++){
    const a=rings[i-1],b=rings[i],k=(j+1)%8
    m.quad(a[j],a[k],b[k],b[j],j===7?night:j===0||j===6?steel:j===3?0x827ca9:hull)
  }
  for(const r of [rings[0],rings[3]])for(let j=0;j<3;j++)m.quad(r[j],r[j+1],r[6-j],r[7-j],j===1?glazed:steel)
  m.box(0,-.19,0,8.92,.28,1.79,night)
  for(const s of [-1,1]){
    const face=s*1.333
    const panel=(x,y,w,h,c,k=0,z=face)=>m.quad([x,y,z],[x+w,y,z],[x+w,y+h,z],[x,y+h,z],c,k)
    panel(-4.74,.94,8.92,1.16,glazed)
    panel(-4.73,.63,8.88,.18,0xffffff,2)
    for(let i=0;i<8;i++){
      const x=-4.53+i*1.08
      panel(x,1.11,.91,.80,i===5?0x8be4f3:0xffdc9e,2,s*1.35)
      panel(x,1.11,.89,.16,0x765076,0,s*1.356)
    }
    // A continuous light bar keeps the train legible against a neon facade.
    m.box(-.19,-.18,s*1.03,10.64,.114,.16,0xffffff,2)
    for(const x of [-3.6,3.5]){
      m.box(x,-.39,s*.83,2.24,.39,.29,steel)
      m.box(x,-.42,s*.83,1.94,.07,.27,0xffffff,2)
    }
    m.box(5.18,.54,s*.77,.17,.13,.52,0xd4fbff,2)
    m.box(-5.42,.61,s*.78,.06,.23,.29,0xff4271,2)
  }
  m.box(-.25,2.64,0,7.88,.15,1.45,night)
  m.box(-5.5,.4,0,.32,1.5,1.65,night)
  return m.finish()
}

export function skyRail(scene,material,Geometry){
  const body=carriage(new Geometry())
  const car=new T.InstancedMesh(body,material,lines.length*18)
  // The train vertex shader uses rigid instance matrices. One origin-centred
  // sphere encloses every carriage at either orientation and any track grade.
  body.computeBoundingSphere()
  const {center,radius}=body.boundingSphere
  const bounds=new T.Sphere(new T.Vector3(),radius+center.length()+.025)
  car.frustumCulled=false
  car.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const matrix=new T.Matrix4(),ink=new T.Color()
  car.setColorAt(0,ink)
  car.instanceColor.setUsage(T.DynamicDrawUsage)
  const colors=new ChangedRows(car.instanceColor)
  const palette=new Uint32Array(car.instanceMatrix.count).fill(0xffffffff)
  const u=material.uniforms
  scene.add(car)
  return (g,frustum)=>{
    const p=g.player,r=u.reach.value+35
    car.count=0
    const t=g.trafficFlow?.clock??g.time
    for(const l of lines){
      const cross=l.vertical?p.x:p.z
      const along=l.vertical?p.z:p.x
      if(Math.abs(wrap(l.street-cross))>r)continue
      ink.setHex(l.ink,T.LinearSRGBColorSpace)
      for(const dir of [-1,1]){
        const f=(t/l.period+l.phase+(dir<0?.42:0))%1
        // Ease at each platform without stopping abruptly or reversing.
        const center=l.station+dir*spacing*(f-.94*Math.sin(tau*f)/tau)
        const b=cross+wrap(l.street+1.63*dir-cross)
        for(let train=-1;train<=1;train++){
          const mid=along+wrap(center+spacing*train-along)
          if((mid-along)**2+(b-cross)**2>r*r)continue
          for(let index=-1;index<=1;index++){
            const a=mid+index*11.05*dir,y=skyHeight(l,a)
            bounds.center.set(l.vertical?b:a,y,l.vertical?a:b)
            if(!frustum.intersectsSphere(bounds))continue
            const slope=l.lift*tau/spacing*Math.sin((a-l.station)*tau/spacing)
            const d=dir/Math.sqrt(1+slope*slope),h=slope*d
            if(l.vertical)matrix.set(0,0,-dir,b,h,d*dir,0,y,d,-h*dir,0,a,0,0,0,1)
            else matrix.set(d,-h*dir,0,a,h,d*dir,0,y,0,0,dir,b,0,0,0,1)
            const row=car.count++
            car.setMatrixAt(row,matrix)
            if(palette[row]!==l.ink){
              palette[row]=l.ink
              car.setColorAt(row,ink)
              colors.mark(row)
            }
          }
        }
      }
    }
    car.visible=car.count>0
    if(!car.visible)return
    colors.flush()
    const attr=car.instanceMatrix
    attr.clearUpdateRanges()
    attr.addUpdateRange(0,car.count*attr.itemSize)
    attr.needsUpdate=true
  }
}
