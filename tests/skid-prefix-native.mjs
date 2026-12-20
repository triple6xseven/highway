// Run from a full checkout: node tests/skid-prefix-native.mjs
// Replays identical production effects through real WebGL, not phone FPS.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdir,mkdtemp,rm,writeFile} from 'node:fs/promises'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {createServer} from 'vite'

const root=fileURLToPath(new URL('../',import.meta.url))
const baseline=execFileSync('git',['show','b843700f5f:src/skid.js'],{cwd:root,encoding:'utf8'})
const local=path.join(root,'.local')
await mkdir(local,{recursive:true})
const tmp=await mkdtemp(path.join(local,'skid-native-'))
let server,browser
try{
  await writeFile(path.join(tmp,'index.html'),'<!doctype html><meta charset="utf-8"><script type="module" src="./probe.js"></script>')
  await writeFile(path.join(tmp,'baseline.js'),baseline)
  await writeFile(path.join(tmp,'probe.js'),`
    import * as T from 'three'
    import {makeSkid as before} from './baseline.js'
    import {makeSkid as after} from '/src/skid.js'
    const size=[320,176],wrap=n=>n-2160*Math.floor((n+1080)/2160)
    const fixtures=[['downhill',null],['city',{wrap,angle:n=>Math.atan2(Math.sin(n),Math.cos(n))}]]
    function setup(factory,space){
      const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,size[0]/size[1],.2,110)
      const rdr=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true})
      rdr.setSize(...size);rdr.setClearColor(0x697381,1)
      const gl=rdr.getContext(),raw=gl.bufferSubData.bind(gl)
      const calls={bytes:0,updates:0}
      gl.bufferSubData=function(target,off,data,first=0,count){
        if(target===gl.ARRAY_BUFFER&&ArrayBuffer.isView(data)){
          calls.bytes+=(count??data.length-first)*data.BYTES_PER_ELEMENT
          calls.updates++
        }
        return raw(...arguments)
      }
      const effects=factory(scene,(d,x,out)=>out.set(x,0,-d),space)
      const p={s:120,x:0,z:0,altitude:0,airY:0,yaw:.34,slip:.51,v:19,impact:0,grade:0,bank:0}
      return {scene,camera,rdr,gl,effects,p,calls}
    }
    function step(q,i,space){
      const {p,camera,scene,rdr,effects}=q
      p.v=i%72<36?19:24;p.s+=p.v/60
      p.x=.52*Math.sin(i*.055);p.z=wrap(-p.s+120)
      p.yaw=.36+.14*Math.sin(i*.13);p.slip=i%86<69?.54:0
      p.airY=i>=110&&i<118?.18:0
      p.impact=i%23===9?.83:i%23===10?.55:0
      p.scrape=i%11===2?.77:0
      p.adrenaline=i%75>30
      const enabled=i<150||i>=163,eco=i%84>=43,reduced=i>=126&&i<142
      effects(p,1/60,i%125<55?.35:0,enabled,eco,reduced,p)
      const z=space?p.z:0
      camera.position.set(1.7,3.55,z+8.8)
      camera.lookAt(0,.27,z-4.9)
      if(i%29===13)return null // updates can accumulate before an actual submit
      rdr.render(scene,camera)
      return [rdr.info.render.calls,rdr.info.render.triangles]
    }
    function pix(q,to){
      q.gl.readPixels(0,0,...size,q.gl.RGBA,q.gl.UNSIGNED_BYTE,to)
    }
    window.runSkidProof=()=>fixtures.map(([label,space])=>{
      const a=setup(before,space),b=setup(after,space)
      const A=new Uint8Array(size[0]*size[1]*4),B=new Uint8Array(A.length)
      let visible=0,frames=0,snapshots=0,changedPixels=0
      for(let i=0;i<226;i++){
        const aa=step(a,i,space),bb=step(b,i,space)
        if(String(aa)!==String(bb))throw Error(label+' draw mismatch @ '+i)
        if(!aa)continue
        frames++;if(aa[0]>0)visible++
        if(i%7!==0)continue
        pix(a,A);pix(b,B);snapshots++
        for(let j=0;j<A.length;j+=4){
          if(A[j]!==B[j]||A[j+1]!==B[j+1]||A[j+2]!==B[j+2]||A[j+3]!==B[j+3])
            throw Error(label+' RGBA mismatch @ '+i+', byte '+j)
          if(A[j]!==A[0]||A[j+1]!==A[1]||A[j+2]!==A[2])changedPixels++
        }
      }
      const errors=[a.gl.getError(),b.gl.getError()]
      a.rdr.dispose();b.rdr.dispose()
      return {label,frames,visible,snapshots,changedPixels,errors,before:a.calls,after:b.calls}
    })
  `)
  server=await createServer({root,base:'/',logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null,
    fs:{allow:[root,path.dirname(fileURLToPath(import.meta.resolve('vite/package.json'))),path.resolve(root,'node_modules')]}}})
  await server.listen()
  const url=server.resolvedUrls.local[0]+'/'+path.relative(root,tmp)+'/index.html'
  browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const page=await browser.newPage()
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',message=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(message.text()))errors.push(message.text())})
  await page.goto(url)
  await page.waitForFunction(()=>window.runSkidProof)
  const rows=await page.evaluate(()=>window.runSkidProof())
  for(const row of rows){
    assert(row.visible>100&&row.changedPixels>3000,JSON.stringify(row))
    assert.deepEqual(row.errors,[0,0])
    assert.equal(row.before.updates,row.after.updates)
    assert(row.after.bytes<row.before.bytes*.92,JSON.stringify(row))
    console.log(JSON.stringify(row))
  }
  assert.deepEqual(errors,[])
}finally{
  await browser?.close()
  await server?.close()
  await rm(tmp,{recursive:true,force:true})
}
