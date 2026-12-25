// Isolated real WebGL ghost smoke qualification. No public game pages,
// external peer services, uploaded scores, saved player profile or mutations
// to the actual game's physics/network code. The only A/B toggle is a
// temporary renderer-side suppression of the named smoke mesh, undone
// immediately after the draw. Flags --peer-only, --split-only,
// --archive-only isolate expensive real renderer checks.
import assert from 'node:assert/strict'
import {mkdir,mkdtemp,rm,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,dirname,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createRequire} from 'node:module'
import {execFileSync} from 'node:child_process'
import {createServer} from 'vite'
import {chromium} from 'playwright'
const root=resolve(process.env.GHOST_SMOKE_ROOT||fileURLToPath(new URL('../',import.meta.url)))
const req=createRequire(import.meta.url),cache=await mkdtemp(join(tmpdir(),'ghost-smoke-world-'))
const server=await createServer({root,configFile:false,base:'/',cacheDir:cache,logLevel:'error',appType:'custom',server:{
  fs:{allow:[root,dirname(dirname(req.resolve('vite/package.json')))]},hmr:false,watch:null,host:'127.0.0.1',port:0}})
server.middlewares.use('/ghost-smoke-world',(_req,res)=>{
  res.setHeader('content-type','text/html');res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}canvas{width:640px;height:360px;display:block}</style><canvas id="canvas"></canvas><div id="dash"></div><div id="hud"></div>')
})
let browser
try{
  await server.listen()
  const origin=new URL(server.resolvedUrls.local[0]).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const output=process.env.GHOST_SMOKE_OUT
  if(output)await mkdir(output,{recursive:true})
  const page=await browser.newPage({viewport:{width:640,height:360},deviceScaleFactor:1,serviceWorkers:'block'}),errors=[],unexpected=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.text().startsWith('Peer smoke A/B:'))console.log(m.text());if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  await page.route('**/*',r=>{
    const same=new URL(r.request().url()).origin===origin&&r.request().method()==='GET'
    if(!same)unexpected.push(r.request().url())
    return same?r.continue():r.abort()
  })
  await page.routeWebSocket('**/*',socket=>socket.close())
  if(output)await page.exposeFunction('savePeerSmokePair',async pair=>{
    for(const [name,png] of Object.entries(pair))await writeFile(join(output,name+'.png'),Buffer.from(png,'base64'))
  })
  await page.goto(origin+'/ghost-smoke-world')
  const result=await page.evaluate(async mode=>{
    const [{makeWorld},{Drift},{configureDrive},{Duel,profile,pose},{pauseVersion,receiveAway},{normalizeGraphics},
      {setWeather},{startPass},{PassRecorder},{readTape},{passTable},{carAt},{PassGhosts},
      {ghostDriftStrength},{SplitGame},{ReplayTape},{stepSeconds:dt},{followRoad}]=await Promise.all([
      import('/src/world.js'),import('/src/drift.js'),import('/src/physics/session.js'),import('/src/duel.js'),
      import('/src/online-pause.js'),import('/src/graphics.js'),import('/src/conditions.js'),import('/src/touge-run.js'),
      import('/src/leader-recorder.js'),import('/src/world-ghost.js'),import('/src/pass-standings.js'),import('/src/city/record-identity.js'),
      import('/src/pass-ghosts.js'),import('/src/ghost-drift-smoke.js'),import('/src/split-game.js'),
      import('/src/replay/tape.js'),import('/src/physics/version.js'),import('/tests/pilot.js')])
    const check=(pass,reason)=>{if(!pass)throw Error(reason)}
    const near=(a,b,tol=1e-6)=>Math.abs(a-b)<tol
    const graphics=normalizeGraphics({adaptiveQuality:false,aa:'none',effects:'full',resolution:100,reflections:'off'})
    async function worldFor(canvas){
      const world=await makeWorld(canvas,document.querySelector('#dash'),null,{ios:false,android:false,tier:'standard'},graphics,'high')
      world.customize(2,0x3665af,false,0xcccccc)
      const gl=world.renderer.getContext(),render=world.renderer.render.bind(world.renderer)
      let omit=false,rows=new Map()
      world.renderer.render=(scene,camera)=>{
        const hidden=[]
        scene.traverseVisible?.(mesh=>{
          if(mesh.name!=='recorded tyre smoke')return
          const geo=mesh.geometry,n=geo.instanceCount,{params,origin}=geo.attributes
          check(n>0&&n<=24,'bounded real instanced smoke draw')
          let alpha=0
          for(let i=0;i<n;i++){
            alpha=Math.max(alpha,params.getY(i))
            check(Number.isFinite(origin.getX(i)+origin.getY(i)+origin.getZ(i)+origin.getW(i)),'nonfinite smoke origin')
          }
          check(alpha>0&&alpha<=1,'visible smoke has real opacity')
          rows.set(geo.uuid,{id:geo.uuid,n,alpha})
          if(omit){hidden.push(mesh);mesh.visible=false}
        })
        try{render(scene,camera)}finally{hidden.forEach(mesh=>{mesh.visible=true})}
      }
      function draw(g,{leader=null,seconds=0,hidden=false,pixels=false,reduced=false}={}){
        rows=new Map();omit=hidden
        world.draw(g,false,'chase',seconds,0,reduced,false,false,false,false,null,null,null,null,leader)
        omit=false
        const smoke=[...rows.values()],report=world.report()
        let bytes
        if(pixels){
          const [w,h]=report.resolution;bytes=new Uint8Array(w*h*4)
          gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
        }
        check(gl.getError()===0&&!gl.isContextLost(),'WebGL error in smoke frame')
        return {smoke,bytes,resolution:report.resolution,draws:report.draws}
      }
      return {world,draw}
    }
    const driftInput=t=>{
      const dir=t>=100?-1:1,frame=t>=100?t-100:t
      return frame<50?{steer:.6*dir,handbrake:1}:{steer:-.33*dir,throttle:.4}
    }
    async function splitProof(a){
      // Actual split-game links keep two independent renderers and tyre
      // histories. Both seats use regular controls, not synthetic remote slip.
      const profiles=[{variant:0,nick:'P1',paint:0,rim:0},{variant:1,nick:'P2',paint:1,rim:0}]
      const split=new SplitGame('downhill',11,profiles,{tunes:[],handling:'sport',weather:'clear'},668)
      function laneInput(g,lane){
        const p=g.player,d=p.dynamics,k=g.course.curvature(p.s+5)
        const turn=k*p.v*p.v-.92*(p.x-lane)-2.9*p.vx
        const angle=turn*g.setup.wheelbase/Math.max(100,p.v**2),scale=.86*(1-.91*p.v**2/(135+p.v**2))
        const q=(n,lo,hi)=>Math.max(lo,Math.min(hi,n))
        return {steer:q((angle+(p.slip+.13*d.yawRate)*.65)/(g.setup.lock*scale),-1,1),
          throttle:q(.13+.5*(20-p.v),0,1),brake:q(.3*(p.v-20-.25),0,.5)}
      }
      let frames=0
      for(;frames<2200&&split.games.some(g=>g.player.s<96);frames++)
        split.advance(dt,split.games.map((g,i)=>laneInput(g,i?2:-2)),performance.now())
      let found=false
      for(let n=0;n<100;n++){
        split.advance(dt,split.games.map((g,i)=>{
          const sign=i?1:-1
          return n<50?{steer:.6*sign,handbrake:1}:{steer:-.33*sign,throttle:.4}
        }),performance.now())
        if(split.games.every(g=>ghostDriftStrength(g.player)>.35)){found=true;break}
      }
      check(found,'two real split seats achieved observable tyre slip')
      const canvas=document.createElement('canvas');document.body.append(canvas)
      const b=await worldFor(canvas)
      split.sync(performance.now())
      let left=a.draw(split.games[0],{seconds:.05}).smoke
      split.sync(performance.now())
      let right=b.draw(split.games[1],{seconds:.05}).smoke
      check(left.length===1&&right.length===1&&left[0].id!==right[0].id,'split renderers own independent smoke geometries')
      a.world.suspendSurface()
      split.sync(performance.now())
      right=b.draw(split.games[1],{seconds:.05}).smoke
      check(right.length===1,'suspending one seat cannot retire the other seat trail')
      b.world.dispose();a.world.dispose();canvas.remove()
      return {left:left.map(r=>r.n),right:right.map(r=>r.n),slip:split.games.map(g=>g.player.slip),hits:split.games.map(g=>g.hits)}
    }
    function pixelDelta(a,b){
      let changed=0,large=0
      for(let i=0;i<a.length;i+=4){
        const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))
        if(d>2)changed++;if(d>12)large++
      }
      return {changed,large,pixels:a.length/4}
    }
    async function archiveProof(a){
      // Produce a complete REAL input-driven pass using the normal recorder.
      // Its decoded old-compatible tape has no transmitted slip field; the
      // displayed motion must infer it from recorded positions and yaw.
      const recorded=new Drift(668,2);startPass(recorded,'practice',1,{index:11,preset:'sport'})
      const descriptor={city:false,index:11,direction:1,elapsed:0,score:0,mode:'clear',preset:'sport',who:2,distance:p=>p.s}
      const recorder=new PassRecorder()
      recorder.start(recorded,descriptor)
      let slide=-1,measured=[]
      for(let t=0;t<20000&&recorded.player.s<2400;t++){
        if(slide<0&&recorded.player.s>=100)slide=t
        let u=followRoad(recorded,recorded.course.curvature,20)
        if(slide>=0&&t-slide<100)u=driftInput(t-slide)
        recorded.step(dt,u)
        descriptor.elapsed=Math.round(recorded.time*1000);descriptor.score=recorded.score
        recorder.tick(recorded,descriptor)
        if(t-slide<100&&ghostDriftStrength(recorded.player)>.2)measured.push(descriptor.elapsed)
      }
      const bytes=recorder.stop(recorded,descriptor),kind=passTable(1,false)
      check(bytes&&measured.length>10&&recorded.player.s>=2400,'real completed recorder input')
      const digest=async data=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data))).join('.')
      const beforeHash=await digest(bytes)
      const tape=readTape(bytes.buffer,kind,11,{name:'Fixture',time:descriptor.elapsed,drift:descriptor.score,weather:'clear',handling:'sport',car:carAt(2)},2)
      check(tape,'accept valid encoded world board tape')
      const observer=new Drift(668,1);startPass(observer,'practice',1,{index:11,preset:'sport'})
      for(let i=0;observer.player.s<96&&i<3000;i++)observer.step(dt,followRoad(observer,observer.course.curvature,20))
      const pack=new PassGhosts();pack.local({time:tape},true,false)
      const run={active:true,waiting:false,index:11,direction:1,city:false,lap:0,previous:observer.player.s,elapsed:0}
      const observed=[]
      for(let ms=measured[0]-200;ms<measured.at(-1)+300;ms+=50){
        run.elapsed=ms;const lead=pack.pace(observer,run,true)
        if(lead&&ghostDriftStrength(lead)>.2)observed.push({ms,slip:lead.observedDrift,station:lead.s})
      }
      check(observed.length>=4,'recorded-motion reader independently observes a real slide')
      let recordedFrames=[]
      for(const row of observed.slice(0,7)){
        run.elapsed=row.ms;observer.time=row.ms/1000
        const lead=pack.pace(observer,run,true)
        recordedFrames.push(a.draw(observer,{leader:lead,seconds:.05}).smoke.map(s=>s.n))
      }
      check(recordedFrames.some(row=>row[0]>=4),'recorded rider produces a bounded trail')
      const target=observed[Math.min(observed.length-1,4)]
      run.elapsed=target.ms;observer.time=target.ms/1000
      const named=pack.pace(observer,run,false),visible=a.draw(observer,{leader:named,pixels:true})
      const suppressed=a.draw(observer,{leader:named,pixels:true,hidden:true})
      const recordedPixels=pixelDelta(visible.bytes,suppressed.bytes)
      check(visible.smoke.length===1&&recordedPixels.changed>30,'names-only hide preserves visible recorded smoke pixels')
      check(a.draw(observer).smoke.length===0,'full ghost hide parks trail immediately')
      run.elapsed=target.ms;const shown=pack.pace(observer,run,true)
      check(a.draw(observer,{leader:shown}).smoke[0]?.n===2,'reenabling ghost starts a new trail')
      // A backwards seek/expiry may not bridge the earlier observed path.
      run.elapsed=0;const still=pack.pace(observer,run,true)
      check(a.draw(observer,{leader:still}).smoke.length===0,'standing recorded ghost emits nothing after seek')
      run.elapsed=tape.duration+801
      check(!pack.pace(observer,run,true)&&a.draw(observer).smoke.length===0,'expired recorded ghost has no trail')
      check(await digest(bytes)===beforeHash,'recorded bytes unchanged by viewing/hiding/seeking')
      pack.clear()

      return {bytes:bytes.length,score:descriptor.score,observed:observed.slice(0,7),frames:recordedFrames,pixels:recordedPixels}
    }
    const a=await worldFor(document.getElementById('canvas'))
    if(mode==='split')return {split:await splitProof(a)}
    if(mode==='archive'){const recorded=await archiveProof(a);a.world.dispose();return {recorded}}
    const local=new Drift(668,2)
    configureDrive(local,'sport');setWeather(local,'clear')
    const remote=new Drift(668,2),straight=new Drift(668,1)
    configureDrive(remote,'sport');configureDrive(straight,'sport')
    const samples=[]
    for(let i=0;i<215;i++){
      remote.step(dt,driftInput(i))
      if(i%6===0&&i>=66&&i<=108)samples.push({...remote.player,dynamics:{...remote.player.dynamics}})
      if(i<78)straight.step(dt,{steer:.06,throttle:.35})
    }
    check(samples.some(p=>ghostDriftStrength(p)>.7)&&ghostDriftStrength(straight.player)===0,'real driven input evidence')
    const receiver=local.match=new Duel(19,{length:-1},true,profile({nick:'Remote slide',variant:1,paint:0}),0,()=>true,()=>{})
    receiver.openLAN=true
    const film=new ReplayTape()
    let packetTime=0,lastPacket
    const refresh=()=>receiver.receive(lastPacket)
    function accept(p,warp=0){
      const packet={type:'state',id:19,time:packetTime+=50,car:pose(p),alive:true,warps:warp,value:p.s,done:false}
      receiver.receive(lastPacket=packet)
      check(receiver.previous?.time===packet.time&&near(receiver.previous.car.slip,packet.car.slip),'real accepted receiver pose')
      for(let i=0;i<8;i++)receiver.animateRemote(local,dt,performance.now())
      local.time=packetTime/1000
      return packet
    }
    for(let i=0;i<3;i++){accept(straight.player);check(a.draw(local,{seconds:.05}).smoke.length===0,'straight steering must not create remote smoke')}
    film.begin(local)
    let liveFrames=[]
    for(const p of samples){
      accept(p)
      for(let i=0;i<6;i++)film.tick(local,{})
      const {smoke}=a.draw(local,{seconds:.05})
      liveFrames.push(smoke.map(row=>row.n))
    }
    check(liveFrames.some(row=>row[0]>=4),'sustained remote slip must accumulate more than one rear-tyre pair')
    const held=samples[5]
    accept(held);a.draw(local,{seconds:.05})
    accept(held)
    const normal=a.draw(local,{pixels:true})
    // SwiftShader readback may take >570ms. Refresh the SAME accepted
    // motion word, without advancing render/physics time, for the masked
    // observation. The explicit expiry case below does not refresh it.
    refresh()
    const masked=a.draw(local,{pixels:true,hidden:true})
    const livePixels=pixelDelta(normal.bytes,masked.bytes)
    check(normal.smoke.length===1&&masked.smoke[0]?.id===normal.smoke[0]?.id&&
      masked.smoke[0]?.n===normal.smoke[0]?.n&&livePixels.changed>30,'actual remote smoke must alter visible WebGL pixels')
    refresh()
    console.log('Peer smoke A/B: '+JSON.stringify({smoke:normal.smoke,delta:livePixels}))
    if(typeof window.savePeerSmokePair==='function'){
      const png=frame=>{
        const [w,h]=frame.resolution,c=document.createElement('canvas');c.width=w;c.height=h
        const ctx=c.getContext('2d'),image=ctx.createImageData(w,h)
        for(let y=0;y<h;y++)image.data.set(frame.bytes.subarray(y*w*4,(y+1)*w*4),(h-y-1)*w*4)
        ctx.putImageData(image,0,0);return c.toDataURL('image/png').split(',')[1]
      }
      await window.savePeerSmokePair({'peer-smoke':png(normal),'peer-no-smoke':png(masked)})
      refresh()
    }
    const repeat=a.draw(local)
    check(repeat.smoke[0]?.id===normal.smoke[0]?.id,'same world slot reuses geometry')
    // Ready-to-watch online rider film uses the preserved remote pose/slip.
    const replay=film.read(film.duration)
    check(replay?.match?.remote&&Math.abs(replay.match.remote.slip)>.15,'accepted rider slip survives instant replay')
    const replaySmoke=a.draw(replay,{seconds:.05}).smoke
    check(replaySmoke.length>0,'online replay rider draws recorded smoke')
    film.clear()
    accept(held);let attached=a.draw(local,{seconds:.05}).smoke
    check(attached.length===1,'live owner reattaches after replay')
    // A real passage of receiver wall-clock time, not an injected lastRx.
    await new Promise(r=>setTimeout(r,640))
    check(a.draw(local).smoke.length===0,'stale receiver pose expires smoke')
    accept(held);attached=a.draw(local,{seconds:.05}).smoke
    check(attached.length===1&&attached[0].n===2,'fresh packet after stale state starts a new trail')
    receiveAway(receiver,{type:'away',version:pauseVersion,id:19,seq:1,away:true},1,()=>{},performance.now())
    accept(held)
    check(a.draw(local).smoke.length===0,'accepted away packet retires smoke immediately')
    receiveAway(receiver,{type:'away',version:pauseVersion,id:19,seq:2,away:false},1,()=>{},performance.now())
    accept(held);check(a.draw(local).smoke.length===1,'accepted return restores genuine slip smoke')
    accept(held);a.draw(local,{seconds:.05})
    accept(held,1)
    const warp=a.draw(local,{seconds:.05}).smoke
    check(warp.length===1&&warp[0].n===2,'warp generation discards old tyre trail')
    delete local.match
    check(a.draw(local).smoke.length===0,'removing remote slot retires smoke')
    const peerProof={liveFrames,livePixels,replaySmoke:replaySmoke.map(r=>r.n),warp:warp.map(r=>r.n)}
    if(mode==='peer'){a.world.dispose();return peerProof}

    const recorded=await archiveProof(a)
    const split=await splitProof(a)
    return {...peerProof,recorded,split}
  },process.argv.includes('--peer-only')?'peer':process.argv.includes('--split-only')?'split':process.argv.includes('--archive-only')?'archive':'full')
  assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[])
  console.log(JSON.stringify({sha:execFileSync('git',['-C',root,'rev-parse','HEAD'],{encoding:'utf8'}).trim(),browser:browser.version(),...result}))
}finally{await browser?.close();await server.close();await rm(cache,{recursive:true,force:true,maxRetries:3,retryDelay:100})}
