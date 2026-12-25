// Actual City scene, depth-tested sky and chase camera. The alternate shader is
// the pre-optimization source. Fixed A/B/A frames; no GPU timing or phone claim.
// CHROMIUM_EXECUTABLE=/path/to/chrome node tests/city-sky-native-work.mjs --native
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {chromium,devices} from 'playwright'
import {createServer} from 'vite'
import {realpath} from 'node:fs/promises'

const root=fileURLToPath(new URL('../',import.meta.url)),dependencies=await realpath(root+'node_modules')
const source=execFileSync('git',['cat-file','blob','4e7ff05fc0bf3544cc10e761e2f1cb7504a5ee28'],{cwd:root,encoding:'utf8'})
const old=source.match(/const dome=ocean\+`([\s\S]*?)\n`/)?.[1]
assert(old)
const server=await createServer({root,cacheDir:root+'.local/sky-vite',configFile:false,logLevel:'error',plugins:[{name:'read-frozen-city',transform(code,id){
  if(id===root+'src/city/air.js'){
    const at='scene.add(sky)';assert(code.includes(at))
    return code.replace(at,at+';Object.assign(window.citySkyProbe,{scene,sky,old:ocean+'+JSON.stringify(old)+'})')
  }
}}],server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[root,dependencies]}}})
let browser
try{
  await server.listen();const url=server.resolvedUrls.local[0],origin=new URL(url).origin
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const {defaultBrowserType,...phone}=devices['iPhone 11 Pro Max landscape']
  const ctx=await browser.newContext({...phone,viewport:{width:896,height:414},deviceScaleFactor:1,serviceWorkers:'block'})
  await ctx.route('**/*',q=>new URL(q.request().url()).origin===origin&&q.request().resourceType()!=='media'&&q.request().method()==='GET'?q.continue():q.abort())
  await ctx.routeWebSocket('**/*',s=>s.close())
  await ctx.route('**/native-city-sky',q=>q.fulfill({contentType:'text/html',body:
    '<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><style>canvas{display:block;width:100vw;height:100vh}</style><canvas id="world"></canvas><div id="dash"></div>'}))
  const page=await ctx.newPage(),errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  await page.goto(url+'native-city-sky')
  await page.evaluate(async()=>{
    const [T,{makeWorld},{City},{normalizeGraphics},{setWeather}]=await Promise.all([
      import('/node_modules/three/build/three.module.js'),import('/src/world.js'),import('/src/city/drive.js'),
      import('/src/graphics.js'),import('/src/conditions.js')])
    window.citySkyProbe={Target:T.WebGLRenderTarget,Color:T.Color}
    const world=await makeWorld(document.querySelector('#world'),document.querySelector('#dash'),null,
      {ios:true,android:false,tier:'standard'},normalizeGraphics({adaptiveQuality:false,resolution:100,aa:'fxaa',effects:'full'}),'ultra')
    const r=world.renderer,draw=r.render.bind(r)
    r.render=(node,camera)=>{if(node===citySkyProbe.scene)citySkyProbe.camera=camera;return draw(node,camera)}
    const race=new City(23,29,'sport');race.time=22;setWeather(race,'clear')
    Object.assign(citySkyProbe,{world,r,race,setWeather})
    const end=performance.now()+120000
    for(let state;(state=world.requestCityVisuals())!=='ready';){
      if(state==='failed'||performance.now()>end)throw Error('City preparation: '+state)
      await new Promise(resolve=>setTimeout(resolve,12))
    }
    world.draw(race,false,'chase',0,0,false)
    if(!citySkyProbe.camera)throw Error('City chase camera was not drawn')
  })
  console.log('City chase camera ready');const native=process.argv.includes('--native')
  const results=[]
  for(const [name,x,z,azimuth,weather,large] of [
    ['live',null,null,null,{},false],['Asterion',-600,0,0,{},false],
    ['wet mist',-600,0,.4,{rain:.85,fog:.78,wet:.9},false],
    ['lightning reef seam',344,-840,.4,{rain:.8,fog:.48,flash:.85,direction:.3},false],
    ['Abyss Choir',0,-840,.12,{},true],['Abyss facing away',0,-840,3.14,{fog:.9},false]
  ]){
    const row=await page.evaluate(({name,x,z,azimuth,weather,large})=>{
      const {r,camera,Target,Color,scene,sky,old,world,race,setWeather}=citySkyProbe
      const frame=()=>world.draw(race,false,'chase',0,0,false)
      if(x!==null){
        if(!race.travel('orbital',0,{x,z,azimuth}))throw Error('Invalid City station: '+name)
        setWeather(race,Object.keys(weather).length?'rain':'clear')
        if(race.weather)Object.assign(race.weather,{rain:0,wet:0,fog:0,snow:0,flash:0,direction:0,...weather})
      }
      frame()
      const live=sky.material,u=live.uniforms,prior=live.clone(),tag=live.clone()
      prior.uniforms=tag.uniforms=u;prior.fragmentShader=old
      // Only count pixels reaching a new optimization. Previously existing
      // haze exits are not savings for this patch. Preserve opaque depth.
      const k=live.fragmentShader.indexOf('    if(h>.035){');if(k<0)throw Error('Missing star mask')
      tag.fragmentShader=live.fragmentShader.slice(0,k).replace(/gl_FragColor=sRGBTransferEOTF\(vec4\((?:haze|weatherHaze\(haze,h,clouds\)),1\.\)\);/g,'gl_FragColor=vec4(0.);')+`
      vec3 axis=normalize(vec3(-.171,.19,-1.));
      float r=length(ray-axis),stars=h>.035?star(uv*230.)+.41*star(uv*345.):0.;
      int flags=1+(stars<=0.?2:0)+(h>=.12?4:0)+(deep==1.?8:0)+(deep==1.||r>=.177?16:0);
      gl_FragColor=vec4(float(flags)/255.,1.,1.,1.);}`
      const width=large?3014:548,height=large?1393:253,t=new Target(width,height)
      const prev=r.getRenderTarget(),priorClear=r.getClearColor(new Color())
      const priorAlpha=r.getClearAlpha(),colors=new Map(),stats=[]
      function draw(mat){
        sky.material=mat;r.setRenderTarget(t);r.clear()
        const info=r.info.render,calls=r.info.autoReset?0:info.calls,tris=r.info.autoReset?0:info.triangles
        r.render(scene,camera);stats.push([info.calls-calls,info.triangles-tris])
        const bytes=new Uint8Array(width*height*4)
        r.readRenderTargetPixels(t,0,0,width,height,bytes)
        return bytes
      }
      try{
        const a=draw(prior),b=draw(live),aa=draw(prior);let changed=0,repeat=0,maxDelta=0
        for(let i=0;i<a.length;i+=4){let d=0;for(let j=i;j<i+4;j++)d=Math.max(d,Math.abs(a[j]-b[j]))
          changed+=d>0;maxDelta=Math.max(d,maxDelta);repeat+=aa[i]!==a[i]||aa[i+1]!==a[i+1]||aa[i+2]!==a[i+2]||aa[i+3]!==a[i+3]}
        scene.traverseVisible(o=>{if(o===sky||!o.material)return
          for(const m of Array.isArray(o.material)?o.material:[o.material]){if(!colors.has(m))colors.set(m,m.colorWrite);m.colorWrite=false}})
        r.setClearColor(0,0)
        const marker=draw(tag),hits=[0,0,0,0,0]
        for(let i=0;i<marker.length;i+=4)if(marker[i+1]===255&&marker[i+2]===255&&marker[i+3]===255)
          for(let bit=0;bit<5;bit++)hits[bit]+=(marker[i]>>bit)&1
        const [visible,twinkleCos,ridge,dry,disk]=hits
        return {name,width,height,deep:u.submerged.value,abyss:u.abyss.value,weather:u.storm.value.toArray(),flash:u.squall.value.y,
          stats:stats.slice(0,3),changed,repeat,maxDelta,visible,twinkleCos,ridgeSin:ridge*3,haloExp:dry*2,disk,glError:r.getContext().getError()}
      }finally{for(const [m,v] of colors)m.colorWrite=v;sky.material=live;r.setClearColor(priorClear,priorAlpha);r.setRenderTarget(prev);prior.dispose();tag.dispose();t.dispose()}
    },{name,x,z,azimuth,weather,large:large&&native})
    console.log(JSON.stringify(row));results.push(row)
  }
  for(const row of results){
    const {name}=row;assert.equal(row.glError,0)
    assert.deepEqual(row.stats[0],row.stats[1],name+' draw/triangle count');assert.deepEqual(row.stats[0],row.stats[2]);
    assert.equal(row.changed,0,name+' A/B');assert.equal(row.repeat,0,name+' A/A');assert(row.visible>1000,name)
    // The fraction occupied by the sun depends on camera aim and occlusion.
    assert(row.twinkleCos>row.visible*.95&&row.disk>0&&row.disk<=row.visible&&row.ridgeSin>100,name)
    if(name==='Asterion')assert(row.disk<row.visible,'visible sun pixels must still use the full disk')
    if(name==='Abyss Choir')assert(row.deep===1&&row.haloExp===row.visible*2,name)
    if(name==='lightning reef seam')assert(row.deep>0&&row.deep<1&&row.flash>0,name)
  }
  await page.evaluate(()=>citySkyProbe.world.dispose());assert.deepEqual(errors,[])
}finally{await browser?.close();await server.close()}
