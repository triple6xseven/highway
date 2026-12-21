import * as T from 'three'
import {Geometry} from './prop-geometry.js'
import {chairSeatX,chairSeatRim,fountainRim,potRim,tableRim,urnBelly} from './street-footprints.js'

const iron=0x34304c,sky=0xb3d6e5,stem=0x135861,gold=0xf5ab63
const walnut=0xae5d4b,sand=0xffcb98,cream=0xffefcf,night=0x19162d
const signs=[-1,1]
const tau=Math.PI*2

// A part consists of one or more faces with a shared hinge and angular
// velocity. Intact furniture and its individual fragments use one mesh.
class Prop extends Geometry{
  pivot=[0,0,0,0]
  pins=[]
  group(x,y,z){this.pivot=[x,y,z,this.pivot[3]+1]}
  quad(...args){
    super.quad(...args)
    for(let i=0;i<4;i++)this.pins.push(...this.pivot)
  }
  tube(x,y,z,b,t,h,hex,mode=0,n=8){
    const point=(a,r,h)=>[x+r*Math.cos(a),y+h,z+r*Math.sin(a)]
    for(let i=0;i<n;i++){
      const a=i*tau/n,c=(i+1)*tau/n
      this.quad(point(a,b,0),point(c,b,0),point(c,t,h),point(a,t,h),hex,mode)
    }
  }
  disc(x,y,z,r,h,hex,mode=0,n=10){
    this.tube(x,y,z,r,r,h,hex,mode,n)
    this.tube(x,y+h,z,r,0,0,hex,mode,n)
  }
  beam(a,b,w,color,mode=0){
    const axis=new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a)).normalize()
    const up=Math.abs(axis.y)>.96?new T.Vector3(1,0,0):new T.Vector3(0,1,0)
    const side=up.cross(axis).normalize().multiplyScalar(w*.5)
    const top=side.clone().cross(axis)
    function corners(base){
      return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>new T.Vector3().fromArray(base)
        .addScaledVector(side,u).addScaledVector(top,v).toArray())
    }
    const l=corners(a),r=corners(b)
    for(let i=0;i<4;i++){
      const j=(i+1)%4
      this.quad(l[i],l[j],r[j],r[i],color,mode)
    }
  }
  build(){
    const geo=this.finish()
    geo.setAttribute('hinge',new T.Float32BufferAttribute(this.pins,4))
    return geo
  }
}

function bench(m){
  for(const s of signs){
    const x=s*1.04
    m.group(x,.43,0)
    for(const z of [-.24,.24])m.beam([x,0,z],[x,.5,z*.8],.105,iron)
    m.box(x,.38,0,.135,.079,.77,iron)
    m.beam([x,.36,-.19],[x,1.15,-.43],.08,iron)
    m.box(x,.63,-.01,.094,.069,.57,gold)
    m.box(x,.4,.21,.062,.27,.055,iron)
  }
  for(let i=0;i<4;i++){
    const z=-.296+.19*i
    m.group(0,.492,z)
    m.box(0,.46,z,2.64,.075,.159,i%2?0xd28363:0xf1996e)
  }
  for(let i=0;i<3;i++){
    const y=.659+i*.184,z=-.259-i*.05
    m.group(0,y,z)
    m.box(0,y,z,2.64,.155,.076,i===2?gold:walnut)
    if(i===2)m.box(0,y+.142,z+.012,2.51,.026,.076,cream,2)
  }
}

function bin(m){
  m.group(0,.48,0)
  m.tube(0,.04,0,.335,.396,.89,iron,0,10)
  m.tube(0,.09,0,.35,.365,.095,sky)
  for(let j=0;j<10;j++){
    const t=j*tau/10,x=Math.cos(t),z=Math.sin(t)
    m.beam([x*.34,.18,z*.34],[x*.389,.88,z*.389],.067,sky)
  }
  m.group(0,.97,0)
  m.tube(0,.86,0,.427,.427,.08,cream,2,10)
  m.tube(0,.94,0,.43,.32,.187,0xd7e3ed,1,10)
  m.tube(0,1.127,0,.322,.22,.006,sky,0,10)
  m.tube(0,1.134,0,.22,0,-.077,night,0,10)
}

