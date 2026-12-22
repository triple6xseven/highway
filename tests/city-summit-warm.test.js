import test from 'node:test'
import assert from 'node:assert/strict'
import {Fog,Mesh,MeshBasicMaterial,PerspectiveCamera,Scene,Vector3,Vector4} from 'three'
import {TileWriter} from '../src/city/blocks-view.js'
import {deck,deckSteps} from '../src/city/ridge-art.js'
import {makeRidge} from '../src/city/ridge-view.js'
import {climbs,crest,end} from '../src/city/climbs.js'
import {ridgePoint} from '../src/city/ridge-road.js'
import {passIndex,selectPass} from '../src/touge-track.js'
import {makeTouge} from '../src/touge-scenery.js'

function fixture(){
  const scene=new Scene(),material=new MeshBasicMaterial(),camera=new PerspectiveCamera(65,16/9,.23,915)
  scene.fog=new Fog(0)
  const u={rough:{value:null},clock:{value:0},valleyRange:{value:280},storm:{value:new Vector4()},
    reach:{value:0},abyss:{value:0},submerged:{value:0},magic:{value:0},twilight:{value:0},
    zenith:{value:new Vector3()},haze:{value:new Vector3()},accent:{value:new Vector3()},horizonColor:{value:new Vector3()}}
  const ridge=makeRidge(scene,u,material,material)
  const game={time:1,returnAt:-1,player:{ridge:0,climb:0,x:0,z:0,mx:0,mz:0,azimuth:0}}
  return {scene,material,camera,u,ridge,game}
}

test('city summit previews upload at most one hidden section per draw and reuse the sections after launch',t=>{
  let now=1000
  t.mock.method(performance,'now',()=>now)
  const {scene,material,camera,u,ridge,game}=fixture()
  const valley={valley:280},cloud=climbs[5],violet=climbs[4],preview=scene.children.at(-1),prior=passIndex
  const built=()=>u.passStream.built
  const warm=choice=>ridge(game,camera,valley,false,choice)
  try{
    // Abandon an early selection without touching geometry; the brief delay
    // is never a condition for launching the actual drive.
    assert.equal(ridge(game,camera,valley,false,violet),false)
    now+=100
    assert.equal(ridge(game,camera,valley,false,null),false)
    assert.equal(built(),0)
    assert.equal(preview.visible,false)
    assert.equal(warm(cloud),false)
    now+=145
    let uploads=0
    for(let i=0;i<80;i++){
      const before=built()
      assert.equal(warm(cloud),false)
      assert.ok(built()-before<=1)
      if(preview.visible){
        assert.equal(built(),before,'buffer submission does not share the CPU assembly draw')
        assert.ok(preview.children.every(o=>o.geometry.drawRange.count===0))
        uploads++
      }
      assert.equal(passIndex,prior,'preview must not change the live physics route')
      ridge.finish()
      assert.equal(preview.visible,false)
    }
    assert.equal(built(),3,'a parked chooser should not resident-load an entire road')
    assert.equal(uploads,3)
    // Directly enter the summit at the normal crest+9 start. The initial
    // deck remains resident: the first render doesn't rebuild it.
    const root=scene.children[0],parts=root.children[0].children
    const first=parts[0],owned=first.children.map(o=>o.geometry)
    const p=ridgePoint(cloud,crest+9,-2.45)
    Object.assign(game.player,p,{climb:crest+9,azimuth:p.azimuth+Math.PI})
    camera.position.set(p.x,p.y+2,p.z+7)
    camera.lookAt(p.x,p.y,p.z-4)
    camera.updateMatrixWorld()
    assert.equal(ridge(game,camera,valley,false,null),true)
    assert.ok(parts.includes(first))
    first.children.forEach((o,i)=>assert.equal(o.geometry,owned[i]))
    assert.equal(passIndex,prior,'A City valley must not change the standalone route')

    // A selector can't evict scenery of an active drive, and changing the
    // choice back in town retires no more than one section per submit.
    assert.equal(ridge(game,camera,valley,false,violet),true)
    now+=140
    assert.equal(ridge(game,camera,valley,false,violet),true)
    assert.ok(parts.includes(first))
    const resident=u.passStream.resident
    const previousBuilds=built()
    Object.assign(game.player,{ridge:0,climb:0,x:0,z:0})
    assert.equal(ridge(game,camera,valley,false,violet),false)
    now+=145
    assert.equal(ridge(game,camera,valley,false,violet),false)
    assert.equal(u.passStream.resident,resident-1)
    assert.equal(built(),previousBuilds)

    // A real approach takes priority over an open chooser. It follows
    // the same city-mouth path without changing the last physics route.
    const arriving=climbs[7]
    Object.assign(game.player,{x:arriving.x,z:arriving.z-12*arriving.dir,mz:17*arriving.dir})
    const beforeApproach=u.passStream.resident
    assert.equal(ridge(game,camera,valley,false,violet),false)
    assert.equal(u.passStream.resident,beforeApproach-1)
    assert.equal(built(),previousBuilds)
    assert.equal(preview.visible,false)
    for(let i=0;i<80&&!preview.visible;i++){
      const before=built()
      now+=16
      assert.equal(ridge(game,camera,valley,false,violet),false)
      assert.ok(built()-before<=1)
      if(preview.visible)assert.equal(built(),before,'do not upload in the frame that bakes a hidden section')
    }
    assert.equal(u.passStream.resident,1)
    assert.equal(built(),previousBuilds+1)
    assert.ok(preview.visible)
    assert.equal(passIndex,prior,'A City valley must not change the standalone route')
    ridge.finish()
  }finally{ridge.release();material.dispose();selectPass(prior)}
})

