import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'

// Use upstream Three's unmodified blend/search as an independent reference;
// compare all four channels, including half-texel ties and clamped margins.
const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null}})
let browser
try{
  await server.listen();const url=server.resolvedUrls.local[0]
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(/Shader Error|INVALID_(OPERATION|VALUE|ENUM)|FRAMEBUFFER_INCOMPLETE/i.test(m.text()))errors.push(m.text())})
  await page.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():r.request().url()===url+'edge'?
    r.fulfill({contentType:'text/html',body:'<!doctype html><script type=importmap>{"imports":{"three":"/node_modules/three/build/three.module.js"}}</script>'}):r.continue())
  await page.goto(url+'edge')
  const rows=await page.evaluate(async()=>{
    const [T,{FXAAShader},{lensFxaaGLSL}]=await Promise.all([import('/node_modules/three/build/three.module.js'),import('/node_modules/three/examples/jsm/shaders/FXAAShader.js'),import('/src/lens-fxaa.js')])
    const r=new T.WebGLRenderer(),gl=r.getContext(),mesh=new T.Mesh(new T.PlaneGeometry(2,2)),camera=new T.OrthographicCamera(-1,1,1,-1,.1,2)
    camera.position.z=1
    let seed=42772
    const noise=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>24)
    const rows=[]
    for(const [w,h] of [[255,127],[256,128],[193,191]]){
      const bytes=new Uint8Array(w*h*4)
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const i=4*(y*w+x)
        if(y<h/3){
          const c=x%33<y%32?202:39
          bytes.set([c,c,c,noise()],i)
        }else if(y<2*h/3){
          const c=(x*3+y*5)%41<18?200:19
          bytes.set([c,240-c,(x+y)%128,noise()],i)
        }else bytes.set([noise(),noise(),noise(),noise()],i)
      }
      const texture=new T.DataTexture(bytes,w,h)
      texture.minFilter=texture.magFilter=T.LinearFilter;texture.needsUpdate=true
      const target=new T.WebGLRenderTarget(w,h,{depthBuffer:false})
      const u={tDiffuse:{value:texture},resolution:{value:new T.Vector2(1/w,1/h)},delta:{value:new T.Vector2()}}
      const mat=fragmentShader=>new T.ShaderMaterial({uniforms:u,vertexShader:FXAAShader.vertexShader,fragmentShader})
      const main='uniform vec2 delta;void main(){gl_FragColor=ApplyFXAA(tDiffuse,resolution,vUv+delta*resolution);}'
      // Reference also reads LOD zero: the only mip in the lens, even on a
      // device where implicit LOD within divergent loop lanes is undefined.
      const pinned=FXAAShader.fragmentShader.replace('return texture( tex2D, uv );','return textureLod( tex2D, uv, 0.0 );')
      const a=mat(pinned.replace(/void main\(\s*\)\s*\{[^}]*\}\s*$/,main)),b=mat(lensFxaaGLSL+'\n'+main)
      const draw=m=>{mesh.material=m;r.setRenderTarget(target);r.render(mesh,camera);const out=new Uint8Array(bytes.length);r.readRenderTargetPixels(target,0,0,w,h,out);return out}
      for(const [dx,dy] of [[0,0],[.5,.5],[-.37,.19],[1.2,-.85]]){
        u.delta.value.set(dx,dy)
        const old=draw(a),next=draw(b)
        let different=0
        for(let i=0;i<bytes.length;i+=4)different+=old[i]!==next[i]||old[i+1]!==next[i+1]||old[i+2]!==next[i+2]||old[i+3]!==next[i+3]
        rows.push({w,h,dx,dy,different,error:gl.getError()})
      }
      a.dispose();b.dispose();texture.dispose();target.dispose()
    }
    mesh.geometry.dispose();r.dispose();return rows
  })
  console.log(JSON.stringify(rows));assert.deepEqual(errors,[]);assert.equal(rows.length,12)
  for(const a of rows){assert.equal(a.error,0);assert.equal(a.different,0,JSON.stringify(a))}
}finally{await browser?.close();await server.close()}
