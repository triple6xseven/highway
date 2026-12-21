import * as T from 'three'
import {block,elevation,hash,mapDistrict} from './atlas.js'

// One 4:1 strip per business. All four interiors share the street mesh,
// depth buffer and paint atlas. No text drawing during a ride.
const shops=[
  ['Orbit Records','VINYL    /    TAPES','#ff79b4','#ad47a0',0xff559e],
  ['Little Sun','NIGHT    NOODLES','#ffda7e','#de5f32',0xffb557],
  ['Moonflower','BLOOMS   24 H','#ffb8ff','#337e85',0xf789ff],
  ['Blue Hour','REEF    CLUB','#91fff3','#187fd8',0x69faff]
]
// A district has an anchor trade, not a row of cloned shops. Indices use
// mapDistrict (the player's map), not the separate legacy building-seed grid.
const anchorTrade=[2,3,1,1,2,3,1,0,2]
function tradeFor(x,z,serial){
  const home=anchorTrade[mapDistrict(x,z)],roll=hash(37*serial+8)
  return roll<.55?home:(home+1+Math.min(2,Math.floor((roll-.55)/.15)))%4
}

// Side and centre projections, fascia elevations and two roof panels.
// Each silhouette still shares the tile's opaque, double-sided batch.
const marquees=[
  [.64,1.26,.19,.26,0x684061,0x45314f],   // records: arrow-nose marquee
  [1.50,1.50,-.29,-.29,0xb64435,0xeeac73], // noodles: low two-tone canvas
  [.78,1.52,.25,-.28,0x437363,0x6da782],  // flowers: petal folds
  [1.43,.67,-.10,.34,0x316578,0x527989]  // aquarium: inverted bow
]
const black='#180e32'
export function shopSheet(){
  const image=document.createElement('canvas')
  image.width=image.height=1024
  const p=image.getContext('2d')
  function rect(x,y,w,h,tint){
    p.fillStyle=tint
    p.fillRect(x,y,w,h)
  }
  function disk(x,y,a,b,color,angle=0){
    p.fillStyle=color
    p.beginPath()
    p.ellipse(x,y,a,b,angle,0,Math.PI*2)
    p.fill()
  }
  function leaf(x,y,t,col){
    disk(x,y,3,14,col,t)
    disk(x+Math.cos(t)*6,y+Math.sin(t)*6,3,13,col,-t)
  }
  function shelf(x,y,w,color){
    rect(x,y,w,7,black)
    rect(x,y,w,1.8,color)
  }
  const tones=['#c25184','#ffd881','#6fcee0','#662173','#f7976f','#ffa9eb']
  for(let i=0;i<4;i++){
    const [sign,sub,light,back]=shops[i]
    p.save()
    p.translate(0,i*256)
    p.beginPath()
    p.rect(0,0,1024,256)
    p.clip()
    const shade=p.createLinearGradient(0,60,0,258)
    shade.addColorStop(0,black)
    shade.addColorStop(.59,back)
    shade.addColorStop(1,'#2a1447')
    rect(0,0,1024,256,shade)
    for(let j=0;j<20;j++){
      rect(j*53,58,3,187,'#2606366b')
      const q=hash(j*19+i)
      const glow=p.createRadialGradient(j*57,102,4,j*57,102,68)
      glow.addColorStop(0,light+'95')
      glow.addColorStop(1,light+'00')
      rect(j*57-70,59,140,175,glow)
      if(i===1){
        rect(j*57-1,59,3,41,black)
        disk(j*57,95,13,18,j%2?'#ff8b47':'#ffb74c')
        disk(j*57,95,7,16,'#ffe097')
        rect(j*57-6,75,12,4,black)
        rect(j*57-5,110,10,3,black)
      }else rect(j*57-14,78+12*q,35,3,light)
    }
    if(i===0){
      for(let k=0;k<3;k++){
        const y=131+k*37
        for(let j=0;j<32;j++){
          const x=j*32+4,q=hash(j+31*k)
          rect(x,y-28,28,28,tones[Math.floor(q*6)])
          if(q<.5){
            disk(x+15,y-14,12,12,black)
            disk(x+15,y-14,4,4,light)
          }else{
            rect(x+2,y-26,19,3,black)
            rect(x+7,y-14,14,9,'#fe7cb8')
          }
        }
        shelf(0,y,1024,'#ffb9cf')
      }
    }else if(i===1){
      for(let j=0;j<51;j++){
        const x=6+j*20,q=hash(j)
        rect(x,139-9*q,7,29,tones[j%6])
        rect(x+2,130-9*q,3,10,black)
        rect(x,146,7,7,light)
      }
      shelf(0,159,1024,'#fff797')
      for(let x=28;x<1024;x+=67){
        disk(x,172,18,6,'#ffe695')
        disk(x+2,183,12,12,black)
        rect(x-12,182,24,17,black)
      }
      shelf(0,191,1024,'#ffd472')
      for(let x=44;x<1024;x+=68){
        rect(x,213,5,39,black)
        disk(x,212,18,6,'#67173b')
        disk(x,210,17,4,'#ff8d4a')
      }
    }else if(i===2){
      for(let j=0;j<41;j++){
        const x=j*26,q=hash(j+1)
        rect(x,49,1,q*81,'#143543')
        for(let k=0;k<5;k++)leaf(x+5*k,78+71*q-4*k,.33*k,k%2?'#63b58d':'#116467')
      }
      for(let j=0;j<32;j++){
        const x=j*32,q=hash(j+7),y=228-q*39
        rect(x+4,y-15,26,23,q>.5?'#a56566':'#e28172')
        for(let k=0;k<9;k++){
          const r=hash(k+j*49)
          leaf(x+k*4,y-r*27-25,(r-.5)*2.8,k%2?'#6ad899':'#008065')
          disk(x+3*k,y-34-r*29,5,5,tones[(k+j)%6])
        }
      }
    }else{
      for(let j=0;j<45;j++){
        const x=hash(j)*1024,y=97+hash(j*7+1)*99
        disk(x,y,10,4,j%3?light:'#ff8596',-.12)
        disk(x-11,y+2,3,5,light)
        disk(x+6,y-1,1.5,1.5,black)
      }
      for(let j=0;j<170;j++){
        const x=j*6,y=227-hash(j+5)*32
        disk(x,y,5,23,j%3?'#1f3459':'#207ca2',hash(j)-.5)
      }
    }
    // Mullions, recessed double doors and reflected lights.
    for(let j=0;j<=8;j++){
      rect(j*128-4,56,8,198,black)
      rect(j*128+4,56,1,198,light)
      p.save()
      p.transform(1,0,-.32,1,40,0)
      rect(j*128+5,57,20,190,'#fffffe16')
      rect(j*128+32,57,5,190,'#fffffe24')
      p.restore()
    }
    rect(416,60,192,190,'#2217449f')
    for(const x of [410,508,608])rect(x,60,7,190,black)
    for(const x of [494,525])rect(x,152,4,32,light)
    rect(0,238,1024,18,black)
    rect(0,0,1024,63,black)
    rect(8,6,1007,3,light)
    rect(8,56,1007,3,light)
    p.fillStyle=light
    p.textAlign='center'
    p.shadowColor=back
    p.shadowBlur=9
    p.font=i===0?'italic 900 46px sans-serif':'italic bold 49px Georgia, serif'
    p.fillText(sign,512,48)
    p.font='bold 20px sans-serif'
    p.fillText(sub,155,40)
    p.fillText('OPEN   /   24',871,40)
    p.restore()
  }
  const t=new T.CanvasTexture(image)
  t.anisotropy=2
  return t
}

