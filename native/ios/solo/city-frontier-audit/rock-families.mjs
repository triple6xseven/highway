import fs from 'node:fs'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
const root=path.resolve(process.argv[2]),out=process.argv[3]
const load=n=>import(pathToFileURL(path.join(root,'src/city',n+'.js')).href)
const {obstacles}=await load('blocks'),{rockProfile}=await load('rock-footprints'),{localBiome}=await load('biomes'),{hash}=await load('atlas')
const rows=obstacles.filter(o=>o.kind==='rock').map(b=>{
 const profile=rockProfile(b),biome=localBiome(b.x,b.z,.16+.51*hash(b.serial+684))?.id??null
 return {serial:b.serial,area:b.area,biome,family:!profile?'literal-rect-fallback':profile.spurs?'lyra-taper-spurs':biome==='fen'?'fen-octagon':'orchid-octagon',profile}
})
fs.writeFileSync(out,JSON.stringify(rows),{flag:'wx'})
console.log(JSON.stringify(rows.reduce((a,r)=>(a[r.family]=(a[r.family]??0)+1,a),{})))
