import test from 'node:test'
import assert from 'node:assert/strict'
import {chunks} from '../src/city/blocks.js'
import {paintBiome} from '../src/city/biome-art.js'
import {streetscape} from '../src/city/monuments.js'
import {oceanDepth} from '../src/city/atlas.js'

const near=(a,b)=>Math.abs(a-b)<.00001
function record(){
  const faces=[],boxes=[]
  return {faces,boxes,quad(a,b,c,d,ink,kind){faces.push({p:[a,b,c,d],ink,kind})},
    box(x,y,z,w,h,d,ink,kind){boxes.push({x,y,z,w,h,d,ink,kind})},glow(){},brush(){}}
}
// Intersections of the actual baked quad edges with a vertical line in
// the arch plane. Test the polygonal rib, not its ideal parametric ellipse.
function onRib(faces,x,y,z,tint){
  return faces.some(({p,ink})=>{
    if(ink!==tint||!p.every(v=>near(v[2],z)))return false
    const heights=[]
    for(let i=0;i<4;i++){
      const a=p[i],b=p[(i+1)%4]
      if(near(x,a[0]))heights.push(a[1])
      if((x-a[0])*(x-b[0])<0)heights.push(a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]))
    }
    return heights.length>=2&&y>=Math.min(...heights)-.00001&&y<=Math.max(...heights)+.00001
  })
}

test('Pearl Cathedral road arch: six lanterns and the centre jewel attach to its baked rib, visible along either approach',()=>{
  for(const z of [-780,-900,-1020]){
    const c=chunks.find(c=>c.x===60&&c.z===z),m=record()
    paintBiome(m,c)
    const struts=m.boxes.filter(b=>near(b.z,z)&&b.ink===0xffacce&&b.kind===2)
    assert.equal(struts.length,7)
    for(const {x,y,w,h,d} of struts){
      assert(w>=.18&&d>=.18&&y>5&&h>1,'three-dimensional, over the drive lane')
      assert(onRib(m.faces,x,y+h,z,0x8feaff),'top meets the actual polygonal rib')
      const jewel=m.faces.filter(f=>f.ink===(x===0?0xffacce:0xffefb9)&&f.kind===7).flatMap(f=>f.p)
        .filter(p=>Math.abs(p[0]-x)<1.1&&Math.abs(p[2]-z)<1.1)
      assert(jewel.some(p=>p[1]>=y)&&jewel.some(p=>p[1]<y),'lower end penetrates the jewel')
    }
  }
})

test('the large blue nave pendant is tied to both arch tips in every northern reef tile, including the wrap',()=>{
  let count=0
  for(const c of chunks.filter(c=>c.x===60&&Math.abs(c.z)>670&&oceanDepth(c.x,c.z)>.5)){
    const m=record();streetscape(m,c)
    for(let j=0;j<4;j++){
      const z=c.z-45+j*30
      const jewel=m.faces.filter(f=>f.ink===0x9feaff&&f.kind===7&&f.p.some(p=>near(p[0],0)&&near(p[2],z)))
      assert.equal(jewel.length,6)
      const top=Math.max(...jewel.flatMap(f=>f.p.map(p=>p[1])))
      const braces=m.faces.filter(f=>f.ink===0x609ab6&&f.p.every(p=>near(p[2],z)))
      assert.equal(braces.length,2,'a link from each half of this nave, not a floating gem')
      const sides=[]
      for(const {p:[a,b,d,e]} of braces){
        const x=(a[0]+e[0])/2,y=(a[1]+e[1])/2
        sides.push(Math.sign(x))
        assert(onRib(m.faces,x,y,z,0x285583),'outer end touches the main arch')
        assert(near((b[0]+d[0])/2,0)&&Math.abs((b[1]+d[1])/2-top)<.3,'inner end touches the pendant crown')
      }
      assert.deepEqual(sides.sort(),[-1,1]);count++
    }
  }
  assert(count>=12)
})
