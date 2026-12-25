// Run with node tests/contact-light-webgl.mjs. Render the production contact
// passes against dark road and coloured light to catch light added by a shadow.
import assert from 'node:assert/strict'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,dirname} from 'node:path'
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import {createServer} from 'vite'
import {chromium} from 'playwright'

const root=fileURLToPath(new URL('../',import.meta.url)),req=createRequire(import.meta.url)
const cache=await mkdtemp(join(tmpdir(),'afterglow-contact-'))
const server=await createServer({root,configFile:false,base:'/',cacheDir:cache,logLevel:'error',
  optimizeDeps:{include:['three']},server:{host:'127.0.0.1',port:0,hmr:false,watch:null,
    fs:{allow:[root,dirname(dirname(req.resolve('vite/package.json')))]}},
  plugins:[{name:'contact-test-page',configureServer(s){s.middlewares.use((request,response,next)=>{
    if(request.url!=='/contact-fixture')return next()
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
  await page.goto(origin+'/contact-fixture')
  const result=await page.evaluate(async()=>{
    const [T,{contact,airborneContact}]=await Promise.all([import('/node_modules/three/build/three.module.js'),import('/src/car-contact.js')])
    const size=64,renderer=new T.WebGLRenderer(),scene=new T.Scene(),target=new T.WebGLRenderTarget(size,size)
    const camera=new T.OrthographicCamera(-4,4,4,-4,.1,19)
    camera.position.set(0,8,0);camera.up.set(0,0,-1);camera.lookAt(0,0,0)
    const plane=new T.Mesh(new T.PlaneGeometry(10,10).rotateX(-Math.PI/2),new T.ShaderMaterial({
      uniforms:{ink:{value:new T.Vector3()}},vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'uniform vec3 ink; void main(){gl_FragColor=vec4(ink,1.);}'
    }))
    scene.add(plane);renderer.setRenderTarget(target)
    const read=()=>{renderer.render(scene,camera);const out=new Uint8Array(size*size*4)
      renderer.readRenderTargetPixels(target,0,0,size,size,out);return out}
    const colors=[[0,0,0],[.45,.45,.45],[.85,.30,.13],[.10,.62,.9]],rows=[]
    for(const [name,mesh] of [['hero',contact(0,{value:1})],['mobile',contact()],['traffic',contact(1)],['airborne',airborneContact()]]){
      if(mesh.isInstancedMesh){mesh.position.y=.018;mesh.setMatrixAt(0,new T.Matrix4())}
      scene.add(mesh);let darkMax=0,neutralSpread=0,transmission=[],maxError=0,center=[],outside=0
      for(const [ci,color] of colors.entries()){
        plane.material.uniforms.ink.value.fromArray(color);mesh.visible=false;const off=read();mesh.visible=true;const on=read()
        const mid=4*((size/2)*size+size/2);center.push(on[mid])
        for(let i=0;i<on.length;i+=4){
          for(let j=0;j<3;j++){
            if(!ci)darkMax=Math.max(darkMax,on[i+j]);else if(ci===1&&j===0){
              transmission[i/4]=on[i]/off[i];neutralSpread=Math.max(neutralSpread,Math.abs(on[i]-on[i+1]),Math.abs(on[i]-on[i+2]))
            }else if(ci>1)maxError=Math.max(maxError,Math.abs(off[i+j]*transmission[i/4]-on[i+j]))
            if(i%256<4||i%256>=252||i<256||i>=on.length-256)outside=Math.max(outside,Math.abs(off[i+j]-on[i+j]))
          }
        }
      }
      rows.push({name,darkMax,neutralSpread,maxError,outside,neutralCentre:center[1]});scene.remove(mesh)
    }
    const error=renderer.getContext().getError();renderer.dispose();target.dispose();return {error,rows}
  })
  assert.deepEqual(errors,[]);assert.equal(result.error,0)
  for(const row of result.rows){
    assert.equal(row.darkMax,0,`${row.name}: shadow emits light over black road`)
    assert.equal(row.neutralSpread,0,`${row.name}: neutral road changes hue`)
    assert(row.maxError<=2,`${row.name}: coloured light does not track occlusion`)
    assert(row.neutralCentre>0&&row.neutralCentre<60,`${row.name}: actual soft contact shadow missing`)
    assert.equal(row.outside,0,`${row.name}: changed colour outside footprint`)
  }
  console.log(result.rows)
}finally{await browser?.close();await server.close();await rm(cache,{recursive:true,force:true})}
