import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Scene,Vector3} from 'three'
import {createRecoveryCrests,RECOVERY_CREST_SECONDS} from '../src/recovery-crest.js'
import {crestWidth,crestHeight,crestPoses,paintRecoveryCrest} from '../src/recovery-crest-art.js'

test('one packed nearest-neighbour atlas has three different complete indexed engravings',()=>{
  const data=paintRecoveryCrest(), colors=new Set(),poses=[]
  assert.equal(data.byteLength,crestWidth*crestHeight*crestPoses*4)
  for(let n=0;n<crestPoses;n++){
    let ink=0,gold=0,pattern=''
    for(let y=0;y<crestHeight;y++)for(let x=0;x<crestWidth;x++){
      const i=((y*crestPoses+n)*crestWidth+x)*4
      pattern+=data[i+3]?'x':'.'
      if(!data[i+3])continue
      ink++;assert.equal(data[i+3],255)
      colors.add((data[i]<<16)+(data[i+1]<<8)+data[i+2])
      if(data[i]===255&&data[i+1]===189)gold++
    }
    assert(ink>700&&ink<1600);assert(gold>25);poses.push(pattern)
  }
  assert.equal(colors.size,9);assert.equal(new Set(poses).size,crestPoses)
})

test('in-frame local/peer poses remain independent, upright and over the actual car after tile/scene changes',()=>{
  const v=new Vector3(),fx=createRecoveryCrests({capacity:2})
  const scene=new Scene(),other=new Scene(),parent=new Group(),player=new Group(),peer=new Group()
  scene.position.set(13,2,-40);other.position.set(-20,-8,3)
  parent.position.set(200,13,9);scene.add(parent,peer);parent.add(player)
  player.rotation.z=Math.PI;player.position.set(9,8,7);peer.position.set(-9,.7,-2)
  assert.equal(fx.draw(scene,0,player,NaN),false);assert.equal(scene.children.length,2)
  assert(fx.draw(scene,0,player,.6,true));assert(fx.draw(scene,1,peer,.6,true))
  const [a,b]=scene.children.filter(x=>x.isSprite)
  assert.equal(a.material.depthTest,true);assert.equal(a.material.depthWrite,false)
  assert(a.getWorldPosition(v).clone().sub(player.getWorldPosition(new Vector3())).distanceTo(new Vector3(0,2.50,0))<1e-8)
  assert.notDeepEqual(a.position,b.position)
  const map=a.material.map,y=a.position.y
  fx.draw(scene,0,player,.24,true);assert.equal(a.material.map,map);assert.equal(a.position.y,y)
  other.add(player);player.position.set(-500,2,900);player.userData.tallWing=true
  fx.draw(other,0,player,.36,true)
  assert.equal(a.parent,other);assert.equal(a.position.x,player.position.x);assert(Math.abs(a.position.y-player.position.y-3.64)<1e-8)
  peer.visible=false;assert.equal(fx.draw(scene,1,peer,.6),false);assert.equal(b.parent,null)
  assert(fx.labelHeight(0,1.3)>3.64);assert.equal(fx.labelHeight(1,1.3),1.3)
  fx.dispose();assert.equal(a.parent,null);assert.equal(fx.draw(other,0,player,.2),false)
})

test('rewind seeks select pose from remaining time; hide, replay, clear and disposal are bounded',()=>{
  const scene=new Scene(),car=new Group(),fx=createRecoveryCrests({capacity:2})
  scene.add(car)
  for(const time of [0,null,undefined,-.1,Infinity,.901])assert.equal(fx.draw(scene,0,car,time),false)
  for(const slot of [-1,2,.5,Infinity])assert.equal(fx.draw(scene,slot,car,.5),false)
  assert.equal(scene.children.length,1)
  for(let i=0;i<60;i++){
    assert(fx.draw(scene,0,car,RECOVERY_CREST_SECONDS))
    const sprite=scene.children[1],map=sprite.material.map
    fx.draw(scene,0,car,.5);assert.notEqual(sprite.material.map,map)
    assert.equal(sprite.material.map.source,map.source)
    fx.draw(scene,0,car,RECOVERY_CREST_SECONDS);assert.equal(sprite.material.map,map)
    assert.equal(scene.children.length,2)
    fx.clear();assert.equal(scene.children.length,1)
  }
  const mats=new Set(),maps=new Set()
  for(const t of [.9,.74,.5])for(let i=0;i<2;i++){
    fx.draw(scene,i,car,t)
    for(const node of scene.children)if(node.isSprite){mats.add(node.material);maps.add(node.material.map)}
  }
  let dead=0;for(const item of [...mats,...maps])item.addEventListener('dispose',()=>dead++)
  fx.dispose();fx.dispose()
  assert.equal(mats.size,2);assert.equal(maps.size,3);assert.equal(dead,5)
  assert.equal(scene.children.length,1)
})


test('optional menu preparation reuses only the local sprite and never starts a recovery event',()=>{
  const scene=new Scene(),car=new Group(),fx=createRecoveryCrests({capacity:2})
  scene.add(car)
  const local=fx.prepareLocal(),map=local.material.map
  assert(local.isSprite);assert.equal(local.parent,null)
  assert.equal(scene.children.length,1);assert.equal(fx.prepareLocal(),local)
  assert.equal(fx.labelHeight(0,1.3),1.3)
  fx.clear();assert.equal(local.parent,null);assert.equal(fx.prepareLocal(),local)
  assert.equal(fx.draw(scene,0,car,.9),true)
  assert.equal(scene.children[1],local);assert.equal(local.material.map.source,map.source)
  assert(fx.draw(scene,1,car,.5));assert.notEqual(scene.children[2],local)
  let disposed=0;map.addEventListener('dispose',()=>disposed++)
  fx.dispose();assert.equal(disposed,1);assert.equal(fx.prepareLocal(),null)
  assert.equal(scene.children.length,1)
  const empty=createRecoveryCrests({capacity:0})
  assert.equal(empty.prepareLocal(),null);empty.dispose()
})
