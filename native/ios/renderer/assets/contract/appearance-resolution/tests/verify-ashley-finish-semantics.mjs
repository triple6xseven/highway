// Independent renderer-side check, not a second exporter. The GLB roundtrip
// must preserve original decoded float16 finish values, including signed tag.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {makeCar} from '../../../../../../../src/cars.js'
import {fitPart} from '../../../../../../../src/body-kit.js'
const root=resolve(process.argv[2]),receipt=JSON.parse(readFileSync(join(root,'receipt.json')))
assert.equal(T.REVISION,'187');assert.equal(receipt.sourceRevision,'2bb35b1ea71b80acae63d5effbf8e616adc08274')
const car=makeCar(0xc2cbd8,'hero',31,{},true),body=()=>car.children[0].children[0].geometry
const base=body().attributes.position.count,methods=['getX','getY','getZ','getW']
let count=0,wrong=0,first=null
try{
  for(let part=1;part<=5;part++){
    car.userData.customize(0xc2cbd8,false,0xffffff,'',fitPart(0,0,part))
    const source=body().attributes.finish,n=source.count-base
    assert(source.isFloat16BufferAttribute&&source.array instanceof Uint16Array)
    for(const version of ['a','b']){
      const bytes=readFileSync(join(root,version,'vehicles/zxc-mobile/front','part-'+part+'.glb'))
      const parsed=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')
      const node=parsed.scene.getObjectByName('front-part-'+part),attr=node.geometry.attributes._finish
      assert.equal(attr.count,n);assert.equal(attr.itemSize,4)
      for(let i=0;i<n;i++){
        const sourceIndex=base+(version==='a'?i:n-1-i),expected=methods.map(m=>Math.fround(source[m](sourceIndex)))
        const actual=methods.map(m=>Math.fround(attr[m](i)))
        const raw=methods.map((_,c)=>source.getComponent(sourceIndex,c))
        assert.deepEqual(expected,raw.map(T.DataUtils.fromHalfFloat))
        assert(expected.every(Number.isFinite)&&expected.slice(0,3).every(v=>v>=0&&v<=2)&&((expected[3]>=-2&&expected[3]<=3)||expected[3]===6))
        for(let c=0;c<4;c++){count++;if(!Object.is(expected[c],actual[c])){wrong++;first??={part,version,vertex:i,component:c,raw,expected,actual}}}
      }
      node.geometry.dispose();node.material.dispose()
    }
  }
}finally{car.userData.release()}
console.log('NATIVE_ASHLEY_FINISH_SEMANTICS',JSON.stringify({count,wrong,first}))
assert.equal(wrong,0,'GLB must preserve original decoded half-float finish, not raw storage words')
