// Use the game's actual Wasm road, course, production material and shader.
// Compare moving render-target pixels; no screenshot resampling. A reference
// with both marks removed is valid only where neither real mark can reach.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'

const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false}})
let browser
try{
  await server.listen()
  const url=server.resolvedUrls.local[0]
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/i.test(m.text()))errors.push(m.text())})
  await page.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():
    r.request().url()===url+'rail-fixture'?r.fulfill({contentType:'text/html',body:'<!doctype html>'}):r.continue())
  await page.goto(url+'rail-fixture')
  const result=await page.evaluate(async()=>{
    const [T,{surface},{tougeCourse},{Visibility},{instance:{exports:wasm}}]=await Promise.all([
      import('/node_modules/three/build/three.module.js'),import('/src/surface.js'),import('/src/touge-track.js'),
      import('/src/visibility.js'),WebAssembly.instantiateStreaming(fetch('/road.wasm'))])
    const w=960,h=444,r=new T.WebGLRenderer(),gl=r.getContext()
    const samples=Math.min(2,r.capabilities.maxSamples)
    const target=new T.WebGLRenderTarget(w,h,{samples})
    const cam=new T.PerspectiveCamera(54,w/h,.23,520)
    cam.position.set(0,2.32,6);cam.lookAt(0,.91,-9)
    const scene=new T.Scene(),road=surface(scene,wasm),mesh=scene.children[0]
    const u=road.u,visibility=new Visibility(u)
    visibility.update(0,'ultra',0);u.detail.value=1;u.resolution.value.set(w,h);u.aspect.value=w/h
    const base=mesh.material,src=base.fragmentShader
    const joint='repeatStripe(s,4.,.044,alongAA)',paint='repeatStripe(s,6.,.36,alongAA)'
    if(!src.includes(joint)||!src.includes(paint))throw Error('Missing production rail masks')
    const variant=f=>new T.ShaderMaterial({uniforms:u,side:base.side,vertexShader:base.vertexShader,fragmentShader:f})
    const old=variant(src.replace(joint,'stripe(mod(s,4.)-2.,.044)').replace(paint,'stripe(mod(s,6.)-3.,.36)'))
    const bare=variant(src.replace(joint,'0.').replace(paint,'0.'))
    const probe=variant(src.slice(0,src.indexOf('void main(){'))+`void main(){
      float x=crossSection.x,h=crossSection.y,s=along+distanceM;
      float fw=fwidth(along);
      // Conservative margin of two fragment widths; ignore edges and subpixel rails.
      float j=abs(mod(s,4.)-2.),p=abs(mod(s,6.)-3.);
      bool wall=abs(x)>8.3999+7.6*wide-3.2*passRoad&&h>.0001;
      bool unpainted=j>.044+2.*fw&&p>.36+2.*fw;
      // A real joint can coincide with the OTHER pattern's wrap (e.g. at 6 m).
      // Exclude those false overlays when checking that authored paint survives.
      bool literal=(j<.044-fw||p<.36-fw)&&fw<.15&&j<1.6&&p<2.6;
      gl_FragColor=vec4(float(wall&&unpainted),float(wall&&literal),0.,1.);}`)
    const buffer=()=>new Uint8Array(w*h*4),a=buffer(),b=buffer(),c=buffer(),mask=buffer()
    const counts=new Set()
    function capture(material,pixels){
      mesh.material=material;r.setRenderTarget(target);r.render(scene,cam);r.setRenderTarget(null)
      counts.add(r.info.render.calls+':'+r.info.render.triangles)
      r.readRenderTargetPixels(target,0,0,w,h,pixels)
    }
    const rows=[]
    for(const [index,speed] of [[0,80],[1,160]]){
      const course=tougeCourse(1,index)
      let faults=0,after=0,protectedMarks=0,changedMarks=0,framesWithFaults=0,peak=0
      for(let f=0;f<6;f++){
        road.update(737+f*speed/3.6/60,79,true,false,false,course)
        capture(base,a);capture(old,b);capture(bare,c);capture(probe,mask)
        let beforeFrame=0
        for(let i=0;i<a.length;i+=4){
          const diff=(v,z)=>Math.max(Math.abs(v[i]-z[i]),Math.abs(v[i+1]-z[i+1]),Math.abs(v[i+2]-z[i+2]))
          if(mask[i]===255){
            const former=diff(b,c),next=diff(a,c)
            if(former>1){beforeFrame++;peak=Math.max(peak,former)}
            if(next>1)after++
          }
          if(mask[i+1]===255&&diff(b,c)>1){protectedMarks++;if(diff(a,b)>1)changedMarks++}
        }
        faults+=beforeFrame;if(beforeFrame)framesWithFaults++
      }
      rows.push({index,speed,frames:6,framesWithFaults,faults,after,peak,protectedMarks,changedMarks})
    }
    const error=gl.getError();target.dispose();r.dispose()
    return {rows,passes:[...counts],samples,error}
  })
  console.log(JSON.stringify(result))
  assert.deepEqual(errors,[]);assert.equal(result.error,0);assert.equal(result.passes.length,1)
  assert(result.passes[0].startsWith('1:'))
  for(const row of result.rows){
    assert(row.framesWithFaults===6&&row.faults>100&&row.peak>2)
    assert.equal(row.after,0);assert(row.protectedMarks>100);assert.equal(row.changedMarks,0)
  }
}finally{await browser?.close();await server.close()}
