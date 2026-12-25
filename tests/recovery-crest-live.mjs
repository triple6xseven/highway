// Offscreen WebGL acceptance: actual game cars + leaderboard ghost, no game/net input.
// CHROMIUM_PATH=... node tests/recovery-crest-live.mjs ; CREST_PROOF_DIR is optional.
import assert from 'node:assert/strict'
import {readFile,mkdir} from 'node:fs/promises'
import {dirname,join,basename} from 'node:path'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
const root=dirname(dirname(fileURLToPath(import.meta.url))),origin='http://127.0.0.1'
const proof=process.env.CREST_PROOF_DIR
if(proof)await mkdir(proof,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,
  args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--num-raster-threads=1'],
  env:{...process.env,LP_NUM_THREADS:'1'}})
try{
  const page=await browser.newPage({viewport:{width:840,height:460}}),errors=[]
  page.on('pageerror',err=>errors.push(String(err)))
  page.on('console',m=>{if(/Shader Error|INVALID_(?:OPERATION|VALUE|ENUM)|GL_OUT_OF_MEMORY|Context Lost/i.test(m.text()))errors.push(m.text())})
  await page.route('**/*',async r=>{
    const url=new URL(r.request().url()),path=url.pathname
    if(url.origin!==origin)return r.abort()
    if(path==='/')return r.fulfill({contentType:'text/html',body:
      '<style>*{box-sizing:border-box;margin:0}canvas{display:block}#hud{position:absolute;inset:0}</style>'+
      '<link rel="stylesheet" href="/src/pass-boards.css"><script type=importmap>{"imports":{"three":"/three/three.module.js"}}</script><div id="hud"></div>'})
    if(!/^\/(?:three|src)\/(?:[\w-]+\/)*[\w.-]+\.(?:js|css|json)$/.test(path))return r.abort()
    const file=path.startsWith('/three/')?'node_modules/three/build/'+basename(path):path.slice(1)
    return r.fulfill({contentType:path.endsWith('css')?'text/css':path.endsWith('.json')?'application/json':'text/javascript',body:await readFile(join(root,file))})
  })
  await page.goto(origin)
  const {baseline,phases}=await page.evaluate(async()=>{
    const T=await import('three'),{createRecoveryCrests}=await import('/src/recovery-crest.js')
    const {makeCar}=await import('/src/cars.js'),{leaderCar}=await import('/src/leader-car.js')
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,840/460,.1,100),renderer=new T.WebGLRenderer({antialias:true})
    renderer.setSize(840,460);document.body.appendChild(renderer.domElement)
    scene.background=new T.Color(0x302746);scene.fog=new T.Fog(0x302746,28,58)
    const floor=new T.Mesh(new T.PlaneGeometry(90,90),new T.MeshBasicMaterial({color:0x493653}))
    floor.rotation.x=-Math.PI/2;scene.add(floor)
    const grid=new T.GridHelper(80,40,0x765276,0x57445f);grid.position.y=.007;scene.add(grid)
    const hero=makeCar(0x85a4e1,'hero',32)
    hero.userData.customize(0x85a4e1,false,0xd7b8bf,'AWA')
    hero.position.x=-1.4;scene.add(hero)
    const fx=createRecoveryCrests(),pacer=leaderCar({},camera,fx)
    const tape={variant:28,leader:{name:'AFTERGLOW'}},player={x:hero.position.x,z:0}
    const live={variant:28,metric:'time',gap:7,separation:7,a:27,b:0,x:1.9,z:-7,altitude:0,
      rack:{frontSpin:.5,rearSpin:1},steer:.25,roll:.1,brake:.17,airPitch:0,azimuth:.1,tape}
    window.crestFrame=(view,rem)=>{
      camera.position.set(view?5:0,view?2.4:2.95,view?5.9:7);camera.lookAt(0,1.3,-1.9);camera.updateMatrixWorld()
      live.recoveryFx=rem
      fx.draw(scene,0,hero,rem)
      pacer.draw(scene,live,player,null,840,460)
      renderer.render(scene,camera)
      const sprites=scene.children.filter(n=>n.isSprite)
      const ghost=sprites.find(n=>n.position.x>0)
      let gap=null
      if(ghost){
        const p=ghost.position.clone().addScaledVector(new T.Vector3(0,1,0).applyQuaternion(camera.quaternion),ghost.scale.y*.5).project(camera)
        const plate=document.getElementById('ghostPlate')
        if(!plate.hidden)gap=(1-p.y)*230-plate.getBoundingClientRect().bottom
      }
      return {textures:renderer.info.memory.textures,draws:renderer.info.render.calls,count:sprites.length,gap}
    }
    const baseline=crestFrame(0,0),phases=[.9,.76,.53,.1,0].map(t=>crestFrame(0,t))
    window.crestDispose=()=>{fx.dispose();renderer.render(scene,camera);return renderer.info.memory.textures}
    return {baseline,phases}
  })
  for(const [i,p] of phases.entries()){
    assert.equal(p.textures,baseline.textures+1,'all poses share one sampler backing')
    assert.equal(p.draws,baseline.draws+(i===4?0:2));assert.equal(p.count,i===4?0:2)
  }
  for(const view of [0,1]){
    const state=await page.evaluate(view=>crestFrame(view,.51),view)
    assert(state.gap>=0&&state.gap<36,'guardian/nameplate separation: '+JSON.stringify(state))
    if(proof)await page.screenshot({path:join(proof,'recovery-'+view+'.png')})
    console.log('View '+view+': '+state.gap.toFixed(1)+'px between ghost crest and nameplate')
  }
  assert.equal(await page.evaluate(()=>crestDispose()),baseline.textures)
  assert.deepEqual(errors,[])
  console.log('WebGL: one texture for two cars/three poses, two incremental draws, none after event, all textures released.')
}finally{await browser.close()}
