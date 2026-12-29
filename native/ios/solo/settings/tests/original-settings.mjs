import {writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {normalizeAnalog,firstRunTouchOptions} from '../../../../../src/analog.js'
import {handlingFor,selectHandling,loadDriveProfile} from '../../../../../src/drive-profile.js'
import {normalizeGraphics,renderPlan} from '../../../../../src/graphics.js'
import {wideFisheyeFov,wideBarrelCoefficient,fisheyeFov} from '../../../../../src/lens-optics.js'
import {DEFAULT_CAMERA_ORDER,CAMERA_OPTIONS,nextCamera} from '../../../../../src/camera-presets.js'
import {interfaceSizes,controlInterfaceSize} from '../../../../../src/interface-size.js'
const root=fileURLToPath(new URL('../../../../../',import.meta.url))
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim()
assert.equal(git('rev-parse','HEAD:src'),'bdbde5d7dbbece7035d350a02891de8e59e17daf')
assert.equal(git('status','--porcelain','--','src','package.json','package-lock.json'),'')
const fresh=firstRunTouchOptions(null,null,true),keys=['steerSensitivity','throttleSensitivity','brakeSensitivity','steerCurve','steady','deadZone','speedAssist','counterAssist','lockAssist','padX','padY']
const profiles=['sport','classic','pro','noobies'], handling=[]
for(const h of profiles)for(const free of ['sport','pro','noobies'])for(const city of ['ordinary','adrenaline','downhill'])for(const length of [-5,-4,-3,-2,1600]){
  const saved={handling:h,freeHandling:free,adrenaline:city==='adrenaline',cityDownhill:city==='downhill'}
  handling.push({h,free,city,length,out:handlingFor(saved,length)})
}
const transitions=[]
for(const h of profiles)for(const free of ['sport','pro','noobies'])for(const newH of profiles){const s={handling:h,freeHandling:free};selectHandling(s,newH);transitions.push({h,free,newH,result:s.handling,newFree:s.freeHandling})}
const budget=[]
const device={ios:true,android:false,tier:'standard'}
for(const quality of ['auto','eco','high','ultra'])for(const target of ['auto','30','60','120','unlimited'])for(const aa of ['auto','none','fxaa','msaa'])for(const saver of [false,true])for(const pc of [false,true])for(const adaptiveQuality of [true,false])for(const resolution of [60,100,110]){
  const pos=budget.length;
  const g=normalizeGraphics({target,aa,saver,pc,adaptiveQuality,resolution,effects:['auto','low','full'][pos%3],reflections:['auto','simple','full'][Math.floor(pos/3)%3],shadows:['auto','near','off'][Math.floor(pos/9)%3]});
  // Retain full explicit native settings value plus exact original derived plan.
  const config={quality,target,aa,effects:g.effects,reflections:g.reflections,shadows:g.shadows,drawDistance:'auto',saver,pc,telemetry:false,adaptiveQuality,resolution};
  const p=renderPlan(device,quality,g);budget.push({config,expected:{target:p.target,eco:p.eco,scale:p.scale,cap:p.cap,phoneAuto:p.phoneAuto,iosWideHighAuto:p.iosWideHighAuto,pc:p.pc,lowFx:p.lowFx,resolution:p.resolution,aa:p.aa,shadows:p.shadows,simple:p.simple}})
}
// Deliberate all-auto wide iOS witness; no implicit reduction when lock is off.
for(const quality of ['auto','eco','high','ultra'])for(const adaptiveQuality of [false,true]){
 let g=normalizeGraphics({adaptiveQuality});let p=renderPlan(device,quality,g);let config={quality,target:'auto',aa:'auto',effects:'auto',reflections:'auto',shadows:'auto',drawDistance:'auto',saver:false,pc:false,telemetry:false,adaptiveQuality,resolution:100};budget.push({config,expected:{target:p.target,eco:p.eco,scale:p.scale,cap:p.cap,phoneAuto:p.phoneAuto,iosWideHighAuto:p.iosWideHighAuto,pc:p.pc,lowFx:p.lowFx,resolution:p.resolution,aa:p.aa,shadows:p.shadows,simple:p.simple}})
}
const optics=[]
for(const f of [28,42,54,60,75,90,120,139]){
  for(const strength of [0,1,25,70,100]){const capture=wideFisheyeFov(f,strength/100);optics.push({f,lens:'wide',strength,capture,barrel:wideBarrelCoefficient(f,capture,strength/100)})}
  for(const strength of [-1600,-400,-100,-5,0,50,100,1600])optics.push({f,lens:'og',strength,capture:fisheyeFov(f,strength/100),barrel:strength/100})
}
const cameras=CAMERA_OPTIONS.map(c=>({id:c.id,label:c.label})),cameraCases=[]
for(const order of [DEFAULT_CAMERA_ORDER,cameras.map(c=>c.id),['driver','wide-sling'],['bonnet']])for(const cur of cameras.map(c=>c.id))cameraCases.push({order,cur,next:nextCamera(cur,order)})
const scales=[];for(const size of interfaceSizes)for(const id of ['nitro','handbrake','descentChip','passRanks','passGhost','restartClimb','gas','rear','menu'])scales.push({size,id,out:controlInterfaceSize(id,size)})
writeFileSync(process.argv[2],JSON.stringify({fresh:{control:fresh.control,anchor:fresh.analog.fixedPad?'fixed':fresh.analog.anywherePad?'anywhere':'atTouch',driftPull:fresh.analog.driftPull,pushNitro:fresh.analog.pushNitro,analog:keys.map(k=>Math.round(fresh.analog[k]*100))},handling,transitions,budget,optics,cameras,cameraCases,scales,interfaceSizes,defaultOrder:DEFAULT_CAMERA_ORDER}))
console.log(`SOLO_SETTINGS_ORIGINAL_PASS handling=${handling.length} transitions=${transitions.length} budgets=${budget.length} optics=${optics.length} cameraCases=${cameraCases.length} scales=${scales.length}`)
