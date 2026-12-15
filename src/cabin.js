import * as T from 'three'
import {columnAngle} from './steering-pose.js'

export const rideCameras={chase:'Chase',cockpit:'Cockpit 3D',road:'Low bumper',side:'Side tracking',orbit:'Orbit',front:'Front tracking'}
export function liveShot(view,game,quiet){
  if(view==='chase'||view==='cockpit'||!(view in rideCameras))return null
  return {shot:view,city:game.city,course:game.course,freeway:!game.course,player:game.player,presentAt:quiet?0:game.time}
}

export function makeCabin(rim){
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(54,1,.04,12)
  const cabin=new T.Group()
  scene.add(cabin,new T.HemisphereLight(0xabd6ff,0x52244a,1.52))
  const keyLight=new T.DirectionalLight(0xffc7e4,1.65)
  keyLight.position.set(-2,3,1)
  scene.add(keyLight)
  const shell=new T.MeshStandardMaterial({color:0x271c36,roughness:.71,metalness:.18})
  const bevel=new T.MeshBasicMaterial({color:0x47374f})
  const metal=new T.MeshBasicMaterial({color:0xa68ca5})
  const glow=new T.MeshBasicMaterial({color:0x79ffee})
  const leather=new T.MeshStandardMaterial({color:0x392745,roughness:.94})
  const hub=new T.Group()
  cabin.add(hub)
  function box(group,w,h,d,x,y,z,mat){
    const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),mat)
    mesh.position.set(x,y,z)
    group.add(mesh)
    return mesh
  }
  box(cabin,5,.51,.73,0,-.69,-1.62,shell).rotation.x=.12
  box(cabin,5,.065,.71,0,-.439,-1.67,bevel).rotation.x=.12
  box(cabin,5,.014,.025,0,-.439,-1.28,glow)
  box(cabin,.78,.28,.13,0,-.29,-1.58,bevel)
  box(cabin,.74,.25,.13,0,-.29,-1.56,shell)
  const display=document.createElement('canvas')
  display.width=384;display.height=128
  const ctx=display.getContext('2d')
  const texture=new T.CanvasTexture(display)
  texture.colorSpace=T.SRGBColorSpace
  const face=new T.Mesh(new T.PlaneGeometry(.70,.217),new T.MeshBasicMaterial({map:texture}))
  face.position.set(0,-.29,-1.487)
  cabin.add(face)
  for(const s of [-1,1]){
    box(cabin,.11,1.52,.16,s*1.14,.20,-1.88,shell).rotation.z=s*.31
    box(cabin,.027,1.35,.17,s*1.087,.24,-1.87,bevel).rotation.z=s*.31
    box(cabin,.37,.11,.08,s*.747,-.38,-1.26,metal)
    for(let i=0;i<4;i++)box(cabin,.34,.007,.08,s*.747,-.419+i*.023,-1.22,shell)
  }
  box(cabin,2.38,.11,.24,0,1.49,-1.97,shell)
  const hoop=new T.Mesh(new T.TorusGeometry(.23,.026,8,48),leather)
  hub.add(hoop)
  const inner=new T.Mesh(new T.TorusGeometry(.211,.005,5,48),metal)
  inner.position.z=.01
  hub.add(inner)
  for(const a of [-.36,Math.PI+.36,-Math.PI/2]){
    const spoke=box(hub,.18,.036,.027,.12*Math.cos(a),.12*Math.sin(a),0,metal)
    spoke.rotation.z=a
  }
  box(hub,.151,.118,.074,0,0,.013,shell)
  box(hub,.079,.011,.006,0,.013,.055,glow).rotation.z=.22
  box(hub,.028,.033,.026,0,.225,.02,glow)
  const v=new T.Vector3(),center=new T.Vector3()
  let dashKey='',last=-Infinity
  return (renderer,p,angle,emerald,w,h,quiet,time)=>{
    const aspect=w/h,portrait=aspect<.9
    camera.aspect=aspect
    camera.fov=portrait?72:54
    camera.updateProjectionMatrix()
    const side=rim?.side==='right'?1:rim?.side==='center'?0:-1
    cabin.position.set(quiet?0:-.057*p.roll,portrait?-.19:-.04,quiet?0:.043*(p.brake||0)-.038*(p.nitro||0))
    cabin.rotation.z=quiet?0:p.roll*.15
    cabin.rotation.x=quiet?0:p.pitch*.18
    hub.position.set(side*(portrait?.18:.52),portrait?-.40:-.35,portrait?-1.12:-1.29)
    hub.scale.setScalar(portrait?.80:1)
    hub.rotation.x=-.19
    hub.rotation.z=0
    const speed=Math.round(p.v*3.6),rpm=Math.round((p.rpm||0)/100),gear=p.reverse?'R':p.gear??1
    const fuel=Math.round((p.tank??1)*20)
    const key=[speed,rpm,gear,fuel,emerald].join('/')
    if(key!==dashKey&&(time-last>=.045||time<last)){
      last=time;dashKey=key
      const accent=emerald?'#7bffd7':'#ffc695'
      glow.color.set(accent)
      ctx.fillStyle='#100c24';ctx.fillRect(0,0,384,128)
      ctx.fillStyle=accent
      ctx.font='bold 54px monospace';ctx.fillText(String(speed),25,75)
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
