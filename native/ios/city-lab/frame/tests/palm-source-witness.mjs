// Independent 12-row host witness, not a geometry or asset-pack exporter.
// Read the actual world JS revision; no original art/audio/network or game run.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
const root=fileURLToPath(new URL('../../../../../',import.meta.url))
const file=fileURLToPath(new URL('../fixtures/PalmPlacements.json',import.meta.url))
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
assert.equal(git('rev-parse',pin+':src'),tree)
const dir=await mkdtemp(join(tmpdir(),'city-palm-frame-witness-'))
try {
  const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
  git('archive','-o',join(dir,'src.tar'),pin,...paths)
  execFileSync('tar',['-xf',join(dir,'src.tar'),'-C',dir])
  await writeFile(join(dir,'package.json'),'{"type":"module"}')
  const load=name=>import(pathToFileURL(join(dir,'src/city',name+'.js')).href)
  const [a,b,p]=await Promise.all(['atlas','blocks','street-plan'].map(load))
  const ids=[170,171,188,189],source=await readFile(join(dir,'src/city/nightlife.js'),'utf8')
  // Pin the original intact-palm transform, including rounding and base inset.
  for(const s of ['Math.fround(p.x+wrap(tree.x-p.x))','Math.fround(p.z+wrap(tree.z-p.z))','matrix.makeRotationY(tree.angle)','matrix.scale(scale.setScalar(size))','matrix.setPosition(x,tree.y-base*size,z)','forest.palm,48,.12,\'palm\''])assert(source.includes(s),s)
  const palms=p.forest.palm.filter(o=>ids.includes(b.chunkIndex(o.x,o.z))).map(o=>{
    const {id,x,y,z,angle,scale}=o,owner=b.chunkIndex(x,z)
    assert(p.districts[owner].includes(p.sites[id]))
    assert.equal(p.sites[id].kind,'palm');assert.equal(p.sites[id].h,10*scale)
    assert.deepEqual([x,y,z],[p.sites[id].x,p.sites[id].y,p.sites[id].z])
    return {id,owner,x,y,z,angle,scale}
  }).sort((a,b)=>a.id-b.id)
  assert.equal(palms.length,12)
  const traces=[[0,127],[-.01,119.99],[.01,120.01],[-.01,120.01],[.01,119.99],[2160,2287],[-2160,-2033]]
  const word=v=>{const out=Buffer.alloc(4);out.writeFloatLE(v);return out.readUInt32LE()}
  const poses=traces.map(([x,z])=>({x,z,matrices:palms.map(p=>{
    const c=Math.cos(p.angle)*p.scale,s=Math.sin(p.angle)*p.scale
    const tx=Math.fround(x+a.wrap(p.x-x)),tz=Math.fround(z+a.wrap(p.z-z))
    return {id:p.id,words:[c,0,-s,0,0,p.scale,0,0,s,0,c,0,tx,p.y-.12*p.scale,tz,1].map(word)}
  })}))
  const value=JSON.stringify({schema:1,cityVersion:a.cityVersion,sourceRevision:pin,sourceTree:tree,palms,poses})+'\n'
  if(process.argv[2]==='--write')await writeFile(file,value)
  else {assert.equal(process.argv[2],'--check');assert.equal(await readFile(file,'utf8'),value)}
  console.log('CITY_PALM_SOURCE_WITNESS',JSON.stringify({palms:palms.length,poses:poses.length,matrices:palms.length*poses.length}))
} finally {await rm(dir,{recursive:true,force:true})}
