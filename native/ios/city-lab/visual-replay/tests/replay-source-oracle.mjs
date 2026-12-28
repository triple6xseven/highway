// Actual pinned City makePalms, not a second implementation of its transform.
// Local real source and authored GLB only; no audio imports/assets or network.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtemp,readFile,writeFile,rm,symlink,realpath} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
const root=fileURLToPath(new URL('../../../../../',import.meta.url))
const world='9c9b6057e748332cb172de3b7a96a4158debb9c6',worldTree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const art='2bb35b1ea71b80acae63d5effbf8e616adc08274',artTree='bdbde5d7dbbece7035d350a02891de8e59e17daf'
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
assert.equal(git('rev-parse',world+':src'),worldTree);assert.equal(git('rev-parse',art+':src'),artTree)
for(const p of ['src/city/nightlife.js','src/city/street-plan.js','src/city/leaf-light.js','src/city/forest-window.js',
    'src/city/atlas.js','src/city/grid.js','src/city/street.js','src/city/paving.js','src/island-assets.js','public/islands.glb'])
    assert.equal(git('rev-parse',world+':'+p),git('rev-parse',art+':'+p),'world/art source join '+p)
const dir=await mkdtemp(join(tmpdir(),'city-visual-replay-'))
try {
    const paths=git('ls-tree','-r','--name-only',world,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
    git('archive','-o',join(dir,'src.tar'),world,...paths,'public/islands.glb')
    execFileSync('tar',['-xf',join(dir,'src.tar'),'-C',dir])
    await writeFile(join(dir,'package.json'),'{"type":"module"}')
    const deps=await realpath(process.env.HIGHWAY_NODE_MODULES||join(root,'node_modules'))
    await symlink(deps,join(dir,'node_modules'),'dir')
    const load=p=>import(pathToFileURL(join(dir,p)).href)
    const T=await load('node_modules/three/build/three.module.js')
    assert.equal(T.REVISION,'187')
    const {GLTFLoader}=await load('node_modules/three/examples/jsm/loaders/GLTFLoader.js')
    const {makePalms}=await load('src/city/nightlife.js')
    const {forest,sites,districts}=await load('src/city/street-plan.js')
    const {chunkIndex}=await load('src/city/blocks.js')
    const {wrap}=await load('src/city/atlas.js')
    const {islandGeometry}=await load('src/island-assets.js')
    const glb=await readFile(join(dir,'public/islands.glb'))
    const {palm}=islandGeometry(await new GLTFLoader().parseAsync(Uint8Array.from(glb).buffer,''))
    const owners=[170,171,188,189],scoped=forest.palm.filter(t=>owners.includes(chunkIndex(t.x,t.z)))
    const ids=scoped.map(t=>t.id).sort((a,b)=>a-b)
    assert.deepEqual(ids,[6559,6562,6564,6567,6570,6574,6597,6600,6602,6605,6608,6612])
    for(const t of scoped)assert(districts[chunkIndex(t.x,t.z)].includes(sites[t.id]))
    const u={reach:{value:5000},pcEffects:{value:0}},scene=new T.Scene(),iterator=makePalms(scene,u,palm,()=>{})
    let step;do{step=iterator.next()}while(!step.done)
    const update=step.value,mesh=scene.children.find(m=>m.geometry===palm),mat=new T.Matrix4()
    const broad=()=>Array.from({length:6},()=>new T.Plane(new T.Vector3(1,0,0),1e6))
    const manifest=JSON.parse(await readFile(join(root,'native/ios/city-lab/frame/terrain/fixtures/TerrainManifest.json'),'utf8'))
    function draw(player,time,hits,reduced,eco,frustum) {
        update({player,time,streets:{active:new Map(hits.map(t=>[t.id,t]))}},frustum,eco,reduced)
        const result=[]
        for(let i=0;i<mesh.count;i++) {
            mesh.getMatrixAt(i,mat)
            const matches=forest.palm.filter(t=>Math.fround(player.x+wrap(t.x-player.x))===mat.elements[12]&&Math.fround(player.z+wrap(t.z-player.z))===mat.elements[14])
            assert.equal(matches.length,1,'genuine source site lookup by distinct wrapped translations')
            if(ids.includes(matches[0].id))result.push({id:matches[0].id,matrix:mat.elements.slice()})
        }
        return result.sort((a,b)=>a.id-b.id)
    }
    const cases=[]
    function add(name,x,z,time=0,hits=[],reduced=false,options={}) {
        const tiles=options.tiles||owners,player={x,z},frustum=new T.Frustum(...broad())
        if(options.crop)frustum.planes[0].set(new T.Vector3(1,0,0),-16-x)
        u.reach.value=options.reach||5000
        const owned=new Set(scoped.filter(t=>tiles.includes(chunkIndex(t.x,t.z))).map(t=>t.id))
        const candidates=draw(player,time,[],false,!!options.eco,frustum).filter(t=>owned.has(t.id)).map(t=>t.id)
        const expected=draw(player,time,hits,reduced,!!options.eco,frustum).filter(t=>owned.has(t.id))
        assert(expected.every(t=>candidates.includes(t.id)),'bounded scoped candidate set remains before hide; no cap refill in these cases')
        const terrain=manifest.patches.filter(p=>tiles.includes(p.owner)).map(p=>({id:p.id,owner:p.owner,centerX:Math.fround(x+wrap(p.centerX-x)),centerZ:Math.fround(z+wrap(p.centerZ-z))}))
        cases.push({name,x,z,tick:cases.length,time,hits,reduced,tiles,candidates,expected,terrain})
    }
    add('orbital',0,127)
    add('seam-left',-.01,119.99);add('seam-right',.01,120.01)
    add('seam-sw',-.01,120.01);add('seam-ne',.01,119.99)
    add('wrapped-positive',2160,2287);add('wrapped-negative',-2160,-2033)
    add('left-owners',-1,127,0,[],false,{tiles:[170,188]})
    add('right-owners',1,127,0,[],false,{tiles:[171,189]})
    add('real-frustum-mask',0,127,0,[],false,{crop:true})
    add('eco-source',0,127,0,[],false,{eco:true})
    add('source-reach',0,127,0,[],false,{reach:70})
    const hit={id:6567,at:0,vx:32,vz:-11}
    for(const age of [0,.45,.95,1,1.4,1.8,1.8001,3,15.9,16,16.25,16.5,16.7])add('hit-'+age,0,127,age,[hit])
    add('reduced-hide',0,127,.5,[hit],true)
    add('reduced-regrow',0,127,16.25,[hit],true)
    add('future-hit',0,127,0,[{...hit,at:1}])
    add('zero-axis',0,127,.7,[{...hit,vx:0,vz:0}])
    add('two-hits',2160,2287,3,[hit,{id:6605,at:2.55,vx:-7,vz:44}])
    add('hit-cleared',0,127,3,[])
    update.releasePc()
    assert.equal(cases[0].expected.length,12)
    assert(cases.find(c=>c.name==='real-frustum-mask').expected.length<12)
    assert(cases.find(c=>c.name==='source-reach').expected.length<12)
    assert(cases.find(c=>c.name==='hit-1.8').expected.some(t=>t.id===hit.id && t.matrix.slice(0,12).every(n=>n===0)))
    assert(!cases.find(c=>c.name==='hit-1.8001').expected.some(t=>t.id===hit.id))
    assert(cases.find(c=>c.name==='hit-16').expected.some(t=>t.id===hit.id && t.matrix.slice(0,12).every(n=>n===0)))
    assert(cases.find(c=>c.name==='hit-cleared').expected.some(t=>t.id===hit.id))
    await writeFile(process.argv[2],JSON.stringify({world,worldTree,art,artTree,ids,cases}))
    console.log('CITY_VISUAL_REPLAY_SOURCE',JSON.stringify({cases:cases.length,owned:ids.length,sourceMatrices:cases.reduce((n,c)=>n+c.expected.length,0),hidden:cases.reduce((n,c)=>n+c.candidates.length-c.expected.length,0),terrainDraws:cases.reduce((n,c)=>n+c.terrain.length,0)}))
} finally {await rm(dir,{recursive:true,force:true})}
