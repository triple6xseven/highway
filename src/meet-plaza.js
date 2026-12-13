import * as T from 'three'
import {fadeBatch,opacityAt,flush} from './visibility.js'

// One atlas, one box batch for the building and one for the luminous panels.
// The deck follows the same road sampler as the cars, including the rear view.
function signs(){
  const canvas=document.createElement('canvas')
  canvas.width=1024
  canvas.height=512
  const g=canvas.getContext('2d')
  const stripe=(y,h,c)=>{g.fillStyle=c;g.fillRect(0,y,1024,h)}
  const text=(s,x,y,px,c,weight='italic 900')=>{
    g.fillStyle=c
    g.font=weight+' '+px+'px Arial, sans-serif'
    g.fillText(s,x,y)
  }
  g.fillStyle='#130b30'
  g.fillRect(0,0,1024,512)
  const glow=g.createLinearGradient(0,0,1024,0)
  glow.addColorStop(0,'#ff577d')
  glow.addColorStop(.52,'#f1aeff')
  glow.addColorStop(1,'#58fff2')
  stripe(0,8,glow)
  stripe(246,10,glow)
  const sun=g.createLinearGradient(0,26,0,222)
  sun.addColorStop(0,'#fff789')
  sun.addColorStop(.51,'#ff8169')
  sun.addColorStop(1,'#ff2691')
  g.fillStyle=sun
  g.beginPath()
  g.arc(129,125,94,0,Math.PI*2)
  g.fill()
  g.fillStyle='#130b30'
  for(let i=0;i<6;i++)g.fillRect(26,113+i*18,206,2+i*1.6)
  g.strokeStyle='#ffcbf0'
  g.lineWidth=7
  g.beginPath()
  g.moveTo(12,178)
  for(const [x,y] of [[63,140],[97,155],[145,97],[184,137],[206,121],[245,167]])g.lineTo(x,y)
  g.stroke()
  text('AFTERGLOW',260,147,111,'#fff5fb')
  text('M I D N I G H T    /    C A R   M E E T',270,203,32,glow,'bold')
  stripe(269,104,'#261640')
  for(let i=0;i<10;i++){
    const x=i*102
    g.fillStyle=i<5?'#ff679a':'#77fbff'
    g.beginPath()
    for(const [a,b] of [[0,0],[32,0],[89,46],[32,92],[0,92],[56,46]])g.lineTo(x+a,276+b)
    g.closePath()
    g.fill()
  }
  stripe(389,116,'#291646')
  text('01    /    NIGHT   SERVICE',24,478,76,'#ffd392')
  const texture=new T.CanvasTexture(canvas)
  texture.colorSpace=T.SRGBColorSpace
  texture.anisotropy=4
  return texture
}

