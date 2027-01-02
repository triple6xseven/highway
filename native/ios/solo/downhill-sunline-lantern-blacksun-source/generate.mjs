import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
const [repo,work,indexText]=process.argv.slice(2),index=Number(indexText)
const spec={
  11:{slug:'sunline',name:'Sunline',routeName:'Sunline FM',width:8.9,drop:43.2,knots:16,crests:5,harmonics:3,probes:10405},
  12:{slug:'lantern-rest',name:'LanternRest',routeName:'Lantern Rest',width:6.4,drop:111,knots:22,crests:6,harmonics:4,probes:10450},
  13:{slug:'black-sun',name:'BlackSun',routeName:'Black Sun',width:5.3,drop:155,knots:21,crests:5,harmonics:4,probes:10435}
}[index];assert(spec);const {slug,name,routeName,width}=spec
assert.equal(process.version,'v24.24.0')
const pin='2bb35b1ea71b80acae63d5effbf8e616adc08274',tree='bdbde5d7dbbece7035d350a02891de8e59e17daf'
const git=(...args)=>execFileSync('git',['-C',repo,...args],{encoding:'utf8'}).trim(),sha=b=>createHash('sha256').update(b).digest('hex')
assert.equal(git('rev-parse',pin+':src'),tree);assert.equal(git('rev-parse','HEAD:src'),tree)
await mkdir(work);const source=path.resolve(work,'source');await mkdir(source)
const tar=path.join(source,'src.tar');git('archive','--format=tar','-o',tar,pin,'src');execFileSync('tar',['-xf',tar,'-C',source])
await writeFile(path.join(source,'package.json'),'{"type":"module"}')
const load=p=>import(pathToFileURL(path.resolve(source,'src',p)).href)
const [{mountainSampler,tougeCourse,tougeKnots,tougeRanges,passes},{mountainRoute,mountainRoutes,cityMountainRoutes,tougeLength,sharedPassCount},{ruleset}]=await Promise.all([load('touge-track.js'),load('mountain-contract.js'),load('physics/version.js')])
assert.equal(ruleset,'3.1.1.1.2.1.2-air2-zxc2-tune2-drive3-end2-support2-sport2-contact2-body2-crest2-pivot2-taxi2-rejoin2-catch3')
assert.equal(mountainRoutes.length,17);assert.equal(tougeLength,2400);assert.equal(sharedPassCount,8);assert.equal(cityMountainRoutes.length,17)
const routes=mountainRoutes.map((r,i)=>{
 assert(r.index===i&&r.name===passes[i][0])
 const course=tougeCourse(1,i),k=tougeKnots(i),source=tougeRanges(i)
 let max=0;for(let s=0;s<2400;s+=.5)max=Math.max(max,Math.abs(course.curvature(s)))
 return {...r,banked:course.banked,divided:course.divided,halfWidth:course.halfWidth,drop:course.height(0)-course.height(2400),knots:k.length,maxAbsCurvature:max,sourceRanges:source,downhill:'downhill/'+i+'/layout'+r.layout+'/1',uphill:'downhill/'+i+'/layout'+r.layout+'/-1'}
})
assert.deepEqual(routes.filter(r=>!r.banked&&!r.divided&&r.layout===1&&r.shared).map(r=>r.index),[0,1,2,3,4,5,6,7])
const inv={schema:1,sourceRevision:pin,sourceTree:tree,ruleset,sourceMenuRouteCount:17,sourceDirectionChoices:34,cityRouteOrder:cityMountainRoutes.map(r=>r.index),routes}
await writeFile(path.join(work,'inventory.json'),JSON.stringify(inv,null,2)+'\n',{flag:'wx'})
const route=mountainRoute(index),sampler=mountainSampler(index),course=tougeCourse(1,index),canyon=tougeCourse(1,0)
assert.deepEqual([route.id,route.name,route.index,route.layout,course.direction,course.version,course.length,course.halfWidth,course.banked,course.divided],['ridge'+index,routeName,index,2,1,4,2400,width,false,false])
const knots=tougeKnots(index),step=.5,tableCount=4801
const design=(await load('course-design/'+slug+'.js')).default,crests=design.vertical.crests,harmonics=design.vertical.harmonics,drop=design.vertical.drop;
assert.deepEqual([route.previousLayout,route.shared,design.revision,drop,knots.length,crests.length,harmonics.length],[null,false,2,spec.drop,spec.knots,spec.crests,spec.harmonics]);assert.deepEqual(knots,design.headings);assert.deepEqual(tougeRanges(index),{tunnels:design.tunnels,bridges:design.bridges,lookouts:design.lookouts});assert.notDeepEqual(knots,tougeKnots(0));assert.notDeepEqual(tougeRanges(index),tougeRanges(0));
const table=Buffer.alloc(tableCount*16),tableRows=[],renderRows=[]
for(let i=0;i<tableCount;i++){
 const s=i*step,{x,z}=sampler.point(s,0,{})
 table.writeDoubleLE(x,i*16);table.writeDoubleLE(z,i*16+8)
 tableRows.push({station:s,xBits:table.readBigUInt64LE(i*16).toString(16),zBits:table.readBigUInt64LE(i*16+8).toString(16)})
 if(i%4===0){
   const c=course.point(s,0,{}),l=course.point(s,-width,{}),r=course.point(s,width,{})
   renderRows.push({s,center:[c.x,c.y,c.z].map(Math.fround),left:[l.x,l.y,l.z].map(Math.fround),right:[r.x,r.y,r.z].map(Math.fround),heading:course.heading(s),bank:course.bank(s)})
 }
}
assert.equal(renderRows.length,1201)
// An authentic first layout2 road must differ from each existing route, not merely
// have another title. Compare independent original render/centreline stations.
const distinctPreviousRoutes=Array.from({length:14},(_,i)=>i).filter(i=>i!==index).map(index=>{const old=mountainSampler(index);let different=0,firstDifferent=null,maxSeparation=0;for(let i=0;i<tableCount;i++){const p=old.point(i*step,0,{}),x=table.readDoubleLE(i*16),z=table.readDoubleLE(i*16+8);if(p.x!==x||p.z!==z){different++;firstDifferent??=i*step}maxSeparation=Math.max(maxSeparation,Math.hypot(p.x-x,p.z-z))}assert(firstDifferent>=0&&firstDifferent<=200);assert(different>4300);assert(maxSeparation>30);return {index,different,firstDifferent,maxSeparation}})
const tuple=rows=>rows.map(v=>'('+v.join(', ')+')').join(', ')
const lines=table.toString('base64').match(/.{1,100}/g).map(s=>'        '+s).join('\n')
const swift='// Exact generated original '+routeName+' sampler. No product admission.\n'+
 'enum '+name+'RouteData {\n'+
 '    static let sourceRevision = "'+pin+'"\n    static let ruleset = "'+ruleset+'"\n'+
 '    static let version = 4\n    static let length = 2400.0\n    static let halfWidth = '+width+'\n    static let step = 0.5\n'+
 '    static let knots: [(Double, Double)] = ['+tuple(knots)+']\n'+
 '    static let layout = 2\n    static let drop = '+JSON.stringify(drop)+(Number.isInteger(drop)?'.0':'')+'\n'+
 '    static let harmonics: [(Double, Double)] = ['+tuple(harmonics)+']\n'+
 '    static let crests: [(Double, Double, Double)] = ['+tuple(crests)+']\n'+
 '    static let centerlineBase64 = """\n'+lines+'\n        """\n}\n'
