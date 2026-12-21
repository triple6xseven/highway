import {sunlineStyle,paintSunlineSteps} from './course-design/sunline-forms.js'
import {lanternRestStyle,paintLanternRestSteps} from './course-design/lantern-rest-forms.js'
import {lanternRestMarks} from './course-design/lantern-rest.js'
import {paintLanternRestAssets} from './touge-lantern-assets.js'
import {blackSunStyle,paintBlackSunSteps} from './course-design/black-sun-forms.js'
import {paintBlackSunObservatory} from './course-design/black-sun-observatory.js'
import {paintNearAnchors} from './course-design/near-anchors.js'
import {orbitalStyle,paintOrbitalSteps} from './course-design/orbital-forms.js'

// Authored landscapes use the existing opaque 120 m batches and
// light sprites. They are outside the timed ribbon, not driveable geometry.
export const lookoutStyles={
  8:{theme:'salt',accent:0xffe6c6,shelf:[0xb6ac9c,0x849f95],cliff:[0xaab8a3,0x649b94,0x507f82],
    bridge:[0xd6c4a4,0x668986,0xffc680],bank:-1.9},
  9:{theme:'kestrel',accent:0xff894e,shelf:[0x5d6670,0x474d57],cliff:[0x69707c,0x58647a,0x252c39],
    bridge:[0x4f565f,0x202a38,0xe68c54],bank:-5},
  10:{theme:'vesper',accent:0x9fe5ff,shelf:[0x515875,0x3f4358],cliff:[0x49506e,0x373c59,0x212740],
    bridge:[0x54618d,0x282e4b,0x83ceff],bank:-3},
  11:sunlineStyle,12:lanternRestStyle,13:blackSunStyle,14:orbitalStyle
}

const saltMarks=[[54,-1,'pump'],[361,1,'evaporation'],[830,-1,'lease'],[1546,1,'sluice'],[1826,-1,'jetty'],[2298,1,'terminal']]
const kestrelMarks=[[86,1,'gate'],[382,-1,'split'],[1082,-1,'glacier'],[1742,1,'slate'],[1994,1,'shelter'],[2306,-1,'cairn']]
const relayMarks=[[76,-1,'hub'],[407,1,'panel'],[650,-1,'repeater'],[1439,-1,'dish'],[1691,-1,'panel'],[1874,1,'repeater'],[2268,1,'beacon']]

