import fs from 'node:fs'
import assert from 'node:assert/strict'
const raw=JSON.parse(fs.readFileSync('support-original.json','utf8')),swift=fs.readFileSync('CityPoolVisualSupport.swift','utf8')
assert(raw.bodySHA==='eb96fa8630d0899131b116bbf49363eab1f24f532a3f4648f946607f39755378')
assert(raw.wheelSHA==='2a37bcb411db620c7a1b36b83024fb8b1b38b8a057e724dab3d275fd1ed9413f')
assert(raw.bodyCount===20628&&raw.wheelCount===1118&&raw.outline.length===14)
const hull=[...swift.matchAll(/^        SIMD3\(([^)]+)\),$/gm)].map(m=>m[1].split(',').map(Number))
const outline=swift.match(/static let outline:\[Double\]=\[([^\]]+)\]/)[1].split(',').map(Number)
assert.equal(hull.length,332);assert.deepEqual(outline,raw.outline)
const full=[];for(let i=0;i<raw.body.length;i+=3)full.push(raw.body.slice(i,i+3))
const keys=new Set(full.map(p=>p.join(',')))
assert(hull.every(p=>keys.has(p.join(','))))
let seed=3127,maximum=0
function next(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32*2-1}
for(let i=0;i<1024;i++){
 let x=next(),y=next(),z=next()
 function min(points){let b=Infinity;for(const p of points)b=Math.min(b,p[0]*x+p[1]*y+p[2]*z);return b}
 maximum=Math.max(maximum,Math.abs(min(full)-min(hull)))
}
assert.equal(maximum,0);console.log('CITY_POOL_STOCK_HULL_PASS originalVertices=20628 sourceHullVertices=332 wheelOutlinePoints=7 exactNormals=1024')