function pot(m){
  m.group(0,.36,0)
  m.tube(0,0,0,.46,.66,.68,0xe4c3b4)
  m.tube(0,.6,0,.67,.67,.09,gold)
  m.disc(0,.69,0,potRim,.061,0xf2eeff,1,8)
  m.disc(0,.746,0,.55,.033,0x552247,0,8)
  for(let i=0;i<16;i++){
    const a=2.4*i,r=.34+.41*(i%3)*.5
    const h=1.1+.65*(.5+.5*Math.cos(i*8.6))
    const x=Math.cos(a),z=Math.sin(a)
    const center=[.23*x,1.2,.23*z]
    const tip=[r*x,h,r*z],base=[x*.066,.65,z*.066]
    const l=[x*.36-z*.16,1.11,z*.36+x*.16],o=[x*.36+z*.16,1.11,z*.36-x*.16]
    m.group(...center)
    m.quad(base,l,tip,center,i%3?0x45d9ac:0xf294cb)
    m.quad(base,o,tip,center,i%3?0x278881:0xb660ad)
    if(i%4===0)m.beam(center,tip,.023,cream,2)
  }
}

function kiosk(m){
  m.group(0,1.1,0)
  m.box(0,.06,.36,1.57,2.23,.17,0xe6e1ea,1)
  for(const s of signs){
    m.group(s*.74,1.13,0)
    m.box(s*.743,.08,-.09,.084,2.21,.72,0xe6e1ea,1)
    m.box(s*.743,0,.419,.066,2.29,.1,iron)
    m.box(s*.786,.64,0,.032,1.49,.059,0xffefb8,2)
  }
  for(let i=0;i<3;i++){
    m.group(0,.45+.73*i,-.41)
    m.box(0,.09+.73*i,-.41,1.404,.73,.081,iron)
  }
  m.group(0,.19,0)
  m.box(0,0,0,1.61,.14,.95,iron)
  m.box(0,.23,.452,1.34,.24,.13,night)
  m.box(-.13,.32,.521,.78,.099,.009,iron)
  m.group(0,2.12,.449)
  m.box(0,1.92,.449,1.47,.31,.06,night)
  m.quad([-.706,1.93,.487],[.706,1.93,.487],[.706,2.224,.487],[-.706,2.224,.487],0xffffff,3)
  m.group(.54,1.17,.476)
  m.box(.54,.91,.476,.201,.61,.082,iron)
  m.box(.54,1.331,.522,.157,.085,.011,0x75fff9,2)
  m.box(.54,1.171,.522,.1,.036,.011,gold,2)
  m.group(0,1.22,.47)
  m.box(-.13,.58,.459,1.091,1.28,.071,night)
  const cans=[0xff7c96,0x8cfff3,0xffcf66,0xa0f5ff,0xa69bff]
  for(let i=0;i<3;i++){
    const y=.64+i*.41
    m.group(-.13,y+.16,.5)
    m.box(-.13,y,.512,1.054,.046,.078,0xfff2ec,2)
    for(let j=0;j<5;j++){
      const x=-.55+.21*j
      m.group(x,y+.17,.52)
      m.box(x,y+.059,.5,.136,.247,.097,cans[(i*3+j)%5],2)
      m.box(x,y+.21,.552,.125,.043,.012,cream,2)
    }
  }
  m.group(0,2.32,0)
  m.box(0,2.29,0,1.72,.092,1.01,iron)
  m.box(0,2.376,0,1.64,.041,.976,0xffecdf,2)
}

