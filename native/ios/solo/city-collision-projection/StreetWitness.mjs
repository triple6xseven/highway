import {writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {join,resolve} from 'node:path'
import assert from 'node:assert/strict'
// Run in the source checkout extracted at exactly Witness.mjs pin.
const [pin,out]=process.argv.slice(2)
const load=n=>import(pathToFileURL(join(resolve(pin),'src','city',n+'.js')).href)
const [p,f]=await Promise.all(['street-plan','street-footprints'].map(load))
const selected=[115,137,198,205,207],kinds=new Set(['cone','crates','pine'])
let results=[]
for(const tile of selected){
 for(const o of p.districts[tile].filter(r=>kinds.has(r.kind))){
  for(const heading of [0,.45,1.3,2.1,3.0]) for(const reach of [1.41,1.65,2.06]){
   const F=Math.sin(heading),C=Math.cos(heading)
   for(const [along,cross] of [[0,0],[.5,.2],[-1.2,.9],[1.5,1.05],[-2.2,-1.1],[2.5,2.2],[-3.2,.35],[4.999,0]]){
    const dx=F*along+C*cross,dz=-C*along+F*cross
    results.push({tile,id:o.id,kind:o.kind,dx,dz,f:F,c:C,reach,touches:f.streetTouches(o,dx,dz,F,C,reach)})
   }
  }
 }
}
assert(results.length>0&&results.some(r=>r.touches)&&results.some(r=>!r.touches))
await writeFile(out,JSON.stringify(results)+'\n',{flag:'wx'})
console.log('STREET_SOURCE_WITNESS',results.length)
