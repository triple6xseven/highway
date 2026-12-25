// Actual WebGL ghost bodies and actual archived HWG1 trajectories, no
// live game/leaderboard endpoints. The only A/B switch hides the optical
// smoke mesh; paint, position, camera, and every other pixel stay fixed.
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {chromium} from 'playwright'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('../',import.meta.url))
const deps=fileURLToPath(new URL('../',import.meta.resolve('vite/package.json')))
const cache=await mkdtemp(join(tmpdir(),'ghost-drift-vite-'))
const server=await createServer({root,cacheDir:cache,logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[root,deps]}}})
let browser
try{
  await server.listen()
  const origin='http://127.0.0.1:'+server.httpServer.address().port
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,headless:true,
    args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.route('**/*',r=>!r.request().url().startsWith(origin+'/')?r.abort():r.request().url()===origin+'/fixture'?
    r.fulfill({contentType:'text/html',body:'<div id=hud></div>'}):r.continue())
  await page.goto(origin+'/fixture')
  const result=await page.evaluate(async()=>{
    const [{Scene,PerspectiveCamera,WebGLRenderer,WebGLRenderTarget,Vector3},
      {leaderCar},{PassGhosts,unpackLines},{recordedMotion},{ghostDriftStrength}]=await Promise.all([
      import('/node_modules/three/build/three.module.js'),import('/src/leader-car.js'),import('/src/pass-ghosts.js'),
      import('/src/recorded-motion.js'),import('/src/ghost-drift-smoke.js')])
    const width=640,height=360,r=new WebGLRenderer({antialias:false}),gl=r.getContext()
    r.setClearColor(0x20172e,1)
    const target=new WebGLRenderTarget(width,height),bytes=()=>new Uint8Array(width*height*4)
    const smoke=scene=>scene.children.find(x=>x.name==='recorded tyre smoke')
    const data={}
    for(const city of [true,false])data[city]=await (await fetch(city?'/paces.hwg':'/solo-paces.hwg')).arrayBuffer()
    function make(city,metric='drift'){
      const tapes=unpackLines(data[city],0,1,city),tape=tapes[metric],motion=recordedMotion(tape)
      const pack=new PassGhosts(),scene=new Scene(),camera=new PerspectiveCamera(50,width/height,.1,220)
      pack[metric]=tape
      const p={s:0,x:0,z:0},g={city,player:p},run={active:true,index:0,direction:1,lap:0,elapsed:0,previous:0}
      let best=0,time=0
      for(let ms=0;ms<tape.duration;ms+=50){
        motion.pose(ms,run.probe??={rack:{}});if(!city)run.probe.airY=run.probe.height
        motion.sample(ms,run.probe)
        const v=ghostDriftStrength(run.probe)
        if(v>best){best=v;time=ms}
      }
      const q={},base={}
      function at(d,x,out){
        // Exactly the same authored physical course as the moving ghost;
        // use its world coordinates re-centred at the current viewer.
        const c=motion.course
        c.point(c.station(p.s),0,base);c.point(c.station(p.s+d),c.direction*x,q)
        return out.set(q.x-base.x,q.y-base.y,q.z-base.z)
      }
      const tmp=new Vector3(),ghost=leaderCar({},camera,undefined,city?undefined:at)
      function draw(ms,eco=false){
        const recorded=motion.pose(ms,run.probe)
        run.previous=recorded.a-5;run.elapsed=ms
        const heading=recorded.azimuth
        p.s=recorded.a-5
        if(city){
          p.x=recorded.x-5*Math.sin(heading);p.z=recorded.z+5*Math.cos(heading)
          camera.position.set(recorded.x-8*Math.sin(heading)+3*Math.cos(heading),recorded.altitude+3.8,recorded.z+8*Math.cos(heading)+3*Math.sin(heading))
          camera.lookAt(recorded.x,recorded.altitude+.55,recorded.z)
        }else{
          p.x=recorded.b
          at(5,recorded.b,tmp)
          camera.position.set(tmp.x-8*Math.sin(heading)+3*Math.cos(heading),tmp.y+3.8,tmp.z+8*Math.cos(heading)+3*Math.sin(heading))
          camera.lookAt(tmp.x,tmp.y+.55,tmp.z)
        }
        const live=pack.pace(g,run,false) // Hide names, not the actual car/effect.
        if(!live)throw Error('Missing archived pose')
        ghost.draw(scene,live,p,city?null:(car,sample)=>{
          car.visible=true;at(sample.s-p.s,sample.x,car.position);car.position.y+=sample.airY
          car.rotation.set(sample.airPitch,-heading,0,'YXZ')
          car.userData.coverage.set(0,.96)
          car.userData.drive(sample.rack.angle,sample.rack.frontSpin,sample.brake,sample.roll,0,sample.rack.rearSpin)
        },width,height,false,eco)
      }
      return {scene,ghost,camera,time,best,draw}
    }
    function capture(f,into){
      r.setRenderTarget(target);r.render(f.scene,f.camera);r.setRenderTarget(null)
      let calls=r.info.render.calls
      r.readRenderTargetPixels(target,0,0,width,height,into)
      return calls
    }
    function delta(a,b){let n=0;for(let i=0;i<a.length;i+=4)if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2])n++;return n}
    const cases=[]
    try{
      for(const city of [true,false]){
        const a=make(city),b=make(city),ordinary=make(city,'time')
        if(a.best<.6)throw Error('Need a real substantial recorded slide')
        const end=a.time+90
        for(let ms=a.time-300;ms<=end;ms+=30){a.draw(ms);b.draw(ms,true)}
        const effect=smoke(a.scene),second=smoke(b.scene)
        if(!effect||!second)throw Error('Missing observed smoke')
        const full=bytes(),bare=bytes(),restored=bytes()
        const draws=capture(a,full),count=effect.geometry.instanceCount,eco=second.geometry.instanceCount
        effect.visible=false
        const baseDraws=capture(a,bare)
        effect.visible=true
        capture(a,restored)
        const lit=delta(full,bare),repeat=delta(full,restored)
        a.ghost.park()
        const gone=!smoke(a.scene)&&!!smoke(b.scene)
        const visibleWithoutName=second.visible&&second.geometry.instanceCount>0
        // True no-slide opening segment from the time recording.
        for(let ms=0;ms<=150;ms+=30)ordinary.draw(ms)
        const clean=!smoke(ordinary.scene)
        b.draw(a.time,true) // backward seek clears all previous smoke rows
        const reset=smoke(b.scene)?.geometry.instanceCount??0
        let dispose=0
        second.geometry.addEventListener('dispose',()=>dispose++)
        second.material.addEventListener('dispose',()=>dispose++)
        b.ghost.dispose();ordinary.ghost.dispose();a.ghost.dispose()
        cases.push({city,best:a.best,lit,repeat,count,eco,draws,baseDraws,gone,visibleWithoutName,clean,reset,dispose,sharedDensity:effect.material.uniforms.clouds.value===second.material.uniforms.clouds.value})
      }
      return {cases,error:gl.getError(),residentGeometries:r.info.memory.geometries}
    }finally{target.dispose();r.dispose()}
  })
  assert.deepEqual(errors,[])
  assert.equal(result.error,0)
  for(const row of result.cases){
    assert(row.lit>100,JSON.stringify(row));assert.equal(row.repeat,0)
    assert.equal(row.draws-row.baseDraws,1);assert(row.count<=24&&row.eco<=12)
    assert(row.gone&&row.visibleWithoutName&&row.clean&&row.reset<=2&&row.sharedDensity)
    assert.equal(row.dispose,2)
  }
  console.log(JSON.stringify(result))
}finally{await browser?.close();await server.close();await rm(cache,{force:true,recursive:true})}
