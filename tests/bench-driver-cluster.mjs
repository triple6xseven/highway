import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createServer} from 'vite'
import {chromium} from 'playwright'

// Compare the previous public module with this tree using the same actual
// renderer, atlas font, WebGL drawing buffer and fixture inputs. This counts
// cluster attribute traffic only, not hardware GPU time or device FPS.
const root=fileURLToPath(new URL('../',import.meta.url)),base=process.argv[2]
if(!base)throw new Error('Provide baseline checkout path')
const original=readFileSync(resolve(base,'src/driver-cluster.js'),'utf8')
const server=await createServer({root,logLevel:'error',server:{host:'127.0.0.1',port:0,watch:null,hmr:false},
  plugins:[{name:'driver-cluster-baseline',resolveId(id){
    if(id==='/baseline-cluster.js')return '\0baseline-cluster.js'
  },load(id){if(id==='\0baseline-cluster.js')return original}}]})
let browser
try{
  await server.listen()
  const [url]=server.resolvedUrls.local
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
  const page=await browser.newPage({viewport:{width:896,height:414}})
  await page.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():r.request().url()===url+'fixture'?
    r.fulfill({contentType:'text/html',body:'<!doctype html><meta charset=utf-8>'}):r.continue())
  await page.goto(url+'fixture')
  const result=await page.evaluate(async()=>{
    const [T,{driverCluster:old},{driverCluster:current}]=await Promise.all([
      import('/node_modules/three/build/three.module.js'),import('/baseline-cluster.js'),import('/src/driver-cluster.js')])
    const r=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true})
    r.setSize(896,414,false)
    const gl=r.getContext(),attrs=new Map(),stats=[{calls:0,bytes:0},{calls:0,bytes:0}]
    const original=gl.bufferSubData.bind(gl)
    gl.bufferSubData=function(target,off,data,first,count){
      if(attrs.has(data)){
        const side=stats[attrs.get(data)]
        side.calls++
        side.bytes+=(count??data.length)*data.BYTES_PER_ELEMENT
      }
      return original(...arguments)
    }
    const a=old(),b=current(),cam=new T.PerspectiveCamera(57,896/414,.025,4.6)
    const pair=[a,b].map((c,i)=>{
      const s=new T.Scene()
      s.background=new T.Color(0x18152c)
      s.add(c.mesh)
      for(const field of Object.values(c.mesh.geometry.attributes))attrs.set(field.array,i)
      return s
    })
    const pixels=()=>{const p=new Uint8Array(896*414*4);gl.readPixels(0,0,896,414,gl.RGBA,gl.UNSIGNED_BYTE,p);return p}
    const equal=(x,y)=>x.length===y.length&&x.every((v,i)=>y[i]===v)
    let checks=0,clusterPixels=0
    const render=[0,0],sample=new Uint8Array(4)
    for(let i=0;i<540;i++){
      const n=i%180,p={v:(n<100?n*2.15:(180-n)*2.68)/3.6,rpm:900+(i*77)%7700,
        gear:Math.floor(n/28)%6+1,tank:Math.max(0,1-i/365),reverse:i>391&&i<417},limit=i<270?8500:9000
      a.update(p,limit);b.update(p,limit)
      for(const name of ['position','uv','color']){
        if(!equal(a.mesh.geometry.attributes[name].array,b.mesh.geometry.attributes[name].array))
          throw Error(name+' mismatch at '+i)
      }
      if(i%36===18||i%36===19)continue // hide twice, merge unconsumed updates
      const compare=i%29===0||i===539
      let left
      for(let j=0;j<2;j++){
        r.render(pair[j],cam);render[j]++
        if(compare){
          const image=pixels()
          if(!j){left=image;if(i===0){gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,sample);for(let n=0;n<image.length;n+=4)if(image[n]!==sample[0]||image[n+1]!==sample[1]||image[n+2]!==sample[2])clusterPixels++}}
          else{if(!equal(left,image))throw Error('Pixel mismatch at '+i);checks++}
        }
      }
    }
    return {draws:render,inputSteps:540,viewport:[896,414],checks,clusterPixels,pixelsCompared:checks*896*414,stats,error:gl.getError()}
  })
  console.log(JSON.stringify(result))
  assert.equal(result.error,0)
  assert.ok(result.clusterPixels>1000&&result.checks>=12)
  assert.ok(result.stats[1].bytes<result.stats[0].bytes/3)
  assert.ok(result.stats[1].calls<=result.stats[0].calls)
}finally{await browser?.close();await server.close()}
