// Actual recorded ghost + actual lens resolve + DOM nameplate, in both
// landscape and portrait. No external records, inputs, or GPU FPS claims.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {createServer} from 'vite'
const root=fileURLToPath(new URL('../',import.meta.url)),modules=fileURLToPath(new URL('../',import.meta.resolve('vite/package.json')))
const server=await createServer({root,cacheDir:root+'.local/ghost-optics',logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null,fs:{allow:[root,modules]}}})
let browser
try{
  await server.listen();const [url]=server.resolvedUrls.local
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(/Shader Error|INVALID_(OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY/i.test(m.text()))errors.push(m.text())})
  await page.route('**/*',r=>!r.request().url().startsWith(url)?r.abort():r.request().url()===url+'ghost'?r.fulfill({contentType:'text/html',body:'<!doctype html><style>*{box-sizing:border-box;margin:0}canvas{display:block}#hud{position:absolute;inset:0}</style><link rel="stylesheet" href="/src/pass-boards.css"><div id="hud"></div>'}):r.continue())
  await page.goto(url+'ghost')
  const rows=await page.evaluate(async()=>{
    const [T,{makeLens},{leaderCar}]=await Promise.all([import('/node_modules/three/build/three.module.js'),import('/src/lens.js'),import('/src/leader-car.js')])
    const r=new T.WebGLRenderer(),gl=r.getContext(),stats=[]
    document.body.append(r.domElement)
    for(const [w,h] of [[896,414],[414,896]]){
      const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,w/h,.1,100),lens=makeLens(r)
      scene.background=new T.Color(0x302746);scene.fog=new T.Fog(0x302746,28,58)
      r.setSize(w,h,false);lens.storm(new T.Vector4(),new T.Vector4());lens.resize(w,h,'auto','none',false)
      const pacer=leaderCar({},camera,undefined,undefined,lens.projectOptics,()=>lens.activeFisheye()!==0)
      const tape={variant:28,leader:{name:'A rather long ghost nickname'}},player={x:0,z:0}
      const live={variant:28,metric:'time',gap:7,separation:7,a:27,b:0,x:w<h?1.35:2.1,z:-7,altitude:0,
        rack:{frontSpin:.5,rearSpin:1},steer:.25,roll:.1,brake:.17,airPitch:0,azimuth:.1,tape}
      for(const [mode,opts] of [
        ['stock',{fisheye:false,fisheyeOG:false}],['og',{fisheye:false,fisheyeOG:true,fisheyeStrength:1}],
        ['inverse',{fisheye:false,fisheyeOG:true,fisheyeStrength:-.6}],['wide',{fisheye:true,fisheyeOG:false,fisheyeWideStrength:.7}]
      ]){
        lens.setOptics(opts);camera.fov=lens.framedFov(54)
        camera.position.set(0,2.95,7);camera.lookAt(0,1.3,-1.9);camera.rotateZ(.22);camera.updateProjectionMatrix();camera.updateMatrixWorld()
        pacer.draw(scene,live,player,null,w,h)
        lens.draw(scene,camera,0)
        const tag=document.getElementById('ghostPlate')
        if(tag.hidden)throw Error('missing ghost label '+mode+' '+w)
        const pos=tag.getBoundingClientRect()
        const body=new T.Vector3(live.x,.72,live.z).project(camera),roof=new T.Vector3(live.x,1.85,live.z).project(camera)
        const oldX=(1+body.x)*w*.5,oldY=(1-roof.y)*h*.5
        lens.projectOptics(body);lens.projectOptics(roof)
        const x=Math.round((1+body.x)*w*.5),y=Math.round((1-roof.y)*h*.5)
        stats.push({w,h,mode,oldOffset:Math.hypot(oldX-x,oldY-y),anchorError:Math.hypot(pos.left+pos.width*.5-x,pos.bottom-y),width:pos.width,height:pos.height,compact:tag.classList.contains('compactLensPlate'),error:gl.getError()})
      }
      pacer.dispose();lens.releaseGPU()
    }
    r.dispose();return stats
  })
  console.log(JSON.stringify(rows));assert.deepEqual(errors,[])
  assert(rows.filter(row=>row.mode!=='stock').some(row=>row.oldOffset>12))
  for(const row of rows){
    assert(row.anchorError<1.6,JSON.stringify(row));assert.equal(row.error,0)
    assert.equal(row.compact,row.mode!=='stock')
    if(row.compact){assert(row.width<=136);assert(row.height<=19.1)}
  }
}finally{await browser?.close();await server.close()}