function table(m){
  m.group(0,.63,0)
  m.disc(0,0,0,.4,.079,iron)
  m.tube(0,.071,0,.129,.054,.77,iron)
  m.disc(0,.82,0,tableRim,.109,sand)
  m.tube(0,.925,0,.033,.036,2.1,cream)
  for(const s of signs){
    const x=s*chairSeatX
    m.group(x,.41,0)
    m.tube(x,.02,0,.22,.044,.46,iron)
    m.disc(x,.46,0,chairSeatRim,.11,0xf99b97,1)
    m.beam([x+s*.21,.48,0],[x+s*.34,1.04,0],.07,iron)
    m.box(x+s*.32,.81,0,.084,.225,.556,sand)
    m.group(s*.29,1,0)
    m.disc(s*.29,.94,0,.073,.178,0xfbe9d1,0,6)
    m.tube(s*.29,1.12,0,.062,.01,0,0x452140,0,6)
  }
  for(let i=0;i<12;i++){
    const a=i*tau/12,b=a+tau/12
    const at=(u,h,r)=>[Math.cos(u)*r,h,Math.sin(u)*r]
    const tone=i%2?0xffeadb:0xfe437f
    m.group(...at((a+b)*.5,2.69,.99))
    m.quad(at(a,2.44,1.97),at(b,2.44,1.97),at(b,2.94,.39),at(a,2.94,.39),tone,i%2?0:1)
    m.quad(at(a,2.94,.39),at(b,2.94,.39),[0,3.04,0],[0,3.04,0],tone,i%2?0:1)
    m.quad(at(a,2.251,1.97),at(b,2.251,1.97),at(b,2.44,1.97),at(a,2.44,1.97),tone,i%2?0:1)
    m.beam(at(a,2.257,1.97),at(b,2.257,1.97),.022,cream,2)
  }
}

function board(m){
  for(const s of signs){
    m.group(0,.66,s*.29)
    for(const x of [-.46,.46])m.beam([x,0,s*.494],[x,1.34,0],.077,sand)
    m.quad([-.445,.27,s*.39],[.445,.27,s*.39],[.445,1.275,s*.023],[-.445,1.275,s*.023],0x281937)
    for(let j=0;j<5;j++){
      const y=.51+.126*j
      m.box(0,y,s*(.502-y*.36),j===4?.65:.32+.06*(j%3),j===4?.079:.031,.026,j===4?0xffaf68:cream,2)
    }
  }
  m.box(0,1.293,0,1.05,.08,.134,walnut)
}

function lamp(m){
  m.group(0,.56,0)
  m.disc(0,.006,0,.36,.15,iron)
  m.tube(0,.15,0,.271,.161,.89,0x504267)
  m.tube(0,.88,0,.234,.234,.12,gold)
  m.group(0,2.83,0)
  m.tube(0,1,0,.153,.083,4.27,iron)
  m.tube(0,1.07,0,.152,.153,.269,0xffc35d,2)
  m.tube(0,4.51,0,.166,.14,.124,gold)
  m.beam([0,4.55,0],[0,5.25,.84],.088,gold)
  m.beam([0,5.27,-.28],[0,5.27,1.59],.129,iron)
  m.group(0,4.9,1.4)
  m.tube(0,5.07,1.4,.51,.127,.21,gold,0,6)
  m.tube(0,4.41,1.4,.266,.416,.66,0xffcb70,2,6)
  m.disc(0,4.34,1.4,.309,.079,iron,0,6)
  m.tube(0,4.12,1.4,.043,.26,.23,gold,0,6)
  for(let i=0;i<6;i++){
    const a=i*tau/6,x=Math.cos(a),z=Math.sin(a)
    m.beam([.267*x,4.39,1.4+.267*z],[.428*x,5.07,1.4+.428*z],.046,iron)
  }
  m.group(0,4.26,-.04)
  m.box(0,4.77,-.053,.14,.273,.156,cream,2)
}

function urn(m){
  const ring=[[.28,0],[.35,.17],[.225,.25],[.52,.72],[urnBelly,1.13],[.3,1.44],[.231,1.72],[.36,1.8],[.399,1.887]]
  for(let i=1;i<ring.length;i++){
    const [b,y]=ring[i-1],[t,h]=ring[i]
    m.group(0,(h+y)*.5,0)
    m.tube(0,y,0,b,t,h-y,[0,gold,0xecc39f,0xdf9466,0x303064,0xedac81,0x241d50,gold,0xffdc94][i],i===8?2:0,10)
  }
  for(const s of signs){
    m.group(.54*s,1.31,0)
    m.beam([.25*s,1.65,0],[.739*s,1.46,0],.079,gold)
    m.beam([.739*s,1.46,0],[.53*s,1,0],.079,gold)
  }
}

function cone(m){
  m.group(0,.064,0)
  m.box(0,.024,0,.635,.066,.635,iron)
  m.group(0,.449,0)
  m.tube(0,.09,0,.275,.16,.35,0xfe5151)
  m.tube(0,.44,0,.16,.113,.145,0xffefd7,2)
  m.tube(0,.585,0,.113,.045,.243,0xfe4850)
  m.disc(0,.828,0,.045,.04,0xffd49b,2,6)
}

