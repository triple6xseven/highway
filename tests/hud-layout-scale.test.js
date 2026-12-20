import test from 'node:test'
import assert from 'node:assert/strict'
import {
  applyLayoutSize,cleanLayoutSizes,layoutSize,layoutSizeDefault,layoutSizeMin,layoutSizeMax,layoutSizeMinimum,
  naturalLayoutSize,resizedLayoutRect,setLayoutSize,stepLayoutSize,usableLayoutSize
} from '../src/hud-layout-scale.js'

const large={width:64,height:64}

test('size moves by exactly ten percentage points, stopping without mutation at the bounds',()=>{
  assert.equal(layoutSizeDefault,100)
  assert.equal(layoutSizeMin,80)
  assert.equal(layoutSizeMax,150)
  const row={}
  for(const expected of [110,120,130,140,150,150]){
    const next=stepLayoutSize(row,'gas',10,large)
    assert.equal(next,expected)
    assert.equal(setLayoutSize(row,'gas',next),expected)
  }
  for(const expected of [140,130,120,110,100,90,80,80]){
    const next=stepLayoutSize(row,'gas',-10,large)
    assert.equal(next,expected)
    setLayoutSize(row,'gas',next)
  }
  assert.equal(stepLayoutSize(row,'gas',5,large),80)
  assert.equal(setLayoutSize(row,'gas',95),80)
  assert.equal(layoutSize(row,'brake'),100)
})

test('only the edited row and control persist; Cancel and Reset do not change legacy positions',()=>{
  const saved={gas:[.8,.7],_sizes:{gas:120,brake:90}}
  const draft={...saved}
  assert.equal(setLayoutSize(draft,'gas',100),100)
  assert.deepEqual(draft,{gas:[.8,.7],_sizes:{brake:90}})
  assert.deepEqual(saved,{gas:[.8,.7],_sizes:{gas:120,brake:90}})
  setLayoutSize(draft,'brake',100)
  assert.deepEqual(draft,{gas:[.8,.7]})
  assert.equal(layoutSize({},'gas'),100)
  assert.deepEqual(cleanLayoutSizes({gas:[.7,.7]},['gas']),{})
  assert.deepEqual(cleanLayoutSizes({_sizes:{gas:120,brake:90}},['gas']),{gas:120})
})

test('stored sizes reject strings, fractions, wrong rows and unknown control ids',()=>{
  const source=Object.create({left:140})
  Object.assign(source,{gas:110,brake:'110',nitro:151,rear:100,pause:95,dial:null,alien:150})
  assert.deepEqual(cleanLayoutSizes({_sizes:source},['gas','brake','nitro','rear','pause','dial','left']),{gas:110})
  for(const row of [{_sizes:[110]},null,undefined,{_sizes:110}])assert.equal(layoutSize(row,'0'),100)
})

test('phone bounds preserve the floor and never make an already small target smaller',()=>{
  assert.equal(layoutSizeMinimum({width:55,height:56}),80,'44px exactly is allowed')
  assert.equal(layoutSizeMinimum({width:54,height:56}),90)
  assert.equal(layoutSizeMinimum({width:43,height:55}),100)
  assert.equal(layoutSizeMinimum({width:38,height:31},0),80,'desktop can use its existing target needs')
  assert.equal(stepLayoutSize({},'gas',-10,{width:48,height:48}),100)
  assert.equal(stepLayoutSize({},'gas',10,{width:36,height:38}),110)
  assert.equal(stepLayoutSize({},'gas',10,{width:0,height:38}),100,'absent control cannot resize')
  const stored={_sizes:{gas:80}},box={width:48,height:59}
  assert.equal(usableLayoutSize(stored,'gas',box),100,'another viewport can temporarily protect a stored size')
  assert.equal(stepLayoutSize(stored,'gas',10,box),110)
  assert.equal(layoutSize(stored,'gas'),80,'the stored preference is unchanged by a narrow viewport')
})

test('visible dimensions scale around exactly the same center without changing the natural box',()=>{
  const natural={left:300,top:60,width:50,height:46}
  const resized=resizedLayoutRect(natural,150)
  assert.deepEqual(resized,{left:287.5,top:48.5,right:362.5,bottom:117.5,width:75,height:69})
  assert.deepEqual(naturalLayoutSize(resized,150),{width:50,height:46})
  assert.equal((resized.left+resized.right)/2,natural.left+natural.width/2)
  assert.equal((resized.top+resized.bottom)/2,natural.top+natural.height/2)
})

test('applying an equal or default size avoids writes; clearing removes all authored styles',()=>{
  const classes=new Set(),props=new Map()
  let writes=0
  const node={
    classList:{contains:c=>classes.has(c),add(c){writes++;classes.add(c)},remove(c){writes++;classes.delete(c)}},
    style:{getPropertyValue:p=>props.get(p)??'',setProperty(p,v){writes++;props.set(p,v)},removeProperty(p){writes++;props.delete(p)}}
  }
  applyLayoutSize(node,100)
  assert.equal(writes,0)
  applyLayoutSize(node,130)
  assert.equal(props.get('--hud-control-scale'),'1.3')
  assert.equal(classes.has('hudControlScaled'),true)
  applyLayoutSize(node,130)
  assert.equal(writes,2)
  applyLayoutSize(node,100)
  assert.equal(classes.size,0)
  assert.equal(props.size,0)
  assert.equal(writes,4)
})
