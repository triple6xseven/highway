import test from 'node:test'
import assert from 'node:assert/strict'
import {Matrix4,Vector3} from 'three'
import {City} from '../src/city/drive.js'
import {chunks,chunkIndex} from '../src/city/blocks.js'
import {TileWriter,facadeMaterial} from '../src/city/blocks-view.js'
import {prepareTileWindow} from '../src/city/tile-window.js'
import {packedWindowStride} from '../src/draw-window.js'
import {paintMeet} from '../src/city/meet-view.js'
import {meetSpots} from '../src/city/atlas.js'
import {archBase,archEnd,archFinish,marbleMeet,marbleTile,marbleSupports,marbleGateZ} from '../src/city/marble-gate.js'
import {marbleSupportIds,sites} from '../src/city/street-plan.js'
import {archMatrices,prepareArch,updateArch} from '../src/city/marble-gate-fall.js'
import {StreetReplay,StreetState,streetHitLifetime} from '../src/city/street.js'

function run(x){
  const game=new City(1,0,'sport')
  assert(game.travel('marble',0,{x,z:9,altitude:0,azimuth:Math.PI}))
  let when
  for(let i=0;i<600&&game.player.z<38;i++){
    game.step(1/120,{throttle:1})
    if(when===undefined&&game.streets.total)when=game.time
  }
  assert(game.player.z>=38)
  assert.equal(game.hits,0)
  return {game,when}
}
test('either real Marble Arcade upright breaks the whole entry once, not the clear lane or a nearby meet',()=>{
  const mid=marbleMeet.x
  for(const off of [-3,0,3])assert.equal(run(mid+off).game.streets.total,0)
  for(const [i,post] of marbleSupports.entries()){
    const {game,when}=run(post.x),id=marbleSupportIds[i],sibling=sites[marbleSupportIds[1-i]]
    assert.equal(game.streets.total,1)
    assert.equal(game.streets.active.get(id).at,when)
    assert.equal(game.streets.knock(sibling,when+.8,7,3,true),false,'no invisible second upright or duplicate score')
    assert.equal(game.streets.knock(sibling,when+streetHitLifetime+.1,7,3,true),true)
  }
  for(const [i,id] of marbleSupportIds.entries()){
    const site=sites[id]
    assert.equal(site.kind,'marbleGatePost')
    assert.equal(site.x,marbleSupports[i].x)
    assert.equal(site.z,marbleGateZ)
    assert.equal(site.w*2,marbleSupports[i].w)
    assert.equal(site.d*2,marbleSupports[i].d)
    assert.equal(site.y,marbleSupports[i].y)
  }
  assert.equal(sites.filter(s=>s.kind==='marbleGatePost').length,2)
  assert.equal(sites[11307].kind,'bollard','retain the last legacy ID')
})

test('hit, duplicate, join and rewind use existing street wire semantics and the correct struck side',()=>{
  for(const [i,id] of marbleSupportIds.entries()){
    const post=sites[id],peer={mx:0,mz:19,x:post.x,z:post.z,altitude:0}
    const rows=[[id,0,19]],state=new StreetState(),replay=new StreetReplay(),late=new StreetState()
    assert.deepEqual(state.receive(rows,peer,10,{}),rows)
    assert.equal(state.receive(rows,peer,10.05,{}),undefined)
    assert(!state.knock(sites[marbleSupportIds[1-i]],10.1,14,0,false))
    late.join(state.snapshot(11),11)
    assert.deepEqual(late.active.get(id),state.active.get(id))
    replay.record(state,11)
    replay.seek(10.3)
    assert.equal(replay.active.get(id).at,10)
    replay.seek(9)
    assert.equal(replay.active.size,0)
    replay.seek(12)
    assert.deepEqual(replay.active.get(id),state.active.get(id))
  }
})

