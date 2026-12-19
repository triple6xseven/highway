import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import * as T from 'three'
import {columnAngle} from './steering-pose.js'

export const rideCameras={chase:'Chase',close:'Close chase',bonnet:'Bonnet',cockpit:'Cockpit',driver:'Driver'}
export const inCabin=view=>view==='cockpit'||view==='driver'
export const drivingView=value=>Object.hasOwn(rideCameras,value)?value:'chase'

export function makeCabin(rim){
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(54,1,.04,12)
  const cabin=new T.Group()
  scene.add(cabin,new T.HemisphereLight(0xabd6ff,0x52244a,1.52))
  const keyLight=new T.DirectionalLight(0xffc7e4,1.65)
  keyLight.position.set(-2,3,1)
  scene.add(keyLight)
  const shell=new T.MeshStandardMaterial({color:0x271c36,roughness:.71,metalness:.18,side:T.DoubleSide})
  const bevel=new T.MeshBasicMaterial({color:0x47374f})
  const metal=new T.MeshBasicMaterial({color:0xa68ca5})
  const glow=new T.MeshBasicMaterial({color:0x79ffee})
  const leather=new T.MeshStandardMaterial({color:0x392745,roughness:.94})
  const hub=new T.Group()
  cabin.add(hub)
  const rigid=new Map()
  function box(group,w,h,d,x,y,z,mat){
    const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),mat)
    mesh.position.set(x,y,z)
    group.add(mesh)
    if(!rigid.has(group))rigid.set(group,new Map())
    const parts=rigid.get(group)
    if(!parts.has(mat))parts.set(mat,[])
    parts.get(mat).push(mesh)
    return mesh
  }
  // Swept shell profile. The outer shoulders roll towards the doors;
  // the driver's brow sits higher than the passenger-side tray.
  const profile=[
    [-2.24,-.56],[-1.60,-.48],[-1.12,-.414],[-.65,-.43],
    [-.38,-.37],[.38,-.37],[.65,-.43],[1.12,-.414],[1.60,-.48],[2.24,-.56]
  ]
  const sections=[[-2.15,-.13],[-1.79,-.062],[-1.48,-.02],[-1.35,-.061],[-1.29,-.20],[-1.29,-.57]]
  const vertices=[],faces=[]
  for(const [z,y] of sections)for(const [x,top] of profile)vertices.push(x,top+y,z)
  for(let row=0;row<sections.length-1;row++)for(let col=0;col<profile.length-1;col++){
    const a=row*profile.length+col,b=a+profile.length
    faces.push(a,a+1,b,b,a+1,b+1)
  }
  const cover=new T.BufferGeometry()
  cover.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  cover.setIndex(faces)
  cover.computeVertexNormals()
  cabin.add(new T.Mesh(cover,shell))
  box(cabin,1.55,.026,.26,0,-.476,-1.76,bevel).rotation.x=.105
  box(cabin,.49,.42,.49,0,-.77,-1.39,shell).rotation.x=.28
  box(cabin,.31,.089,.235,0,-.612,-1.13,metal).rotation.x=.32
  for(const x of [-.088,0,.088])box(cabin,.044,.027,.077,x,-.560,-1.15,glow)
  for(const s of [-1,1])box(cabin,1.05,.006,.014,s*.91,-.539,-1.332,glow)
  const bezel=new T.Shape()
  bezel.moveTo(-.39,-.109)
  bezel.lineTo(-.36,.091)
  bezel.quadraticCurveTo(-.35,.124,-.295,.129)
  bezel.lineTo(.295,.129)
  bezel.quadraticCurveTo(.35,.124,.36,.091)
  bezel.lineTo(.39,-.109)
  bezel.closePath()
  const brow=new T.Mesh(new T.ExtrudeGeometry(bezel,{depth:.13,bevelEnabled:true,
    bevelSegments:2,steps:1,bevelSize:.018,bevelThickness:.018,curveSegments:5}),shell)
  brow.position.set(0,-.32,-1.659)
  cabin.add(brow)
  const display=document.createElement('canvas')
  display.width=384;display.height=128
  const ctx=display.getContext('2d')
  const texture=new T.CanvasTexture(display)
  texture.colorSpace=T.SRGBColorSpace
  const face=new T.Mesh(new T.PlaneGeometry(.672,.19),new T.MeshBasicMaterial({map:texture}))
  face.position.set(0,-.316,-1.497)
  cabin.add(face)
  for(const s of [-1,1]){
    // Continue the cowl into the door and headliner. These also frame
    // the side windows when the driver looks past the windshield pillar.
    box(cabin,.11,1.96,.16,s*1.413,.31,-1.88,shell).rotation.z=-s*.35
    box(cabin,.027,1.90,.17,s*1.38,.33,-1.86,bevel).rotation.z=-s*.35
    box(cabin,.24,.89,2.52,s*1.705,-.94,-.77,leather)
    box(cabin,.28,.085,2.55,s*1.676,-.492,-.78,shell)
    box(cabin,.012,.014,2.34,s*1.53,-.547,-.765,glow)
    box(cabin,.023,.02,2.32,s*1.531,-.583,-.765,metal)
    box(cabin,.32,.076,.93,s*1.506,-.765,-.78,leather).rotation.x=.132
    box(cabin,.052,.09,.38,s*1.55,-.646,-.98,bevel)
    box(cabin,.058,.031,.32,s*1.523,-.634,-.997,metal)
    box(cabin,.59,.65,.25,s*1.415,-.863,-1.292,shell)
    for(let i=0;i<16;i++)box(cabin,.01,.006,.027,s*1.566,-.712,-1.246+i*.062,bevel)
    box(cabin,.072,.062,.77,s*1.6,-.453,-1.568,bevel)
    box(cabin,.18,.082,2.21,s*1.136,.986,-.99,shell)
    box(cabin,.35,.12,.065,s*.91,-.48,-1.339,metal)
    box(cabin,.323,.095,.006,s*.91,-.48,-1.304,shell)
    for(let i=0;i<4;i++)box(cabin,.30,.008,.021,s*.91,-.512+i*.020,-1.292,bevel)
    box(cabin,.027,.039,.025,s*.91,-.478,-1.279,metal)
  }
  box(cabin,2.69,.41,.42,0,1.114,-1.895,shell)
  box(cabin,2.36,.063,.17,0,.91,-1.91,leather)
  for(const s of [-1,1]){
    box(cabin,.66,.094,.184,s*.519,.864,-1.83,bevel)
    box(cabin,.62,.082,.179,s*.519,.853,-1.814,leather)
  }
  const hoop=new T.Mesh(new T.TorusGeometry(.23,.026,8,48),leather)
  hub.add(hoop)
  const inner=new T.Mesh(new T.TorusGeometry(.211,.005,5,48),metal)
  inner.position.z=.01
  hub.add(inner)
  for(const a of [-.36,Math.PI+.36,-Math.PI/2]){
    const spoke=box(hub,.18,.036,.027,.12*Math.cos(a),.12*Math.sin(a),0,metal)
    spoke.rotation.z=a
  }
  const pad=new T.Mesh(new T.CylinderGeometry(.082,.091,.052,6),shell)
  pad.rotation.x=Math.PI/2
  pad.position.z=.036
  hub.add(pad)
  for(const side of [-1,1]){
    const grip=box(hub,.043,.094,.035,side*.206,.036,.012,leather)
    grip.rotation.z=side*-.24
    for(let i=0;i<4;i++)box(hub,.018,.005,.009,side*.211,.008+.018*i,.033,bevel)
  }
  box(hub,.079,.011,.006,0,.013,.055,glow).rotation.z=.22
  box(hub,.028,.033,.026,0,.225,.02,glow)
  // Bake static primitives by material. The steering hub keeps its own
  // transform, while its trim and controls share the same draw calls.
  for(const [group,batches] of rigid)for(const [material,parts] of batches){
    if(parts.length<2)continue
    for(const part of parts){part.updateMatrix();part.geometry.applyMatrix4(part.matrix)}
    const geometry=mergeGeometries(parts.map(part=>part.geometry))
    group.add(new T.Mesh(geometry,material))
    for(const part of parts){group.remove(part);part.geometry.dispose()}
  }
  const v=new T.Vector3(),center=new T.Vector3()
  let dashKey='',last=-Infinity
  return (renderer,p,angle,emerald,w,h,quiet,time,look)=>{
    const aspect=w/h,portrait=aspect<.9
    camera.rotation.set(-(look?.pitch||0)*.32,-Math.tanh((look?.yaw||0)*.82)*.54,0,'YXZ')
    camera.updateMatrixWorld()
    camera.aspect=aspect
    camera.fov=portrait?72:54
    camera.updateProjectionMatrix()
    const side=rim?.side==='right'?1:rim?.side==='center'?0:-1
    cabin.position.set(quiet?0:-.057*p.roll,portrait?-.19:-.04,quiet?0:.043*(p.brake||0)-.038*(p.nitro||0))
    cabin.rotation.z=quiet?0:p.roll*.15
    cabin.rotation.x=quiet?0:p.pitch*.18
    keyLight.color.set(emerald?0x9de8ff:0xffc7e4)
    hub.position.set(side*(portrait?.18:.52),portrait?-.40:-.39,portrait?-1.08:-1.03)
    hub.scale.setScalar(portrait?.80:1)
    hub.rotation.x=-.19
    hub.rotation.z=0
    const speed=Math.round(p.v*3.6),rpm=Math.round((p.rpm||0)/100),gear=p.reverse?'R':p.gear??1
    const fuel=Math.round((p.tank??1)*20)
    const key=speed*100000+rpm*1000+(gear==='R'?9:gear)*100+fuel
    if(key!==dashKey&&(time-last>=.045||time<last)){
      last=time;dashKey=key
      const accent=emerald?'#7bffd7':'#ffc695'
      glow.color.set(accent)
      ctx.fillStyle='#0b1c20';ctx.fillRect(0,0,384,128)
      ctx.fillStyle=accent+'12';for(let y=1;y<128;y+=4)ctx.fillRect(0,y,384,1)
      ctx.lineWidth=1;ctx.strokeStyle=accent+'66';ctx.strokeRect(4,4,376,120)
      ctx.fillStyle=accent
      ctx.font='bold 54px monospace';ctx.fillText(String(speed).padStart(3,'0'),20,75)
      ctx.font='bold 19px monospace';ctx.fillText('KM/H',137,72);ctx.fillText('GEAR '+gear,260,72)
      ctx.fillText('BOOST',24,108)
      ctx.fillStyle='#3d3049';ctx.fillRect(105,94,246,13)
      ctx.fillStyle=accent;ctx.fillRect(105,94,246*fuel/20,13)
      for(let i=0;i<24;i++){
        ctx.fillStyle=i<rpm*.27?(i>20?'#ff5580':accent):'#372e43'
        ctx.fillRect(24+i*14,15,10,9)
      }
      texture.needsUpdate=true
    }
    cabin.updateMatrixWorld(true)
    const project=(x,y)=>v.set(x,y,0).applyMatrix4(hub.matrixWorld).project(camera)
    center.copy(project(0,0))
    const rx=Math.abs(project(.23,0).x-center.x)*w*.5
    const ry=Math.abs(project(0,.23).y-center.y)*h*.5
    const physical=columnAngle(angle,emerald)
    const turn=rim?.project((1+center.x)*w*.5,(1-center.y)*h*.5,rx,ry,false,physical)??physical
    hub.rotation.z=-turn
    const auto=renderer.autoClear
    renderer.autoClear=false
    renderer.clearDepth()
    renderer.render(scene,camera)
    renderer.autoClear=auto
  }
}
