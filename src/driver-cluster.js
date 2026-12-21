import * as T from 'three'
import {ChangedRows} from './buffer-prefix.js'

// One immutable instrument texture. Digits are glyph quads in the same draw
// as the dial faces, so neither the canvas nor a font is touched at speed.
const W=1024,H=512,cy=176,half=.203,scale=2*half/W
const angle=t=>Math.PI*(.765+t*1.47)

// Cold canvas text can block on several font faces. Yield between faces
// while parked. A direct view change can drain the same work immediately.
function* atlas(limit,sheet){
  sheet.width=W;sheet.height=H
  const c=sheet.getContext('2d',{alpha:false})
  c.textAlign='center'
  c.textBaseline='middle'
  c.fillStyle='#061322';c.fillRect(0,0,W,H)
  const gradient=c.createLinearGradient(0,0,0,352)
  for(const [a,tint] of [[0,'#1b243d'],[.47,'#0a0c1a'],[1,'#141225']])gradient.addColorStop(a,tint)
  c.fillStyle=gradient;c.fillRect(0,0,W,352)
  function label(msg,x,y,size,color,face='bold'){
    c.fillStyle=color;c.font=face+' '+size+'px Arial, sans-serif';c.fillText(msg,x,y)
  }
  function arc(x,y,r,width,color,a=0,b=Math.PI*2){
    c.beginPath();c.arc(x,y,r,a,b);c.lineWidth=width;c.strokeStyle=color;c.stroke()
  }
  for(const x of [198,826]){
    const tach=x<500,n=tach?Math.ceil(limit/1000):10
    const dial=c.createRadialGradient(x,cy,20,x,cy,158)
    dial.addColorStop(0,'#1f1b33');dial.addColorStop(.7,'#090d1b');dial.addColorStop(1,'#070813')
    c.fillStyle=dial;c.beginPath();c.arc(x,cy,162,0,Math.PI*2);c.fill()
    const rim=c.createLinearGradient(0,18,0,334)
    for(const [t,h] of [[0,'#adacc6'],[.24,'#484a68'],[.59,'#22203b'],[.97,'#8585a3']])rim.addColorStop(t,h)
    arc(x,cy,160,6,rim)
    arc(x,cy,151,1,'#475578')
    arc(x,cy,137,8,'#4287ae',angle(0),angle(1))
    arc(x,cy,137,5,'#81f5ff',angle(0),angle(1))
    if(tach)arc(x,cy,137,11,'#ff315b',angle(Math.max(.68,limit/(n*1000)-.105)),angle(1))
    for(let i=0;i<=n*5;i++){
      const major=i%5===0,a=angle(i/(n*5)),dx=Math.cos(a),dy=Math.sin(a)
      const tint=tach&&i*200>limit-950?'#ff7498':'#def9ff'
      c.beginPath();c.moveTo(x+dx*133,cy+dy*133)
      c.lineTo(x+dx*(major?114:126),cy+dy*(major?114:126))
      c.strokeStyle=major?tint:'#7da6c3';c.lineWidth=major?5:2;c.stroke()
      if(major&&(tach||i%10===0||i===25)){
        label(String(tach?i/5:i*2),x+dx*97,cy+dy*97,23,tint)
      }
    }
    arc(x,cy,67,2,'#464565')
    label(tach?'GEAR':'N₂O',x,cy+53,21,'#89e8ff')
    label(tach?'RPM × 1000':'BOOST',x,cy+107,20,'#9bacca')
    yield
  }
  label('A F T E R G L O W',512,79,20,'#8fa2bd','900 italic')
  label('KM/H',512,259,28,'#78f6fe','bold italic')
  for(let i=0;i<3;i++){
    const x=482+i*21
    c.fillStyle=['#7bfff8','#f8efff','#ff538e'][i]
    c.beginPath();c.moveTo(x,320);c.lineTo(x+11,297);c.lineTo(x+27,297);c.lineTo(x+16,320);c.fill()
  }
  yield
  // The atlas is opaque. Each numeral sits on the same smoked backing as the display.
  c.fillStyle='#0b1020';c.fillRect(0,367,1024,145)
  c.shadowBlur=6;c.shadowColor='#69d9ff8a'
  for(let i=0;i<12;i++){
    label('0123456789R–'[i],42+84*i,447,126,'#ffffff','900')
  }
  c.shadowBlur=0
  c.fillStyle='#fff';c.fillRect(1011,489,12,16)
  const texture=new T.CanvasTexture(sheet)
  texture.colorSpace=T.SRGBColorSpace
  texture.generateMipmaps=true
  texture.minFilter=T.LinearMipmapLinearFilter
  return texture
}

