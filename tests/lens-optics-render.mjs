// Fixed WebGL scene, not a phone FPS benchmark. Optional strict legacy A/B:
// LENS_BASE_REF=95d76c98 node tests/lens-optics-render.mjs
import assert from 'node:assert/strict'
import http from 'node:http'
import {readFile} from 'node:fs/promises'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {execFileSync} from 'node:child_process'
import {chromium} from 'playwright'
const root=fileURLToPath(new URL('../',import.meta.url))
const base=process.env.LENS_BASE_REF
if(base&&!/^[0-9a-f]{7,40}$/.test(base))throw Error('Use an exact Git object ID for LENS_BASE_REF')
const old=base&&execFileSync('git',['show',base+':src/lens.js'],{cwd:root})
const server=http.createServer(async(req,res)=>{
  try{
    if(req.url==='/'){res.setHeader('content-type','text/html');res.end('<!doctype html><canvas></canvas><script type=importmap>{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>');return}
    if(!/^\/(?:src|node_modules)\//.test(req.url)||req.url.includes('..'))throw Error()
    res.setHeader('content-type','text/javascript')
    res.end(req.url==='/src/legacy-lens.js'&&old?old:await readFile(path.join(root,req.url)))
  }catch{res.writeHead(404);res.end()}
})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
let browser
try{
  const origin='http://127.0.0.1:'+server.address().port
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--enable-webgl','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const context=await browser.newContext({serviceWorkers:'block'}),errors=[]
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin&&r.request().method()==='GET'&&r.request().resourceType()!=='media'?r.continue():r.abort())
  await context.routeWebSocket('**/*',s=>s.close())
  const page=await context.newPage()
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|FRAMEBUFFER_INCOMPLETE/i.test(m.text()))errors.push(m.text())})
  await page.goto(origin)
  const rows=await page.evaluate(async useLegacy=>{
    const T=await import('three'),{makeLens}=await import('/src/lens.js')
    const {makeLens:legacy}=useLegacy?await import('/src/legacy-lens.js'):{}
    const canvas=document.querySelector('canvas'),r=new T.WebGLRenderer({canvas,alpha:false,depth:false}),gl=r.getContext()
    const camera=new T.OrthographicCamera(-1,1,1,-1,.1,3);camera.position.z=1
    const scene=new T.Scene(),mat=new T.ShaderMaterial({uniforms:{pattern:{value:0},ink:{value:new T.Vector3()}},
      vertexShader:'varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec2 p;uniform vec3 ink;uniform int pattern;void main(){
        vec3 color=ink;
        if(pattern==0){
          float tile=mod(floor(19.*p.x)+floor(11.*p.y),2.);
          color=mix(vec3(.045,.09,.16),vec3(.62,.44,.28),tile);
        }else if(pattern==2){
          color=(p.x>.41&&p.x<.59)?ink:vec3(0.);
        }else if(pattern==3){
          color=distance(p,vec2(.84,.33))<.021?vec3(1.):vec3(0.);
        }
        gl_FragColor=vec4(color,1.);
      }`})
    const plane=new T.PlaneGeometry(2,2);scene.add(new T.Mesh(plane,mat))
    const rows=[]
    for(const mobile of [false,true])for(const [w,h] of [[320,180],[141,285]]){
      r.setSize(w,h,false)
      const l=makeLens(r,{mobileSafePc:mobile}),ref=legacy?.(r,{mobileSafePc:mobile})
      for(const lens of [l,ref])lens?.storm(new T.Vector4(0,0,0,0),new T.Vector4(0,0,0,0))
      function draw(lens,pc,opts,pattern=0,ink=[0,0,0],controls=null,aa='none',quality='auto',rush=0){
        mat.uniforms.pattern.value=pattern;mat.uniforms.ink.value.fromArray(ink)
        if(opts)lens.setOptics(opts)
        lens.resize(w,h,quality,aa,pc,false,controls??{bloom:false})
        lens.draw(scene,camera,rush)
        const buf=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,buf)
        if(gl.getError()!==0)throw Error('WebGL read failed')
        return {buf,calls:r.info.render.calls}
      }
      function metrics(a,b){
        let changed=0,centre=0,blackEdges=0,green=0
        for(let i=0;i<a.buf.length;i+=4){
          const x=i/4%w,y=Math.floor(i/4/w)
          const d=[0,1,2].some(j=>a.buf[i+j]!==b.buf[i+j])
          const xd=2*x+1-w,yd=2*y+1-h
          if(d){changed++;if((xd*xd+yd*yd)/(w*w+h*h)<.1)centre++}
          green+=a.buf[i+1]!==b.buf[i+1]
          if((x===0||x===w-1||y===0||y===h-1)&&Math.max(...b.buf.subarray(i,i+3))<10)blackEdges++
        }
        return {changed,centre,green,blackEdges}
      }
      const off={fisheyeOG:false,aberration:false},stock=draw(l,false)
      const legacyChange=ref&&metrics(draw(ref,false),stock).changed
      // Guard the real FXAA rush + bloom path, not just a nearest-filtered fixture.
      const legacyUltra=ref&&metrics(draw(ref,false,null,0,[0,0,0],null,'fxaa','ultra',.7),
                                     draw(l,false,null,0,[0,0,0],null,'fxaa','ultra',.7)).changed
      const fish=draw(l,false,{fisheyeOG:true}),fringe=draw(l,false,{fisheyeOG:false,aberration:true})
      const both=draw(l,false,{fisheyeOG:true}),restore=draw(l,false,off)
      const pcDefault=draw(l,true),pcFish=draw(l,true,{fisheyeOG:true}),pcBoth=draw(l,true,{aberration:true})
      const center=out=>Array.from(out.buf.slice((Math.floor(h/2)*w+Math.floor(w/2))*4,(Math.floor(h/2)*w+Math.floor(w/2))*4+3))
      const inks=[[19/255,80/255,164/255],[.54,.085,.38],[.06,.53,.27]]
      const palette=inks.map(c=>{
        const original=center(draw(l,false,off,1,c)),neutral=center(draw(l,true,null,1,c)),retired=center(draw(l,true,{aces:true},1,c,{bloom:false,filmic:true,saturation:125}))
        return {original,neutral,retired}
      })
      const mobileBloom=mobile?metrics(draw(l,false,off,0,[0,0,0],{bloom:true},'fxaa','ultra'),draw(l,true,off,0,[0,0,0],{bloom:true},'fxaa','ultra')).changed:0
      const highlights=[[.8,.4,.2],[1,.5,.25],[2,1,.5],[6,3,1.5]].map(c=>center(draw(l,true,off,1,c)))
      const glow=draw(l,true,off,2,[4,4,4],{bloom:true}),colored=draw(l,true,off,2,[0,4,4],{bloom:true})
      let warmFringe=0,redLeak=0
      for(let x=0;x<w;x++){
        if((x+.5)/w>.41&&(x+.5)/w<.59)continue
        const i=(Math.floor(h/2)*w+x)*4
        warmFringe=Math.max(warmFringe,glow.buf[i]-glow.buf[i+2])
        redLeak=Math.max(redLeak,colored.buf[i])
      }
      const marker=draw(l,false,{fisheyeOG:true},3),anchor={x:.68,y:-.34,z:.55}
      l.projectOptics(anchor)
      let sumX=0,sumY=0,pixels=0
      for(let i=0;i<marker.buf.length;i+=4)if(marker.buf[i]>140){
        sumX+=(i/4%w)+.5;sumY+=Math.floor(i/4/w)+.5;pixels++
      }
      const labelError=Math.hypot(sumX/pixels-(1+anchor.x)*w*.5,sumY/pixels-(1+anchor.y)*h*.5)
      const positive=draw(l,false,{fisheyeOG:true,fisheyeStrength:16,aberration:false})
      const negative=draw(l,false,{fisheyeOG:true,fisheyeStrength:-16})
      l.setOpticsContext(false)
      const title=draw(l,false),subject=new T.Vector4(.35,.2,.77,.8)
      l.setTitleTape(true,2,subject)
      const tape=draw(l,false)
      let protectedMoves=0,outsideMoves=0
      for(let i=0;i<stock.buf.length;i+=4){
        const x=(i/4%w+.5)/w,y=(Math.floor(i/4/w)+.5)/h
        const moved=(stock.buf[i]>130)!==(tape.buf[i]>130)
        if(moved){if(x>=subject.x&&x<=subject.z&&y>=subject.y&&y<=subject.w)protectedMoves++;else outsideMoves++}
      }
      l.setTitleTape(false)
      const titleRestore=draw(l,false)
      l.setOpticsContext(true)
      const back=draw(l,false)
      const cleanRide=draw(l,false,off)
      l.setRideTape(true,2)
      const ride=draw(l,false),rideMode=l.activeRideTape()&&!l.activeTitleTape()
      let rideMoves=0
      for(let i=0;i<ride.buf.length;i+=4)rideMoves+=(cleanRide.buf[i]>130)!==(ride.buf[i]>130)
      const rideBright=draw(l,false,off,1,[.5,.5,.5])
      let rideEdgeMin=255
      for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(x===0||y===0||x===w-1||y===h-1){
        const i=(y*w+x)*4
        rideEdgeMin=Math.min(rideEdgeMin,rideBright.buf[i],rideBright.buf[i+1],rideBright.buf[i+2])
      }
      const ridePc=draw(l,true,off,1,[.5,.5,.5]),rideBack=draw(l,false)
      l.setRideTape(false)
      const cleanPc=draw(l,true,off,1,[.5,.5,.5])
      const pcRideChanged=metrics(cleanPc,ridePc).changed,rideRebuildDelta=metrics(ride,rideBack).changed
      const rideRestore=draw(l,false)
      const rideTape={mode:rideMode,pcRideChanged,rideRebuildDelta,moves:rideMoves,edgeMin:rideEdgeMin,changed:metrics(cleanRide,ride).changed,restore:metrics(cleanRide,rideRestore).changed,calls:ride.calls}
      const extremes={positive:metrics(stock,positive),negative:metrics(stock,negative),
        distinct:metrics(positive,negative).changed,title:metrics(stock,title).changed,
        tape:metrics(stock,tape).changed,protectedMoves,outsideMoves,titleRestore:metrics(stock,titleRestore).changed,
        back:metrics(negative,back).changed,tapeCalls:tape.calls}
      rows.push({extremes,rideTape,mobile,w,h,labelError,legacyChange,legacyUltra,fish:metrics(stock,fish),fringe:metrics(stock,fringe),
        both:metrics(fish,both),restore:metrics(stock,restore).changed,pcFish:metrics(pcDefault,pcFish).changed,
        pcFringe:metrics(pcFish,pcBoth).changed,calls:[stock,fish,fringe,both,pcDefault,pcFish,pcBoth].map(a=>a.calls),
        palette,highlights,warmFringe,redLeak,mobileBloom})
      l.releaseGPU();ref?.releaseGPU()
    }
    plane.dispose();mat.dispose();r.dispose();return rows
  },!!base)
  assert.deepEqual(errors,[])
  for(const row of rows){
    console.log(JSON.stringify(row))
    const {mobile,w,h,legacyChange,legacyUltra,fish,fringe,both,restore,pcFish,pcFringe,calls,palette,highlights,warmFringe,redLeak,mobileBloom}=row
    const ex=row.extremes
    assert(ex.positive.changed>w*h*.1&&ex.negative.changed>w*h*.1&&ex.distinct>w*h*.1)
    assert.equal(ex.positive.blackEdges,0);assert.equal(ex.negative.blackEdges,0)
    assert.equal(ex.title,0);assert.equal(ex.titleRestore,0);assert.equal(ex.back,0)
    assert(ex.tape>w*h*.5&&ex.outsideMoves>0);assert.equal(ex.protectedMoves,0)
    assert.equal(ex.tapeCalls,2)
    const ride=row.rideTape
    assert(ride.mode&&ride.changed>w*h*.9,'ride VHS reaches the full frame')
    assert.equal(ride.moves,0,'ride VHS never changes checkerboard geometry')
    assert.equal(ride.restore,0);assert.equal(ride.calls,2)
    assert.equal(ride.rideRebuildDelta,0,'active VHS survives a PC on/off shader rebuild')
    assert(ride.pcRideChanged>w*h*.9,'active VHS remains visible inside PC resolve')
    assert(ride.edgeMin>120,'no black borders in ride VHS')
    assert.equal(mobileBloom,0)
    assert(row.labelError<1,'DOM anchor projects onto the warped marker within one physical pixel')
    if(base){assert.equal(legacyChange,0);assert.equal(legacyUltra,0)}
    assert.equal(restore,0);assert.equal(fish.blackEdges,0);assert.equal(fringe.blackEdges,0)
    assert(fish.changed>w*h*.1);assert(pcFish>w*h*.1);assert(fringe.changed>100&&both.changed>100&&pcFringe>100)
    assert.equal(fringe.green,0);assert.equal(fringe.centre,0)
    assert(calls.every(c=>c===2),'no additional optical passes')
    for(const {original,neutral,retired} of palette){
      assert(Math.max(...neutral.map((v,i)=>Math.abs(v-original[i])))<=1,'SDR palette preserved')
      assert.deepEqual(retired,neutral,'retired ACES/saturation cannot change pixels')
    }
    // Mobile's normalized scene target is not an HDR format.
    if(!mobile){
      assert(highlights.every((v,i)=>!i||v[0]>highlights[i-1][0]),'highlight hierarchy')
      const linear=u=>((u/255+.055)/1.055)**2.4
      for(const v of highlights){
        assert(Math.abs(linear(v[1])/linear(v[0])-.5)<.013,'linear G:R ratio')
        assert(Math.abs(linear(v[2])/linear(v[0])-.25)<.013,'linear B:R ratio')
      }
    }
    if(!mobile)assert(warmFringe>=1&&redLeak===0,'HDR halation on white lamps only')
    else assert.equal(warmFringe,0,'compact uses stock neutral bloom')
  }
}finally{await browser?.close();server.close()}
