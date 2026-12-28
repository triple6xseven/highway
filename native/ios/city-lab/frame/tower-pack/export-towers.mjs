// Actual stock detailed tower insertion in the original full tile writer.
// Local pinned JS/JSON + locked Three only; no external art/audio, proxy
// bodies, heuristic crop or fabricated storefront/texture.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtemp,readFile,writeFile,rm,symlink,realpath} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
const root=fileURLToPath(new URL('../../../../../',import.meta.url)),here=fileURLToPath(new URL('.',import.meta.url))
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const x15='12b3e1cf9b3b1c668ecad4d4f75c4ec5a4f54a11',worldPath='native/ios/city-lab/world/fixtures/HeliosOrbitalTiles.json',worldBlob='09e2481ca7660c9a091b7ee6c3e6318502def616'
const base='c94a2cb67cb54f9b38466fac56eca0e5f9c08927',baseTree='e34dcbebef34385d39abb9706d05fc0f78b41f02'
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
const sha=data=>createHash('sha256').update(data).digest('hex')
assert.equal(git('rev-parse',pin+':src'),tree)
assert.equal(git('rev-parse',base+'^{tree}'),baseTree)
assert.equal(git('rev-parse',base+':'+worldPath),worldBlob)
assert.equal(git('rev-parse','HEAD:'+worldPath),worldBlob)
assert.equal(git('hash-object',worldPath),worldBlob)
if(process.env.HIGHWAY_X15_REPO){
    const xgit=(...args)=>execFileSync('git',['-C',process.env.HIGHWAY_X15_REPO,...args],{encoding:'utf8'}).trim()
    assert.equal(xgit('rev-parse',x15+'^{tree}'),'5e24492aa0688b6223ea343720699e92e55cf3a3')
    assert.equal(xgit('rev-parse',x15+':'+worldPath),worldBlob)
    assert.equal(xgit('rev-parse',x15+':native/ios/city-lab/world/CityTileArchive.swift'),'94292b6d72d91115af0025a56a7fa0d997aabde4')
    assert.equal(xgit('rev-parse',x15+':native/ios/city-lab/world/contact/CityContact.swift'),'019327f08def5b00f8cf8580ca3c7f091bba9ac2')
    console.log('CITY_TOWER_X15_WORLD_JOIN',x15,worldBlob)
}
const mode=process.argv[2];assert(['--write','--check'].includes(mode));const oraclePath=process.argv[3]
const dir=await mkdtemp(join(tmpdir(),'city-tower-source-'))
try {
    const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
    git('archive','-o',join(dir,'src.tar'),pin,...paths);execFileSync('tar',['-xf',join(dir,'src.tar'),'-C',dir])
    await writeFile(join(dir,'package.json'),'{"type":"module"}')
    const deps=await realpath(process.env.HIGHWAY_NODE_MODULES||join(root,'node_modules'));await symlink(deps,join(dir,'node_modules'),'dir')
    const load=p=>import(pathToFileURL(join(dir,p)).href)
    const relevant=['src/city/blocks-view.js','src/city/blocks.js','src/city/prop-geometry.js','src/city/atlas.js','src/city/monuments.js','src/city/shopfronts.js','src/city/nightlife.js','src/city/paving.js','src/city/quarters.js','src/city/biome-art.js','src/city/parking.js','src/city/pc-surface.js']
    const sourceFiles={}
    for(const p of relevant){const data=await readFile(join(dir,p));sourceFiles[p]=sha(data);assert.equal(git('hash-object',join(dir,p)),git('rev-parse',pin+':'+p))}
    const view=join(dir,'src/city/blocks-view.js'),code=await readFile(view,'utf8')
    const begin='    mesh.glow=light.glow\n',finish='    // Include both programs in the menu\'s existing compile queue.'
    const branch='{obstacle(mesh,b);storefront(mesh,b)}'
    for(const anchor of [begin,finish,branch])assert.equal(code.split(anchor).length,2,'original writer instrumentation anchor')
    const prefix=code.slice(code.indexOf(begin),code.indexOf(finish))
    assert(prefix.includes(branch)&&prefix.includes('for(const r of ramps)')&&prefix.includes('sidewalk(mesh,c,gate)'))
    // Execute the unchanged ordered source tile-writing body with a passed
    // real writer and original side-effect callbacks. Only observe the
    // actual obstacle start/body-end/end. No reimplementation of any painter.
    const observed=prefix.replace(branch,'{observe("begin",b,mesh.elements);obstacle(mesh,b);observe("obstacleEnd",b,mesh.elements);storefront(mesh,b);observe("end",b,mesh.elements)}')
    await writeFile(view,code+'\nexport {obstacle as __towerObstacle};\nexport function __towerTileWriter(c,mesh,light,brush,observe){\n'+observed+'\n}\n')
    const [T,blocks,atlas,blocksView,shops,quarters,biome,nightlife]=await Promise.all([
        load('node_modules/three/build/three.module.js'),load('src/city/blocks.js'),load('src/city/atlas.js'),load('src/city/blocks-view.js'),load('src/city/shopfronts.js'),load('src/city/quarters.js'),load('src/city/biome-art.js'),load('src/city/nightlife.js')])
    assert.equal(T.REVISION,'187');assert.equal(atlas.cityVersion,4);assert.equal(atlas.size,2160);assert.equal(atlas.block,120)
    const archive=JSON.parse(await readFile(join(root,worldPath),'utf8'));assert.equal(archive.sourceRevision,pin);assert.equal(archive.sourceTree,tree)
    const wanted=[[428,170],[477,188]],towers=[],vertices=[],indices=[],oracleRows=[]
    // Original stock facade factory (non-first tile, ordinary stock near
    // material, non-PC). Texture generation/pixels and native shader are NOT
    // executed here. The exact shader strings are the material handoff.
    const uniforms={pcEffects:{value:0}},material=blocksView.facadeMaterial(uniforms,false,false)
    assert.equal(material.side,T.DoubleSide);assert.deepEqual(material.defines,{})
    const vertexShader=Buffer.from(material.vertexShader),fragmentShader=Buffer.from(material.fragmentShader)
    for(const s of ['kind=tint.w','paint=tint.rgb/255.','streetUV=local.xz','int corner=gl_VertexID%4','v=(modelMatrix*local).xyz'])assert(material.vertexShader.includes(s),s)
    for(const s of ['else if(kind<1.5)','texture2D(adverts','texture2D(stores','dissolve(dist,cutoff*.76,cutoff)','sRGBTransferEOTF'])assert(material.fragmentShader.includes(s),s)
    const bits=new DataView(new ArrayBuffer(4)),word=x=>{bits.setFloat32(0,x,true);return bits.getUint32(0,true)}
    const uv=id=>[id%4===1||id%4===2?1:0,id%4>=2?1:0]
    const indexDigest=xs=>{const b=Buffer.alloc(xs.length*4);xs.forEach((v,i)=>b.writeUInt32LE(v,4*i));return sha(b)}
    function bounds(ps){return {min:[0,1,2].map(k=>Math.min(...ps.map(p=>p[k]))),max:[0,1,2].map(k=>Math.max(...ps.map(p=>p[k])))}}
    function getCorner(g,id){const p=g.getAttribute('position'),t=g.getAttribute('tint');return {p:Array.from(p.array.subarray(id*3,id*3+3)),tint:Array.from(t.array.subarray(id*4,id*4+4)),uv:uv(id)}}
    for(const [serial,owner] of wanted){
        const b=blocks.obstacles[serial],tile=blocks.chunks[owner],sourceCollider=archive.staticRecords.find(x=>x.serial===serial)
        assert.equal(b.kind,'tower');assert.equal(blocks.chunkIndex(b.x,b.z),owner);assert(tile.solids.includes(b));assert.deepEqual(b,sourceCollider)
        const physicalTile=archive.tiles.find(t=>t.id===owner);assert(physicalTile.staticOwned.includes(serial))
        assert.equal(archive.tiles.filter(t=>t.staticOwned.includes(serial)).length,1)
        const writer=new blocksView.TileWriter();writer.templeFinish=false
        let inside=false,start=-1,obstacleEnd=-1,end=-1,firstBox=null,boxCount=0,quadCount=0,depth=0
        const glowCalls=[],brushCalls=[]
        for(const name of ['box','quad']){
            const original=writer[name].bind(writer)
            writer[name]=(...args)=>{const top=inside&&depth===0,offset=writer.elements;depth++
                try{return original(...args)}finally{depth--;if(top){if(name==='box'){boxCount++;if(firstBox===null)firstBox={args,offset,count:writer.elements-offset}}
                    else quadCount++}}
            }
        }
        function observe(phase,row,offset){if(row.serial!==serial)return
            if(phase==='begin'){assert.equal(start,-1);assert(!inside);start=offset;inside=true}
            if(phase==='obstacleEnd'){assert(inside);assert.equal(obstacleEnd,-1);obstacleEnd=offset}
            if(phase==='end'){assert(inside&&obstacleEnd>=start);end=offset;inside=false}
        }
        blocksView.__towerTileWriter(tile,writer,{glow:(...args)=>{if(inside)glowCalls.push(args)}},(...args)=>{if(inside)brushCalls.push(args)},observe)
        assert(!inside&&start>=0&&obstacleEnd>start&&end>=obstacleEnd)
        assert.deepEqual(firstBox.args.slice(0,6),[b.x,b.y,b.z,b.w,b.h,b.d]);assert.equal(firstBox.args[7],1)
        assert.equal(firstBox.offset,start);assert.equal(firstBox.count,36)
        const geometry=writer.finish(),p=geometry.getAttribute('position'),t=geometry.getAttribute('tint'),idx=geometry.index
        assert.deepEqual(Object.keys(geometry.attributes).sort(),['position','tint']);assert(p.array instanceof Float32Array&&t.array instanceof Uint8Array&&!t.normalized&&idx.array instanceof Uint16Array)
        const sourceIndices=Array.from(idx.array.subarray(start,end))
        const ordinals=[],lookup=new Map(),local=sourceIndices.map(id=>{if(!lookup.has(id)){lookup.set(id,ordinals.length);ordinals.push(id)}return lookup.get(id)})
        const corner=ordinals.map(id=>getCorner(geometry,id)),restBounds=bounds(corner.map(v=>v.p)),bodyBounds=bounds(sourceIndices.slice(0,36).map(id=>getCorner(geometry,id).p))
        const exactBody={min:[b.x-b.w*.5,b.y,b.z-b.d*.5].map(Math.fround),max:[b.x+b.w*.5,b.top,b.z+b.d*.5].map(Math.fround)}
        assert.deepEqual(bodyBounds,exactBody)
        const counts={};for(let n=0;n<sourceIndices.length;n+=6){const row=sourceIndices.slice(n,n+6),kind=getCorner(geometry,row[0]).tint[3];assert(row.every(i=>getCorner(geometry,i).tint[3]===kind));counts[kind]=(counts[kind]||0)+1}
        // Independent source representation: isolate only that actual body
        // in a fresh original writer via direct source exports. Triangle
        // corners/material must equal the corresponding FULL TILE range.
        // Non-UV material modes may have different writer lane IDs, but
        // textured sign/store faces must retain exactly their original UV.
        const standalone=new blocksView.TileWriter();standalone.templeFinish=false
        const directGlows=[],directBrushes=[];standalone.glow=(...args)=>directGlows.push(args);standalone.brush=(...args)=>directBrushes.push(args)
        assert(!quarters.quarterArt(standalone,b)&&!biome.carvedBiome(standalone,b))
        blocksView.__towerObstacle(standalone,b);assert.equal(standalone.elements,obstacleEnd-start)
        shops.storefront(standalone,b);const sg=standalone.finish();assert.equal(sg.index.count,sourceIndices.length)
        for(let i=0;i<sourceIndices.length;i++){
            const a=getCorner(geometry,sourceIndices[i]),q=getCorner(sg,sg.index.array[i]);assert.deepEqual(a.p.map(word),q.p.map(word),`${serial} original triangle position ${i}`);assert.deepEqual(a.tint,q.tint)
            if(a.tint[3]>4)assert.deepEqual(a.uv,q.uv,`${serial} original material UV ${i}`)
        }
        assert.deepEqual(directGlows,glowCalls);assert.deepEqual(directBrushes,brushCalls)
        // Original light batch accepts just these source glow calls. Store
        // exact source Float32 positions/raw colors/extent as deferred data.
        const glowBatch=nightlife.lights(new T.Scene(),{});for(const call of glowCalls)glowBatch.glow(...call)
        const glow=glowBatch.finish(),gp=glow.geometry.getAttribute('position'),gt=glow.geometry.getAttribute('tint'),ge=glow.geometry.getAttribute('extent')
        assert(gt.normalized);assert.equal(gp.count,glowCalls.length)
        const glows=Array.from({length:gp.count},(_,i)=>({position:Array.from(gp.array.subarray(i*3,i*3+3)),tint:Array.from(gt.array.subarray(i*3,i*3+3)),extent:ge.array[i]}))
        const vertexOffset=vertices.length*24,indexOffset=indices.length*2
        vertices.push(...corner);indices.push(...local)
        const modes=Object.keys(counts).map(Number).sort((a,b)=>a-b)
        towers.push({serial,owner,assetID:`city.structure.tower.${serial}`,ownerCenter:[tile.x,tile.z],collider:b,restBounds,bodyBounds,bodyTint:getCorner(geometry,sourceIndices[0]).tint,
            vertexOffset,vertexCount:corner.length,indexOffset,indexCount:local.length,bodyIndexCount:36,obstacleIndexCount:obstacleEnd-start,storefrontIndexCount:end-obstacleEnd,
            sourceIndexStart:start,sourceIndexEnd:end,sourceTileIndexCount:idx.count,sourceVertexOrdinals:ordinals,sourceIndexSHA256:indexDigest(sourceIndices),sourceOrdinalSHA256:indexDigest(ordinals),
            modeQuadCounts:counts,materialModes:modes,boxCount,quadCount,deferredEffects:{glows,groundBrushes:brushCalls}})
        oracleRows.push({serial,positionWords:corner.flatMap(v=>v.p.map(word)),tintBytes:corner.flatMap(v=>v.tint),uvWords:corner.flatMap(v=>v.uv.map(word)),indices:local,sourceIndices,sourceOrdinals:ordinals,bodyBounds,restBounds})
        for(const g of [geometry,sg,glow.geometry])g.dispose();glow.material.dispose()
    }
    material.dispose()
    const vb=Buffer.alloc(vertices.length*24),ib=Buffer.alloc(indices.length*2)
    for(const [i,v] of vertices.entries()){
        const at=i*24;v.p.forEach((n,k)=>vb.writeFloatLE(n,at+k*4));v.tint.forEach((n,k)=>vb.writeUInt8(n,at+12+k));v.uv.forEach((n,k)=>vb.writeFloatLE(n,at+16+k*4))
    }
    indices.forEach((id,i)=>ib.writeUInt16LE(id,i*2))
    // Verify tile-based nearest periodic translations, including actual
    // JavaScript ties. The canonical positions and source local UV stay
    // intact; only the model translation changes with the player image.
    assert(code.includes('const tx=size*Math.round((p.x-c.x)/size),tz=size*Math.round((p.z-c.z)/size)'))
    const adjacent=(n,dir)=>{assert(n!==0);const d=new DataView(new ArrayBuffer(8));d.setFloat64(0,n);d.setBigUint64(0,d.getBigUint64(0)+BigInt(n>0?dir:-dir));return d.getFloat64(0)}
    const transforms=towers.flatMap(t=>{
        const [cx,cz]=t.ownerCenter
        return [[0,127],[-1,119.99],[2160,2287],[-2160,-2033],[cx+1080,cz-1080],[cx-1080,cz+1080],[cx+1079.9999,cz-1080.0001],[cx-1080.0001,cz+1079.9999],
            [adjacent(cx+1080,-1),adjacent(cz-1080,-1)],[adjacent(cx+1080,1),adjacent(cz-1080,1)],
            [adjacent(cx-1080,-1),adjacent(cz+1080,-1)],[adjacent(cx-1080,1),adjacent(cz+1080,1)]].map(([x,z])=>({serial:t.serial,x,z,translation:[atlas.size*Math.round((x-cx)/atlas.size),atlas.size*Math.round((z-cz)/atlas.size)]}))
    })
    const manifest={schema:1,cityVersion:4,sourceRevision:pin,sourceTree:tree,sourceBase:base,collisionWitnessRevision:x15,physicalArchiveBlob:worldBlob,threeRevision:'187',worldSize:atlas.size,
        units:'metres',axes:'right-handed +x east +y up +z south',positions:'canonical world space; owner tile periodic translation only',
        vertexLayout:'float32-le xyz + raw rgba8 tint/kind + float32-le cornerUV',indexLayout:'uint16-le local triangle-list',vertexBytes:vb.length,indexBytes:ib.length,vertexSHA256:sha(vb),indexSHA256:sha(ib),
        material:{id:'city.facade.stock',sourceFiles,vertexShaderSHA256:sha(vertexShader),fragmentShaderSHA256:sha(fragmentShader),defines:'none',doubleSided:true,
            colorPipeline:'tint.rgb/255; tint.w integer kind (not opacity); source EOTF; explicit original corner UV',
            unqualified:['actual native facade Metal shader','adverts/stores/rough and other material texture pixels','PC/desktop materials','glow billboard and late brush realization','other towers/distant skyline/other scenery']},towers}
    const files=[['TowerVertices.bin',vb],['TowerIndices.bin',ib],['TowerFacadeVertex.glsl',vertexShader],['TowerFacadeFragment.glsl',fragmentShader],['TowerManifest.json',Buffer.from(JSON.stringify(manifest,null,2)+'\n')]]
    for(const [name,data] of files){if(mode==='--write')await writeFile(join(here,name),data);else assert((await readFile(join(here,name))).equals(data),name+' exact source bytes')}
    if(oraclePath)await writeFile(oraclePath,JSON.stringify({pin,tree,rows:oracleRows,transforms}))
    console.log('CITY_TOWER_ORIGINAL_SOURCE',JSON.stringify({towers:towers.map(({serial,owner,bodyBounds,restBounds,vertexCount,indexCount,sourceIndexStart,sourceIndexEnd,storefrontIndexCount,materialModes,boxCount,quadCount,deferredEffects})=>({serial,owner,bodyBounds,restBounds,vertexCount,indexCount,sourceIndexStart,sourceIndexEnd,storefrontIndexCount,materialModes,boxCount,quadCount,glows:deferredEffects.glows.length,brushes:deferredEffects.groundBrushes.length})),vertexBytes:vb.length,indexBytes:ib.length,vertices:vertices.length,indexWords:indices.length,shaderHashes:[sha(vertexShader),sha(fragmentShader)],manifestHash:sha(files.at(-1)[1]),geometryHashes:[sha(vb),sha(ib)],transforms:transforms.length}))
} finally {await rm(dir,{recursive:true,force:true})}
