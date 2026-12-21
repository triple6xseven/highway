import assert from 'node:assert/strict'
import test from 'node:test'
import {Group,Matrix4,PerspectiveCamera,Scene,Vector3} from 'three'
import {makeTouge} from '../src/touge-scenery.js'
import {downhill,passes,routePoint,selectPass,tougeCourse,tougeHeading} from '../src/touge-track.js'

const frames=[[-9,1],[9,1],[690,1],[1210,-1],[2392,1],[2410,1],[2410,-1]]
function equalWorld(node,parent){
  const local=new Matrix4().compose(node.position,node.quaternion,node.scale)
  const expected=new Matrix4().multiplyMatrices(parent,local)
  assert.deepEqual(node.matrixWorld.elements,expected.elements)
  return expected
}

test('Visible Downhill props get authored world poses on all eight routes and across translated laps',()=>{
  const scene=new Scene(),root=new Group(),camera=new PerspectiveCamera(55,2,.1,520)
  scene.add(root)
  const draw=makeTouge(root,{valleyRange:{value:255}}),valley=root.children[0]
  try{
    for(let i=0;i<passes.length;i++){
      selectPass(i)
      for(let k=0;k<20;k++)draw.prepare(k*120+60,0)
      let hidden=0,shown=0,translations=0
      for(const [s,direction] of frames){
        draw(camera,tougeCourse(direction),s)
        scene.updateMatrixWorld(true)
        const expected=equalWorld(valley,root.matrixWorld)
        for(const chunk of valley.children){
          if(!chunk.visible){hidden++;continue}
          assert(chunk.children.some(child=>child.visible),'A visible pass group must contribute a layer')
          shown++
          if(chunk.position.lengthSq()>1)translations++
          const parent=equalWorld(chunk,expected)
          for(const mesh of chunk.children)equalWorld(mesh,parent)
        }
      }
      assert(hidden>0&&shown>0&&translations>0,passes[i][0])
    }
  }finally{draw.release();selectPass(0)}
})

test('Connected warm sections skip hidden world updates and wake under the current anchor',()=>{
  const scene=new Scene(),root=new Group(),camera=new PerspectiveCamera(60,2,.1,915)
  scene.add(root)
  const section=()=>{
    const deck=new Group()
    deck.scale.set(-1,1,-1)
    deck.position.set(-92,34,-128)
    deck.matrixAutoUpdate=false
    deck.updateMatrix()
    return deck
  }
  const draw=makeTouge(root,{valleyRange:{value:300}},{section,showDeck(){}})
  const valley=root.children[0]
  try{
    selectPass(5)
    draw.prepare(60,0)
    let calls=0
    const part=valley.children[0],update=part.children[0].updateMatrixWorld
    part.children[0].updateMatrixWorld=function(...args){calls++;return update.apply(this,args)}
    assert(!part.visible)
    scene.updateMatrixWorld(true)
    assert.equal(calls,0,'Cold hidden sections should not compose or update their children')
    const pos=new Vector3(),y=new Vector3(0,1,0)
    for(const turn of [0,Math.PI]){
      const station=22,anchor={x:1560,y:-16,z:816,turn}
      routePoint(station,0,pos).applyAxisAngle(y,turn)
      camera.position.set(pos.x+anchor.x,pos.y+anchor.y+2.6,pos.z+anchor.z)
      camera.rotation.y=turn-tougeHeading(station)
      camera.updateMatrixWorld(true)
      root.visible=false
      const before=calls
      draw(camera,downhill,station,anchor)
      scene.updateMatrixWorld(true)
      assert.equal(calls,before,'An invisible parent should leave the whole scenery subtree asleep')
      root.visible=true
      scene.updateMatrixWorld(true)
      assert(part.visible&&calls>before)
      const current=equalWorld(part,equalWorld(valley,root.matrixWorld))
      for(const child of part.children)equalWorld(child,current)
      const updateLocal=part.updateMatrix
      let recomputes=0
      part.updateMatrix=function(...args){recomputes++;return updateLocal.apply(this,args)}
      draw(camera,downhill,station,anchor)
      scene.updateMatrixWorld(true)
      assert.equal(recomputes,0,'A stationary lap index should not recompose the local transform')
      part.updateMatrix=updateLocal
    }
  }finally{draw.release();selectPass(0)}
})
