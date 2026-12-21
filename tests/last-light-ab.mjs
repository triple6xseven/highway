import {registerHooks} from 'node:module'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
// Node 24+: compare two local checkouts. Source is instrumented only in
// this process to count nearest() calls and full-scan distance evaluations.
// Neither checkout, generated assets nor release code are changed.
if(!process.argv[2])throw new Error('Usage: node last-light-ab.mjs <baseline-root> [candidate-root=.]')
const base=resolve(process.argv[2]),head=resolve(process.argv[3]??'.')
if(base===head)throw new Error('Use two distinct checkout paths')
const lookup=[{calls:0,visits:0},{calls:0,visits:0}]
globalThis.hwaCount=lookup
registerHooks({load(url,ctx,next){const r=next(url,ctx),i=url.startsWith(pathToFileURL(base).href+'/')?0:1
  if(!url.endsWith('/src/city/light-course.js'))return r
  let s=String(r.source);assert(s.includes('export function nearest(p){')&&s.includes('const d=sq(a,p)'))
  return {...r,source:s.replace('export function nearest(p){',`export function nearest(p){globalThis.hwaCount[${i}].calls++;`).replace('const d=sq(a,p)',`globalThis.hwaCount[${i}].visits++; const d=sq(a,p)`)}
}})
async function load(root){const from=name=>import(pathToFileURL(root+'/src/city/'+name+'.js').href);return {...await from('light-heat'),...await from('light-course'),...await from('light-wire')}}
const [a,b]=await Promise.all([load(base),load(head)])
const graph=m=>m.lightStreets().map(n=>[n.id,n.x,n.z,n.links.map(n=>n.id)])
assert.deepEqual(graph(a),graph(b));console.log('same graph:',a.lightStreets().length,'nodes')
function spawn(m,seed){const rng=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;return {h:new m.LightHeat(1,rng),rng:()=>seed}}
let count=0
for(const seed of [1,2,3,7,10,42,99,971]){
  const A=spawn(a,seed),B=spawn(b,seed),observe=p=>p.born=true
  for(let n=0;n<230*30&&A.h.phase!=='done';n++){
    const [ah,bh]=[A.h,B.h];ah.advance(1/30,observe);bh.advance(1/30,observe);count++
    const view=h=>h.cars.map(p=>[p.x,p.z,p.azimuth,p.v,p.think,p.charge,p.hit,p.rank,p.wins,p.place,p.aim?.id,p.next?.id,p.then?.id,p.checked?.id,p.cut?.t]);assert.deepEqual(view(ah),view(bh));assert.deepEqual(a.describe(ah),b.describe(bh));assert.equal(A.rng(),B.rng());assert.equal(ah.phase,bh.phase)
  }
  assert.equal(A.h.phase,'done')
}
console.log('identical full rounds (8), 30Hz steps:',count,'; nearest calls and full scan distances:',lookup)