export function storefront(m,b){
  if(b.kind!=='tower'&&b.kind!=='house')return
  const {x,z,d,w,top,serial:i}=b
  const dirX=Math.round(x/block)*block-x
  const dirZ=Math.round(z/block)*block-z
  const fronts=Math.abs(dirX)-w*.5<Math.abs(dirZ)-d*.5
  const sx=fronts?Math.sign(dirX):0,sz=fronts?0:Math.sign(dirZ)
  const half=Math.min(9.2,(fronts?d:w)*.45)
  const fx=x+sx*(w*.5+.32),fz=z+sz*(d*.5+.32)
  const y0=elevation(fx-half*sz,fz+half*sx),y1=elevation(fx+half*sz,fz-half*sx)
  if(Math.abs(y0-y1)>1.9||top<Math.max(y0,y1)+5.7)return
  const style=tradeFor(x,z,i)
  const light=shops[style][4],ink=0x291832
  const h=half*.513
  const pt=(q,y,l)=>[fx+q*sz+l*sx,(y0+y1)*.5+(y1-y0)*q/(2*half)+y,fz-q*sx+l*sz]
  const panel=(a,r,y,v,l,k,t=0)=>m.quad(pt(a,y,l),pt(r,y,l),pt(r,v,l),pt(a,v,l),k,t)
  panel(-half-.29,half+.29,-.61,h+.55,-.03,ink)
  panel(-half,half,.055,h,0,0xffffff,20+style)
  panel(-half,half,.051,.14,.01,light,2)
  const [edge,nose,eaveY,noseY,coatA,coatB]=marquees[style]
  // Angle the fascia across the street-facing wall. The two existing glows
  // follow the leading edge, not the wall, even on hills or turned facades.
  for(const s of [-1,1]){
    const q=s*half
    m.quad(pt(q,-.57,-.44),pt(q,-.57,.14),pt(q,h+.33,.14),pt(q,h+.33,-.44),ink)
    const a=pt(q,h+.42,-.09),b=pt(0,h+.42,-.09)
    const c=pt(0,h+noseY,nose),d=pt(q,h+eaveY,edge)
    m.quad(a,b,c,d,s<0?coatA:coatB)
    m.quad(d,c,pt(0,h+noseY-.21,nose),pt(q,h+eaveY-.21,edge),light,2)
    const lamp=pt(.76*q,h+.76*eaveY+.24*noseY-.29,.76*edge+.24*nose)
    m.glow(...lamp,light,4.7)
  }
  // Three folded, double-sided faces below the canopy silhouette. These
  // projecting shop signs read on approach, when the window is still edge-on.
  // Never reach below pedestrian head height or extend outside the canopy.
  const roofY=h+eaveY*.72+noseY*.28,span=Math.min(1.4,roofY-1.95)
  if(span>.55){
    const q=(i%2?.72:-.72)*half,depth=.72*edge+.28*nose
    const at=(u,v)=>pt(q,roofY-span*v,.14+u*(depth-.19))
    m.quad(pt(q,roofY,-.4),pt(q,roofY,depth),pt(q,roofY+.12,depth),pt(q,roofY+.12,-.4),ink)
    const strip=(ax,ay,bx,by,cx,cy,dx,dy,color)=>m.quad(at(ax,ay),at(bx,by),at(cx,cy),at(dx,dy),color,2)
    if(style===0){ // three luminous equalizer bars hanging from one eave
      for(let j=0;j<3;j++){
        const a=.07+j*.31,b=a+.22,v=j===0?.63:j===1?.98:.80
        strip(a,0,b,0,b,v,a,v,j===1?0xffdbad:light)
      }
    }else if(style===1){ // amber paper lantern, narrow neck and stepped cap
      strip(.31,0,.69,0,.69,.22,.31,.22,0xffdb95)
      strip(.31,.22,.69,.22,.94,.76,.06,.76,light)
      strip(.06,.76,.94,.76,.69,.96,.31,.96,0xff8653)
    }else if(style===2){ // three tapered leaves, separated by open air
      strip(.10,0,.24,0,.31,.37,.02,.68,light)
      strip(.43,0,.58,0,.66,.48,.48,1,0x7affbb)
      strip(.79,0,.91,0,.99,.63,.68,.42,light)
    }else{ // pennant with a swallow tail like a fish
      strip(.28,0,.36,0,.36,.34,.28,.34,0xbbf9ff)
      strip(.04,.53,.37,.30,.79,.52,.39,.83,light)
      strip(.76,.50,.98,.31,.98,.75,.76,.56,0xffae91)
    }
  }
  m.brush(fx+sx*2.9,fz+sz*2.9,sx?7:half*1.1,sx?half*1.1:7,style===1?3:style===3?2:1,.88)
}
