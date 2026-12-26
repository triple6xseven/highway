// Real WebGL2 witness for facial/grid artifacts in the atmospheric headlights.
// A dense geometry reference uses the exact same production shader/depth, not
// a separately hand-painted light. No user images, drive inputs or test hooks.
import assert from 'node:assert/strict'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,dirname} from 'node:path'
import {createRequire} from 'node:module'
import {createServer} from 'vite'
import {chromium} from 'playwright'
const root=process.cwd(),req=createRequire(import.meta.url),cacheDir=await mkdtemp(join(tmpdir(),'headlight-fog-'))
const server=await createServer({root,cacheDir,configFile:false,logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null,
  fs:{allow:[root,dirname(dirname(req.resolve('vite/package.json')))]}}})
let browser
try{
  await server.listen();const url=server.resolvedUrls.local[0],origin=new URL(url).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const context=await browser.newContext({serviceWorkers:'block'}),p=await context.newPage(),errors=[]
  p.on('pageerror',e=>errors.push(String(e)))
  p.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/i.test(m.text()))errors.push(m.text())})
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await context.routeWebSocket('**/*',s=>s.close())
  await p.route(url+'headlight-fog',r=>r.fulfill({contentType:'text/html',body:'<!doctype html>'}))
  await p.goto(url+'headlight-fog')
  const rows=await p.evaluate(async()=>{
    const [T,{makePcAtmosphere}]=await Promise.all([
      import('/node_modules/three/build/three.module.js'),import('/src/pc-atmosphere.js')])
    const w=896,h=414,renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true,alpha:false})
    const gl=renderer.getContext(),results=[],roadMasks=new Map()
    renderer.setSize(w,h);renderer.setClearColor(0x171727)
    function dense(geom){
      const pos=geom.attributes.position,th=geom.attributes.thickness,stride=33*17
      const columns=128,rows=64,values=[],thickness=[],indices=[]
      for(let layer=0;layer<pos.count/stride;layer++){
        const offset=values.length/3,z=pos.getZ(layer*stride),t=th.getX(layer*stride)
        for(let y=0;y<=rows;y++)for(let x=0;x<=columns;x++){
          values.push(2*x/columns-1,2*y/rows-1,z);thickness.push(t)
        }
        for(let y=0;y<rows;y++)for(let x=0;x<columns;x++){
          const a=offset+y*(columns+1)+x
          indices.push(a,a+1,a+columns+1,a+1,a+columns+2,a+columns+1)
        }
      }
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(values,3));g.setAttribute('thickness',new T.Float32BufferAttribute(thickness,1));g.setIndex(indices)
      return g
    }
    function read(scene,camera){
      renderer.render(scene,camera)
      const b=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,b);return b
    }
    const contrast=(a,b)=>{const d=new Uint8Array(w*h);for(let i=0;i<d.length;i++)d[i]=Math.max(Math.abs(a[i*4]-b[i*4]),Math.abs(a[i*4+1]-b[i*4+1]),Math.abs(a[i*4+2]-b[i*4+2]));return d}
    for(const mobileSafe of [true,false])for(const [view,road] of [['chase',true],['bonnet',true],['bonnet',false]]){
      const carBody=view==='chase',scene=new T.Scene(),camera=new T.PerspectiveCamera(54,w/h,.23,915)
      camera.position.set(0,carBody?2.7:1,carBody?7:-1.6);camera.rotation.set(-.035,0,0)
      camera.setViewOffset(w,h,0,.101*h,w,h);camera.updateMatrixWorld(true)
      if(road){const m=new T.Mesh(new T.PlaneGeometry(24,125),new T.MeshBasicMaterial({color:0x28272d}));m.rotation.x=-Math.PI/2;m.position.z=-40;scene.add(m)}
      const car=new T.Object3D();scene.add(car)
      if(carBody){const m=new T.Mesh(new T.BoxGeometry(1.9,1.3,4.4),new T.MeshBasicMaterial({color:0x402236}));m.position.y=.69;car.add(m)}
      const opaque=read(scene,camera)
      const air=makePcAtmosphere({mobileSafe});air.update(scene,true,20,0,null,car,0,null,1,.4,1,true)
      const mesh=scene.children.find(m=>m.name==='PC atmospheric scattering'),geometry=mesh.geometry
      const inverse=mesh.material.uniforms.worldToCar.value.clone(),transform=mesh.material.uniforms.worldToCar.value
      // Move only light coordinates out of reach, preserving the original
      // density, fog colour, scene geometry and projection byte-for-byte.
      function beamPixels(){
        transform.copy(inverse);const on=read(scene,camera)
        const calls=renderer.info.render.calls,triangles=renderer.info.render.triangles
        transform.makeTranslation(0,0,10000);const off=read(scene,camera)
        transform.copy(inverse)
        return {delta:contrast(on,off),calls,triangles}
      }
      const {delta,calls,triangles}=beamPixels(),count=geometry.index.count
      mesh.geometry=dense(geometry);const ref=beamPixels().delta;mesh.geometry.dispose();mesh.geometry=geometry
      const depth=[];for(let i=0;i<geometry.attributes.position.count;i+=33*17)depth.push(geometry.attributes.position.getZ(i))
      const errors=[];let active=0,bodyPixels=0,bodyLeaks=0,outsidePixels=0,outsideLeaks=0,roadProtected=0
      const project=camera.projectionMatrix.elements,v=new T.Vector3(),bodyAt=(Math.floor(h*.3)*w+Math.floor(w*.5))*4
      const roadKey=`${mobileSafe}-${view}`
      if(road)roadMasks.set(roadKey,delta)
      for(let i=0;i<delta.length;i++){
        const d=delta[i],r=ref[i],x=i%w,y=Math.floor(i/w),pixel=i*4
        if(d>2||r>2)errors.push(Math.abs(d-r))
        if(d>2)active++
        if(carBody&&opaque[pixel]===opaque[bodyAt]&&opaque[pixel+1]===opaque[bodyAt+1]&&opaque[pixel+2]===opaque[bodyAt+2]){bodyPixels++;if(d)bodyLeaks++}
        if(!road&&d>=3&&roadMasks.get(roadKey)[i]===0)roadProtected++
        // Evaluate the known cone support at the continuous pixel centre,
        // independently of the vertex grid. Allow a small margin around
        // numeric boundaries; far-outside pixels must be exactly unchanged.
        const sx=(2*(x+.5)/w-1+project[8])/project[0],sy=(2*(y+.5)/h-1+project[9])/project[5]
        let supported=false
        for(const z of depth){
          v.set(sx*z,sy*z,-z).applyQuaternion(camera.quaternion).add(camera.position).applyMatrix4(inverse)
          const reach=-v.z-2
          if(reach<=-.02||reach>=43.02)continue
          const lane=Math.abs(Math.abs(v.x)-(.73+.026*reach))/(.49+.18*reach),height=(v.y-(.68-.012*reach))/(.37+.060*reach)
          if(1-lane*lane-height*height>-.03){supported=true;break}
        }
        if(!supported){outsidePixels++;if(d)outsideLeaks++}
      }
      errors.sort((a,b)=>a-b)
      results.push({mobileSafe,view,road,active,bodyPixels,bodyLeaks,outsidePixels,outsideLeaks,roadProtected,
        mean:errors.reduce((s,n)=>s+n,0)/errors.length,p95:errors[Math.floor(errors.length*.95)],max:errors.at(-1),
        calls,triangles,count,gl:gl.getError()})
      air.dispose();scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
    }
    renderer.dispose();return results
  })
  console.log(JSON.stringify(rows))
  assert.deepEqual(errors,[])
  for(const row of rows){
    const name=JSON.stringify(row)
    assert.equal(row.gl,0,name)
    assert.equal(row.count,(row.mobileSafe?3:6)*32*16*6,name+' volume geometry unchanged')
    assert.equal(row.calls,1+(row.road?1:0)+(row.view==='chase'?1:0),name+' no extra render pass')
    assert.equal(row.triangles,(row.mobileSafe?3072:6144)+(row.road?2:0)+(row.view==='chase'?12:0),name)
    assert.ok(row.active>1000,name+' removing all headlights is not a fix')
    assert.ok(row.outsidePixels>300000,name+' outside-cone proof must cover most of screen')
    assert.equal(row.outsideLeaks,0,name+' fog must not leak light beyond the actual cone')
    assert.ok(row.p95<=9&&row.mean<3.6&&row.max<=14,name+' match denser world-space reference without grid facets')
    if(row.view==='chase'){assert.ok(row.bodyPixels>10000,name);assert.equal(row.bodyLeaks,0,name+' opaque car stays clear')}
    if(!row.road)assert.ok(row.roadProtected>100,name+' opaque road really cuts off the volume')
  }
  console.log('Compact and Full atmospheric headlights retain depth and a bounded smooth cone, without visible grid leakage or new draws.')
}finally{await browser?.close();await server.close();await rm(cacheDir,{recursive:true,force:true})}