test('selecting and entering a summit in one frame never waits for the preview',t=>{
  t.mock.method(performance,'now',()=>1000)
  const {scene,material,camera,u,ridge,game}=fixture(),prior=passIndex
  const gate=climbs[6],range={valley:280}
  try{
    assert.equal(ridge(game,camera,range,false,gate),false)
    assert.equal(u.passStream.built,0)
    const p=ridgePoint(gate,crest+9,-2.45)
    Object.assign(game.player,p,{climb:crest+9,azimuth:p.azimuth+Math.PI})
    camera.position.set(p.x,p.y+2,p.z+7)
    camera.lookAt(p.x,p.y,p.z-4)
    camera.updateMatrixWorld()
    assert.equal(ridge(game,camera,range,false,null),true)
    assert.ok(scene.children[0].visible&&u.passStream.built>0)
    assert.equal(passIndex,prior,'Entering a City pass must not select the standalone route')
  }finally{ridge.release();material.dispose();selectPass(prior)}
})

test('a replaced or interrupted warm preview returns its own draw ranges before eviction',()=>{
  const {scene,material,ridge}=fixture()
  const valley=scene.children[0].children[0],preview=scene.children.at(-1),menu=new Scene()
  const gate=climbs[7],park=distance=>ridgePoint(gate,crest-distance)
  try{
    assert.equal(ridge.resume(park(54),0),false)
    const first=valley.children[0].children.map(o=>o.geometry)
    // A warm section may have been drawn with a trimmed lamp prefix.
    first[1].setDrawRange(8,first[1].attributes.position.count-8)
    const firstRanges=first.map(g=>({...g.drawRange}))
    assert(firstRanges.every(({count})=>count>0))
    assert(ridge.menu(menu))
    assert.equal(preview.parent,menu)
    assert(first.every(g=>g.drawRange.count===0))
    assert.equal(first[1].drawRange.start,8)

    // Simulate skipping the first frame's GPU submission/cleanup.
    // A replacement may not save or retain the previous empty range.
    assert.equal(ridge.resume(park(432),0),false)
    const second=valley.children[1].children.map(o=>o.geometry)
    second[1].setDrawRange(16,second[1].attributes.position.count-16)
    const secondRanges=second.map(g=>({...g.drawRange}))
    assert(ridge.menu(menu))
    assert.deepEqual(first.map(g=>g.drawRange),firstRanges)
    assert(second.every(g=>g.drawRange.count===0))
    assert.equal(second[1].drawRange.start,16)
    const rangesAtDispose=[]
    for(const g of second)g.addEventListener('dispose',()=>rangesAtDispose.push({...g.drawRange}))
    ridge.release()
    assert.deepEqual(rangesAtDispose,secondRanges)
    assert.equal(preview.parent,scene)
    assert.equal(preview.visible,false)
    assert(!preview.children.some(o=>second.includes(o.geometry)))
    ridge.finish()
    assert.deepEqual(second.map(g=>g.drawRange),secondRanges)
  }finally{ridge.release();material.dispose()}
})

