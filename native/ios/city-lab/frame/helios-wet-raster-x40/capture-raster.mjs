// Actual source Three camera + WebGL2 full terrain raster only; no gameplay.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {mkdtemp,readFile,writeFile,rm,symlink,realpath} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve,extname} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {createServer} from 'node:http'
import {createRequire} from 'node:module'
import {gunzipSync,gzipSync} from 'node:zlib'
const here=fileURLToPath(new URL('.',import.meta.url)),root=resolve(here,'../../../../..'),pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const sha=b=>createHash('sha256').update(b).digest('hex'),git=(...a)=>execFileSync('git',['-C',root,...a],{maxBuffer:48*1024*1024})
const [out]=process.argv.slice(2);assert(out);assert.equal(git('rev-parse',pin+':src').toString().trim(),tree);assert.equal(process.version,'v24.24.0')
const views=gunzipSync(await readFile(join(here,'../helios-render-coverage-x36/sampled-views.ndjson.gz'))),material=gunzipSync(await readFile(join(here,'../helios-material-camera-x37/SourceMaterial.v1.json.gz')))
assert.equal(sha(views),'3e8614d1f456e6939e7028ebbcf959639364213b6d48707d4cce16b40551203a');assert.equal(sha(material),'199812199a01b324c1cb965796d7e0f4934a7659d612742d1b42eb9204cc47c6')
const rows=views.toString().trim().split('\n').map(JSON.parse),mats=JSON.parse(material).source
const modules=await realpath(process.env.HIGHWAY_NODE_MODULES??join(root,'node_modules'));const require=createRequire(join(modules,'../package.json')),{chromium}=require('playwright')
const tmp=await mkdtemp(join(tmpdir(),'x40-source-wet-'));let browser,server
try{
 execFileSync('tar',['-x','-C',tmp],{input:git('archive',pin,'src','package.json','package-lock.json')})
 await symlink(modules,join(tmp,'node_modules'),'dir')
 const load=p=>import(pathToFileURL(join(tmp,p)).href)
 const [T,grid,pass,drive,rides,mountain,walls,game]=await Promise.all(['node_modules/three/build/three.module.js',...['city/atlas','city/pass-camera','drive-camera','city/test-rides','mountain-camera','city/walls','city/drive'].map(x=>'src/'+x+'.js')].map(load))
 assert.equal(T.REVISION,'187');assert.equal(sha(await readFile(join(modules,'three/build/three.core.js'))),'613e370f76638fdef83926642bf256dc9615684922de1ce1f63a8583e5d78578')
 const g=new game.City(668,31,'sport'),view=await readFile(join(tmp,'src/city/view.js'),'utf8'),fovLine=view.match(/camera\.fov=\(fp\?64:portrait\?64:53\)[^\n]*/)?.[0]
 const start=view.indexOf('      const wing=!test&&hero.userData.tallWing'),end=view.indexOf('\n    }\n    const offset=mountainChase',start);assert(start>=0&&end>start&&fovLine)
 const cameraBlock=new Function('p','g','hero','w','h','dt','reset','base','bearing','boom','camera','target','T','boomLength','elevation','wrap','smooth','stockRackLift','bike','heli',
 `const fp=false,bonnet=false,close=false,air=false,test=0,cinema=false,chaseMount=null,comfort=0,portrait=w/h<1,turn=0,tilt=0,drive=0,push=0,roadRush=0,hot=false,sn=Math.sin(bearing),cs=Math.cos(bearing);\n${fovLine}\n${view.slice(start,end)}\nreturn boom;`)
 const frames=[]
 for(const [frame,r] of rows.entries()){
  const m=mats[frame];if(m.raw[12][2]<=Math.fround(.122))continue
  assert.equal(r.id,190);assert.deepEqual([r.x,r.z,r.eye],[m.x,m.z,m.eye])
  const x=r.x,z=r.z,bearing=r.h*Math.PI/4,w=896,h=414,base=grid.elevation(x,z),dt=0,reset=true
  const p={x,z,altitude:base,mx:0,mz:0,grade:0,v:0,airY:0,airPitch:0,roll:0,bank:0,ridge:0,prototype:0};g.player=p;g.time=0;g.lookBack=false;g.cinematic=false
  const c=new T.PerspectiveCamera(53,w/h,.23,915),target=new T.Vector3(),hero={userData:{tallWing:false}}
  const boom=cameraBlock(p,g,hero,w,h,dt,reset,base,bearing,9,c,target,T,walls.boomLength,grid.elevation,grid.wrap,grid.smooth,mountain.stockRackLift,rides.bike,rides.heli)
  const mount=new drive.DriveCamera(),offset=pass.passChase()(g,c,w,h,null,false,false,dt,0,0,reset,false,0,'chase',null);assert.equal(offset,undefined);mount.apply(c,p,dt,false,reset,false,true,0);pass.commitCityProjection(c,w,h,offset);c.updateMatrixWorld(true)
  const clip=new T.Matrix4().multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse)
  assert.deepEqual(c.position.toArray(),r.eye);assert.deepEqual(clip.elements,r.glClip);assert.equal(boom,r.boom)
  frames.push({frame,x,z,h:r.h,w:896,height:414,eye:r.eye,clip:r.glClip,view:c.matrixWorldInverse.toArray(),projection:c.projectionMatrix.toArray(),terrain:r.terrain,raw:m.raw})
 }
 assert.equal(frames.length,40);assert.equal(frames.filter(r=>r.raw[12][2]>Math.fround(.15)).length,32)
 const data={schema:1,pin,tree,viewSHA256:sha(views),materialSHA256:sha(material),frames}
 await writeFile(join(tmp,'frames.json'),JSON.stringify(data))
 await writeFile(join(tmp,'capture-browser.mjs'),await readFile(join(here,'capture-browser.mjs')))
 await writeFile(join(tmp,'index.html'),`<meta charset="utf-8"><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>`)
 server=createServer(async(req,res)=>{try{const u=new URL(req.url,'http://127.0.0.1/'),p=resolve(tmp,'.'+(u.pathname==='/'?'/index.html':u.pathname));assert(p.startsWith(tmp+'/'));const b=await readFile(p);res.writeHead(200,{'Content-Type':extname(p)==='.html'?'text/html':extname(p)==='.json'?'application/json':'application/javascript'});res.end(b)}catch{res.writeHead(404);res.end()}})
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/'
 browser=await chromium.launch({executablePath:process.env.CHROMIUM??'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
 const page=await browser.newPage();await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());page.on('pageerror',e=>console.error(e));page.on('console',m=>{if(m.text().startsWith('X40'))console.log(m.text())})
 await page.goto(url)
 const result=await page.evaluate(async()=>{const {capture}=await import('/capture-browser.mjs');return await capture()})
 assert.equal(result.frames.length,40)
 const bytes=Buffer.from(JSON.stringify({...data,frames:result.frames,renderer:result.renderer,assets:result.assets,summary:result.summary})+'\n')
 await writeFile(resolve(out),gzipSync(bytes,{level:9}));console.log('X40_SOURCE_RASTER',sha(bytes),JSON.stringify(result.summary))
}finally{if(browser)await browser.close();if(server)await new Promise(r=>server.close(r));await rm(tmp,{recursive:true,force:true})}
