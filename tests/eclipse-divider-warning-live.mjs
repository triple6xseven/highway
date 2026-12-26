// Production road shader, with only the new marking removed for A/B.
// No network radio/media, no game state changes.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'
const server=await createServer({configFile:false,logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null}})
let browser
try{
  await server.listen()
  const url=server.resolvedUrls.local[0],origin=new URL(url).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/i.test(m.text()))errors.push(m.text())})
  await page.route('**/*',r=>new URL(r.request().url()).origin!==origin||r.request().resourceType()==='media'?r.abort():
    r.request().url()===url+'divider-proof'?r.fulfill({contentType:'text/html',body:'<!doctype html>'}):r.continue())
  await page.goto(url+'divider-proof')
  const rows=await page.evaluate(async()=>{
    const [T,{surface},{tougeCourse},{Visibility},{instance:{exports:wasm}}]=await Promise.all([
      import('/node_modules/three/build/three.module.js'),import('/src/surface.js'),import('/src/touge-track.js'),
      import('/src/visibility.js'),WebAssembly.instantiateStreaming(fetch('/road.wasm'))])
    const w=896,h=414,r=new T.WebGLRenderer(),gl=r.getContext(),target=new T.WebGLRenderTarget(w,h)
    const scene=new T.Scene(),road=surface(scene,wasm),cam=new T.PerspectiveCamera(54,w/h,.23,520)
    const mesh=scene.children[0],live=mesh.material,u=road.u
    const vis=new Visibility(u);u.storm={value:new T.Vector4()};u.resolution.value.set(w,h);u.aspect.value=w/h
    const original=live.fragmentShader
    if(!original.includes('if(warning&&'))throw Error('Missing production warning')
    const old=new T.ShaderMaterial({vertexShader:live.vertexShader,fragmentShader:original.replace('if(warning&&','if(false&&'),uniforms:u,side:live.side})
    const a=new Uint8Array(w*h*4),b=new Uint8Array(a.length)
    function draw(mat,out){
      mesh.material=mat;r.setRenderTarget(target);r.render(scene,cam);r.readRenderTargetPixels(target,0,0,w,h,out)
      if(r.info.render.calls!==1||gl.getError())throw Error('Road draw failed')
      return r.info.render.triangles
    }
    const result=[]
    for(const [index,dir,physical,rear,quality] of [
      [15,1,152,false,'eco'],[15,-1,1068,false,'eco'],[15,1,155,false,'ultra'],
      [15,-1,1065,false,'ultra'],[15,1,640,false,'eco'],[14,1,152,false,'eco'],
      [15,1,2370,false,'eco'],[15,1,248,true,'ultra']]){
      const course=tougeCourse(dir,index),s=dir===1?physical:2400-physical
      road.update(s,111,true,false,rear,course)
      cam.position.set(0,2.32,rear?-5:6);cam.lookAt(0,.91,rear?9:-9)
      vis.update(0,quality,0);u.detail.value=+(quality==='ultra');u.fullMirror.value=u.detail.value
      u.storm.value.set(0,0,0,0);u.clock.value=13.7
      const t0=draw(old,a),t1=draw(live,b);let pixels=0,strong=0
      for(let i=0;i<a.length;i+=4){
        if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2])pixels++
        if(b[i]-a[i]>50&&b[i+1]-a[i+1]>20)strong++
      }
      result.push({index,dir,physical,rear,quality,pixels,strong,triangles:[t0,t1]})
    }
    const [{TileWriter,facadeMaterial},{deck},{climbByIndex,crest},{ridgeSurface}]=await Promise.all([
      import('/src/city/blocks-view.js'),import('/src/city/ridge-art.js'),import('/src/city/climbs.js'),import('/src/city/ridge-road.js')])
    const U=value=>({value}),vec=(...v)=>U(new T.Vector3(...v))
    Object.assign(u,{squall:U(new T.Vector4()),zenith:vec(.2,.15,.4),haze:vec(.25,.23,.47),accent:vec(.65,.37,.9),
      marker:vec(),twilight:U(.2),reach:U(480),horizonRange:U(780),carEye:vec(),groundTint:vec(.42,.34,.47),
      pcEffects:U(0),adverts:U(u.rough.value),stores:U(u.rough.value),passes:U(u.rough.value),tideMap:U(u.rough.value)})
    const mat=facadeMaterial(u,true),native=[]
    for(const [physical,dir] of [[152,1],[1068,-1],[640,1]]){
      const g=climbByIndex(15),d=crest-physical,q=ridgeSurface(g,d,0,{}),ahead=ridgeSurface(g,d-dir*20,0,{})
      cam.position.set(q.x+q.fx*dir*4,q.y+2.32,q.z+q.fz*dir*4)
      cam.lookAt(ahead.x,ahead.y+1,ahead.z)
      const nativeScene=new T.Scene(),geoms=[]
      for(const remove of [true,false]){
        const writer=new TileWriter()
        deck({box:writer.box.bind(writer),quad(...params){if(!remove||params[4]!==0xffcf54)writer.quad(...params)}},
          g,Math.floor((d-120)/2)*2,Math.ceil((d+120)/2)*2)
        geoms.push(writer.finish())
      }
      const m=new T.Mesh(geoms[0],mat);nativeScene.add(m)
      const tris=[]
      for(const [i,out] of [a,b].entries()){
        m.geometry=geoms[i];r.setRenderTarget(target);r.render(nativeScene,cam);r.readRenderTargetPixels(target,0,0,w,h,out)
        if(r.info.render.calls!==1||gl.getError())throw Error('Native deck draw failed')
        tris.push(r.info.render.triangles)
      }
      let pixels=0,strong=0
      for(let i=0;i<a.length;i+=4){
        if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2])pixels++
        if(b[i]-a[i]>50&&b[i+1]-a[i+1]>20)strong++
      }
      native.push({physical,dir,pixels,strong,triangles:tris})
      geoms.forEach(g=>g.dispose())
    }
    mat.dispose();target.dispose();r.dispose();return {road:result,native}
  })
  console.log(JSON.stringify(rows));assert.deepEqual(errors,[])
  for(const [i,row] of rows.road.entries()){
    assert.equal(row.triangles[0],row.triangles[1])
    if(i<4||i===7)assert(row.strong>20,JSON.stringify(row))
    if(i===5)assert.equal(row.pixels,0)
  }
  for(const [i,row] of rows.native.entries()){
    if(i<2)assert(row.strong>20,JSON.stringify(row))
    else{assert.equal(row.pixels,0);assert.equal(row.triangles[0],row.triangles[1])}
  }
}finally{await browser?.close();await server.close()}
