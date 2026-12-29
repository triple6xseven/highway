import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {islandGeometry} from '../../../../src/island-assets.js'
import {coastline} from '../../../../src/coast.js'
import {makeDistricts} from '../../../../src/districts.js'
import {makeRamps} from '../../../../src/ramps.js'
import {makePrisms} from '../../../../src/prisms.js'
import {makeArcadeCity} from '../../../../src/arcade-city.js'
import {makeAbbey} from '../../../../src/abbey.js'
import {makeFauna} from '../../../../src/fauna.js'
import {makeWraiths} from '../../../../src/wraiths.js'
import {surface} from '../../../../src/surface.js'
import {Visibility} from '../../../../src/visibility.js'
import {routeAtmosphere} from '../../../../src/districts.js'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {Arcade} from '../../../../src/arcade.js'
const root=fileURLToPath(new URL('../../../../',import.meta.url))
const sha=b=>createHash('sha256').update(b).digest('hex')
const wasmBytes=readFileSync(root+'public/road.wasm'),glb=readFileSync(root+'public/islands.glb')
assert.equal(sha(wasmBytes),'1ef5fc2ff6a38338f9a5c6ee72b4b24797cc0dd8bfc7c0fef1edce669b683c5f')
assert.equal(sha(glb),'76fd5761deea3b84b820663d5f41f97208d60b6f6c7ffe627020df8f56e68e51')
const wasm=new WebAssembly.Module(wasmBytes)
const parsed=await new GLTFLoader().parseAsync(Uint8Array.from(glb).buffer,'')
const island=islandGeometry(parsed)
export function sourceScenes(){
  const road=surface(new T.Scene(),new WebAssembly.Instance(wasm).exports,{}),{u}=road
  const visibility=new Visibility(u);visibility.update(0,'ultra',0)
  let cityOffset=0,lifeOffset=0,abbeyOffset=0
  function at(offset,roadside){
    const sample=(d,x,out)=>road.at(d-offset(),x+(roadside?Math.sign(x)*u.wide.value*7.6:0),out)
    sample.depth=d=>Math.abs(d-offset());sample.yaw=d=>road.at.yaw(d-offset())
    return sample
  }
  const sample=at(()=>cityOffset,false),roadside=at(()=>cityOffset,true),life=at(()=>lifeOffset,false),lifeRoadside=at(()=>lifeOffset,true),abbey=at(()=>abbeyOffset,true)
  const sources=[
    ['coast',['palm','lamp','gate','bridge','marker','manta','chevron','motes'],s=>coastline(s,island,{u,at:roadside,visibility})],
    ['district',['palm','portal','cliff','falls','wave','tower','billboard','bubble'],s=>makeDistricts(s,u,roadside,island.palm,visibility)],
    ['ramp',['fixed','truck'],s=>makeRamps(s,road.at,visibility)],
    ['prism',['collectible'],s=>makePrisms(s,u,road.at)],
    ['viaduct',['deck','shuttle','light','sign'],s=>makeArcadeCity(s,u,sample,visibility)],
    ['abbey',['nave','tower','arch'],s=>makeAbbey(s,u,abbey)],
    ['fauna',['whale','shoal'],s=>makeFauna(s,u,life)],
    ['wraith',['near','far','dust'],s=>makeWraiths(s,u,lifeRoadside)]
  ]
  const scenes={},objects=[]
  for(const [group,ids,make] of sources){
    const s=new T.Scene(),update=make(s),meshes=[]
    s.traverse(o=>{if(o.geometry)meshes.push(o)})
    assert.equal(meshes.length,ids.length)
    for(const [i,m] of meshes.entries())objects.push({id:group+'.'+ids[i],object:m})
    scenes[group]=update
  }
  function update(f){
    const {station,seed,wide,reverse,menu,eco,reduced,clock,flow,detail,factor,start}=f
    visibility.factor=factor;visibility.detail=detail;visibility.road=284+144*factor;visibility.abbey=visibility.road*.78
    u.roadRange.value=visibility.road;u.clock.value=clock;u.flow.value=flow;u.aspect.value=2
    road.update(station,seed,false,wide,reverse)
    cityOffset=reverse?visibility.road:0;lifeOffset=reverse?(eco?127:157):0;abbeyOffset=reverse?visibility.abbey:0
    const stage=[false,true,'crown'][start],a=routeAtmosphere(station,stage,{})
    const p={s:station,airY:.3,nitro:.4}
    const cityPlayer={...p,s:station-cityOffset},lifePlayer={...p,s:station-lifeOffset},abbeyPlayer={...p,s:station-abbeyOffset}
    scenes.coast(cityPlayer.s,seed,menu,eco,stage);scenes.district(cityPlayer,stage,menu,eco)
    scenes.viaduct(cityPlayer,wide,eco,reduced);scenes.abbey(abbeyPlayer,a.magic,eco,menu,visibility.abbey)
    scenes.fauna(lifePlayer,Math.max(0,a.sea-a.magic),eco,menu);scenes.wraith(lifePlayer,a.magic,eco,menu)
    const race=new Arcade(seed,31)
    race.player.s=station;race.time=clock;race.updateRamps()
    scenes.ramp(race,menu,a.sea,reverse);scenes.prism(race,wide&&!reverse)
    return race.ramps
  }
  return {objects,update}
}
