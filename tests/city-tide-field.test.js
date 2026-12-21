import assert from 'node:assert/strict'
import test from 'node:test'
import {LinearFilter,LinearMipmapLinearFilter,RepeatWrapping,RGBAFormat} from 'three'
import {hash} from '../src/city/atlas.js'
import {tideField} from '../src/city/ocean.js'

// Reference the direct 2D distance search, including seam-neighbour order,
// independently of the precomputed-axis sampling used by the game.
function reference(){
  const n=192,m=8,pixels=new Uint8Array(n*n*4)
  const centers=Array.from({length:m*m},(_,i)=>[.06+.88*hash(i*79+1),.06+.88*hash(i*29+95)])
  for(let z=0;z<n;z++)for(let x=0;x<n;x++){
    const a=x*m/n,b=z*m/n,u=Math.floor(a),v=Math.floor(b)
    let nearest=9,next=10
    for(let j=v-1;j<=v+1;j++)for(let i=u-1;i<=u+1;i++){
      const point=centers[(i+m)%m+m*((j+m)%m)]
      const d=(i+point[0]-a)**2+(j+point[1]-b)**2
      if(d<nearest){next=nearest;nearest=d}
      else if(d<next)next=d
    }
    const d=Math.sqrt(next)-Math.sqrt(nearest),k=(x+z*n)*4
    pixels[k]=255*Math.exp(-d*18)
    pixels[k+1]=255*Math.exp(-d*4)
    pixels[k+2]=240*Math.min(1,nearest*1.67)
    pixels[k+3]=255
  }
  return pixels
}

test('City caustic atlas preserves every uploaded texel and its 12-row build cadence',()=>{
  const steps=tideField()
  for(let i=0;i<16;i++)assert.equal(steps.next().done,false)
  const {done,value:texture}=steps.next()
  assert(done)
  try{
    assert.deepEqual(texture.image,{data:reference(),width:192,height:192})
    assert.equal(texture.wrapS,RepeatWrapping)
    assert.equal(texture.wrapT,RepeatWrapping)
    assert.equal(texture.magFilter,LinearFilter)
    assert.equal(texture.minFilter,LinearMipmapLinearFilter)
    assert.equal(texture.format,RGBAFormat)
    assert.equal(texture.generateMipmaps,true)
    assert.equal(texture.version,1)
    const second=tideField().next()
    assert.equal(second.done,true,'no duplicate 16-slice caustic bake for split')
    assert.notEqual(second.value,texture)
    assert.notEqual(second.value.source,texture.source)
    assert.equal(second.value.image.data,texture.image.data)
    texture.dispose()
    texture.image=null
    assert.deepEqual(second.value.image.data,reference(),'closing one view preserves the other')
    second.value.dispose()
  }finally{texture.dispose()}
})
