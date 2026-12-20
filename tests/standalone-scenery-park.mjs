import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {chromium} from 'playwright'
import {build,preview} from 'vite'
// Compile a local fixture with handles to the real scene; the game bundle never
// exposes these. Compare both matrix policies at one frozen pose, then repeat
// after travelling Home. Timing is only the hidden group's walk, not frame time.
const root=fileURLToPath(new URL('../',import.meta.url)),out=resolve(root,'.local/scenery-root')
await build({root,logLevel:'error',build:{outDir:out,emptyOutDir:true},plugins:[{name:'fixture',enforce:'pre',transform(s,id){if(id.endsWith('/src/world.js')){const a='scene.add(original,mountains)';assert(s.includes(a));return s.replace(a,a+';globalThis.$sceneRoots={scene,original,mountains,camera,renderer,T}') }}}]})
const server=await preview({root,configFile:false,base:'/highway/',logLevel:'error',build:{outDir:out},preview:{host:'127.0.0.1',port:0}})
const [url]=server.resolvedUrls.local,origin=new URL(url).origin
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
try{
const ctx=await browser.newContext({viewport:{width:544,height:252},hasTouch:true,serviceWorkers:'block'})
await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
await ctx.routeWebSocket('**/*',s=>s.close())
await ctx.addInitScript(()=>{Object.defineProperty(navigator,'onLine',{value:false});localStorage.setItem('highway.afterglow.v1',JSON.stringify({quickMode:'solo',quality:'eco',muted:true,control:'touch',handling:'sport',graphics:{adaptiveQuality:false,target:'30'}}))})
const p=await ctx.newPage();p.setDefaultTimeout(45000)
await p.goto(url);await p.waitForFunction(()=>window.highwayReport?.().draws>0)
const tap=id=>p.locator('#'+id).tap()
await tap('downhill');await p.locator('#summits nav button[data-side="1"]').tap()
await p.locator('#summits div button').filter({hasText:'Violet Fang'}).tap()
await p.waitForFunction(()=>highwayReport().phase==='drive'&&highwayReport().course?.name==='Violet Fang')
await p.keyboard.down('ArrowUp');await p.waitForFunction(()=>highwayReport().metres>20)
async function probe(which){
return p.evaluate(which=>{
 const {scene,renderer,camera,T,...groups}=globalThis.$sceneRoots
 const g=groups[which],native=T.Group.prototype.updateMatrixWorld,newWalk=g.updateMatrixWorld
 if(g.visible)throw Error('expected hidden '+which)
 const nodes=[];g.traverse(n=>{if(n!==g)nodes.push(n)})
 let calls=0
 const prev=nodes.map(n=>n.updateMatrixWorld)
 for(const [i,n] of nodes.entries())n.updateMatrixWorld=function(force){calls++;prev[i].call(this,force)}
 const run=fn=>{calls=0;g.updateMatrixWorld=fn;scene.updateMatrixWorld(true);return calls}
 const visits=[run(native),run(newWalk)]
 for(const [i,n] of nodes.entries())n.updateMatrixWorld=prev[i]
 const times=[[],[]],fns=[native,newWalk]
 for(let j=0;j<20;j++)for(const ix of (j%2?[1,0]:[0,1])){
   g.updateMatrixWorld=fns[ix]
   const start=performance.now();for(let i=0;i<800;i++)g.updateMatrixWorld(true)
   if(j>2)times[ix].push(performance.now()-start)
 }
 const w=384,h=176,target=new T.WebGLRenderTarget(w,h),before=renderer.getRenderTarget()
 const draw=fn=>{g.updateMatrixWorld=fn;renderer.setRenderTarget(target);renderer.info.reset();renderer.render(scene,camera);const out=new Uint8Array(w*h*4);renderer.readRenderTargetPixels(target,0,0,w,h,out);return {out,draws:renderer.info.render.calls,tris:renderer.info.render.triangles}}
 const a=draw(native),b=draw(newWalk);renderer.setRenderTarget(before);target.dispose()
 let diff=0;for(let i=0;i<a.out.length;i++)diff+=Number(a.out[i]!==b.out[i])
 return {mode:which,children:nodes.length,visits,repeat:800,medians:times.map(t=>t.sort((a,b)=>a-b)[8]),draws:[a.draws,b.draws],triangles:[a.tris,b.tris],changedBytes:diff}
},which)}
function check(row){
 console.log(JSON.stringify(row))
 assert(row.visits[0]>0&&row.visits[1]===0)
 assert(row.draws[0]>0&&row.draws[0]===row.draws[1])
 assert(row.triangles[0]>0&&row.triangles[0]===row.triangles[1])
 assert.equal(row.changedBytes,0)
}
check(await probe('original'))
await p.keyboard.up('ArrowUp');await p.keyboard.press('Escape');await tap('home');await p.waitForFunction(()=>highwayReport().phase==='menu')
check(await probe('mountains'))
}finally{await browser.close();await server.close()}