export function paintLookouts(style,first,end,width,api){
  paintLookoutSteps(style,first,end,width,api).next()
}
export function* paintLookoutSteps(style,first,end,width,api,pause){
  if(style===orbitalStyle)return yield* paintOrbitalSteps(first,end,width,api,pause)
  if(style===blackSunStyle){
    yield* paintBlackSunSteps(first,end,width,api,pause)
    if(pause?.())yield
    return paintBlackSunObservatory(first,end,width,api)
  }
  if(style===sunlineStyle){
    yield* paintSunlineSteps(first,end,width,api,pause)
    if(pause?.())yield
    return paintNearAnchors(style.theme,first,end,width,api)
  }
  if(style===lanternRestStyle){
    yield* paintLanternRestSteps(first,end,width,api,pause)
    if(pause?.())yield
    paintLanternRestAssets(first,end,width,api,lanternRestMarks)
    if(pause?.())yield
    return paintNearAnchors(style.theme,first,end,width,api)
  }
  const {anchor,band,box,v,tri,glow,routePoint,tougeGrade,isTunnel}=api
  const {accent}=style
  let grade=0
  const here={}
  const at=s=>{anchor(s);grade=tougeGrade(s);routePoint(s,0,here)}
  const block=(x,y,z,w,h,d,c,slant=0)=>box(x/width,y,z,w/width,h,d,c,slant)
  const p=(x,y,z,c,light=1)=>v(x/width,y,z,c,light)
  const lamp=(x,y,z,c,size)=>glow(x/width,y,z,c,size)
  const surface=(a,b,c,d)=>{tri(a,b,c);tri(a,c,d)}
  const face=(pts,c)=>surface(...pts.map(([x,y,z,m])=>p(x,y,z,c,m??1)))
  const strip=(a,b,x,y,X,Y,paint,tint=paint)=>band(a,b,x/width,y,X/width,Y,paint,tint)
  const buffered=(a,b,x,y,X,Y,col,c=col)=>{
    const from=Math.max(first,a),to=Math.min(end,b)
    if(from<to)strip(from,to,x,y,X,Y,col,c)
  }
  function frame(x,y,z,w,h,d,paint){
    for(const k of [-1,1]){
      block(x+k*w*.5,y+h*.5,z,.34,h,d,paint)
      block(x,y+k*h*.50+h*.5,z,w,.36,d,paint)
    }
  }

  const sand=0xc9c3aa,foam=0xa8e9df,mud=0x5d9180,water=0x397d81,deep=0x266371
  const ivory=0xeedbc0,timber=0x4a615f,burnt=0xc36f56
  function basin(s,k){
    at(s)
    const y=Math.min(-34-here.y,-4)
    // Tidal water is flat in world space; the road still falls on its own
    // profile above it. Dark and light facets are opaque, not a new shader.
    const corners=[[-48,-19],[-31,-58],[25,-66],[47,-42],[51,-18],[14,-14],[-16,-16]]
    const shore=(along,across,c,offset=0)=>p(k*(-across),y+offset-grade*along,along,c)
    const middle=shore(0,-38,water)
    for(let i=0;i<corners.length;i++){
      const [a,b]=corners[i],[c,d]=corners[(i+1)%corners.length]
      const flat=i%3?water:deep
      tri(middle,shore(a,b,flat),shore(c,d,flat))
      tri(shore(a,b,foam,.02),shore(c,d,foam,.02),shore(c,d+(d>-25?1.9:-1.45),sand,.03))
    }
    for(let i=0;i<4;i++){
      const x=-35-i*4.3,z=-17+i*7.7
      surface(shore(z-3,x,foam,.06),shore(z+8,x+.6,foam,.06),shore(z+9,x-1.11,water,.06),shore(z-3,x-1.9,mud,.06))
    }
  }
  function boardwalk(s,k,style){
    at(s)
    const start=10.4,length=style==='terminal'?28:23,x=k*(start+length/2),z=style==='pump'?2:0
    const floor=.34,deck=style==='terminal'?sand:ivory
    block(x,floor,z,length,.34,4.2,deck)
    for(let i=0;i<5;i++){
      const x=k*(start+2.6+i*4.6)
      block(x,.98,z-2.03,.15,1.3,.14,timber)
      block(x,.98,z+2.03,.15,1.3,.14,timber)
      const down=Math.min(23,Math.max(4,here.y+33))
      block(x,floor-down*.5,z-1.37,.68,down,.57,timber)
      block(x,floor-down*.5,z+1.37,.68,down,.57,timber)
    }
    for(const side of [-1,1])block(x,1.39,z+side*2.03,length,.14,.12,timber)
    if(style==='jetty'){
      block(x+k*(length*.42),.46,z,5.8,.26,7.4,sand)
      for(const d of [-3.35,3.35]){
        block(x+k*(length*.52),1.48,z+d,.44,2.1,.42,timber)
        block(x+k*(length*.52),2.6,z+d,.55,.24,.54,accent)
      }
      return
    }
    const house=k*(style==='pump'?22:32)
    block(house,2.8,z,8.5,4.9,6.8,style==='pump'?ivory:timber)
    block(house,5.35,z,9.3,.36,7.53,style==='pump'?burnt:ivory,k*.32)
    for(const d of [-2.15,0,2.15]){
      block(house-k*4.27,3.03,z+d,.13,1.26,1.36,foam)
      if(style==='terminal')lamp(house-k*4.48,3.18,z+d,accent,1.4)
    }
    if(style==='pump'){
      block(house+k*2.4,6.41,z+1.45,.75,2.05,.74,burnt)
      block(house-k*6.58,2.1,z,.17,3.6,.19,timber)
      block(house-k*6.58,4.04,z,.52,.39,.45,accent)
    }
  }
  function weirs(s,k,minor){
    at(s)
    const n=minor?3:5
    for(let i=0;i<n;i++){
      const x=k*(13+i*5.7),g=.6+i*.31
      block(x,-g-.83,0,4.55,.29,minor?20:26,i%2?water:deep)
      block(x+k*2.72,-g-.48,0,.66,.92,minor?20:26,i%3?sand:ivory)
    }
    if(!minor){
      const x=k*17.9
      frame(x,-1,4,5.2,5.3,.61,timber)
      block(x,4.68,4,6.7,.35,1.82,burnt)
      for(const i of [-1,0,1])block(x+i*1.48,1.62,4,.34,4.78,.53,i===0?accent:mud)
    }
  }

  const slate=0x596573,frost=0xd4e1e4,basalt=0x2c3546,dust=0x796f63,rust=0xa85c42
  // Each rock is a broken layered slab, with an angular crown, geological
  // seam and non-uniform front/back. No trees or duplicated flat billboards.
  function shard(x,y,z,w,h,d,lean=1,snow=true){
    const lower=[[-.54,0,-.55],[.52,.04,-.36],[.48,0,.49],[-.50,.09,.55]]
    const upper=[[-.37,.92,-.42],[.25,.84,-.35],[.25,1,.42],[-.48,.78,.26]]
    const vtx=(profile,i,col,f=1,m=0)=>{
      const [a,b,c]=profile[i]
      return p(x+w*(a+b*.34*lean),y+h*(b*f+m),z+d*c,col, .80+.09*i)
    }
    const rim=upper.map((_,i)=>vtx(upper,i,snow?frost:dust))
    surface(rim[0],rim[1],rim[2],rim[3])
    for(let i=0;i<4;i++){
      const j=(i+1)%4,t=i%2?slate:basalt
      const a=vtx(lower,i,t),b=vtx(lower,j,t)
      const c=vtx(upper,j,t,.58),d=vtx(upper,i,t,.58)
      surface(a,b,c,d)
      surface(d,c,vtx(upper,j,snow?frost:dust),vtx(upper,i,snow?frost:dust))
    }
  }
  function talus(s,k,wall=false){
    at(s)
    if(wall){
      shard(k*22,-9,0,12,22,18,k,true)
      shard(k*28,-11,11,13,27,19,k,false)
      shard(k*31,-15,-9,15,28,21,-k,true)
    }else{
      shard(k*14,-4,1,6.5,5.3,7.5,k,false)
      shard(k*19,-6,5,12,6.7,13,-k,true)
      shard(k*24,-8,-8,12,5.4,7.3,k,false)
    }
  }
  function kestrel(s,k,type){
    at(s)
    if(type==='split'||type==='slate'){
      talus(s,k,true);at(s)
      shard(k*31,-14,22,15,34,14,k,true)
      return
    }
    if(type==='glacier'){
      for(let i=0;i<5;i++)shard(k*(20+5.9*i),-15-i*1.1,3.8*i-6,9,13+i*1.5,14,k,i!==3)
      return
    }
    const x=k*16.8
    if(type==='shelter'){
      for(const d of [-2.95,2.95])block(x,1.31,d,7.2,3.32,.47,basalt)
      block(x+k*3.47,1.48,0,.43,3.65,5.9,slate)
      block(x,3.42,0,8.0,.38,6.72,frost,k*.86)
      block(x-k*3.87,3.29,0,.22,.33,6.77,rust)
      block(x+k*1.12,.93,0,2.08,.24,4.83,0xa59575)
      block(x-k*3.43,2.05,-2.14,.28,.54,.39,accent)
      lamp(x-k*3.62,2.05,-2.14,accent,1.32)
      shard(k*27,-10,0,13,25,17,k,true)
      return
    }
    for(let i=0;i<(type==='gate'?2:3);i++){
      const x=k*(14.5+i*4.9)
      shard(x,-3,6.9*i-4,5.2,6.1+i*2.2,4.6,k,i!==1)
      if(type==='gate'){
        block(x,3.24+i*2,5.9*i-4,.24,5.3,.24,slate)
        face([[x,5.8+i*2,-4+i*5.9],[x+k*3.3,5.13+i*2,-5.7+i*5.9],
          [x+k*2.2,4.15+i*2,-5+i*5.9],[x,4.51+i*2,-4+i*5.9]],rust)
      }
    }
  }

  const steel=0x596e91,dark=0x242e48,lit=0x94d8fa,copper=0xc48163,ivoryTech=0xc0d0e3
  function support(x,y,z,h){
    block(x,y+h*.5,z,1.52,h,1.4,dark)
    block(x,y+h-.21,z,2.09,.55,2.17,steel)
    for(const k of [-1,1]){
      block(x+k*.82,y+.71,z,.47,1.42,2.95,steel,k*.20)
      block(x+k*.41,y+h*.66,z,.105,h*.70,1.56,ivoryTech,k*.31)
    }
  }
  function dish(x,y,z,r,tilt,heading){
    const n=16,base=y+r*.75,depth=r*.30,k=Math.cos(heading),m=Math.sin(heading)
    support(x,y,z,r*.72)
    const dot=(u,vv,w,col,mult=1)=>{
      const b=vv*Math.sin(tilt)+w*Math.cos(tilt)
      return p(x+u*k+b*m,base+vv*Math.cos(tilt)-w*Math.sin(tilt),z-u*m+b*k,col,mult)
    }
    const hub=dot(0,0,-depth,dark), rim=[],rim0=[]
    for(let i=0;i<n;i++){
      const a=i*Math.PI*2/n,l=.83+.17*Math.cos(a+.48)
      rim.push(dot(Math.cos(a)*r,Math.sin(a)*r*.83,0,i%4?ivoryTech:lit,l))
      rim0.push(dot(Math.cos(a)*r*.91,Math.sin(a)*r*.75,.05,steel,l))
    }
    for(let i=0;i<n;i++){
      const j=(i+1)%n
      tri(hub,rim0[i],rim0[j])
      surface(rim0[i],rim[i],rim[j],rim0[j])
    }
    const rcv=dot(0,.1,r*.48,copper),rcvTop=dot(0,.6,r*.57,accent)
    for(const i of [1,6,11])tri(rim0[i],rcv,rcvTop)
    block(x,y+.27,z,r*1.32,.5,r*1.04,steel)
  }
  function array(s,k,large){
    at(s)
    for(let i=0;i<(large?3:2);i++){
      const x=k*(16.8+i*5.1),z=2.7*i-6,base=2.1,r=3.35
      support(x,0,z,2.37)
      face([[x-r,base,z-3],[x+r,base,z-3],[x+r,base+3.1,z+2.1],[x-r,base+3.1,z+2.1]],steel)
      for(let j=0;j<5;j++){
        const a=x-r+.33+j*1.28,b=a+1.11
        face([[a,base+.24,z-2.67],[b,base+.24,z-2.67],[b,base+2.84,z+1.66],[a,base+2.84,z+1.66]],j%2?dark:0x384f76)
      }
      lamp(x-r,base+3.13,z+2.15,accent,1.02)
    }
  }
  function relay(s,k,type){
    if(type==='panel'){array(s,k,s>1000);return}
    at(s)
    const x=k*(type==='dish'?24:16.5)
    if(type==='dish'||type==='repeater'){
      const r=type==='dish'?11:3.85
      dish(x,1.2,0,r,.63,k*.51)
      if(type==='dish'){
        // Separate low control annexe under the aiming array. Backlit
        // narrow cyan bands, independently readable beneath the reflector.
        block(x+k*8,1.85,9,10.6,4.4,9.5,dark)
        block(x+k*8,4.1,9,11.3,.31,9.92,ivoryTech)
        block(x+k*2.66,2.4,9,.16,.66,9.53,lit)
        for(let i=0;i<3;i++)lamp(x+k*2.47,2.73,6+i*3,accent,1.6)
      }
      return
    }
    const h=type==='beacon'?21.5:12.5
    support(x,0,0,h*.78)
    for(const d of [-1,1]){
      frame(x,1,4.3*d,4.3,h*.48,.32,steel)
      for(let i=0;i<4;i++){
        const a=3+i*h*.11
        face([[x-2.3,a,4.3*d],[x+2.3,a+1.72,4.3*d],
          [x+2.3,a+2.01,4.3*d],[x-2.3,a+.29,4.3*d]],steel)
      }
    }
    block(x,h*.79,0,3.15,.66,3.87,steel)
    block(x,h*.879,0,1.8,2.5,1.84,dark)
    block(x,h*.95,0,2.04,.42,2.08,lit)
    block(x,h*.99,0,.33,2.62,.35,copper)
    lamp(x,h*1.06,0,s>2100?0xff795b:accent,4.2)
  }

  if(style.theme==='salt'){
    buffered(146,436,-9,-1.15,-29,-3.3,sand,mud)
    buffered(466,692,9,-1.48,33,-4.2,sand,mud)
    buffered(1470,1734,11,-1.7,33,-4.5,mud,water)
    buffered(1758,2008,-10,-1.3,-31,-4.5,ivory,mud)
    buffered(2200,2398,9,-.85,27,-3.1,sand,mud)
    for(let s=20;s<2400;s+=90)if(s>=first&&s<end)basin(s,s>=1450&&s<1776||s>=2180?1:-1)
    for(const [s,k,type] of saltMarks)if(s>=first&&s<end){
      if(type==='sluice'||type==='evaporation')weirs(s,k,type==='evaporation')
      else if(type!=='lease')boardwalk(s,k,type)
    }
  }else if(style.theme==='kestrel'){
    // Long bands of headwall alternate with openings into the ravine.
    for(const [a,b,k] of [[152,338,1],[438,492,-1],[524,682,1],[794,970,1],[1388,1508,-1],[1642,1756,1],[1902,1944,-1],[2084,2184,1]]){
      for(let s=a;s<b;s+=26)if(s>=first&&s<end&&!isTunnel(s))talus(s,k,(s-a)%52===0)
    }
    for(const [s,k,type] of kestrelMarks)if(s>=first&&s<end)kestrel(s,k,type)
  }else{
    for(const [a,b,k] of [[280,474,1],[846,1048,-1],[1554,1650,-1],[2154,2336,1]]){
      buffered(a,b,k*9.5,-1,k*27,-3.6,steel,dark)
      for(let s=a+7;s<b-5;s+=35)if(s>=first&&s<end){
        at(s)
        block(k*13.8,.65,0,3.7,2.2,2.65,dark)
        block(k*13.8,1.83,0,3.91,.23,2.86,steel)
        block(k*11.92,1.06,0,.09,.24,1.31,lit)
      }
    }
    for(const [s,k,type] of relayMarks)if(s>=first&&s<end)relay(s,k,type)
  }
  if(pause?.())yield
  paintNearAnchors(style.theme,first,end,width,api)
}
