// Isolate the moving game's production road draw, before/after on the same
// surface, camera, textures and uniforms. The marker is a separate draw: it
// counts overwritten shader paths, not driver instructions, power or iOS FPS.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {createServer} from 'vite'

const root=fileURLToPath(new URL('../',import.meta.url)),virtual=root+'src/__before_road_paint.js'
const baseline=process.argv[2]?readFileSync(process.argv[2],'utf8'):
  execFileSync('git',['show','72badd748:src/surface.js'],{cwd:root,encoding:'utf8'})
const server=await createServer({root,configFile:false,plugins:[{
  name:'previous-road',resolveId(id){if(id==='/src/__before_road_paint.js')return virtual},
  load(id){if(id===virtual)return baseline+'\nexport { roadShader as previous };'}
}],logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false}})
let browser
try{
  await server.listen()
  const url=server.resolvedUrls.local[0],origin=new URL(url).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-webgl','--enable-unsafe-swiftshader','--use-angle=swiftshader']})
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/i.test(m.text()))errors.push(m.text())})
  await page.route('**/*',r=>new URL(r.request().url()).origin!==origin?r.abort():
    r.request().url()===url+'paint-proof'?r.fulfill({contentType:'text/html',body:'<!doctype html>'}):r.continue())
  await page.goto(url+'paint-proof')
  const rows=await page.evaluate(async()=>{
    const [T,{surface},{previous},{tougeCourse},{Visibility},{instance:{exports:wasm}}]=await Promise.all([
      import('/node_modules/three/build/three.module.js'),import('/src/surface.js'),import('/src/__before_road_paint.js'),
      import('/src/touge-track.js'),import('/src/visibility.js'),WebAssembly.instantiateStreaming(fetch('/road.wasm'))])
    const w=596,h=276,r=new T.WebGLRenderer(),gl=r.getContext()
    const target=new T.WebGLRenderTarget(w,h),scene=new T.Scene(),road=surface(scene,wasm)
    const cam=new T.PerspectiveCamera(54,w/h,.23,520),mesh=scene.children[0],live=mesh.material,u=road.u
    const vis=new Visibility(u);u.storm={value:new T.Vector4()};u.resolution.value.set(w,h);u.aspect.value=w/h
    const make=fragmentShader=>new T.ShaderMaterial({vertexShader:live.vertexShader,fragmentShader,uniforms:u,side:live.side})
    const old=make(previous)
    const tagged=source=>{
      const anchors=['float lights=','col=vec3(.105,.077,.202)','float blue=exp(-abs(x+.7)'],
        out='gl_FragColor=sRGBTransferEOTF(vec4(mix(col,horizonColor,fog),1.));'
      if(![...anchors,out,'void main(){'].every(s=>source.includes(s)))throw Error('Missing road shader marker')
      let f=source.replace('void main(){','void main(){ float mask=0.;')
      for(let i=0;i<anchors.length;i++)f=f.replace(anchors[i],'mask+='+2**i+'.; '+anchors[i])
      return make(f.replace(out,'gl_FragColor=vec4((8.+mask)/255.,0.,0.,1.);'))
    }
    const before=tagged(old.fragmentShader),after=tagged(live.fragmentShader),
      a=new Uint8Array(w*h*4),b=new Uint8Array(a.length)
    function draw(mat,out){
      mesh.material=mat;r.setRenderTarget(target);r.render(scene,cam);r.readRenderTargetPixels(target,0,0,w,h,out)
      if(r.info.render.calls!==1||gl.getError())throw Error('Bad road draw')
    }
    const rows=[]
    for(const [name,index,k] of [
      ...[11,12,13,14].flatMap(index=>[0,1,2].map(k=>['standalone',index,k])),
      ['generic',0,1],['Foxfire',2,2],['highway',-1,0],['abyss-highway',-1,1],
      ['drift',-2,1],['arcade',-3,2]]){
      const course=index>=0?tougeCourse(k===2?-1:1,index):null
      const rear=k===2,wet=k===0?0:.92,high=k!==2
      road.update([960,1461,2160][k],111,!!course||index===-2,index===-3,rear,course)
      cam.position.set(.13,k===1?1.54:2.32,rear?-5:6);cam.lookAt(.12,.91,rear?9:-9)
      vis.update(0,high?'ultra':'eco',0);u.detail.value=+high;u.fullMirror.value=+high
      u.storm.value.set(wet,wet,wet*.27,.3);u.magic.value=u.submerged.value=name==='abyss-highway'?.84:0
      u.plaza.value=+(index===-3);u.flow.value=.57;u.nitro.value=.43;u.clock.value=13.7;u.dream.value=2.3
      draw(old,a);draw(live,b);let diff=0,painted=0
      for(let i=0;i<a.length;i+=4){
        if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2]||a[i+3]!==b[i+3])diff++
        if(a[i]||a[i+1]||a[i+2])painted++
      }
      draw(before,a);draw(after,b)
      let palette=0,rail=0,asphalt=0,unexpected=0
      for(let i=0;i<a.length;i+=4){
        if(!a[i]&&!b[i])continue
        const expected=index>=11?8:course?(a[i]&~1):a[i]
        if(a[i]<8||b[i]!==expected)unexpected++
        if((a[i]&1)&&!(b[i]&1))palette++
        if((a[i]&2)&&!(b[i]&2))rail++
        if((a[i]&4)&&!(b[i]&4))asphalt++
      }
      rows.push({name,index,k,painted,diff,palette,rail,asphalt,unexpected})
    }
    target.dispose();r.dispose();return rows
  })
  console.log(JSON.stringify(rows));assert.deepEqual(errors,[])
  for(const row of rows){
    assert.equal(row.diff,0,JSON.stringify(row));assert.equal(row.unexpected,0,JSON.stringify(row))
    assert.ok(row.painted>4000);if(row.index>=11)assert.ok(row.rail>10&&row.asphalt>1000&&row.palette===row.rail+row.asphalt)
  }
}finally{await browser?.close();await server.close()}
