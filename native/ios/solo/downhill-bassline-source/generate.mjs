import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
const [repo,work,indexText]=process.argv.slice(2),index=Number(indexText)
const spec={16:{slug:'bassline-highway',name:'Bassline',routeName:'Bassline Highway',width:12.4,drop:104.8,knots:15,crests:5,harmonics:4,probes:10399}}[index];assert(spec);const {slug,name,routeName,width}=spec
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
const distinctPreviousRoutes=Array.from({length:17},(_,i)=>i).filter(i=>i!==index).map(index=>{const old=mountainSampler(index);let different=0,firstDifferent=null,maxSeparation=0;for(let i=0;i<tableCount;i++){const p=old.point(i*step,0,{}),x=table.readDoubleLE(i*16),z=table.readDoubleLE(i*16+8);if(p.x!==x||p.z!==z){different++;firstDifferent??=i*step}maxSeparation=Math.max(maxSeparation,Math.hypot(p.x-x,p.z-z))}assert(firstDifferent>=0&&firstDifferent<=200);assert(different>4300);assert(maxSeparation>30);return {index,different,firstDifferent,maxSeparation}})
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

const {basslineRamps,basslineHalfWidth,basslineIndex}=await load('course-design/bassline-highway.js')
assert.equal(basslineIndex,16);assert.equal(basslineHalfWidth,width);assert.deepEqual(basslineRamps,[[770,24,1.20],[1460,22,1]])
assert.deepEqual(design.vertical.crests.slice(1,3),basslineRamps)
const radians=2*Math.PI/course.length,base=-drop/course.length,band=harmonics.map(([cycles,amplitude])=>{const omega=cycles*radians;return {cycles,amplitude,slope:amplitude*omega,curve:-amplitude*omega*omega}})
function harmonic(s,order){let value=order===0?base*s:order===1?base:0;const q=s*radians;for(const b of band){const a=b.cycles*q;value+=order===0?b.amplitude*Math.sin(a):order===1?b.slope*Math.cos(a):b.curve*Math.sin(a)}return value}
function polynomial(s,center,width,a){const d=s-center;if(Math.abs(d)>=width)return [0,0,0];const x=d/width,b=1-x*x;return [a*b*b*b,-6*a*x*b*b/width,-6*a*b*(1-5*x*x)/(width*width)]}
const rampRows=[],rampDetails=[];
for(const [center,radius,amplitude] of basslineRamps){
  const first=center-radius,last=center+radius,stations=new Set([first-1e-7,first,first+1e-7,center-1e-7,center,center+1e-7,last-1e-7,last,last+1e-7]);
  for(let d=first;d<=last;d+=.125)stations.add(d)
  const data=[];
  for(const s of [...stations].sort((a,b)=>a-b)){
    const curve=polynomial(s,center,radius,amplitude),values=[course.height(s),course.grade(s),course.vertical(s)]
    for(let o=0;o<3;o++)assert(Math.abs(values[o]-(harmonic(s,o)+curve[o]))<1e-12)
    assert.deepEqual(course.corridors(s),[[-width,width]]);assert.deepEqual(course.corridorBounds(s,0),{min:-width,max:width,lane:0,minSlope:0,maxSlope:0})
    const row={s,source:{height:values[0],grade:values[1],vertical:values[2],bank:course.bank(s)},crestOnly:{height:curve[0],grade:curve[1],vertical:curve[2]},strictInterior:Math.abs(s-center)<radius,negativeVerticalThreshold:values[2]<0?Math.sqrt(1.08*9.81/-values[2]):null}
    if(!row.strictInterior)assert.deepEqual(curve,[0,0,0]);data.push(row);rampRows.push(row)
  }
  const minimum=data.reduce((a,b)=>b.source.vertical<a.source.vertical?b:a),atCenter=data.find(x=>x.s===center)
  assert.equal(atCenter.crestOnly.height,amplitude);assert.equal(atCenter.crestOnly.vertical,-6*amplitude/(radius*radius))
  rampDetails.push({center,radius,amplitude,first,last,samples:data.length,minimumVertical:minimum.source.vertical,minimumSampleSpeed:minimum.negativeVerticalThreshold,centerSample:atCenter})
}
const maxBandCurvature=band.reduce((a,b)=>a+Math.abs(b.curve),0),maxCrestCurvature=Math.max(...crests.map(([,w,a])=>6*a/w**2)),safeSpeedLowerBound=Math.sqrt(1.08*9.81/(maxBandCurvature+maxCrestCurvature))
const rampOracle={schema:1,sourceRevision:pin,sourceTree:tree,ruleset,route:{id:route.id,index,layout:2,direction:1},halfWidth:width,physicalCorridors:1,routeBanked:false,routeDivided:false,sourceRampKind:'authored C2 polynomial elevation crests; existing generic unbanked passCrest branch; not separate injected ramp collision',sourceRampRows:basslineRamps,rampDetails,rampRows,maxBandCurvature,maxCrestCurvature,safeSpeedLowerBound,sourceDataSHA:sha(await readFile(path.join(work,'source-receipt.json'))),productActivation:false}
const rampBytes=Buffer.from(JSON.stringify(rampOracle)+'\n');await writeFile(path.join(work,'ramp-oracle.json'),rampBytes,{flag:'wx'})
console.log('BASSLINE_ORIGINAL_C2_RAMP_ORACLE_PASS',JSON.stringify({samples:rampRows.length,rampDetails:rampDetails.map(r=>({centre:r.center,first:r.first,last:r.last,minimumVertical:r.minimumVertical,minimumSampleSpeed:r.minimumSampleSpeed})),safeSpeedLowerBound,sha256:sha(rampBytes)}))