test('only Marble gets moving faces; original fixtures, floor dashes, count and finish survive',()=>{
  for(const m of meetSpots){
    const w=new TileWriter();w.brush=()=>{}
    const tile=chunks[chunkIndex(m.x,m.z)]
    paintMeet(w,tile)
    const geo=w.finish(),t=geo.attributes.tint,ids=geo.index.array
    const moving=Array.from(ids,id=>t.getW(id)).filter(mode=>mode>=archBase&&mode<archEnd)
    assert.equal(Boolean(moving.length),m===marbleMeet)
    assert.equal(marbleTile(tile),m===marbleMeet)
    if(m===marbleMeet){
      // 8 paving quads + 22 untagged ground dash cuboids, plus the old arch.
      assert.equal(geo.index.count/3,404)
      assert.equal(moving.length,(404-16-22*12)*3)
      assert.deepEqual([...new Set(moving.map(archFinish))].sort(),[0,2,4,7])
      assert.deepEqual([...new Set(moving.map(k=>Math.floor((k-archBase)/8)))].sort(),[0,1,2])
    }
    geo.dispose()
  }
  const u={},inner=facadeMaterial(u,true),far=facadeMaterial(u)
  assert.strictEqual(inner.uniforms.marbleArch,far.uniforms.marbleArch)
  inner.dispose();far.dispose()
})

test('collapsed beam, jewels and supports stay within their visibility bounds; seek, reduced motion and regrowth are deterministic',()=>{
  const w=new TileWriter();w.brush=()=>{}
  paintMeet(w,chunks[chunkIndex(marbleMeet.x,marbleMeet.z)])
  const g=w.finish(),window=prepareTileWindow(g),state=prepareArch(g,window),m=archMatrices(),I=new Matrix4()
  const {position,tint}=g.attributes,pt=new Vector3()
  for(let dir=0;dir<12;dir++){
    const a=dir*Math.PI/6,id=marbleSupportIds[dir%2],event={id,at:1,vx:30*Math.sin(a),vz:30*Math.cos(a)},active=new Map([[id,event]])
    for(const seconds of [.0,.25,.6,1.35,5]){
      updateArch(state,active,1+seconds,false,m)
      let max=-Infinity
      for(let j=0;j<g.index.count;j++){
        const i=g.index.array[j],mode=tint.getW(i)
        if(mode<archBase||mode>=archEnd)continue
        const part=(mode-archBase)>>3,V=pt.fromBufferAttribute(position,i).applyMatrix4(m[part])
        const k=6*Math.floor(j/packedWindowStride),b=window.bounds
        assert(V.x>=b[k]&&V.y>=b[k+1]&&V.z>=b[k+2]&&V.x<=b[k+3]&&V.y<=b[k+4]&&V.z<=b[k+5])
        assert(g.boundingBox.containsPoint(V)&&g.boundingSphere.containsPoint(V))
        assert(V.y>=-.244,'only the original buried foot can intersect the flat paving')
        if(part===0)max=Math.max(max,V.y)
      }
      if(seconds>=1.35)assert(max<1.85,'overhead lintel has fallen into visible low rubble')
    }
    const settled=m.map(M=>M.clone())
    updateArch(state,active,1.03,true,m)
    assert(m.every((M,i)=>M.equals(settled[i])))
    updateArch(state,active,.93,false,m)
    assert(m.every(M=>M.equals(I)))
    updateArch(state,active,1.85,false,m)
    assert(m.every(M=>Math.abs(M.determinant()-1)<1e-8&&!M.equals(I)))
    updateArch(state,active,1+streetHitLifetime+.001,false,m)
    assert(m.every(M=>M.equals(I)),'no standing ghost wall or stale rubble after respawn')
  }
  const [a,b]=marbleSupportIds
  updateArch(state,new Map([[a,{id:a,at:0,vx:4,vz:3}],[b,{id:b,at:streetHitLifetime+.1,vx:7,vz:12}]]),streetHitLifetime+.3,false,m)
  assert.equal(state.hit.id,b,'stale unswept event must not hide a new impact')
  g.dispose()
})
