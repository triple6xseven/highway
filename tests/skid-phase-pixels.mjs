// Fixed camera / fixed geometry comparison. A second odometer starts an
// integer number of grooves behind but drives exactly the same world pose.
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
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/i.test(m.text()))errors.push(m.text())})
  await page.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():
    r.request().url()===url+'tread-fixture'?r.fulfill({contentType:'text/html',body:'<!doctype html>'}):r.continue())
  await page.goto(url+'tread-fixture')
  const result=await page.evaluate(async()=>{
    const [T,{makeSkid}]=await Promise.all([import('/node_modules/three/build/three.module.js'),import('/src/skid.js')])
    const w=960,h=444,r=new T.WebGLRenderer(),gl=r.getContext()
    const target=new T.WebGLRenderTarget(w,h,{samples:Math.min(2,r.capabilities.maxSamples)})
    r.setClearColor(0x858694,1)
    const cam=new T.PerspectiveCamera(54,w/h,.1,80)
    const pitch=2*Math.PI/62
    const cases=[]
    for(const [name,marker,city] of [['road / old seam',512,false],['city / old seam',1024,true],['road / new origin',4096*pitch,false]]){
      const offset=pitch*Math.floor((marker-140)/pitch)
      function fixture(start){
        const scene=new T.Scene(),wrap=x=>x-2160*Math.round(x/2160)
        const step=makeSkid(scene,(d,x,out)=>out.set(x,0,-d),city?{wrap,angle:a=>Math.atan2(Math.sin(a),Math.cos(a))}:null)
        const p={s:start,x:0,z:0,altitude:0,airY:0,yaw:0,slip:.5,v:160/3.6,impact:0,grade:0,bank:0}
        return {scene,step,p,mesh:scene.children[0]}
      }
      const start=marker-40.2,subject=fixture(start),oracle=fixture(start-offset)
      const pixel=()=>new Uint8Array(w*h*4)
      const A=pixel(),B=pixel(),C=pixel()
      function capture(f,into){
        r.setRenderTarget(target);r.render(f.scene,cam);r.setRenderTarget(null)
        const calls=r.info.render.calls
        r.readRenderTargetPixels(target,0,0,w,h,into)
        if(calls!==1)throw Error('Missing or extra tread draw')
      }
      let frames=0,lit=0,oldErrors=0,newErrors=0,maxDelta=0
      for(let i=1;i<=66;i++){
        const d=i*subject.p.v/60
        for(const [f,bias] of [[subject,0],[oracle,offset]]){
          const p=f.p
          p.s=start+d-bias;p.z=-d;p.x=.37*Math.sin(d*.15)
          f.step(p,1/60,0,true,false,false)
          f.scene.children[1].visible=f.scene.children[2].visible=false
        }
        if(i<52||i%2)continue
        const base=city?subject.p.z:0
        cam.position.set(city?-1.65:1.75,3.55,base+8.8)
        cam.lookAt(0,.27,base-4.9)
        capture(subject,A);capture(oracle,B)
        const attr=subject.mesh.geometry.attributes.trace,save=attr.array.slice()
        const pos=subject.mesh.geometry.attributes.position
        const n=(subject.mesh.geometry.drawRange.count/12+1)*4
        for(let j=0;j<n;j++){
          const dist=city?start+1.38-pos.getZ(j):subject.p.s+1.38-pos.getZ(j)
          attr.setY(j,dist%512)
        }
        attr.needsUpdate=true
        capture(subject,C)
        attr.array.set(save);attr.needsUpdate=true
        for(let j=0;j<A.length;j+=4){
          let old=0,cur=0
          for(let k=0;k<3;k++){
            old=Math.max(old,Math.abs(C[j+k]-B[j+k]))
            cur=Math.max(cur,Math.abs(A[j+k]-B[j+k]))
          }
          if(A[j]!==A[0]||A[j+1]!==A[1]||A[j+2]!==A[2])lit++
          if(old>1)oldErrors++
          if(cur>1)newErrors++
          maxDelta=Math.max(maxDelta,cur)
        }
        frames++
      }
      cases.push({name,frames,lit,oldErrors,newErrors,maxDelta})
    }
    const error=gl.getError();target.dispose();r.dispose()
    return {cases,error}
  })
  console.log(JSON.stringify(result))
  assert.deepEqual(errors,[]);assert.equal(result.error,0)
  for(const row of result.cases){
    assert(row.lit>1000&&row.frames>=7)
    if(row.name.includes('old seam'))assert(row.oldErrors>100)
    assert.equal(row.newErrors,0)
  }
}finally{await browser?.close();await server.close()}
