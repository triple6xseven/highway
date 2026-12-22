// A/B the same animated Highway horizon with its original complete sea draw.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {createServer} from 'vite'
const root=fileURLToPath(new URL('../',import.meta.url)),modules=fileURLToPath(new URL('../',import.meta.resolve('vite/package.json')))
const server=await createServer({root,cacheDir:root+'.local/sea-window-vite',logLevel:'error',
  server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[root,modules]}}})
let browser
try{
  await server.listen()
  const [url]=server.resolvedUrls.local
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const p=await browser.newPage(),errors=[]
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(/Shader Error|INVALID_(OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/i.test(m.text()))errors.push(m.text())})
  await p.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():r.request().url()===url+'waves'?r.fulfill({contentType:'text/html',body:'<!doctype html>'}):r.continue())
  await p.goto(url+'waves')
  const rows=await p.evaluate(async()=>{
    const [T,{makeHorizon}]=await Promise.all([import('/node_modules/three/build/three.module.js'),import('/src/horizon.js')])
    const r=new T.WebGLRenderer(),w=448,h=207,t=new T.WebGLRenderTarget(w,h),gl=r.getContext()
    const cam=new T.PerspectiveCamera(54,w/h,.1,520),scene=new T.Scene(),u={}
    for(const [k,v] of Object.entries({wide:0,detail:1,horizon:.51,sun:.46,scale:2.1,aspect:w/h,clock:13.9,distanceM:945,
      run:982,flow:.6,dusk:.2,submerged:0,magic:0,dream:0,direction:1,resolution:new T.Vector2(w,h),horizonColor:new T.Color(.55,.21,.56)}))u[k]={value:v}
    const data=new Uint8Array(64*64*4);let seed=51357
    for(let i=0;i<data.length;i++)data[i]=(seed=Math.imul(seed,1664525)+1013904223)>>>24
    const noise=new T.DataTexture(data,64,64);noise.wrapS=noise.wrapT=T.RepeatWrapping
    noise.minFilter=noise.magFilter=T.LinearFilter;noise.needsUpdate=true;u.rough={value:noise}
    const update=makeHorizon(scene,u),sea=scene.children.find(o=>o.material.vertexShader.includes('p.z-=204.')),g=sea.geometry
    const pix=[0,1,2].map(()=>new Uint8Array(w*h*4)),stats=[]
    for(const [name,yaw,pitch,roll,fov,wide,reverse,deep,magic,shift] of [
      ['chase',0,-.07,0,55,0,1,0,0,0],['arcade',0,-.08,.03,53,1,1,0,0,59],
      ['lookback',Math.PI,-.10,.06,57,0,-1,.71,0,-63],['driver',-.13,-.035,-.11,69,0,1,1,1,73],
      ['camera roll',2.92,-.38,.22,67,1,-1,1,0,-41],['garage orbit',1.45,-.3,0,40,0,1,0,0,-18],
      ['parked front',Math.PI-.07,-.19,0,52,1,1,0,0,36],['crest',.32,.48,.11,58,1,1,.28,.46,22]]){
      cam.position.set(1.33,2.4,6);cam.rotation.set(pitch,yaw,roll,'YXZ');cam.fov=fov;cam.setViewOffset(w,h,shift,-20,w,h)
      u.direction.value=reverse;u.wide.value=wide;u.submerged.value=deep;u.magic.value=magic;u.clock.value+=8.2
      update(cam,820)
      const {start,count}=g.drawRange
      const triangles=[],calls=[]
      for(let i=0;i<3;i++){
        g.setDrawRange(i===1?start:0,i===1?count:g.index.count)
        r.setRenderTarget(t);r.render(scene,cam);r.readRenderTargetPixels(t,0,0,w,h,pix[i])
        triangles.push(r.info.render.triangles);calls.push(r.info.render.calls)
      }
      let changed=0,repeat=0,lit=0
      for(let j=0;j<pix[0].length;j+=4){
        if(pix[0][j]||pix[0][j+1]||pix[0][j+2])lit++
        for(let i=0;i<4;i++){if(pix[0][j+i]!==pix[1][j+i]){changed++;break}}
        for(let i=0;i<4;i++){if(pix[0][j+i]!==pix[2][j+i]){repeat++;break}}
      }
      stats.push({name,lit,changed,repeat,calls,triangles,skipped:(g.index.count-count)/3,glError:gl.getError()})
    }
    t.dispose();r.dispose();return stats
  })
  console.log(JSON.stringify(rows));assert.deepEqual(errors,[])
  let saved=0
  for(const s of rows){assert.equal(s.changed,0,s.name);assert.equal(s.repeat,0);assert.equal(s.glError,0)
    assert(s.lit>20000);assert.equal(s.triangles[0]-s.triangles[1],s.skipped);assert(s.calls[0]-s.calls[1]<=1);saved+=s.skipped}
  assert(saved>26000)
}finally{await browser?.close();await server.close()}
