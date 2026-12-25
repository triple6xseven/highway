// Real GL test of the shared road/building lamp shader. Exhaust reflection
// belongs to effects.js, not a second pair of arbitrary road-space rails.
import assert from 'node:assert/strict'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,dirname} from 'node:path'
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import {createServer} from 'vite'
import {chromium} from 'playwright'
const root=fileURLToPath(new URL('../',import.meta.url)),req=createRequire(import.meta.url)
const cache=await mkdtemp(join(tmpdir(),'afterglow-rear-light-'))
const server=await createServer({root,configFile:false,base:'/',cacheDir:cache,logLevel:'error',
  optimizeDeps:{include:['three']},server:{host:'127.0.0.1',port:0,hmr:false,watch:null,
    fs:{allow:[root,dirname(dirname(req.resolve('vite/package.json')))]}},
  plugins:[{name:'rear-light-test-page',configureServer(s){s.middlewares.use((request,response,next)=>{
    if(request.url!=='/light-fixture')return next()
    response.setHeader('content-type','text/html');response.end('<!doctype html><meta charset=utf-8>')
  })}}]})
let browser
try{
  await server.listen();const origin=new URL(server.resolvedUrls.local[0]).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/i.test(m.text()))errors.push(m.text())})
  await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await page.goto(origin+'/light-fixture')
  const result=await page.evaluate(async()=>{
    const [T,{reflection}]=await Promise.all([import('/node_modules/three/build/three.module.js'),import('/src/illumination.js')])
    const renderer=new T.WebGLRenderer(),scene=new T.Scene(),target=new T.WebGLRenderTarget(1,1)
    const camera=new T.OrthographicCamera(-1,1,1,-1,.1,3)
    camera.position.z=1
    const uniforms={lampOrigin:{value:new T.Vector4(0,0,1,0)},lampSpread:{value:new T.Vector3(.66,10.6,0)},
      point:{value:new T.Vector2()},wet:{value:0},brake:{value:0},lift:{value:0}}
    // Use the corresponding production signature on either side of the fix
    // so the old shader fails on *light leakage*, not merely on compilation.
    const args=reflection.includes('float glow')?'point,.3,wet,brake,lift,1.56':'point,.3,wet,brake,lift'
    scene.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms,
      vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:reflection+`uniform vec2 point; uniform float wet,brake,lift;
        void main(){gl_FragColor=vec4(rearLight(${args}),1.);}`
    })))
    renderer.setRenderTarget(target)
    const cases=[[-1,-5,0,0,0],[1,-5,0,0,0],[-1,8,0,0,0],[1,8,0,0,0],
      [-.66,1,0,0,0],[.66,1,0,0,0],[.66,1,1,0,0],[.66,1,1,1,0],[.66,1,1,1,2],
      [0,-15,1,1,0],[12,12,1,1,0]]
    const rows=[]
    for(const [x,z,wet,brake,lift] of cases){
      uniforms.point.value.set(x,z);uniforms.wet.value=wet;uniforms.brake.value=brake;uniforms.lift.value=lift
      renderer.render(scene,camera)
      const a=new Uint8Array(4);renderer.readRenderTargetPixels(target,0,0,1,1,a)
      rows.push({x,z,wet,brake,lift,rgb:[...a.slice(0,3)]})
    }
    const error=renderer.getContext().getError();renderer.dispose();target.dispose();return {rows,error}
  })
  assert.deepEqual(errors,[]);assert.equal(result.error,0)
  const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
  for(const row of result.rows){
    const {x,z,wet,brake,lift,rgb}=row
    // The existing lamp intensity, brake, wet-road and air attenuation
    // are required to remain unchanged, not just to turn smaller/black.
    const bounce=x*x+z*z>196?0:
      Math.exp(-((Math.abs(x+.021)-.66)**2)*10.6)*Math.exp(-lift-Math.abs(z)*.51)*smooth(-.56,.17,z)
    const red=bounce*(.62+.38*wet+.4*.3+brake*.48)
    for(const [c,factor] of [1,.03,.095].entries())
      assert(Math.abs(rgb[c]-Math.min(255,255*red*factor))<=1.1,JSON.stringify(row))
  }
  assert.equal(result.rows[0].rgb.join(','),'0,0,0');assert.equal(result.rows[1].rgb.join(','),'0,0,0')
  assert(result.rows[7].rgb[0]>result.rows[6].rgb[0]&&result.rows[6].rgb[0]>result.rows[5].rgb[0])
  assert(result.rows[8].rgb[0]<result.rows[7].rgb[0])
  console.log(result.rows)
}finally{await browser?.close();await server.close();await rm(cache,{recursive:true,force:true})}