test('switching passes mid-deck resets the writer before a cold Summit',()=>{
  const u=()=>({rough:{value:null},clock:{value:0},valleyRange:{value:280}})
  const material=new MeshBasicMaterial()
  const build=()=>{
    const writer=new TileWriter()
    const extension={
      section(s,t){deck(writer,climbs[passIndex],crest-t,s?crest-s:end);return new Mesh(writer.finish(),material)},
      *sectionSteps(s,t){yield* deckSteps(writer,climbs[passIndex],crest-t,s?crest-s:end);return new Mesh(writer.finish(),material)},
      cancelSection(){writer.reset()}
    }
    return {scene:makeTouge(new Scene(),u(),extension),writer}
  }
  const active=build(),fresh=build(),prior=passIndex
  try{
    selectPass(5)
    for(let i=0;i<100&&!active.writer.elements;i++)assert.equal(active.scene.prepareStep(60,0,3),false)
    assert.ok(active.writer.elements,'the cancelled deck must have started writing indices')
    selectPass(4)
    const a=active.scene.prepare(60,0).children[2].geometry,b=fresh.scene.prepare(60,0).children[2].geometry
    assert.deepEqual(a.index.array,b.index.array)
    assert.deepEqual(a.attributes.position.array,b.attributes.position.array)
    assert.deepEqual(a.attributes.tint.array,b.attributes.tint.array)
  }finally{active.scene.release();fresh.scene.release();material.dispose();selectPass(prior)}
})

test('entering the chosen summit finishes its in-progress section without replaying the deck',t=>{
  let now=1000,writes=0
  t.mock.method(performance,'now',()=>now)
  const quad=TileWriter.prototype.quad
  t.mock.method(TileWriter.prototype,'quad',function(...args){writes++;return quad.apply(this,args)})
  const prior=passIndex,cloud=climbs[5],valley={valley:280}
  const run=partial=>{
    selectPass(0)
    const {scene,material,camera,u,ridge,game}=fixture()
    try{
      const p=ridgePoint(cloud,crest+9,-2.45),yaw=p.azimuth+Math.PI
      const start=writes
      if(partial){
        ridge(game,camera,valley,false,cloud)
        now+=145
        for(let i=0;i<80&&writes===start;i++){
          ridge(game,camera,valley,false,cloud)
          ridge.finish()
        }
        assert(writes>start,'the map has built part of the summit deck')
        assert.equal(u.passStream.built,0,'no partial section is exposed')
      }
      const warmWrites=writes-start
      Object.assign(game.player,p,{azimuth:yaw})
      camera.position.set(p.x-6*Math.sin(yaw),p.altitude+2.32,p.z+6*Math.cos(yaw))
      camera.lookAt(p.x+6*Math.sin(yaw),p.altitude+.9,p.z-6*Math.cos(yaw))
      camera.updateMatrixWorld()
      assert(ridge(game,camera,valley,false,null))
      const pieces=scene.children[0].children[0].children.map(c=>c.children.map(m=>m.geometry))
      return {warmWrites,total:writes-start,pieces}
    }finally{ridge.release();material.dispose()}
  }
  try{
    const cold=run(false),tap=run(true)
    assert.equal(tap.total,cold.total,'the entry must not reissue the map’s deck writes')
    assert(tap.warmWrites>0&&tap.warmWrites<tap.total)
    assert.equal(tap.pieces.length,cold.pieces.length)
    for(let i=0;i<cold.pieces.length;i++)for(let j=0;j<cold.pieces[i].length;j++){
      const a=tap.pieces[i][j],b=cold.pieces[i][j]
      assert.deepEqual(a.index?.array,b.index?.array)
      for(const key of Object.keys(b.attributes))assert.deepEqual(a.attributes[key].array,b.attributes[key].array)
      assert.deepEqual(a.boundingSphere,b.boundingSphere)
      assert.deepEqual(a.drawRange,b.drawRange)
    }
  }finally{selectPass(prior)}
})

