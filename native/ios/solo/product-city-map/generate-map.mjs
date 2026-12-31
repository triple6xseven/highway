import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {pathToFileURL,fileURLToPath} from 'node:url'

const [owner,op,oracle]=process.argv.slice(2)
assert(owner && ['--write','--check'].includes(op) && oracle,'owner --write|--check oracle.json')
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const git=(...args)=>execFileSync('git',['-C',owner,...args],{encoding:'utf8'}).trim()
assert.equal(git('rev-parse',pin+':src'),tree)
const work=await mkdtemp(join(tmpdir(),'native-city-map-source-'))
const sha=x=>createHash('sha256').update(x).digest('hex')
try{
 const paths=git('ls-tree','-r','--name-only',pin,'--','src').split('\n').filter(p=>/\.(js|json)$/.test(p))
 const tar=join(work,'source.tar');git('archive','-o',tar,pin,...paths)
 execFileSync('tar',['-xf',tar,'-C',work]);await writeFile(join(work,'package.json'),'{"type":"module"}')
 const load=n=>import(pathToFileURL(join(work,'src/city',n+'.js')).href)
 const [atlas,glass,basilica,biome,pockets]=await Promise.all(['atlas','glassline-roads','basilica-roads','biomes','pockets'].map(load))
 const {size,half,block,wrap,reefOutline,hairpin,zones,quarters,mapDistrict,districtName}=atlas
 const {glasslineRoadGaps,glasslineBypass,glasslineNorthBypass}=glass
 const {basilicaGalleryGap,basilicaGalleryBypass}=basilica
 const map=await readFile(join(work,'src/city/map.js'),'utf8')
 const start=map.indexOf('function roads(){'),end=map.indexOf('function bypassLayer(',start)
 assert(start>=0&&end>start)
 const originalRoads=map.slice(start,end)
 const svg=new Function('size','half','block','reefOutline','hairpin','glasslineRoadGaps','basilicaGalleryGap',originalRoads+'\nreturn roads()')(size,half,block,reefOutline,hairpin,glasslineRoadGaps,basilicaGalleryGap)
 // Read the original SVG output, not a second approximate layout.
 const path=svg.match(/id="mapStreetGrid" d="([^"]+)"/)[1]
 function polylines(text){
   const toks=text.match(/[MLHVv]|[-+]?(?:\d*\.\d+|\d+\.?\d*)(?:e[-+]?\d+)?/gi)
   assert.equal(toks.join(''),text.replace(/\s+/g,''))
   let at=0,x=0,z=0,line=[],result=[]
   const val=()=>{const v=Number(toks[at++]);assert(Number.isFinite(v));return v}
   while(at<toks.length){
     const cmd=toks[at++]
     if(cmd==='M'){if(line.length){assert(line.length>=2);result.push(line)};line=[];x=val();z=val()}
     else if(cmd==='L'){x=val();z=val()}
     else if(cmd==='H')x=val()
     else if(cmd==='V')z=val()
     else if(cmd==='v')z+=val()
     else assert.fail(cmd)
     const p=[x,z]
     // A zero length line start in the authored hairpin can be omitted
     // without changing the exact stroke geometry.
     if(!line.length || p[0]!==line.at(-1)[0] || p[1]!==line.at(-1)[1])line.push(p)
   }
   if(line.length){assert(line.length>=2);result.push(line)}
   return result
 }
 const roadLines=polylines(path)
 const reef=svg.match(/<polygon points="([^"]+)"/)[1].split(' ').map(p=>p.split(',').map(Number))
 const trails=Array.from(svg.matchAll(/<path stroke="(#\w+)" stroke-width="8" opacity="\.42" d="([^"]+)"\/>/g)).map(m=>({color:Number('0x'+m[1].slice(1)),lines:polylines(m[2])}))
 assert.equal(trails.length,5)
 const bypasses=[glasslineBypass,glasslineNorthBypass,basilicaGalleryBypass].map((r,i)=>({color:[0xffcd8b,0x62faff,0xd7b4ff][i],lines:[r.points.map(([x,z])=>[x+half,z+half])]}))
 const zone=zones.map((r,i)=>({name:r.name,x:(i%3+.5)*size/3,z:(Math.floor(i/3)+.5)*size/3,color:Number('0x'+r.color.slice(1))}))
 const biomes=biome.biomes.map(b=>({name:b.title,x:b.x+half,z:b.z+half,color:b.ink,rx:220,rz:286}))
 const vistas=pockets.cityPockets.map(b=>({name:b.title,x:b.x+half,z:b.z+half,color:b.palette[2],rx:b.rx,rz:b.rz}))
 const quarterRows=quarters.map((name,i)=>({name,x:900+half,z:-660+720*i+half,color:zone[i*3+2].color}))
 const data={revision:pin,tree,world:size,block,roads:roadLines,reef,trails,bypasses,zones:zone,biomes,vistas,quarters:quarterRows}
 const json=JSON.stringify(data)
 const swift='// Generated from actual pinned City map SVG. Do not edit.\nimport Foundation\nenum NativeCityMapSource {\n    static let json = #"""\n'+json+'\n"""#\n}\n'
 const dest=new URL('NativeCityMapSource.generated.swift',import.meta.url)
 if(op==='--write')await writeFile(dest,swift)
 else assert.equal(await readFile(dest,'utf8'),swift,'original City map mismatch')
 const all=[]
 function sample(x,z,a){
   const q=[wrap(x)+half,wrap(z)+half]
   const tile=Math.floor(q[0]/block)+Math.floor(q[1]/block)*(size/block)
   const local=pockets.localPocket(x,z)
   all.push({x,z,heading:a,point:q,tile,district:districtName(x,z),pocket:local?.title??null,zone:mapDistrict(x,z)})
 }
 for(let z=-1080;z<=1080;z+=36)for(let x=-1080;x<=1080;x+=36)sample(x,z,(x-z)*0.0007)
 for(const x of [-4320,-2160,-1080,-1079.999,-360.001,-360,-359.999,0,359.999,360,360.001,720,1079.999,1080,2160,4320])
   for(const z of [-1080,-900,-840,-660,-360,0,240,359.999,360,720,960,1080])sample(x,z,Math.PI/2)
 for(const b of [...biome.biomes,...pockets.cityPockets])
   for(const t of [0,.1,.4,.49,.5,.75,.9,1,1.1])
     for(let i=0;i<16;i++){const a=i*Math.PI/8;sample(b.x+(b.rx??220)*t*Math.cos(a),b.z+(b.rz??286)*t*Math.sin(a),a)}
 await writeFile(resolve(oracle),JSON.stringify({data,all},null,0)+'\n',{flag:'wx'})
 console.log('ASHLEY_CITY_MAP_SOURCE_PASS roads='+roadLines.length+' vertices='+roadLines.flat().length+' reef='+reef.length+' trails='+trails.length+' bypasses='+bypasses.length+' publicLabels='+[zone,biomes,vistas,quarterRows].flat().length+' observations='+all.length+' sourceSHA='+sha(swift)+' pinned='+pin)
}finally{await rm(work,{recursive:true,force:true})}
