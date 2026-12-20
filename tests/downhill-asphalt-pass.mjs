// Isolate one moving road draw: neither streaming nor postprocessing runs.
// With a shallow clone, pass the previous src/surface.js as an argument.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {chromium} from 'playwright'
import {createServer} from 'vite'

const blob='afaa08bb2f95687192f714045b035fa81c892d76'
const prior=process.argv[2]?readFileSync(process.argv[2],'utf8'):execFileSync('git',['cat-file','blob',blob],{encoding:'utf8'})
const oldBody=prior.match(/const roadShader=common\+coverageGLSL\+`([\s\S]+?)\n`/)?.[1]
assert.ok(oldBody?.includes('Worn twin amber lines'))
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
    r.request().url()===url+'asphalt-fixture'?r.fulfill({contentType:'text/html',body:'<!doctype html>'}):r.continue())
  await page.goto(url+'asphalt-fixture')
  const result=await page.evaluate(async reference=>{
    const [T,{surface},{tougeCourse},{Visibility},{instance:{exports:wasm}}]=await Promise.all([
      import('/node_modules/three/build/three.module.js'),import('/src/surface.js'),import('/src/touge-track.js'),
      import('/src/visibility.js'),WebAssembly.instantiateStreaming(fetch('/road.wasm'))])
    const w=320,h=180,renderer=new T.WebGLRenderer(),gl=renderer.getContext()
    const target=new T.WebGLRenderTarget(w,h),scene=new T.Scene(),road=surface(scene,wasm)
    const cam=new T.PerspectiveCamera(54,w/h,.23,520),mesh=scene.children[0],now=mesh.material,u=road.u
    const vis=new Visibility(u);u.storm={value:new T.Vector4()};u.resolution.value.set(w,h);u.aspect.value=w/h
    const make=fragmentShader=>new T.ShaderMaterial({vertexShader:now.vertexShader,fragmentShader,uniforms:u,side:now.side})
    const cut=now.fragmentShader.indexOf('\n  uniform float roadRange,valleyRange;')
    if(cut<0)throw Error('Missing production road shader')
    const old=make(now.fragmentShader.slice(0,cut)+reference)
    // Count executed TEXTUAL asphalt lookup sites on a second draw. This
    // measures branch coverage, not memory transaction counts on an actual GPU.
    function counted(material){
      const changed=material.fragmentShader.replaceAll('texture2D(rough,','readAsphalt(')
        .replace('  void main(){',`float sites=0.;
          vec4 readAsphalt(vec2 uv){sites+=1.;return texture2D(rough,uv);}
          void main(){`).replace(/gl_FragColor=sRGBTransferEOTF\(vec4\(mix\(col,horizonColor,fog\),1\.\)\);/,
          'gl_FragColor=vec4(sites/255.,0.,0.,1.);')
      if(!changed.includes('vec4(sites/255.'))throw Error('Missing road output')
      return make(changed)
    }
    const beforeSites=counted(old),afterSites=counted(now)
    const a=new Uint8Array(w*h*4),b=new Uint8Array(a.length)
    const run=(material,out)=>{
      mesh.material=material;renderer.setRenderTarget(target);renderer.render(scene,cam)
      renderer.readRenderTargetPixels(target,0,0,w,h,out)
      if(renderer.info.render.calls!==1)throw Error('Expected one road draw')
    }
    const rows=[]
    for(const [name,mode,s,index,dir,rear,wet,high] of [
      ['Violet/Ultra','pass',1500,4,1,false,0,true],['Violet/Ultra + 1m','pass',1501,4,1,false,0,true],
      ['Saffron/wet','pass',705,1,1,false,.8,true],['Foxfire/rear','pass',2364,2,-1,true,1,false],
      ['highway','highway',901,0,1,false,0,true],['abyss','highway',1830,0,1,false,.9,true],
      ['arcade plaza','arcade',8,0,1,false,.7,true],['drift','drift',1664,0,1,false,.5,false]]){
      const course=mode==='pass'?tougeCourse(dir,index):null
      road.update(s,79,!!course||mode==='drift',mode==='arcade',rear,course)
      cam.position.set(.13,2.32,rear?-5:6);cam.lookAt(.12,.91,rear?9:-9)
      vis.update(0,high?'ultra':'eco',0);u.detail.value=+high;u.fullMirror.value=+high
      u.storm.value.set(wet,wet,wet*.27,.3);u.magic.value=u.submerged.value=name==='abyss'?.84:0
      u.plaza.value=+(mode==='arcade');u.flow.value=.57;u.nitro.value=.43;u.clock.value=13.7;u.dream.value=2.3
      run(old,a);run(now,b)
      let diff=0,painted=0
      for(let i=0;i<a.length;i+=4){
        if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2]||a[i+3]!==b[i+3])diff++
        if(a[i]||a[i+1]||a[i+2])painted++
      }
      run(beforeSites,a);run(afterSites,b)
      let reduced=0,unexpected=0
      for(let i=0;i<a.length;i+=4){
        if(a[i]===b[i])continue
        if(course&&high&&a[i]===5&&b[i]===3)reduced++
        else unexpected++
      }
      rows.push({name,painted,diff,reduced,unexpected,expectReduced:!!course&&high})
    }
    const error=gl.getError();target.dispose();renderer.dispose()
    return {rows,error}
  },oldBody)
  console.log(JSON.stringify(result))
  assert.deepEqual(errors,[]);assert.equal(result.error,0)
  for(const r of result.rows){
    assert.ok(r.painted>1000,r.name);assert.equal(r.diff,0,r.name);assert.equal(r.unexpected,0,r.name)
    if(r.expectReduced)assert.ok(r.reduced>1000,r.name);else assert.equal(r.reduced,0,r.name)
  }
}finally{await browser?.close();await server.close()}
