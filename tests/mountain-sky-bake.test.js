import test from 'node:test'
import assert from 'node:assert/strict'
import {Color,Group} from 'three'
import {passSky} from '../src/touge-sky.js'

test('packed mountain ridges match every reference vertex and index; two views park independently',()=>{
  const make=()=>{
    const root=new Group()
    const draw=passSky(root,{clock:{value:0},rough:{value:null}})
    return {draw,geos:root.children.slice(1).map(layer=>layer.geometry)}
  }
  const first=make(),second=make(),color=new Color(),n=288
  let foreignDisposals=0
  for(let l=0;l<3;l++){
    const a=first.geos[l],b=second.geos[l]
    for(const [aa,bb] of [[a.index,b.index],[a.attributes.position,b.attributes.position],[a.attributes.color,b.attributes.color]]){
      assert.notEqual(aa,bb)
      assert.equal(aa.array.buffer,bb.array.buffer)
      assert.deepEqual(aa.array,bb.array)
    }
    const p=[],rgb=[],r=355-49*l
    for(let i=0;i<=n;i++){
      const t=2*Math.PI*i/n
      const peak=1-Math.min(1,Math.abs(Math.atan2(Math.sin(t+.26),Math.cos(t+.26)))*2.1)
      const wave=10*Math.sin(t*5+l)+7*Math.cos(t*10+3*l)+4*Math.cos(23*t)+2*Math.cos(t*71+5*l)
      const top=(l===0?36+peak*48:22-l*5)+wave*(l===0?.73:.97)
      const snow=l===0&&peak>.65
      for(const [y,hex] of [[top,snow?0xfac7e7:[0x7962a0,0x443e7b,0x23284d][l]],
        [top-(snow?6+3*Math.sin(t*93):2),snow?0xf194ba:[0x685b92,0x3e3972,0x262956][l]],
        [top-18,[0x614980,0x35336c,0x161b45][l]],[-26,[0xac6396,0x65558d,0x35306b][l]],[-200,0x15163d]]){
        p.push(Math.sin(t)*r,y,-Math.cos(t)*r)
        color.setHex(hex)
        rgb.push(color.r,color.g,color.b)
      }
    }
    assert.deepEqual(a.attributes.position.array,new Float32Array(p))
    assert.deepEqual(a.attributes.color.array,new Float32Array(rgb))
    const faces=[]
    for(let i=0;i<n;i++)for(let row=0;row<4;row++){
      const j=i*5+row;faces.push(j,j+5,j+1,j+1,j+5,j+6)
    }
    assert.deepEqual(a.index.array,new Uint16Array(faces.concat(faces)))
    a.setDrawRange(6,12)
    assert.deepEqual(b.drawRange,{start:0,count:n*24})
    b.addEventListener('dispose',()=>foreignDisposals++)
  }
  first.draw.parkGPU()
  assert.equal(foreignDisposals,0)
})
