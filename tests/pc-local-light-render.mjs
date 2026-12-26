// Fixed WebGL BRDF witness: shared code used by the production road,
// facade and lacquer paths. No claim that this is a full light transport solver.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'
const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null}})
let browser
try{
  await server.listen();const [url]=server.resolvedUrls.local
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const c=await browser.newContext({serviceWorkers:'block'}),p=await c.newPage(),errors=[]
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(/Shader Error|INVALID_(OPERATION|VALUE|ENUM)|FRAMEBUFFER_INCOMPLETE/i.test(m.text()))errors.push(m.text())})
  await c.route(url+'brdf',r=>r.fulfill({contentType:'text/html',body:'<!doctype html>'}))
  await p.goto(url+'brdf')
  const result=await p.evaluate(async()=>{
    const [T,{localLightGLSL,localLightUniforms},{makeCar}]=await Promise.all([import('/node_modules/three/build/three.module.js'),import('/src/pc-local-light.js'),import('/src/cars.js')])
    const r=new T.WebGLRenderer({antialias:false});r.setSize(32,32)
    const gl=r.getContext(),scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,3)
    camera.position.z=1
    const owner={},u=localLightUniforms(owner),alias=localLightUniforms(owner)
    const material=new T.ShaderMaterial({uniforms:{...u,
      n:{value:new T.Vector3(0,1,0)},point:{value:new T.Vector3()},view:{value:new T.Vector3(0,1,0)},roughness:{value:.65},metal:{value:0}},
      vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:localLightGLSL+`
        uniform vec3 n,point,view;uniform float roughness,metal;
        void main(){gl_FragColor=vec4(vec3(.03)+localDirectLight(vec3(.31,.22,.16),point,n,view,roughness,metal),1.);}
      `})
    scene.add(new T.Mesh(new T.PlaneGeometry(2,2),material))
    u.pcLocalLights.value[0].set(0,5,0,1)
    u.pcLocalLightBounds.value.set(-18,-18,18,18)
    function sample(){r.render(scene,camera);const pix=new Uint8Array(4);gl.readPixels(16,16,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pix);return [...pix]}
    const off=sample();u.pcLocalLightCount.value=1
    const lit=sample()
    material.uniforms.n.value.set(0,-1,0);const back=sample()
    material.uniforms.n.value.set(0,1,0);material.uniforms.point.value.set(30,0,0);const far=sample()
    material.uniforms.point.value.set(0,0,0)
    material.uniforms.roughness.value=.25;const glossy=sample()
    material.uniforms.roughness.value=.9;const matte=sample()
    u.pcLocalLightCount.value=0;const restore=sample()
    const result={off,lit,back,far,glossy,matte,restore,shared:alias.pcLocalLightCount===u.pcLocalLightCount&&alias.pcLocalLights===u.pcLocalLights,error:gl.getError()}
    material.dispose();scene.children[0].geometry.dispose()
    // Actual production car, with the clearcoat intentionally disabled.
    const carScene=new T.Scene();carScene.background=new T.Color(0x17141c);carScene.fog=new T.Fog(0x17141c,40,120)
    const sky={closeCarDetail:true,pcEffects:{value:1},pcCarFinish:{value:0},pcDirectFx:{value:1}}
    const lamp=localLightUniforms(sky)
    lamp.pcLocalLights.value[0].set(4,4,-3,1);lamp.pcLocalLightBounds.value.set(-14,-21,22,15)
    const car=makeCar(0x5555aa,'hero',31,sky,true);carScene.add(car)
    car.userData.shadow.visible=false
    const body=car.children[0].children[0],tyres=car.children.find(o=>o.isInstancedMesh)
    for(const child of body.children)child.visible=false
    const v=new T.PerspectiveCamera(42,1.5,.05,60);v.position.set(4.9,1.9,-5.4);v.lookAt(0,.63,0)
    r.setSize(300,200)
    function carFrame(){
      car.userData.drive()
      r.render(carScene,v);const out=new Uint8Array(300*200*4);gl.readPixels(0,0,300,200,gl.RGBA,gl.UNSIGNED_BYTE,out)
      return {out,calls:r.info.render.calls,tris:r.info.render.triangles}
    }
    const a=carFrame();lamp.pcLocalLightCount.value=1;const b=carFrame()
    const directOnly=body.material.fragmentShader.includes('localDirectLight(')&&!body.material.fragmentShader.includes('pcCarLacquer(')
    const noWheelDirect=!tyres.material.fragmentShader.includes('localDirectLight(')
    lamp.pcLocalLightCount.value=0;sky.pcDirectFx.value=0;const undo=carFrame()
    let paintChanged=0,paintStrong=0,restoredChanged=0
    for(let i=0;i<a.out.length;i+=4){
      const diff=Math.max(...[0,1,2].map(j=>Math.abs(a.out[i+j]-b.out[i+j])))
      paintChanged+=diff>0;paintStrong+=diff>=3
      restoredChanged+=[0,1,2].some(j=>a.out[i+j]!==undo.out[i+j])
    }
    result.car={paintChanged,paintStrong,restoredChanged,directOnly,noWheelDirect,costs:[[a.calls,a.tris],[b.calls,b.tris]],error:gl.getError()}
    car.userData.dispose?.();r.dispose();return result
  })
  console.log(JSON.stringify(result))
  assert.deepEqual(errors,[]);assert(result.shared)
  assert(result.lit[0]>result.off[0]+15)
  assert.deepEqual(result.back,result.off);assert.deepEqual(result.far,result.off)
  assert(result.glossy[0]>result.matte[0]+10)
  assert.deepEqual(result.restore,result.off);assert.equal(result.error,0)
  assert(result.car.paintChanged>100&&result.car.paintStrong>50&&result.car.directOnly&&result.car.noWheelDirect)
  assert.equal(result.car.restoredChanged,0);assert.deepEqual(result.car.costs[0],result.car.costs[1]);assert.equal(result.car.error,0)
  await c.close()
}finally{await browser?.close();await server.close()}
