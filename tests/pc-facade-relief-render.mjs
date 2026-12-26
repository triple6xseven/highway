// Fixed landscape fixture using packed production City walls and its actual
// facade shader. Optional optics ablations keep geometry and draw counts fixed.
import {chromium} from 'playwright'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
const root=fileURLToPath(new URL('../',import.meta.url))
const server=createServer(async (req,res)=>{
  const at=new URL(req.url,'http://127.0.0.1').pathname
  if(at==='/'){
    res.setHeader('content-type','text/html');res.end('<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>');return
  }
  if(!at.startsWith('/src/')&&!at.startsWith('/node_modules/three/')&&at!='/public/road.wasm'){res.writeHead(404);res.end();return}
  try{const b=await readFile(path.join(root,at));res.setHeader('content-type',at.endsWith('.wasm')?'application/wasm':at.endsWith('.json')?'application/json':'text/javascript');res.end(b)}catch{res.writeHead(404);res.end()}
})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
let browser
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader','--no-sandbox']})
 const page=await browser.newPage(),errs=[]
 page.on('console',m=>{if(/Shader Error|INVALID_(VALUE|OPERATION|ENUM)|GL_OUT_OF_MEMORY/.test(m.text())){errs.push(m.text());console.log(m.text())}})
 page.on('pageerror',e=>errs.push(e.message));page.on('response',r=>{if(r.status()>=400)errs.push('HTTP '+r.status()+' '+r.url())})
 await page.goto('http://127.0.0.1:'+server.address().port+'/')
 const result=await page.evaluate(async ()=>{
   const [T,{TileWriter,facadeMaterial},{setPcCitySurface,pcCityAsphaltGLSL},{surface},{pcFacadeReliefGLSL}]=await Promise.all([
     import('three'),import('/src/city/blocks-view.js'),import('/src/city/pc-surface.js'),import('/src/surface.js'),import('/src/city/pc-facade-relief.js')])
   const binary=await WebAssembly.compileStreaming(fetch('/public/road.wasm')),road=surface(new T.Scene(),new WebAssembly.Instance(binary).exports),u=road.u
   const U=value=>({value}),vec=(...a)=>U(new T.Vector3(...a))
   Object.assign(u,{storm:U(new T.Vector4()),squall:U(new T.Vector4()),zenith:vec(.2,.15,.4),haze:vec(.25,.23,.47),accent:vec(.65,.37,.9),marker:vec(),twilight:U(.2),reach:U(480),horizonRange:U(780),carEye:vec(),groundTint:vec(.42,.34,.47),pcEffects:U(0),pcFullEffects:U(0),pcFacadeDetail:U(0),adverts:U(u.rough.value),stores:U(u.rough.value),tideMap:U(u.rough.value),pcShadowReady:U(0),pcWorldShadowReady:U(0)})
   const scene=new T.Scene(),material=facadeMaterial(u,true),writer=new TileWriter()
   const kinds=[0,4,5,1,2,6,9,10,11]
   // Distinct walls use the real authored material tags. One floor
   // control is solid but horizontal. No textures are baked for them.
   for(let i=0;i<kinds.length;i++){
     const x=-9+i*2
     writer.quad([x,0,0],[x,4,0],[x+1.86,4,0],[x+1.86,0,0],0x837f8e,kinds[i])
   }
   writer.quad([-9,0,-1],[-9,0,-3],[9,0,-3],[9,0,-1],0x837f8e,4)
   const geometry=writer.finish(),mesh=new T.Mesh(geometry,material)
   scene.add(mesh);const r=new T.WebGLRenderer({antialias:false}),W=900,H=480,screen=new T.WebGLRenderTarget(W,H)
   const cam=new T.OrthographicCamera(-9.8,9.8,5.23,-5.23,.1,220)
   r.setRenderTarget(screen)
   function pose(angle=0,dist=10){
     mesh.rotation.y=angle;mesh.updateMatrixWorld(true)
     cam.position.set(-Math.sin(angle)*dist,4,-Math.cos(angle)*dist);cam.lookAt(0,2,0);cam.updateMatrixWorld(true)
   }
   function render(){r.render(scene,cam);const p=new Uint8Array(W*H*4);r.readRenderTargetPixels(screen,0,0,W,H,p);return {p,draw:r.info.render.calls,tris:r.info.render.triangles}}
   function delta(a,b,mask=null){
     let changed=0,mean=0,excluded=0,painted=0
     for(let i=0;i<a.p.length;i+=4){
       const diff=Math.max(...[0,1,2].map(j=>Math.abs(a.p[i+j]-b.p[i+j])))
       if(mask&&mask.p[i]===0){excluded+=diff>0;continue}
       painted++;changed+=diff>0;mean+=diff
     }
     return {changed,mean:mean/Math.max(1,painted),excluded,painted}
   }
   function toggle(on,full){road.setPcEffects(on);u.pcEffects.value=+on;u.pcFacadeDetail.value=+full;setPcCitySurface(u,on)}
   pose();const stock=render();toggle(true,false);const compact=render(),map=u.pcAsphalt.value
   u.pcFacadeDetail.value=1;const full=render(),source=material.fragmentShader
   if(!source.includes('pcFacadeRelief(color'))throw Error('Missing production facade relief call')
   // Mask only the vertical structural categories this helper is allowed
   // to change. Inspect the same pixels rather than relying on a color key.
   material.fragmentShader=source.replace('gl_FragColor=sRGBTransferEOTF(vec4(lit,1.));',
     'gl_FragColor=(kind==0.||kind==4.||kind==5.)&&abs(n.y)<.72?vec4(1.,0.,0.,1.):vec4(0.,0.,0.,1.);')
   if(material.fragmentShader===source)throw Error('Mask anchor missing')
   material.needsUpdate=true;const mask=render();material.fragmentShader=source;material.needsUpdate=true
   const textures=[]
   function mapWith(channels){
     const data=map.image.data.slice()
     for(let i=0;i<data.length;i+=4)for(const [channel,value] of channels)data[i+channel]=value
     const copy=new T.DataTexture(data,map.image.width,map.image.height);copy.wrapS=copy.wrapT=T.RepeatWrapping
     copy.generateMipmaps=true;copy.magFilter=T.LinearFilter;copy.minFilter=T.LinearMipmapLinearFilter;copy.needsUpdate=true;textures.push(copy)
     u.pcAsphalt.value=copy;return render()
   }
   const neutral=mapWith([[0,128],[1,128],[2,128],[3,255]])
   const normalsOff=mapWith([[0,128],[1,128]]),roughOff=mapWith([[2,128]]),aoOff=mapWith([[3,255]])
   u.pcAsphalt.value=map
   // The actual menu controls must independently affect actual wall pixels.
   const bySwitch={}
   for(const name of ['pcNormalMap','pcRoughnessMap','pcMaterialAO','pcParallaxFx']){
     u[name].value=0;bySwitch[name]=delta(full,render(),mask);u[name].value=1
   }
   for(const name of ['pcNormalMap','pcRoughnessMap','pcMaterialAO'])u[name].value=0
   const detailOff=delta(compact,render(),mask)
   for(const name of ['pcNormalMap','pcRoughnessMap','pcMaterialAO'])u[name].value=1
   // Rotate the packed scene and camera together: the view of its walls
   // is preserved, but the world lamp incidence and mapped axes differ.
   pose(Math.PI*.5);u.pcFacadeDetail.value=0;const sideBase=render()
   u.pcFacadeDetail.value=1;const sideRelief=render()
   pose(0,80);u.pcFacadeDetail.value=0;const farBase=render();u.pcFacadeDetail.value=1;const farRelief=render()
   pose();toggle(false,false);const restored=render()
   // Isolate invalid derivatives under the real helper. The constant
   // shader colour must survive exactly, with no division by zero/sample.
   const fixture=new T.Scene(),fixtureMat=new T.ShaderMaterial({
     uniforms:{pcAsphalt:U(textures[0]),rough:U(u.rough.value),pcNormalMap:U(1),pcRoughnessMap:U(1),pcMaterialAO:U(1),pcParallaxFx:U(1),mode:U(0)},side:T.DoubleSide,
     vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
     fragmentShader:'uniform sampler2D rough; uniform float mode;\n'+pcCityAsphaltGLSL+pcFacadeReliefGLSL+`
       void main(){
         vec3 base=vec3(.31,.44,.58),world=vec3(0.,0.,2.);
         vec3 p=mode>.5?pcFacadeRelief(base,world,vec3(1.,0.,0.),vec3(1.,0.,0.),0.,8.,0.):base;
         gl_FragColor=vec4(p,1.);
       }`})
   fixture.add(new T.Mesh(new T.PlaneGeometry(2,2),fixtureMat))
   const safe=renderFixture(0),degenerate=renderFixture(1)
   function renderFixture(mode){
     fixtureMat.uniforms.mode.value=mode;r.render(fixture,cam);const p=new Uint8Array(4);r.readRenderTargetPixels(screen,3,3,1,1,p);return [...p]
   }
   const result={bySwitch,detailOff,relief:delta(compact,full,mask),stockRollback:delta(stock,restored),neutral:delta(compact,neutral,mask),
     normals:delta(full,normalsOff,mask),roughness:delta(full,roughOff,mask),ao:delta(full,aoOff,mask),side:delta(sideBase,sideRelief),far:delta(farBase,farRelief),
     safe,degenerate,draws:[stock.draw,full.draw],tris:[stock.tris,full.tris],error:r.getContext().getError()}
   textures.forEach(t=>t.dispose());geometry.dispose();material.dispose();fixtureMat.dispose();fixture.children[0].geometry.dispose();screen.dispose();r.dispose();return result
 })
 console.log(JSON.stringify({result,errs}));assert.deepEqual(errs,[])
 for(const row of Object.values(result.bySwitch))assert(row.changed>50&&row.excluded===0)
 assert.equal(result.detailOff.changed,0)
 assert(result.relief.changed>100&&result.relief.excluded===0)
 assert.equal(result.stockRollback.changed,0)
 // Neutral map also changes the rig's unrelated kind11 deck detail,
 // so only check the allowed facade subset for this control.
 assert.equal(result.neutral.changed,0)
 assert(result.normals.changed>100&&result.roughness.changed>10&&result.ao.changed>100)
 assert(result.side.changed>100&&result.far.changed===0)
 assert.deepEqual(result.safe,result.degenerate)
 assert.equal(result.draws[0],result.draws[1]);assert.equal(result.tris[0],result.tris[1]);assert.equal(result.error,0)
}finally{await browser?.close();server.close()}
