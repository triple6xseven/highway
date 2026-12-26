// Exercise the real terrain bins, retained attributes and WebGL 2 instancing
// across a context reset. A high-contrast probe makes missing/shifted rows
// observable; full production color is covered by city-native-integrated-parity.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {realpath} from 'node:fs/promises'
import {chromium} from 'playwright'
import {createServer} from 'vite'
const root=fileURLToPath(new URL('../',import.meta.url))
const server=await createServer({root,configFile:false,logLevel:'error',appType:'custom',
  server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[root,await realpath(root+'/node_modules')]}}})
server.middlewares.use('/fixture',(_,res)=>{res.setHeader('content-type','text/html');res.end('<canvas></canvas>')})
let browser
try{
  await server.listen()
  const origin=new URL(server.resolvedUrls.local[0]).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const ctx=await browser.newContext({serviceWorkers:'block'})
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin&&r.request().resourceType()!=='media'?r.continue():r.abort())
  await ctx.routeWebSocket('**/*',s=>s.close())
  const page=await ctx.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/i.test(m.text()))errors.push(m.text())})
  await page.goto(origin+'/fixture')
  const result=await page.evaluate(async()=>{
    const T=await import('/node_modules/three/build/three.module.js'),{surfaceTiles}=await import('/src/city/surface-tiles.js')
    const canvas=document.querySelector('canvas'),renderer=new T.WebGLRenderer({canvas,antialias:false})
    renderer.setSize(236,156,false)
    const gl=renderer.getContext(),lose=gl.getExtension('WEBGL_lose_context')
    if(!lose)throw Error('Missing context loss extension')
    const scene=new T.Scene(),camera=new T.OrthographicCamera(-120,120,80,-80,.1,250)
    const material=new T.ShaderMaterial({vertexShader:`attribute vec2 tileOrigin;varying vec2 tile;
      void main(){tile=tileOrigin;vec4 p=vec4(position,1.);p.xz+=tileOrigin;gl_Position=projectionMatrix*modelViewMatrix*p;}`,
      fragmentShader:`varying vec2 tile;void main(){gl_FragColor=vec4(.17+fract(tile.x*.006),.17+fract(tile.y*.004),.31,1.);}`})
    const update=surfaceTiles(scene,material,{reach:{value:378},resolution:{value:{y:156}}},material)
    const f=new T.Frustum(),vp=new T.Matrix4(),p={x:1055,z:-1061}
    const draw=()=>{
      camera.position.set(p.x,95,p.z+32);camera.lookAt(p.x,0,p.z);camera.updateMatrixWorld()
      f.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
      update(p,f,camera.position);renderer.render(scene,camera)
      const image=new Uint8Array(236*156*4)
      gl.readPixels(0,0,236,156,gl.RGBA,gl.UNSIGNED_BYTE,image)
      if(gl.getError()!==0)throw Error('GL error reading terrain')
      return image
    }
    const once=event=>new Promise((resolve,reject)=>{
      const limit=setTimeout(()=>reject(Error('Timed out waiting for '+event)),10000)
      canvas.addEventListener(event,()=>{clearTimeout(limit);resolve()},{once:true})
    })
    const bytes=scene.children.reduce((sum,m)=>sum+m.geometry.attributes.tileOrigin.array.byteLength,0)
    try{
      canvas.addEventListener('webglcontextlost',()=>{if(gl.isContextLost())update.releaseGPU()},{once:true})
      const first=draw(),triangleCount=renderer.info.render.triangles
      const lost=once('webglcontextlost');lose.loseContext();await lost
      await new Promise(r=>setTimeout(r,200))
      const restored=once('webglcontextrestored');lose.restoreContext();await restored
      const second=draw(),restoredTriangles=renderer.info.render.triangles
      let changed=0,painted=0
      for(let i=0;i<first.length;i+=4){
        if(first[i]!==second[i]||first[i+1]!==second[i+1]||first[i+2]!==second[i+2]||first[i+3]!==second[i+3])changed++
        if(first[i+2]>0)painted++
      }
      return {pixels:first.length/4,painted,changed,triangleCount,restoredTriangles,bytes}
    }finally{for(const m of scene.children)m.geometry.dispose();material.dispose();renderer.dispose()}
  })
  console.log(result)
  assert.deepEqual(errors,[])
  assert(result.painted>1000&&result.triangleCount>0)
  assert.equal(result.changed,0);assert.equal(result.restoredTriangles,result.triangleCount)
}finally{await browser?.close();await server.close()}