function crates(m){
  for(let j=0;j<3;j++){
    const x=j===0?-.41:j===1?.4:.18,y=j<2?.04:.8
    m.group(x,y+.35,0)
    m.box(x,y,0,.74,.72,.74,walnut)
    for(const v of [-1,1]){
      const z=v*.38
      for(const h of [0,.63])m.box(x,y+h,z,.773,.085,.052,sand)
      m.beam([x-.31,y+.058,z],[x+.31,y+.658,z],.081,sand)
      m.beam([x-.31,y+.66,z],[x+.31,y+.06,z],.061,gold)
    }
    m.box(x,y+.245,.413,.264,.17,.014,cream)
  }
}

function bollard(m){
  m.group(0,.35,0)
  m.box(0,0,0,.49,.59,.49,iron)
  m.group(0,1.22,0)
  m.box(0,.59,0,.37,1.22,.37,iron)
  m.group(0,2,0)
  m.box(0,1.81,0,.58,.21,.58,gold,2)
  m.box(0,2.02,0,.69,.14,.69,cream)
}
// At boulevard distances the lantern cage is subpixel. Keep the same
// silhouette, bulb centre and colour with a simpler four-sided mast.
function farLamp(m){
  m.tube(0,0,0,.26,.12,1,iron,0,4)
  m.tube(0,1,0,.16,.10,4.27,iron,0,4)
  m.beam([0,5.27,-.28],[0,5.27,1.59],.129,iron)
  m.tube(0,5.07,1.4,.51,.127,.21,gold,0,4)
  m.tube(0,4.41,1.4,.266,.416,.66,0xffcb70,2,5)
  m.tube(0,4.12,1.4,.043,.31,.29,iron,0,4)
}
function shelter(m){
  for(const s of signs){
    m.group(s*2.52,1,0)
    m.box(s*2.52,0,-.62,.15,2.82,.18,iron)
    m.box(s*2.52,1.12,0,.09,1.63,1.39,0x346080)
    m.box(s*2.52,1.49,0,.12,.08,1.4,gold,2)
  }
  m.group(0,1,-.7)
  m.box(0,.5,-.74,4.94,2.26,.08,0x204361)
  m.box(0,.44,0,4,.14,.56,walnut)
  for(const x of [-1.6,1.6])m.box(x,0,0,.1,.45,.44,iron)
  m.group(0,2.89,0)
  m.box(0,2.78,0,5.6,.23,2.05,iron)
  m.box(0,2.8,1.04,5.52,.07,.05,0x72ffff,1)
  m.box(1.7,1.13,-.65,1.13,1.48,.06,cream)
  for(let i=0;i<5;i++)m.box(1.61,1.37+.21*i,-.6,.65+.12*(i%2),.079,.03,i%2?iron:walnut)
}
function phone(m){
  const red=0xc62b68
  m.group(0,1,0)
  m.box(0,0,0,1.24,.62,1.22,red)
  m.box(0,.62,0,1.14,1.58,1.14,0x194462)
  for(const s of signs){
    m.group(s*.58,1,0)
    for(const j of signs)m.box(s*.58,.6,j*.58,.09,1.65,.09,red)
    m.box(0,1.4,s*.59,1.2,.06,.05,red)
    m.box(s*.59,1.4,0,.05,.06,1.2,red)
  }
  m.group(0,2.27,0)
  m.box(0,2.19,0,1.29,.34,1.29,red)
  m.box(0,2.25,0,1.31,.15,1.31,cream,1)
  m.box(-.25,1.04,.61,.09,.52,.06,night)
  for(const y of [1,1.53])m.box(-.2,y,.62,.23,.12,.08,night)
}
function fountain(m){
  m.group(0,.32,0)
  m.disc(0,0,0,fountainRim,.46,iron,0,14)
  m.disc(0,.46,0,2.21,.09,sand,0,14)
  m.disc(0,.55,0,2.03,.024,0x42dbff,5,14)
  m.group(0,1.2,0)
  m.tube(0,.58,0,.52,.19,1,sky)
  m.tube(0,1.58,0,.19,1,.41,cream)
  m.disc(0,1.99,0,1,.05,gold,2)
  m.tube(0,2,0,.17,.025,.87,0x87faff,5)
  for(let i=0;i<7;i++){
    const a=i*tau/7,x=Math.cos(a),z=Math.sin(a)
    m.group(x,1,z)
    m.beam([x,2,z],[1.3*x,1.8,1.3*z],.045,sky,5)
    m.beam([1.3*x,1.8,1.3*z],[1.6*x,.57,1.6*z],.04,0x7ceeff,5)
  }
}
function hedge(m){
  m.group(0,.2,0)
  m.box(0,0,0,3.32,.42,1.26,iron)
  for(let i=0;i<5;i++){
    const x=(i-2)*.64,h=.54+.25*Math.sin(i*4)
    m.group(x,.72,0)
    m.tube(x,.4,0,.69,.34,h, i%2?0x287771:stem,0,6)
    m.tube(x,.4+h,0,.34,0,.21,0x50ac87,0,6)
    m.box(x,.46+h,.29,.12,.12,.12,i%2?0xff77bc:sand,2)
  }
}
function fence(m,wood){
  for(const x of [-2.2,0,2.2]){
    m.group(x,.5,0)
    m.box(x,0,0,.15,1.1,.17,wood?walnut:iron)
    m.box(x,1.1,0,.18,.06,.21,wood?sand:gold,2)
  }
  for(const y of [.35,.88]){
    m.group(0,y,0)
    m.box(0,y,.07,4.6,wood?.18:.065,.09,wood?walnut:sky)
  }
  if(!wood)for(let i=-5;i<=5;i++)m.box(i*.4,.35,0,.032,.54,.04,iron)
}
// The mast bends as one piece. Two clamps, the sign frame, visors and
// individual lenses separate around their own centres when it shears.
function signal(m){
  m.group(0,.27,0)
  m.tube(0,.035,0,.33,.23,.46,iron)
  m.tube(0,.49,0,.234,.234,.078,gold)
  m.pivot=[0,.17,0,-1]
  m.tube(0,.24,0,.145,.096,5.97,0x443b5c,0,7)
  m.tube(0,1.19,0,.152,.151,.22,night)
  for(const y of [.82,1.35,5.5])m.tube(0,y,0,.15,.15,.069,0xffcb71,2)
  m.box(0,5.98,0,.31,.25,.31,sky)
  m.box(-.11,1.67,.074,.042,3.55,.046,0x93dfff,2)
  m.group(-1.06,5.41,0)
  m.beam([0,4.83,0],[-2.48,5.96,0],.083,sky)
  m.group(-3.2,6,0)
  m.box(-3.33,5.89,0,6.65,.17,.197,iron)
  m.box(-3.05,5.89,.1,5.3,.065,.048,0x8ddbeb,9)
  m.box(-4.5,5.9,0,.16,.17,.24,sky)
  m.group(-5.95,5.37,0)
  m.box(-5.95,4.16,.19,1.02,2.24,.35,0x18152b)
  m.box(-5.95,4.12,-.02,1.11,2.31,.1,gold)
  m.box(-5.95,5.89,-.091,.85,.063,.071,cream,2)
  for(const s of signs)m.box(-5.95+s*.47,4.26,.39,.062,2,.09,0x545172)
  const rgb=[0xff2354,0xffb126,0x1bffc2]
  for(let j=0;j<3;j++){
    const x=-5.95,y=5.96-.68*j,r=.334
    m.group(x,y,.44)
    m.box(x,y+.315,.535,.8,.049,.4,iron)
    m.quad([x-r,y-r,.425],[x+r,y-r,.425],[x+r,y+r,.425],[x-r,y+r,.425],rgb[j],6+j)
  }
  m.group(.02,2.64,.18)
  m.box(0,2.23,.14,.56,.95,.27,night)
  m.box(0,2.6,.295,.42,.23,.031,cream,9)
}
const recipes={signal,phone,hedge,shelter,fountain,timber:m=>fence(m,true),railing:m=>fence(m,false),farLamp,bollard,bench,bin,pot,kiosk,table,board,lamp,urn,cone,crates}
export function streetModel(kind){
  const model=new Prop()
  recipes[kind](model)
  return model.build()
}
