// Real WebGL readback of the shipping shader, no game/audio or network.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {realpath} from 'node:fs/promises'
import {chromium} from 'playwright'
import {createServer} from 'vite'
const root=fileURLToPath(new URL('../',import.meta.url))
const modules=await realpath(root+'node_modules')
const server=await createServer({root,configFile:false,logLevel:'error',appType:'custom',
  server:{host:'127.0.0.1',port:0,watch:null,hmr:false,fs:{allow:[root,modules]}}})
server.middlewares.use('/nitro-emission-fixture',(_req,res)=>{
  res.setHeader('content-type','text/html');res.end(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}</style>
<script type="module">
import * as T from '/node_modules/three/build/three.module.js';import {makeEffects} from '/src/effects.js';
const scene=new T.Scene(),hero=new T.Object3D(),body=new T.Object3D();body.position.y=.347;hero.add(body);hero.position.y=.6;scene.add(hero);
hero.userData.exhaust=[[0,.22,0]];const fx=makeEffects(scene),[rush,jet,embers]=fx.shaderMeshes;
const W=650,H=300,renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});renderer.setSize(W,H);document.body.append(renderer.domElement);
const camera=new T.PerspectiveCamera(48,W/H,.1,80);camera.position.set(6,1.8,1.6);camera.lookAt(0,.82,1.05);camera.updateMatrixWorld();
const p={s:0,v:0,gear:2,nitro:0,boost:0,airY:0,pitch:0,roll:0};const tip=new T.Vector3(0,.82,0),tail=new T.Vector3(0,.82,2.7);
function projected(v){v=v.clone().project(camera);return [(v.x*.5+.5)*W,(v.y*.5+.5)*H]}
const a=projected(tip),b=projected(tail),norm=Math.hypot(b[0]-a[0],b[1]-a[1]),dx=(b[0]-a[0])/norm,dy=(b[1]-a[1])/norm;
const gl=renderer.getContext();const rgba=()=>{const out=new Uint8Array(W*H*4);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,out);return out};
function metric(buf,base){let max=0,count=0,energy=0;for(let i=0;i<buf.length;i+=4){const d=Math.max(Math.abs(buf[i]-base[i]),Math.abs(buf[i+1]-base[i+1]),Math.abs(buf[i+2]-base[i+2]));if(d<8)continue;const x=i/4%W,y=Math.floor(i/4/W);max=Math.max(max,(x-a[0])*dx+(y-a[1])*dy);count++;energy+=d}return {max,count,energy}}
function tick(dt=1/60){fx.update(hero,p,dt,false,false,false,true,0,false,p.nitro);rush.visible=false}
function frame(){const j=jet.visible,e=embers.visible;jet.visible=embers.visible=false;renderer.render(scene,camera);const base=rgba();jet.visible=j;renderer.render(scene,camera);const plume=rgba();embers.visible=e;renderer.render(scene,camera);const full=rgba();return {jet:metric(plume,base),spark:metric(full,plume),draws:renderer.info.render.calls}}
window.probe=()=>{for(let i=0;i<90;i++)tick();const idle=frame();p.nitro=1;tick();const first=frame();for(let i=0;i<4;i++)tick();const early=frame();for(let i=0;i<40;i++)tick();const held=frame();const cosmetic=[];for(const shape of ['bubbles','butterflies','hearts','stars']){hero.userData.nitroLook={effect:shape,color:0x19e647};let count=0;for(let i=0;i<14;i++){tick();count=Math.max(count,frame().spark.count)}cosmetic.push([shape,count])}p.nitro=0;tick();const off=frame();p.nitro=1;tick();const next=frame();return {idle,first,early,held,cosmetic,off,next,indices:jet.geometry.index.count,capacity:embers.geometry.attributes.scatter.count}};
</script>`)
})
let browser
try{
  await server.listen();const url=server.resolvedUrls.local[0]+'nitro-emission-fixture',origin=new URL(url).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio']})
  const context=await browser.newContext({viewport:{width:650,height:300},serviceWorkers:'block'}),page=await context.newPage(),errors=[]
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await context.routeWebSocket('**/*',s=>s.close())
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  await page.goto(url);await page.waitForFunction(()=>window.probe)
  const r=await page.evaluate(()=>probe());console.log(JSON.stringify(r));assert.deepEqual(errors,[])
  assert.equal(r.idle.jet.count,0);assert.equal(r.off.jet.count,0);assert.equal(r.off.spark.count,0)
  assert(r.first.jet.count>0&&r.held.jet.count>r.first.jet.count,'gas must light near the mouth before filling the wake')
  assert(r.first.jet.max<r.held.jet.max*.55,'the first frame must not draw the full-length plume')
  assert(r.early.jet.max>r.first.jet.max&&r.held.jet.max>r.early.jet.max,'the front must advance downstream')
  assert(r.first.spark.max<r.held.jet.max*.7,'no pre-existing distant sparks at ignition')
  assert(r.next.jet.max<r.held.jet.max*.55,'a fresh pulse starts at the nozzle again')
  assert(r.cosmetic.every(([,count])=>count>0),'all four actual GPU glyphs have visible pixels at Eco')
  assert.equal(r.indices,108);assert.equal(r.capacity,48);assert(r.held.draws<=2,'no new plume draw')
}finally{await browser?.close();await server.close()}
