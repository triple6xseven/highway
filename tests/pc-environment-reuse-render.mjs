// Fixed scene, live WebGL: all six 64² faces must match a fresh capture,
// yet a stationary car must not regenerate an unchanged map. Changing an
// in-place material or position and changing epoch must still invalidate.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'
const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null}})
let browser
try{
  await server.listen();const [url]=server.resolvedUrls.local
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const ctx=await browser.newContext({serviceWorkers:'block'}),errors=[]
  await ctx.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():r.request().url()===url+'fixed'?r.fulfill({contentType:'text/html',body:'<!doctype html>'}):r.continue())
  const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(/Shader Error|INVALID_(OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|FRAMEBUFFER_INCOMPLETE/i.test(m.text()))errors.push(m.text())})
  await page.goto(url+'fixed')
  const result=await page.evaluate(async()=>{
    const [T,{makePcEnvironmentReflection}]=await Promise.all([import('/node_modules/three/build/three.module.js'),import('/src/pc-environment-reflection.js')])
    const r=new T.WebGLRenderer(),gl=r.getContext(),world=new T.Scene(),hero=new T.Group(),view=new T.PerspectiveCamera(),probe=makePcEnvironmentReflection(r)
    const source=new T.Mesh(new T.BoxGeometry(1.7,1.7,1.7),new T.MeshBasicMaterial({color:0xff6666}))
    source.position.x=5;hero.position.y=-.75;world.add(source,hero);world.updateMatrixWorld(true)
    const sources=[source],fixed=(time,epoch=0)=>probe.draw(true,world,view,hero,{sources,time,epoch})
    let queries=0;const get=gl.getParameter.bind(gl),is=gl.isEnabled.bind(gl)
    gl.getParameter=p=>{if(p===gl.SCISSOR_BOX)queries++;return get(p)}
    gl.isEnabled=p=>{if(p===gl.SCISSOR_TEST)queries++;return is(p)}
    const cubes=new WeakMap(),bind=r.setRenderTarget.bind(r)
    r.setRenderTarget=(target,...args)=>{if(target?.isWebGLCubeRenderTarget)cubes.set(target.texture,target);return bind(target,...args)}
    const pixels=()=>{const image=new Uint8Array(64*64*4*6)
      const target=cubes.get(probe.uniforms.pcEnvironmentMap.value);if(!target)throw Error('Missing capture')
      for(let f=0;f<6;f++)r.readRenderTargetPixels(target,0,0,64,64,image.subarray(f*64*64*4,(f+1)*64*64*4),f)
      return image}
    const diff=(a,b)=>{let changed=0;for(let i=0;i<a.length;i+=4)if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2]||a[i+3]!==b[i+3])changed++;return changed}
    // 6s at 60Hz, 11 normal admissions, six faces per capture.
    for(let i=0;i<360;i++)fixed(i/60)
    const staticStats=probe.report(),old=pixels()
    // Rebuild the same scene after epoch change, without reuse. This is the
    // pixel reference; simply comparing the same texture to itself is not.
    for(let i=0;i<6;i++)fixed(7+i*.04,1)
    const identical=diff(old,pixels())
    source.material.color.setHex(0x66ccff)
    for(let i=0;i<6;i++)fixed(8+i*.04,1)
    const painted=pixels(),paintChange=diff(old,painted)
    source.position.z=2;source.updateMatrixWorld(true)
    for(let i=0;i<6;i++)fixed(9+i*.04,1)
    const moved=diff(painted,pixels()),end=probe.report()
    const commonQueries=queries
    // A deliberately fractional default-target scissor has different
    // round/floor results at a non-integral DPR. Restore the actual box.
    r.setPixelRatio(1.25);r.setScissor(1.2,3,7,9);r.setScissorTest(true)
    const scissorBefore=Array.from(get(gl.SCISSOR_BOX));fixed(10,2)
    const scissorAfter=Array.from(get(gl.SCISSOR_BOX)),scissorEnabled=is(gl.SCISSOR_TEST)
    probe.dispose();source.geometry.dispose();source.material.dispose();r.dispose()
    return {staticStats,end,identical,paintChange,moved,queries:commonQueries,scissorBefore,scissorAfter,scissorEnabled,error:gl.getError(),pixels:old.length/4}
  })
  console.log(JSON.stringify(result))
  assert.deepEqual(errors,[]);assert.equal(result.error,0);assert.equal(result.staticStats.faceDraws,6)
  assert.equal(result.staticStats.reused,10);assert.equal(result.identical,0);assert.equal(result.pixels,24576)
  assert.deepEqual(result.scissorAfter,result.scissorBefore);assert(result.scissorEnabled)
  assert(result.paintChange>0&&result.moved>0);assert.equal(result.end.faceDraws,24);assert.equal(result.queries,0)
}finally{await browser?.close();await server.close()}