export function driverCluster(){
  const xy=[],uv=[],rgb=[],order=[]
  const color=new T.Color()
  function quad(layer,hex=0xffffff){
    const i=xy.length/3
    color.setHex(hex)
    for(let j=0;j<4;j++){
      xy.push(0,0,layer)
      uv.push(1017/W,1-497/H)
      rgb.push(color.r,color.g,color.b)
    }
    order.push(i,i+1,i+2,i,i+2,i+3)
    return i
  }
  const screen=quad(0),numbers=[],leds=[]
  for(const [x,y,w,h,tint] of [
    [430,176,84,151],[512,176,84,151],[594,176,84,151],
    [198,165,65,99,0xffde9b],[793,171,34,58,0x82fffc],
    [826,171,34,58,0x82fffc],[859,171,34,58,0x82fffc]
  ])numbers.push({i:quad(.001,tint),x,y,w,h})
  for(let i=0;i<12;i++)leds.push(quad(.001,0x2d3242))
  const tach=quad(.002,0xff4767),boost=quad(.002,0xffdd94)
  const geom=new T.BufferGeometry()
  const attrib=(name,values,n)=>{
    const a=new T.Float32BufferAttribute(values,n).setUsage(T.DynamicDrawUsage)
    geom.setAttribute(name,a)
    return a
  }
  const pos=attrib('position',xy,3),map=attrib('uv',uv,2),light=attrib('color',rgb,3)
  geom.setIndex(order)
  function point(i,x,y){
    pos.setXYZ(i,(x-512)*scale,(cy-y)*scale,xy[3*i+2]+(y-cy)*scale*.18)
  }
  function rect(i,l,t,r,b){
    point(i,l,t);point(i+1,r,t);point(i+2,r,b);point(i+3,l,b)
  }
  function windowUV(i,l,t,r,b){
    map.setXY(i,l/W,1-t/H);map.setXY(i+1,r/W,1-t/H)
    map.setXY(i+2,r/W,1-b/H);map.setXY(i+3,l/W,1-b/H)
  }
  rect(screen,0,0,W,352);windowUV(screen,1,1,W-1,351)
  for(let i=0;i<leds.length;i++)rect(leds[i],370+i*24,25,389+i*24,40)
  const positions=new ChangedRows(pos),uvs=new ChangedRows(map),colours=new ChangedRows(light)
  function changedQuad(rows,i){rows.mark(i);rows.mark(i+3)}
  function numeral(n,value,shift=0){
    const d=numbers[n],{i,x,y,w,h}=d
    if(d.shift!==shift||(d.value<0)!==(value<0)){
      const b=value<0?0:w*.5
      rect(i,x+shift-b,y-h*.5,x+shift+b,y+h*.5)
      changedQuad(positions,i)
      d.shift=shift
    }
    if(d.value!==value&&value>=0){
      windowUV(i,value*84+1,371,value*84+83,510)
      changedQuad(uvs,i)
    }
    d.value=value
  }
  function integer(start,value,advance){
    const v=Math.max(0,Math.min(999,Math.round(value)||0)),shift=v<10?-advance:v<100?-advance*.5:0
    numeral(start,v<100?-1:Math.floor(v/100),shift)
    numeral(start+1,v<10?-1:Math.floor(v/10)%10,shift)
    numeral(start+2,v%10,shift)
  }
  function needle(i,x,t){
    const a=angle(Math.max(0,Math.min(1,t))),dx=Math.cos(a),dy=Math.sin(a)
    point(i,x+dx*68-dy*7,cy+dy*68+dx*7)
    point(i+1,x+dx*147-dy*2,cy+dy*147+dx*2)
    point(i+2,x+dx*147+dy*2,cy+dy*147-dx*2)
    point(i+3,x+dx*68+dy*7,cy+dy*68-dx*7)
  }
  const face=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true})
  const mesh=new T.Mesh(geom,face)
  mesh.frustumCulled=false
  mesh.position.set(0,-.242,-.833)
  let lastLimit,lastSpeed,lastGear,lastBoost,lastLights,lastRpm
  let pending,pendingLimit,partial
  function cancelPartial(){
    if(!pending)return
    pending.return()
    pending=null
    partial.width=partial.height=0
    partial=null
  }
  function releaseFace(){
    if(!face.map)return
    const sheet=face.map.image
    face.map.dispose()
    face.map.image=null
    face.map=null
    sheet.width=sheet.height=0
  }
  function prepare(limit=8500,staged=false){
    if(limit===lastLimit)return true
    if(!pending||pendingLimit!==limit){
      cancelPartial()
      partial=document.createElement('canvas')
      pending=atlas(limit,partial)
      pendingLimit=limit
    }
    let step
    do step=pending.next()
    while(!staged&&!step.done)
    if(!step.done)return false
    pending=partial=null
    releaseFace()
    face.map=step.value
    lastLimit=limit
    lastRpm=undefined
    return true
  }
  function update(p,limit=8500){
    prepare(limit)
    const speed=Math.round(Math.abs(p.v)*3.6),gear=p.reverse?10:(p.gear||11)
    const rpm=Math.round(p.rpm||0),fuel=Math.round((p.tank??1)*100)
    const count=Math.floor(12*T.MathUtils.clamp((rpm/limit-.50)*2.12,0,1))
    if(speed!==lastSpeed){integer(0,speed,82);lastSpeed=speed}
    if(gear!==lastGear){numeral(3,gear);lastGear=gear}
    if(fuel!==lastBoost){
      integer(4,fuel,33)
      needle(boost,826,fuel*.01)
      changedQuad(positions,boost)
      lastBoost=fuel
    }
    if(lastRpm!==rpm){
      needle(tach,198,rpm/(1000*Math.ceil(limit/1000)))
      changedQuad(positions,tach)
      lastRpm=rpm
    }
    if(count!==lastLights){
      const low=lastLights===undefined?0:Math.min(count,lastLights)
      const high=lastLights===undefined?12:Math.max(count,lastLights)
      for(let j=low;j<high;j++){
        color.setHex(j>=count?0x2d3242:j<7?0x75fff1:j<10?0xffbe71:0xff3362)
        for(let k=0;k<4;k++)light.setXYZ(leds[j]+k,color.r,color.g,color.b)
      }
      colours.mark(leds[low]);colours.mark(leds[high-1]+3)
      lastLights=count
    }
    positions.flush();uvs.flush();colours.flush()
  }
  return {mesh,update,prepare,
    // Preserve the completed artwork on a recoverable hide. The GPU upload
    // returns on demand, without drawing fonts again in the resume frame.
    parkGPU(){cancelPartial();face.map?.dispose()},
    dispose(){cancelPartial();releaseFace()}
  }
}
