import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
const get=n=>fs.readFileSync(fileURLToPath(new URL('../vehicle-traffic-material-metal/'+n,import.meta.url)),'utf8')
const sha=s=>createHash('sha256').update(s).digest('hex')
const prior=get('CityTrafficMaterial.metal'),core=get('TrafficMaterialCore.h')
assert.equal(sha(prior),'a0da3940686bee93f75268b52b7cd3bf26999bef6b7f94aacdeb9f4eba874122')
assert.equal(sha(core),'7a931223ae2462b9dc3940f2fcc754935cdc25e01f1a330714a089a7a1f8934e')
function replace(source,old,next){assert.equal(source.split(old).length,2);return source.replace(old,next)}
let source=replace(prior,'#include "TrafficMaterialCore.h"',core)
source=replace(source,'out.clip=u.viewProjection*float4(out.v,1.0f);','out.clip=u.viewProjection*float4(out.v,1.0f);\n    out.clip.z=0.5f*(out.clip.z+out.clip.w); // shared X30 terrain GL→Metal depth')
source=replace(source,'viewProjection is already in Metal clip space.','viewProjection is the original GL clip matrix; convert once after projection.')
source=replace(source,'highwayCityTrafficVertex','highwayCityTrafficComposedVertex')
source=replace(source,'highwayCityTrafficFragment','highwayCityTrafficComposedFragment')
assert(process.argv.length===3)
fs.writeFileSync(process.argv[2],source,{flag:'wx'})
console.log('X30 source-derived composed traffic MSL',sha(source))
