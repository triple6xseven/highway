// A small two-browser integration fixture for remote wheelspin. Each process
// runs the real City session. The local delivery adapter only routes WebSocket
// frames; no pose, wheel angle, smoke or game input is injected into the observer.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'
const markup='<div id="padControls" hidden></div><div id="hud"><div id="thumbGuide"></div><div id="stick"></div>'+
  ['left','right','brake','gas','handbrake','nitro'].map(id=>'<button id="'+id+'"></button>').join('')+'</div>'
const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false},
  plugins:[{name:'tyre-link',configureServer(s){s.middlewares.use((req,res,next)=>{
    if(!req.url.startsWith('/tyre-link'))return next()
    res.setHeader('content-type','text/html');res.end(markup)
  })}}]})
await server.listen()
let browser
try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,
    args:['--enable-webgl','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const sockets=[],pages=[],errors=[],packets=[]
  for(let i=0;i<2;i++){
    const ctx=await browser.newContext(),p=await ctx.newPage();pages.push(p)
    p.on('pageerror',e=>errors.push(e.message))
    await ctx.routeWebSocket('**/tyre-frames',ws=>{
      sockets[i]=ws
      ws.onMessage(raw=>{packets.push(JSON.parse(raw));sockets[1-i].send(raw)})
    })
    await p.goto(new URL('tyre-link',server.resolvedUrls.local[0]).href)
    await p.evaluate(async observer=>{
      const [{City},{CityMatch,moveCityDriver},{createInput}]=await Promise.all(
        ['/src/city/drive.js','/src/city/session.js','/src/input.js'].map(u=>import(u)))
      const game=new City(8274,31,'pro')
      game.travel('drift',0,{x:-480,z:190,azimuth:0})
      const ws=new WebSocket('ws://'+location.host+'/tyre-frames')
      const session=new CityMatch('wheelproof',{physics:'pro'},!observer,{nick:'Other',variant:31},0,
        {send(msg){ws.send(JSON.stringify(msg));return true}},new Map(),true)
      await new Promise(resolve=>ws.addEventListener('open',resolve,{once:true}))
      if(!observer){
        const inputs=createInput(()=>true,()=>{},()=>{},()=>game.player,()=>'touch',()=>true,()=>false,()=>'pro',{analog:{}})
        let now=0
        window.driverSteps=n=>{
          for(let i=0;i<n;i++){game.step(1/120,inputs.sample(1/120));now+=1000/120;session.sendPose(game,game.player,now,240)}
          return {v:game.player.v,rear:game.player.dynamics.rearWheel,score:game.score,seq:session.seq}
        }
        return
      }
      const [{makeSkid},{SteeringPose},{liveTread,treadSmoke},T]=await Promise.all(
        ['/src/skid.js','/src/steering-pose.js','/src/city/tyre-cue.js','/node_modules/three/build/three.module.js'].map(u=>import(u)))
      const scene=new T.Scene(),rack=new SteeringPose(),draw=makeSkid(scene,(d,x,out)=>out.set(x,0,-d))
      const ren=new T.WebGLRenderer({antialias:false});ren.setSize(128,96);document.body.append(ren.domElement)
      const cam=new T.PerspectiveCamera(54,128/96,.1,100);cam.position.set(0,2.1,6);cam.lookAt(0,.3,0)
      let n=0,stamp=0
      ws.onmessage=e=>{session.receiveCity(JSON.parse(e.data),0,game);n++}
      window.frameCount=()=>n
      window.drawSteps=count=>{
        const p=session.remote,clouds=scene.children[1]
        let peak=0,calls=0,spin=0,plumes=0
        clouds.onAfterRender=()=>plumes++
        for(let i=0;i<count;i++){
          // The projection callback is local to this fixture; retain the
          // transmitted position from the actual receiver.
          const now=session.lastReceived+i*1000/120,c=liveTread(session,now)
          moveCityDriver(session,game.player,1/120,now)
          cam.position.x=p.x;cam.lookAt(p.x,.3,0);spin=Math.max(spin,c)
          rack.update(p,1/120,stamp===0,false,stamp,.345,c)
          draw(p,1/120,0,true,true,false,p,null,treadSmoke(c,p.v))
          if(i%4===0){
            ren.render(scene,cam)
            peak=Math.max(peak,clouds.geometry.instanceCount);calls=Math.max(calls,ren.info.render.calls)
          }
          stamp+=1/120
        }
        return {spin,front:rack.frontSpin,rear:rack.rearSpin,peak,final:clouds.geometry.instanceCount,calls,plumes}
      }
    },i===1)
  }
  const [host,guest]=pages
  await host.keyboard.down('KeyW');await host.keyboard.down('KeyS')
  const staged=await host.evaluate(()=>driverSteps(240)),n=staged.seq
  await guest.waitForFunction(n=>frameCount()>=n,n)
  assert(n>=5&&staged.v<.5&&staged.rear>12&&staged.score===0)
  const visible=await guest.evaluate(()=>drawSteps(48))
  assert(visible.spin>12&&Math.abs(visible.front)<.02&&Math.abs(visible.rear)>.03&&visible.peak>0&&visible.peak<=6&&visible.calls>0&&visible.plumes>0,JSON.stringify(visible))
  await host.keyboard.up('KeyW');await host.keyboard.up('KeyS')
  const released=await host.evaluate(()=>driverSteps(180))
  await guest.waitForFunction(n=>frameCount()>=n,released.seq)
  const stopped=await guest.evaluate(()=>drawSteps(240))
  assert(stopped.spin===0&&stopped.final===0,JSON.stringify(stopped))
  assert.deepEqual(errors,[]);console.log(JSON.stringify({staged,visible,stopped,packets:packets.length}))
}finally{await browser?.close();await server.close()}
