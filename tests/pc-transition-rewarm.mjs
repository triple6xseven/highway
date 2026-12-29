import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {realpath} from 'node:fs/promises'
import {chromium} from 'playwright'
import {createServer} from 'vite'
const root=fileURLToPath(new URL('../',import.meta.url)),modules=fileURLToPath(new URL('../',import.meta.resolve('vite/package.json')))
const server=await createServer({root,cacheDir:root+'.local/pc-transition-check',logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[root,modules,await realpath(root+'node_modules')]}}})
let browser
try {
  await server.listen();const [url]=server.resolvedUrls.local
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(/Shader Error|INVALID_(OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/i.test(m.text()))errors.push(m.text())})
  await page.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():r.request().url()===url+'transition'?r.fulfill({contentType:'text/html',body:'<!doctype html>'}):r.continue())
  await page.goto(url+'transition')
  const result=await page.evaluate(async()=>{
    const [T,{makeHorizon},{makePcShadows,pcShadowGLSL}]=await Promise.all([import('/node_modules/three/build/three.module.js'),import('/src/horizon.js'),import('/src/pc-shadows.js')])
    const w=384,h=176,renderer=new T.WebGLRenderer(),scene=new T.Scene(),camera=new T.PerspectiveCamera(54,w/h,.1,520),dst=new T.WebGLRenderTarget(w,h),u={}
    const gl=renderer.getContext(),link=gl.linkProgram.bind(gl)
    let links=0
    gl.linkProgram=(...args)=>{links++;return link(...args)}
    for(const [k,v] of Object.entries({wide:0,detail:1,horizon:.51,sun:.46,scale:2.1,aspect:w/h,clock:13.9,distanceM:945,run:982,flow:.6,dusk:.2,submerged:0,magic:0,dream:0,direction:1,resolution:new T.Vector2(w,h),horizonColor:new T.Color(.55,.21,.56)}))u[k]={value:v}
    const data=new Uint8Array(64*64*4);let seed=51357
    for(let i=0;i<data.length;i++)data[i]=(seed=Math.imul(seed,1664525)+1013904223)>>>24
    const noise=new T.DataTexture(data,64,64);noise.wrapS=noise.wrapT=T.RepeatWrapping;noise.minFilter=noise.magFilter=T.LinearFilter;noise.needsUpdate=true;u.rough={value:noise}
    u.pcWaterFx={value:1};u.pcRipplesFx={value:1};u.pcCausticsFx={value:1};u.pcPlanarFx={value:1}
    const update=makeHorizon(scene,u),sea=scene.children.find(o=>o.material.vertexShader.includes('p.z-=204.')),base=sea.material
    const marker=new T.Mesh(new T.BoxGeometry(17,11,4),new T.MeshBasicMaterial({color:0xff0000}));marker.position.set(1,4,-35);scene.add(marker)
    camera.position.set(1.33,2.4,6);camera.rotation.x=-.14;camera.setViewOffset(w,h,0,-12,w,h)
    const car=new T.Group(),geo=new T.BoxGeometry(1.7,2,2.4),mat=new T.MeshBasicMaterial()
    const body=new T.Mesh(geo,mat),wheels=new T.InstancedMesh(geo,mat,1)
    body.position.set(0,1,-3);wheels.setMatrixAt(0,new T.Matrix4().makeTranslation(3,1,-8));wheels.instanceMatrix.needsUpdate=true
    car.add(body,wheels)
    const shadowScene=new T.Scene(),shadow=makePcShadows(renderer),sun=new T.Vector3(.6,1,0).normalize(),shadowEye=new T.PerspectiveCamera(54,w/h,.1,80)
    shadowEye.position.set(0,8,8);shadowEye.lookAt(0,0,-18);shadowEye.updateMatrixWorld(true)
    const plane=new T.Mesh(new T.PlaneGeometry(90,90).rotateX(-Math.PI/2),new T.ShaderMaterial({
      uniforms:shadow.uniforms,vertexShader:'varying vec3 world;void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*vec4((viewMatrix*vec4(world,1.)).xyz,1.);}',
      fragmentShader:'varying vec3 world;'+pcShadowGLSL+'void main(){gl_FragColor=vec4(vec3(pcShadow(world)),1.);}'
    }));plane.position.z=-25;shadowScene.add(plane)
    const pixels=()=>{const out=new Uint8Array(w*h*4);renderer.readRenderTargetPixels(dst,0,0,w,h,out);return out}
    const equal=(a,b)=>a.every((v,i)=>v===b[i])
    function activeFrame(){
      const start=performance.now(),before=links
      update(camera,820,true);renderer.setRenderTarget(dst);renderer.render(scene,camera)
      const seaSubmit=performance.now()-start,a=pixels()
      renderer.setRenderTarget(null)
      shadow.draw(true,shadowEye,[car],sun)
      renderer.setRenderTarget(dst);renderer.render(shadowScene,shadowEye)
      const b=pixels(),elapsed=performance.now()-start
      renderer.setRenderTarget(null)
      return {a,b,seaSubmit,elapsed,links:links-before}
    }
    function inactiveFrame(hard,route=false){
      if(hard)update.releasePc()
      else if(route&&update.parkPc)update.parkPc() // explicit course/City seam
      update(camera,820,false) // menu seam
      if(!hard&&shadow.park)shadow.park();else shadow.dispose()
      renderer.setRenderTarget(dst);renderer.render(scene,camera);pixels();renderer.setRenderTarget(null)
      return {textures:renderer.info.memory.textures,programs:renderer.info.programs.length,base:sea.material===base,
        shadowInactive:shadow.uniforms.pcShadowNear.value===null&&shadow.uniforms.pcShadowReady.value===0}
    }
    // Real WebGL2 cold-vs-return cycles. Time includes the same fixed
    // render/readback work; link count is deterministic, timings are not.
    inactiveFrame(true);const first=activeFrame(),empty=inactiveFrame(true),cold=[],warm=[];activeFrame()
    let exact=true,resources=true,activeTextures=renderer.info.memory.textures,retainedPrograms=0
    for(let i=0;i<12;i++){
      for(const hard of i%2?[false,true]:[true,false]){
        const inactive=inactiveFrame(hard,i%3===0)
        resources&&=inactive.textures===empty.textures&&inactive.base&&inactive.shadowInactive
        if(!hard)retainedPrograms=inactive.programs-empty.programs
        const frame=activeFrame()
        exact&&=equal(first.a,frame.a)&&equal(first.b,frame.b)
        resources&&=renderer.info.memory.textures===activeTextures
        ;(hard?cold:warm).push({links:frame.links,submit:frame.seaSubmit,elapsed:frame.elapsed})
      }
    }
    // Advance real camera/time and change independent water preferences
    // while no resources are active. A fresh hard return and parked return
    // must use the SAME pose, phase and active attachments for each case.
    for(const [x,z,clock,r,c,m] of [[4,-18,14.2,0,1,1],[-32,51,37.9,1,1,0],[12,-42,2.1,1,0,1]]){
      const disabled=inactiveFrame(true)
      camera.position.x=x;camera.position.z=z;u.clock.value=clock
      u.pcRipplesFx.value=r;u.pcCausticsFx.value=c;u.pcPlanarFx.value=m
      const fresh=activeFrame(),parked=inactiveFrame(false,true),returned=activeFrame()
      exact&&=equal(fresh.a,returned.a)&&equal(fresh.b,returned.b)
      resources&&=disabled.textures===parked.textures
    }
    const final=inactiveFrame(true),finalProgramCount=renderer.info.programs.length
    // A real source depth/sea program must be released by hard disable;
    // no discarded material or texture kept after renderer retirement.
    const contextErr=gl.getError()
    return {first: first.links, cold,warm,exact,resources,empty,final,finalProgramCount,retainedPrograms,contextErr}
  })
  const stats=a=>{const p=(key,q)=>a.map(r=>r[key]).sort((a,b)=>a-b)[Math.ceil(a.length*q)-1];return {links:a.reduce((n,r)=>n+r.links,0),submitP50:p('submit',.5),submitP95:p('submit',.95),elapsedP50:p('elapsed',.5),elapsedP95:p('elapsed',.95)}}
  const {cold,warm,...other}=result
  console.log({cold:stats(cold),warm:stats(warm),...other,errors})
  assert.deepEqual(errors,[]);assert.equal(result.contextErr,0);assert(result.resources);assert(result.exact)
  assert.equal(result.final.textures,result.empty.textures)
  assert(stats(cold).links>0,'negative-control full disposal must compile programs')
  if(!process.argv.includes('--report-old')){
    assert.equal(stats(warm).links,0,'temporary route transition must not relink sea and depth programs')
    assert(result.retainedPrograms>0&&result.retainedPrograms<=3,'only bounded shaders remain resident while parked')
    assert(result.finalProgramCount===result.empty.programs,'hard release drops dormant programs')
  }else assert.equal(stats(warm).links,stats(cold).links,'original transition must reproduce relinking')
}finally{await browser?.close();await server.close()}