test('two City viewers keep their own valley and skyline while standalone selection changes',()=>{
  const prior=passIndex
  const fixtures=[fixture(),fixture()]
  const seats=[climbs[8],climbs[10]]
  const range={valley:270}
  try{
    for(const [i,f] of fixtures.entries()){
      const gate=seats[i],pose=ridgePoint(gate,crest-350)
      Object.assign(f.game.player,pose)
      f.camera.position.set(pose.x,pose.y+3,pose.z+5)
      f.camera.lookAt(pose.x,pose.y,pose.z-20)
      f.camera.updateMatrixWorld()
    }
    const parts=[null,null]
    for(const selection of [1,6,9,2,7]){
      selectPass(selection)
      for(const [i,f] of fixtures.entries()){
        assert(f.ridge(f.game,f.camera,range,false,null))
        assert.equal(passIndex,selection,'city view may not alter the selected solo road')
        const [valley,sky]=f.scene.children[0].children
        assert.equal(sky.children[0].material.uniforms.route.value,seats[i].index)
        const first=valley.children[0]
        if(parts[i])assert.equal(first,parts[i],'independent palette/route changes must not invalidate City mesh')
        else parts[i]=first
      }
    }
  }finally{
    for(const f of fixtures){f.ridge.release();f.material.dispose()}
    selectPass(prior)
  }
})

test('interleaved City scenery and deck warming capture an explicit route, not a mutable menu selection',()=>{
  const prior=passIndex
  const u=()=>({rough:{value:null},clock:{value:0},valleyRange:{value:280}})
  const material=new MeshBasicMaterial()
  const seen=[]
  const build=label=>{
    const writer=new TileWriter()
    const extension={
      section(s,t,index){seen.push([label,index]);deck(writer,climbs[index],crest-t,s?crest-s:end);return new Mesh(writer.finish(),material)},
      *sectionSteps(s,t,sliced,index){seen.push([label,index]);yield* deckSteps(writer,climbs[index],crest-t,s?crest-s:end,sliced);return new Mesh(writer.finish(),material)},
      cancelSection(){writer.reset()}
    }
    return makeTouge(new Scene(),u(),extension,0)
  }
  const warm=build('warm'),cold=build('cold')
  const gate=8
  try{
    let part=false,steps=0
    while(part===false&&steps<400){
      const selection=steps++%7
      selectPass(selection)
      part=warm.prepareStep(60,0,3,gate)
      assert.equal(passIndex,selection)
    }
    assert(part,'a complete section should eventually become resident')
    assert.deepEqual(seen,[['warm',gate]])
    selectPass(5)
    const direct=cold.prepare(60,0,gate)
    assert.deepEqual(seen,[['warm',gate],['cold',gate]])
    assert.equal(passIndex,5)
    assert.equal(part.children.length,3)
    for(const [i,obj] of part.children.entries()){
      const a=obj.geometry,b=direct.children[i].geometry
      assert.deepEqual(a.index?.array,b.index?.array)
      for(const field of Object.keys(b.attributes))assert.deepEqual(a.attributes[field].array,b.attributes[field].array)
    }
  }finally{warm.release();cold.release();material.dispose();selectPass(prior)}
})

