import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {resolve,sep} from 'node:path'
import {pathToFileURL} from 'node:url'
// Optional independent A/B qualifier. Unpack the original fbee9e checkout
// with its own usable node_modules, then pass --base=/path/to/baseline.
const args=Object.fromEntries(process.argv.slice(2).map(s=>s.slice(2).split('=')))
assert(args.base,'--base must be the original clean Orbital + Bassline tree')
const base=pathToFileURL(resolve(args.base)+sep),head=args.head?pathToFileURL(resolve(args.head)+sep):new URL('../',import.meta.url)
const load=async(root)=>Promise.all(['src/city/climbs.js','src/city/blocks.js','src/city/street-plan.js','src/city/atlas.js','src/city/ridge-road.js','src/city/ridge-art.js','src/city/blocks-view.js','src/city/drive.js','src/city/session.js','src/mountain-contract.js'].map(x=>import(new URL(x,root))))
const [a,b]=await Promise.all([load(base),load(head)])
const hash=()=>createHash('sha256'),feed=(h,arr)=>h.update(Buffer.from(arr.buffer,arr.byteOffset,arr.byteLength))
assert.deepEqual(b[0].climbs.slice(0,a[0].climbs.length),a[0].climbs)
assert.deepEqual(b[1].obstacles.slice(0,a[1].obstacles.length),a[1].obstacles)
assert.deepEqual(b[2].sites,a[2].sites)
assert.deepEqual(b[3].activities.slice(0,a[3].activities.length),a[3].activities)
assert.deepEqual(b[3].heights,a[3].heights)
const digests=[hash(),hash()],roads=[]
for(const old of a[0].climbs){
  const g=b[0].climbByIndex(old.index),da=a[4].roadData(old).data,db=b[4].roadData(g).data
  assert.deepEqual(db,da,old.id+' numeric contact rows')
  feed(digests[0],da);feed(digests[1],db)
  for(const [x,z] of [[old,g]]){
    const wa=new a[6].TileWriter(),wb=new b[6].TileWriter()
    a[5].deck(wa,x,0,a[0].end);b[5].deck(wb,z,0,b[0].end)
    const ga=wa.finish(),gb=wb.finish()
    for(const key of ['position','tint']){assert.deepEqual(ga.attributes[key].array,gb.attributes[key].array,old.id+' '+key);feed(digests[0],ga.attributes[key].array);feed(digests[1],gb.attributes[key].array)}
    assert.deepEqual(ga.index.array,gb.index.array,old.id+' indices');feed(digests[0],ga.index.array);feed(digests[1],gb.index.array)
    ga.dispose();gb.dispose()
  }
  const ca=new a[7].City(15,0,'sport'),cb=new b[7].City(15,0,'sport')
  assert(ca.travel(old.id,0,a[4].ridgePoint(old,a[0].crest-120,0)))
  assert(cb.travel(g.id,0,b[4].ridgePoint(g,b[0].crest-120,0)))
  for(let n=0;n<360;n++){
    const command={throttle:.65,steer:Math.sin(n*.04)*.55,brake:n>300?.4:0}
    ca.step(1/120,command);cb.step(1/120,command)
    assert.deepEqual(b[8].snapshot(cb.player),a[8].snapshot(ca.player),old.id+' physics '+n)
    assert.deepEqual(cb.player.dynamics,ca.player.dynamics,old.id+' chassis '+n)
    assert.equal(cb.hits,ca.hits)
  }
  for(const kind of ['descent2','ascent2','ridgeDown2','ridgeUp2'])assert.equal(b[9].globalPassSuffix(kind,old.index),a[9].globalPassSuffix(kind,old.index))
  for(const kind of ['downhill','uphill','cityDown','cityUp'])for(const weather of ['clear','rain','cycle','all'])for(const handling of ['sport','adrenaline'])
    assert.equal(b[9].passStorageKey(kind,weather,handling,old.index),a[9].passStorageKey(kind,weather,handling,old.index))
  roads.push(old.id)
}
const [ha,hb]=digests.map(h=>h.digest('hex'));assert.equal(ha,hb)
console.log(JSON.stringify({roads,obstacles:[a[1].obstacles.length,b[1].obstacles.length],streetSites:a[2].sites.length,activities:[a[3].activities.length,b[3].activities.length],heightRows:a[3].heights.length,oldRoadRows:roads.length*a[0].end/2,meshAndContactSHA:ha,physicsTicks:360*roads.length,oldGlobalSuffixes:4*roads.length,oldLocalStorageKeys:32*roads.length}))