export function makeMeetPlaza(scene,at){
  const lot=new T.Group()
  scene.add(lot)
  const frames=[],panels=[]
  const box=(x,y,s,w,h,d,c,roll=0)=>frames.push([x,y,s,w,h,d,c,roll])
  const cyan=0x5dfff5, rose=0xff4c95, gold=0xffad6b, ink=0x191135,steel=0x403163
  for(const side of [-1,1]){
    const c=side===1?cyan:rose
    for(let i=0;i<7;i++){
      const s=-12+i*4
      box(side*15.83,3.8,s,.54,7.6,.64,ink)
      box(side*15.51,3.08,s,.084,5.1,.29,c)
      box(side*14.8,6.12,s,.34,3,.43,steel,-side*.75)
      box(side*14.58,6.24,s,.075,2.4,.51,c,-side*.75)
      box(side*12.28,7.3,s,7.8,.26,.52,ink)
      box(side*12.28,7.15,s,7.45,.066,.23,c)
      if(i===6)break
      box(side*15.9,1.52,s+2,.26,2.4,4.2,steel)
      box(side*15.7,2.79,s+2,.17,.12,4.23,gold)
      box(side*11.54,7.51,s+2,9.4,.21,4.22,ink)
      box(side*6.86,7.48,s+2,.14,.26,4.32,c)
      box(side*10.4,7.29,s+2,.17,.04,3.84,0xffddfe)
      // Service bays. The mechanical shutters sit outside the guard rail.
      if(i%2===0){
        box(side*15.98,4.3,s+2,.32,3.06,3.83,0x151531)
        for(let j=0;j<7;j++)box(side*15.78,3.14+j*.36,s+2,.11,.08,3.85,steel)
        panels.push([side*15.58,4.6,s+2,3.78,.53,-side*Math.PI/2,2])
      }else{
        box(side*16.02,4.48,s+2,.31,3.5,4.2,0x282651)
        for(let j=0;j<3;j++)box(side*15.83,4.37,s+.85+1.15*j,.15,2.48,.88,j===1?0xffddbb:gold)
      }
    }
    for(const s of [-12,12,27]){
      box(side*15.82,3.8,s,.71,7.6,.94,ink)
      box(side*15.77,3.42,s,.36,5.7,.99,c)
      if(s===27)panels.push([side*9.85,5.32,s-.51,6.3,.83,side>0?Math.PI:0,1])
    }
    for(const s of [-10,-6,6,10]){
      for(let j=0;j<4;j++)box(side*(2+j*1.11),6.8,s,.58,.087,.55,0xffeed9)
      box(side*3.35,6.96,s,6.73,.19,.72,steel)
    }
  }
  for(const s of [-12,12]){
    box(0,7.55,s,32.4,.59,1.13,ink)
    box(0,7.27,s,31.9,.13,1.16,0xffdcff)
    box(0,6.5,s,12,2.82,.81,ink)
    box(0,5.09,s,12,.1,.76,rose)
    panels.push([0,6.5,s-.44*Math.sign(s),11.75,2.68,s>0?0:Math.PI,0])
    for(const side of [-1,1]){
      box(side*10.83,6.25,s,9.75,.95,.5,steel)
      panels.push([side*10.83,6.28,s-.32*Math.sign(s),9.38,.83,s>0?0:Math.PI,1])
    }
  }
  box(0,5.27,27,32,.98,.92,ink)
  box(0,4.78,27,31.99,.1,.98,cyan)
  panels.push([0,5.27,26.49,7.9,.89,0,2])
  const dim=new T.BoxGeometry()
  const colors=[]
  for(let i=0;i<dim.attributes.normal.count;i++){
    const light=.64+.29*dim.attributes.normal.getY(i)+.08*dim.attributes.normal.getZ(i)
    colors.push(light,light,light)
  }
  dim.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const building=new T.InstancedMesh(dim,new T.MeshBasicMaterial({vertexColors:true}),frames.length)
  const tex=signs()
  const display=new T.InstancedMesh(new T.PlaneGeometry(),new T.ShaderMaterial({
    uniforms:{maps:{value:tex}},side:T.DoubleSide,
    vertexShader:`attribute vec2 atlas;
      varying vec2 v;
      void main(){
        v=vec2(uv.x,atlas.x+uv.y*atlas.y);
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`uniform sampler2D maps; varying vec2 v;
      void main(){gl_FragColor=texture2D(maps,v);}`
  }),panels.length)
  const ranges=[[.504,.492],[.275,.194],[.021,.213]]
  display.geometry.setAttribute('atlas',new T.InstancedBufferAttribute(Float32Array.from(panels.flatMap(p=>ranges[p[6]])),2))
  building.frustumCulled=display.frustumCulled=false
  lot.add(fadeBatch(building),fadeBatch(display))
  const t=new T.Object3D(),ahead=new T.Vector3(),color=new T.Color()
  for(let i=0;i<frames.length;i++)building.setColorAt(i,color.setHex(frames[i][6]).multiplyScalar(1.48))
  const place=(data,i,mesh,offset)=>{
    const [x,y,s,w,h,d,a,b]=data
    at(s-offset,x,t.position)
    at(s-offset+1,x,ahead).sub(t.position)
    const pitch=Math.atan(ahead.y)
    t.position.y+=y
    if(mesh===display){
      t.rotation.set(0,d,0)
      t.scale.set(w,h,1)
    }else{
      t.rotation.set(d>2?pitch:0,0,b)
      t.scale.set(w,h,d)
    }
    // Keep the near truss out of a wide group portrait.
    if(wasStudio&&Math.abs(s)<=12&&(wasRear?s>0:s<0)&&y>4.1&&Math.abs(x)<12)t.scale.setScalar(0)
    t.updateMatrix()
    mesh.geometry.attributes.hwOpacity.setX(i,wasRear?opacityAt(offset-s,223,.68):1)
    mesh.setMatrixAt(i,t.matrix)
  }
  let lastS,wasRear,wasStudio
  return function update(on,s,rear,studio){
    lot.visible=on&&s<(rear?251:39)
    if(!lot.visible || s===lastS && rear===wasRear && wasStudio===studio)return
    lastS=s
    wasRear=rear
    wasStudio=studio
    for(let i=0;i<frames.length;i++)place(frames[i],i,building,s)
    for(let i=0;i<panels.length;i++)place(panels[i],i,display,s)
    flush(building)
    flush(display)
  }
}