test('a hidden rolling City piece is sliced in both orientations, without delaying a visible miss',t=>{
  let now=1000
  t.mock.method(performance,'now',()=>now+=.6)
  const gate=climbs[5],range={valley:280}
  const valley=f=>f.scene.children[0].children[0]
  function pose(f,station){
    const p=ridgePoint(gate,crest-station)
    Object.assign(f.game.player,p,{mx:-p.fx,mz:-p.fz})
    const eye=ridgePoint(gate,crest-station+6),aim=ridgePoint(gate,crest-station-9)
    f.camera.position.set(eye.x,eye.y+2.32,eye.z)
    f.camera.lookAt(aim.x,aim.y+.91,aim.z)
    f.camera.fov=55
    f.camera.updateProjectionMatrix()
    f.camera.updateMatrixWorld()
    return p
  }
  const paint=f=>{
    const visible=[]
    for(const piece of valley(f).children)if(piece.visible)for(const i of [0,2]){
      const m=piece.children[i]
      if(!m.visible)continue
      const g=m.geometry
      visible.push({i,position:g.attributes.position.array,index:g.index.array,range:{...g.drawRange},center:g.boundingSphere.center.x})
    }
    return visible.sort((a,b)=>a.center-b.center||a.i-b.i)
  }
  const draw=f=>assert.equal(f.ridge(f.game,f.camera,range,false),true)
  for(const aspect of [717/331,331/717]){
    const f=fixture(),ref=fixture()
    f.camera.aspect=ref.camera.aspect=aspect
    try{
      const parked=pose(f,5)
      for(let i=0;i<3;i++)assert.equal(f.ridge.resume(parked,280),false)
      draw(f)
      const entryBuilt=f.u.passStream.built,entryPaint=paint(f)
      assert(entryPaint.length>0)
      draw(f)
      assert.equal(f.u.passStream.built,entryBuilt,'the first optional draw may not finish a whole invisible piece')
      assert.deepEqual(paint(f),entryPaint)

      for(let i=0;i<90;i++){
        draw(f)
        assert.deepEqual(paint(f),entryPaint)
      }
      assert(f.u.passStream.built>entryBuilt,'hidden preparation eventually completes while the camera remains parked')

      // Start a pending section again, then move the camera immediately.
      // A fully resident copy is the reference for the exact submitted indices.
      f.ridge.release()
      pose(f,5)
      for(let i=0;i<3;i++)assert.equal(f.ridge.resume(parked,280),false)
      draw(f);draw(f)
      for(let i=0;i<20;i++)assert.equal(ref.ridge.resume(ridgePoint(gate,crest-i*120-60),0),false)
      pose(f,596);pose(ref,596)
      draw(f);draw(ref)
      assert.deepEqual(paint(f),paint(ref))
    }finally{for(const view of [f,ref]){view.ridge.release();view.material.dispose()}}
  }
})

test('City approach does not synchronously bake a hidden deck and cancels abandoned work',t=>{
  let now=1000,writes=0
  t.mock.method(performance,'now',()=>now+=.035)
  const quad=TileWriter.prototype.quad
  t.mock.method(TileWriter.prototype,'quad',function(...args){writes++;return quad.apply(this,args)})
  const f=fixture(),valley=f.scene.children[0].children[0],preview=f.scene.children.at(-1),range={valley:400}
  const [midnight,foxfire]=[climbs[0],climbs[2]]
  function draw(){return f.ridge(f.game,f.camera,range,false,null)}
  function aim(g,x=0){Object.assign(f.game.player,{ridge:0,climb:0,x:g.x+x*g.dir,z:g.z-12*g.dir,mx:0,mz:17*g.dir})}
  function leaveRoad(g){Object.assign(f.game.player,{x:g.x+72,mx:0,mz:0})}
  try{
    aim(midnight)
    assert.equal(draw(),false)
    assert.equal(f.u.passStream.built,0,'one optional frame must not create the entire deck')
    assert.equal(preview.visible,false)
    for(let n=0;n<100&&!writes;n++)assert.equal(draw(),false)
    assert.ok(writes>0,'the abandoned route should have partial writing')
    assert.equal(f.u.passStream.built,0)
    leaveRoad(midnight)
    const before=writes
    for(let n=0;n<10;n++)assert.equal(draw(),false)
    assert.equal(writes,before)
    assert.equal(preview.visible,false)
    // The next candidate is a different gate and must never inherit
    // old parameters or upload the obsolete route in the new slot.
    aim(foxfire)
    for(let n=0;n<100&&!preview.visible;n++){
      const built=f.u.passStream.built
      assert.equal(draw(),false)
      if(preview.visible)assert.equal(f.u.passStream.built,built)
    }
    assert.ok(preview.visible)
    const warm=valley.children[0]
    f.ridge.pausePreview()
    assert.equal(preview.visible,false)
    const ref=fixture()
    try{
      assert.equal(ref.ridge.resume(ridgePoint(foxfire,crest-2380),0),false)
      const reference=ref.scene.children[0].children[0].children[0]
      for(const [i,mesh] of warm.children.entries()){
        const a=mesh.geometry,b=reference.children[i].geometry
        assert.deepEqual(a.drawRange,b.drawRange)
        assert.deepEqual(a.index?.array,b.index?.array)
        for(const key of Object.keys(b.attributes))assert.deepEqual(a.attributes[key].array,b.attributes[key].array)
      }
    }finally{ref.ridge.release();ref.material.dispose()}
  }finally{f.ridge.release();f.material.dispose()}
})
