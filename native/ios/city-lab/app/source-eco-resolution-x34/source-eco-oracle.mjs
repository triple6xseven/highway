// Execute the actual original graphics planner and budget at fixed stock Eco.
import {renderPlan,normalizeGraphics,renderCeiling} from '../../../../../src/graphics.js'
import {FrameBudget} from '../../../../../src/frame-budget.js'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
for(const [file,expected] of [['graphics.js','a9e1136885c2a1c4d08dbcf68659709fedf58909c927bcb00e33af52d1eaaec3'],['frame-budget.js','f350f7ee48b24507bd10f8c6bbf1a72e991a51ae3bb1f49f99835b661b7e3ea0']]){
 const b=fs.readFileSync(new URL('../../../../../src/'+file,import.meta.url));if(createHash('sha256').update(b).digest('hex')!==expected)throw Error('original source drift '+file)
}
const device={ios:true,android:false,tier:'standard'}
const settings=normalizeGraphics({})
const plan=renderPlan(device,'eco',settings)
const budget=new FrameBudget()
budget.reset(plan.target,.8,plan.adaptiveQuality)
let seed=0x9e3779b9
function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const cases=[[568,320,2],[667,375,2],[736,414,3],[844,390,3],[896,414,3],[852,393,3],[932,430,3],[1024,600,2]]
for(let n=0;n<10000;n++){
  const h=180+Math.floor(rnd()*900),w=Math.floor(h*(1.55+rnd()*1.04)),dpr=[1,1.5,2,2.608,3,4][Math.floor(rnd()*6)]
  cases.push([w,h,dpr])
}
const rows=cases.map(([w,h,dpr])=>{
  const scale=budget.scale(renderCeiling(plan,'eco',dpr,w,h,true))
  return {w,h,dpr,scale,width:Math.round(w*scale),height:Math.round(h*scale)}
})
fs.writeFileSync(process.argv[2],JSON.stringify(rows))
