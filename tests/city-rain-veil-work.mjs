// Real City geometry and camera, fixed Ultra/FXAA. Compare full scene pixels
// at one deterministic instant; report visible fog paths, not hardware FPS.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {build,preview} from 'vite'
const root=fileURLToPath(new URL('../',import.meta.url)),outDir=root+'.local/city-rain-veil'
const old=execFileSync('git',['show','7565fd6:src/city/paving.js'],{cwd:root,encoding:'utf8'})
const veil=source=>source.slice(source.indexOf('  vec3 veil('),source.indexOf('  vec3 fogCity('))
const before=veil(old)
const id='virtual:city-weather-fixture'
await build({root,base:'./',logLevel:'error',build:{outDir,rolldownOptions:{input:id}},plugins:[{name:'fixture',resolveId(s){if(s===id)return '\0'+id},load(s){if(s==='\0'+id)return `
import * as T from 'three';import {makeWorld} from '/src/world.js';import {City} from '/src/city/drive.js';import {normalizeGraphics} from '/src/graphics.js';import {setWeather} from '/src/conditions.js';window.fixture={T,makeWorld,City,normalizeGraphics,setWeather};`},generateBundle(_,bundle){const file=Object.values(bundle).find(x=>x.isEntry).fileName;this.emitFile({type:'asset',fileName:'index.html',source:`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0}canvas{position:fixed;inset:0;width:100%;height:100%}</style><canvas id="road"></canvas><canvas id="dashboard"></canvas><script type="module" src="./${file}"></script>`})}}]})
const server=await preview({root,configFile:false,base:'./',logLevel:'error',build:{outDir},preview:{host:'127.0.0.1',port:0}})
let browser
try{
  const [url]=server.resolvedUrls.local,origin=new URL(url).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const ctx=await browser.newContext({viewport:{width:448,height:207},deviceScaleFactor:1,serviceWorkers:'block'});await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/.test(m.text()))errors.push(m.text());if(m.text().startsWith('fixture:'))console.log(m.text())})
  await p.goto(url);await p.waitForFunction(()=>window.fixture)
  const rows=await p.evaluate(async before=>{
    const {T,makeWorld,City,normalizeGraphics,setWeather}=fixture
    const gfx=normalizeGraphics({adaptiveQuality:false,aa:'fxaa',effects:'full'}),w=await makeWorld(document.querySelector('#road'),document.querySelector('#dashboard'),null,{ios:true,android:false,tier:'standard'},gfx,'ultra')
    const r=w.renderer,gl=r.getContext(),render=r.render.bind(r);let scene,cam
    // Freeze the actual City draw list and camera, not an isolated GLSL ramp.
    r.render=(o,c)=>{if(o.isScene&&c.isPerspectiveCamera){scene=o;cam=c}return render(o,c)}
    let t;const all=new Map()
    try{
      const city=new City(668,31,'sport');city.travel('glass');setWeather(city,'rain');city.time=32
      const end=performance.now()+90000
      while(w.requestCityVisuals()!=='ready'){if(w.cityVisualStatus==='failed'||performance.now()>end)throw Error('City preparation failed');await new Promise(ok=>setTimeout(ok,15))}
      console.log('fixture: City ready')
      const width=448,height=207;t=new T.WebGLRenderTarget(width,height)
      function diff(a,b){let pixels=0,max=0;for(let i=0;i<a.length;i+=4){const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));if(d){pixels++;max=Math.max(max,d)}}return {pixels,max}}
      function compare(view,weather){setWeather(city,weather);w.draw(city,false,view,0,0,false)
        const seen=[];scene.traverseVisible(o=>{const m=o.material,s=m?.fragmentShader;if(!s?.includes('veil(lit,dist,v)')&&!s?.includes('veil(fogCity(color,dist),dist,v)'))return
          if(!all.has(m)){
            const i=s.indexOf('  vec3 veil('),j=s.indexOf('  vec3 fogCity(');if(i<0||j<i)throw Error('No production fog shader')
            const old=m.clone(),mark=m.clone();old.uniforms=m.uniforms;mark.uniforms={...m.uniforms,proofLane:{value:0}}
            old.fragmentShader=s.slice(0,i)+before+s.slice(j)
            mark.fragmentShader='uniform float proofLane;\n'+s.replace('    if(storm.z<.002||abyss>.99||range<=6.)return c;',`    if(storm.z>=.002&&abyss<=.99){
              bool above=world.y-cameraPosition.y>=33.,distant=range>=.82*reach;
              if(proofLane<.5?(range<=6.||above&&distant):(range>6.&&above&&!distant))return vec3(1.,.017,.943);
            }\n    if(storm.z<.002||abyss>.99||range<=6.)return c;`)
            if(!mark.fragmentShader.includes('if(proofLane<.5?'))throw Error('Missing fog marker')
            all.set(m,{old,mark})
          }seen.push([o,m])
        });if(!seen.length)throw Error('No City materials')
        const draw=(which,lane=0)=>{for(const [o,m] of seen){o.material=which?all.get(m)[which]:m;if(which==='mark')o.material.uniforms.proofLane.value=lane}
          r.setRenderTarget(t);render(scene,cam);const a=new Uint8Array(width*height*4);r.readRenderTargetPixels(t,0,0,width,height,a);return a}
        try{const a=draw('old'),b=draw(null),repeat=diff(a,draw('old')),two=diff(b,draw('mark',0)).pixels,one=diff(b,draw('mark',1)).pixels
          const row={view,weather,changed:diff(a,b),repeat,two,one,omittedSines:2*two+one,testBuffer:[width,height],error:gl.getError(),quality:w.report().quality};console.log('fixture: '+JSON.stringify(row));return row
        }finally{for(const [o,m] of seen)o.material=m;r.setRenderTarget(null)}
      }
      return [compare('bonnet','rain'),compare('chase','rain'),compare('bonnet','clear')]
    }finally{for(const {old,mark} of all.values()){old.dispose();mark.dispose()}t?.dispose();w.dispose()}
  },before)
  assert.deepEqual(errors,[]);for(const row of rows){assert.equal(row.error,0);assert.equal(row.quality,'ultra');assert.equal(row.repeat.pixels,0);assert.equal(row.changed.max,0,row.view)}assert(rows[0].omittedSines>1000&&rows[1].omittedSines>1000);assert.equal(rows[2].omittedSines,0)
}finally{await browser?.close();await server.close()}