await writeFile(path.join(work,name+'RouteData.generated.swift'),swift,{flag:'wx'})
const probes=[],eps=1e-7
let shapeDifferences=0,authoredVerticalDifferences=0
function probe(kind,s,x){
 const road={heading:course.heading(s),curvature:course.curvature(s),height:course.height(s),grade:course.grade(s),vertical:course.vertical(s),bank:course.bank(s),crossSlope:course.surface(s,0,{}).crossSlope}
 const point=course.point(course.station(s),x,{}),surface=course.surface(s,x,{}),corridor=course.corridorBounds(s,x)
 assert.equal(course.station(s),s)
 assert.deepEqual(road,{heading:sampler.heading(s),curvature:sampler.curvature(s),height:sampler.height(s),grade:sampler.grade(s),vertical:sampler.vertical(s),bank:sampler.bank(s),crossSlope:0})
 assert.deepEqual(point,sampler.point(s,x,{}));assert.deepEqual(surface,sampler.surface(s,x,{},1))
 assert.deepEqual(corridor,{min:-width,max:width,lane:0,minSlope:0,maxSlope:0})
 assert([...Object.values(road),...Object.values(point),...Object.values(surface)].every(Number.isFinite))
 if(road.height!==canyon.height(s)||road.grade!==canyon.grade(s)||road.vertical!==canyon.vertical(s))authoredVerticalDifferences++
 const c=canyon.point(s,x,{});if(c.x!==point.x||c.z!==point.z)shapeDifferences++
 probes.push({kind,s,x,road,point,surface,corridor})
}
for(let i=0;i<tableCount;i++)probe('half-metre-knot',i*step,0)
for(let i=0;i<tableCount-1;i+=3)for(const x of [-width,0,width])probe('interior-edge',i*step+.125,x)
for(const [s]of knots)for(const d of [-eps,0,eps])for(const x of [-width,width])probe('bearing-knot',s+d,x)
for(const [center,width]of crests)for(const s of [center-width,center,center+width])for(const d of [-eps,0,eps])probe('crest',s+d,2.1)
for(const lap of [-3,-2,-1,0,1,2,3])for(const d of [-.5,-eps,-1e-14,0,1e-14,eps,.5])for(const x of [-width-2,0,width+2])probe('lap-boundary',lap*course.length+d,x)
for(const s of [-1e7,-1e7+.125,1e7-.125,1e7])probe('domain-edge',s,1e4)
let seed=0x65b3f4ae;const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
for(let i=0;i<512;i++)probe('seeded',course.length*(rnd()*6-3),(rnd()*2-1)*12)
assert.equal(probes.length,spec.probes);assert(shapeDifferences>9400);assert.equal(authoredVerticalDifferences,probes.length)
const oracle={schemaVersion:1,sourceRevision:pin,sourceTree:tree,ruleset,route:{id:route.id,name:route.name,index,layout:2,direction:1},tableRows,probes,renderRows}
const b=Buffer.from(JSON.stringify(oracle)+'\n');await writeFile(path.join(work,'oracle.json'),b,{flag:'wx'});await writeFile(path.join(work,'centerline.bin'),table,{flag:'wx'})
const receipt={sourceRevision:pin,sourceTree:tree,sourceBlobs:Object.fromEntries(['src/touge-track.js','src/mountain-contract.js','src/physics/version.js','src/main.js','src/course-design/'+slug+'.js'].map(p=>[p,git('rev-parse',pin+':'+p)])),route:routes[index],authoredVertical:design.vertical,tableSHA256:sha(table),tableRows:tableRows.length,tableBytes:table.length,generatedSHA256:sha(swift),oracleSHA256:sha(b),renderRows:renderRows.length,probes:probes.length,shapeDifferences,authoredVerticalDifferences,distinctPreviousRoutes,finish:course.point(2400,0,{})}
await writeFile(path.join(work,'source-receipt.json'),JSON.stringify(receipt,null,2)+'\n',{flag:'wx'})
console.log(name.toUpperCase()+'_ORIGINAL_GEOMETRY_PASS',JSON.stringify({tableRows:tableRows.length,renderRows:renderRows.length,probes:probes.length,authoredVerticalDifferences,distinctCanyonPositions:shapeDifferences,finish:receipt.finish,maxCurvature:routes[index].maxAbsCurvature,table:receipt.tableSHA256}))
