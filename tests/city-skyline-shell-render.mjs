// Isolate the actual skyline draw, not the much larger detailed City tiles.
// A/B against the committed pre-cull builder with the same Three renderer,
// camera and weather. Widths include the iPhone's reported landscape buffer.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {createServer} from 'vite'
const root=fileURLToPath(new URL('../',import.meta.url))
const old=execFileSync('git',['cat-file','blob','31dc8dc9fe9ac8eca9b83c3cb7aac9f751444462'],{cwd:root,encoding:'utf8'})
const baseline='/src/city/__old_skyline__.js',oldID=root+baseline.slice(1)
const server=await createServer({root,configFile:false,logLevel:'error',cacheDir:root+'.local/skyline-shell-vite',
  plugins:[{name:'skyline-reference',resolveId(id){if(id===baseline)return oldID},load(id){if(id===oldID)return old+'\nexport {distantCity}'}}],
  server:{host:'127.0.0.1',port:0,hmr:false,watch:null}})
let browser
try{
  await server.listen();const url=server.resolvedUrls.local[0]
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(/Shader Error|INVALID_(OPERATION|VALUE|ENUM)|FRAMEBUFFER_INCOMPLETE/i.test(m.text()))errors.push(m.text())})
  await page.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():r.request().url()===url+'skyline'?
    r.fulfill({contentType:'text/html',body:'<!doctype html><title>Skyline comparison</title>'}):r.continue())
  await page.goto(url+'skyline')
  const rows=await page.evaluate(async baseline=>{
    const [T,reference,patched]=await Promise.all([import('/node_modules/three/build/three.module.js'),import(baseline),import('/src/city/blocks-view.js')])
    const r=new T.WebGLRenderer(),gl=r.getContext(),target=new T.WebGLRenderTarget(1,1,{depthBuffer:true})
    const u={reach:{value:400},horizonRange:{value:680},storm:{value:new T.Vector4()},
      zenith:{value:new T.Vector3(.05,.12,.43)},accent:{value:new T.Vector3(.87,.41,.19)},haze:{value:new T.Vector3(.33,.31,.52)}}
    const layers=[reference,patched].map(api=>{const scene=new T.Scene();return {scene,update:api.distantCity(scene,u)}})
    const c=new T.PerspectiveCamera(82,1,.12,3800),f=new T.Frustum(),vp=new T.Matrix4(),rows=[]
    for(const [w,h,x,y,z,heading,horizon] of [
      [3014,1393,840,9,780,1.4,680],[640,296,840,5,780,3.8,680],[635,303,-1046,7,1056,-.7,643],
      [640,296,1046,120,-1071,1.9,665],[414,896,690,2,522,-2.3,679],[641,297,344,16,346,1.05,644]
    ]){
      target.setSize(w,h);u.horizonRange.value=horizon;u.storm.value.z=rows.length%2?.54:0
      c.aspect=w/h;c.updateProjectionMatrix();c.position.set(x,y,z);c.lookAt(x+Math.sin(heading)*100,y-6,z+Math.cos(heading)*100);c.updateMatrixWorld()
      f.setFromProjectionMatrix(vp.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse))
      const buffers=[],counts=[]
      for(const {scene,update} of layers){
        update(c.position,f);r.setRenderTarget(target);r.render(scene,c)
        const bytes=new Uint8Array(w*h*4);r.readRenderTargetPixels(target,0,0,w,h,bytes);buffers.push(bytes);counts.push(scene.children[0].count)
      }
      let changed=0,painted=0
      for(let i=0;i<buffers[0].length;i+=4){
        const [a,b]=buffers;if(a[i]||a[i+1]||a[i+2])painted++
        if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2]||a[i+3]!==b[i+3])changed++
      }
      rows.push({w,h,counts,changed,painted,glError:gl.getError()})
    }
    r.setRenderTarget(null);target.dispose();r.dispose();return rows
  },baseline)
  assert.deepEqual(errors,[]);assert.ok(rows.some(x=>x.counts[0]>x.counts[1]));console.log(JSON.stringify(rows))
  for(const row of rows){assert.equal(row.glError,0);assert.equal(row.changed,0);assert.ok(row.painted>100&&row.counts[0]>=row.counts[1])}
}finally{await browser?.close();await server.close()}
