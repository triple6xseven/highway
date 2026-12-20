import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'

const source=readFileSync(new URL('../src/surface.js',import.meta.url),'utf8')
const cases=[
  {name:'Arcade lane dashes',coordinate:'s+5.',period:10,width:1.89},
  {name:'Vertical rail joints',coordinate:'s',period:4,width:.044,phantomFloor:.03},
  {name:'Lower rail reflectors',coordinate:'s',period:6,width:.36},
  {name:'Downhill curb blocks',coordinate:'s',period:4,width:.64},
  {name:'Downhill reflectors',coordinate:'s',period:9,width:.18}
]
const gl=n=>n<1?String(n).slice(1):Number.isInteger(n)?n+'.':String(n)

// Two adjacent fragments at a known spacing. The fragments straddling a
// wrap are still close on the road, though the OLD wrapped derivative
// acted as if they were separated by almost a full marking period.
function samples(a,b,period,width,wrapped){
  const phase=s=>s-period*Math.floor(s/period)-period*.5
  const footprint=.0005+.64*Math.abs(wrapped?phase(b)-phase(a):b-a)
  return [a,b].map(s=>{
    const t=Math.max(0,Math.min(1,(Math.abs(phase(s))-width+footprint)/(2*footprint)))
    return 1-t*t*(3-2*t)
  })
}

for(const {name,coordinate,period,width,phantomFloor=.04} of cases)test(name+' retain their painted edges without false light at period seams',()=>{
  assert.ok(source.includes('float alongAA=.0005+.64*fwidth(d);'))
  assert.ok(source.includes('return 1.-smoothstep(width-aa,width+aa,abs(mod(s,period)-.5*period));'))
  assert.ok(source.includes('repeatStripe('+coordinate+','+gl(period)+','+gl(width)+',alongAA)'))
  const seam=[period-.01,period+.01]
  assert.ok(samples(...seam,period,width,true).every(n=>n>phantomFloor))
  assert.deepEqual(samples(...seam,period,width,false),[0,0])
  const edge=[period*.5+width-.01,period*.5+width+.01]
  const old=samples(...edge,period,width,true)
  const newMask=samples(...edge,period,width,false)
  assert.ok(old[0]>.5&&old[1]<.5)
  assert.deepEqual(newMask,old)
})
