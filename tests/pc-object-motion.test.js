import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group,Mesh,BoxGeometry,ShaderMaterial,Scene,PerspectiveCamera,Vector2,Vector3,InstancedMesh} from 'three'
import {createObjectMotionBlur} from '../src/pc-object-motion.js'

function fixture(wheels=false){
  const scene=new Scene(),camera=new PerspectiveCamera(55,2,.1,100),g=new Group(),body=new Group()
  const mat=new ShaderMaterial({vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'void main(){gl_FragColor=vec4(1.,0.,0.,1.);}'})
  const mesh=new Mesh(new BoxGeometry(2,1.4,4),mat)
  body.add(mesh);g.add(body);scene.add(g);g.userData.coverage=new Vector2(0,1)
  if(wheels)g.add(new InstancedMesh(mesh.geometry,mat,4))
  const at=(d,x,v)=>v.set(x,0,-d),motion=createObjectMotionBlur(scene,at),res=new Vector2(896,414),actor={s:20,x:0},owner={}
  function prep(station=0,dt=1/60,enabled=true,reset=false,epoch=0){
    g.position.set(actor.x,0,-actor.s+station)
    motion.begin(camera,station,dt,res,enabled,reset)
    return motion.observe(0,g,actor,owner,epoch)
  }
  return {scene,camera,mesh,g,mat,motion,actor,prep}
}
test('camera/player origin changes do not blur stationary actor; true physical motion samples three bounded past positions',()=>{
  const f=fixture(),{actor,prep,camera,scene,motion,mesh,mat}=f
  assert.equal(prep(),0);motion.end()
  camera.rotation.y=.03;assert.equal(prep(2),0);motion.end()
  actor.x=.8;actor.s+=1;assert.equal(prep(3),3)
  const past=scene.children.slice(1);assert.equal(past.length,3);assert.equal(new Set(past.map(p=>p.material.uniforms.pcShutterTap.value)).size,3)
  assert.equal(mesh.material.uniforms.pcShutterTap.value,0)
  for(const [i,p] of past.entries()){
    assert(p.visible&&p.material.depthWrite&&p.material.depthTest&&!p.material.transparent)
    assert(p.matrix.elements[12]<.8&&p.matrix.elements[14]>-18)
    assert(p.matrix.elements[12]>=0);assert.equal(p.geometry,mesh.geometry)
    assert.equal(p.material.uniforms.pcShutterTap.value,i+1)
  }
  motion.end();assert.equal(mesh.material,mat);assert(past.every(p=>!p.visible));motion.dispose();assert.equal(scene.children.length,1)
})
test('warp, stale/missing history, hidden/reduced and paused frames do not produce trails; independent wheel resources retire',()=>{
  const {actor,prep,scene,motion,mesh,mat,g}=fixture(true)
  assert.equal(prep(),0);motion.end();actor.x=.8;assert.equal(prep(),6)
  const extra=scene.children.slice(1),wheel=g.children[1],wheelClones=extra.filter(m=>m.isInstancedMesh)
  assert.equal(wheelClones.length,3);assert(wheelClones.every(w=>w.instanceMatrix!==wheel.instanceMatrix))
  let released=0;for(const m of extra.filter((m,i)=>i<3))m.material.addEventListener('dispose',()=>released++)
  motion.end();actor.x+=.7;assert.equal(prep(0,1/60,true,false,1),0);assert.equal(scene.children.length,1);assert.equal(released,3)
  motion.end();actor.x+=1;assert.equal(prep(0,1/60,true,false,1),6);motion.end()
  actor.x+=4e3;assert.equal(prep(0,1/60,true,false,1),0);motion.end()
  actor.x=.3;assert.equal(prep(0,.5),0);motion.end()
  actor.x=1;assert.equal(prep(0,1/60,false),0);assert.equal(scene.children.length,1);assert.equal(mesh.material,mat)
})

test('motion along the camera optical axis samples silhouette expansion even when the centre does not move',()=>{
  const {actor,camera,prep,motion}=fixture()
  camera.position.y=.8;actor.s=9
  assert.equal(prep(),0);motion.end()
  actor.s=7.8;assert.equal(prep(),3);motion.end();motion.dispose()
})

test('near perspective approach honors the 18-pixel projected corner budget',()=>{
  const {actor,camera,prep,motion,scene,g}=fixture()
  camera.position.y=.8;actor.s=6.7
  prep();motion.end();actor.s=4.45;assert.equal(prep(),3)
  const last=scene.children[3].matrix.elements,current=g.matrixWorld.elements
  let shift=0
  for(const x of [-1,1])for(const z of [-2.25,2.25]){
    const a=new Vector3(current[12]+x,current[13]+.7,current[14]+z).project(camera)
    const b=new Vector3(last[12]+x,last[13]+.7,last[14]+z).project(camera)
    shift=Math.max(shift,.5*Math.hypot((a.x-b.x)*896,(a.y-b.y)*414))
  }
  assert(shift>=17.99&&shift<=18.000001,`Expected exact projected cap, got ${shift}`)
  motion.dispose()
})
