import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
const [root,tapes,out]=process.argv.slice(2)
const sha=b=>createHash('sha256').update(b).digest('hex')
const file=n=>path.resolve(root,n),load=n=>import(pathToFileURL(file(n)).href)
const [T,atlas,layer,ocean]=await Promise.all([load('node_modules/three/build/three.module.js'),load('src/city/atlas.js'),load('src/city/reef-boundary.js'),load('src/city/ocean.js')])
assert.equal(T.REVISION,'187');assert.equal(atlas.reefCenter,840)
const scene=new T.Scene(),u={tideTime:{value:0},abyss:{value:0},tideMap:{value:null}}
const update=layer.makeReefBoundary(scene,u)
assert.equal(scene.children.length,1);const wall=scene.children[0],g=wall.geometry,m=wall.material
assert(wall.isMesh && g.isBufferGeometry && m.isShaderMaterial)
assert.equal(wall.renderOrder,8);assert.equal(wall.frustumCulled,false);assert.equal(m.side,T.DoubleSide);assert.equal(m.transparent,true);assert.equal(m.depthTest,true);assert.equal(m.depthWrite,false);assert.equal(m.forceSinglePass,true);assert.equal(m.blending,T.NormalBlending);assert.equal(m.premultipliedAlpha,false);assert.equal(m.depthFunc,T.LessEqualDepth);assert.equal(m.colorWrite,true);assert.equal(m.opacity,1);assert.equal(m.stencilWrite,false);assert.equal(wall.castShadow,false);assert.equal(wall.receiveShadow,false)
assert.equal(m.uniforms,u);assert.equal(g.attributes.position.count,90);assert.equal(g.attributes.station.count,90);assert.equal(g.index.count,264);assert(g.index.array instanceof Uint16Array)
const v=Buffer.alloc(90*16),indices=Buffer.alloc(264*2)
for(let i=0;i<90;i++){for(let j=0;j<3;j++)v.writeFloatLE(g.attributes.position.array[i*3+j],i*16+j*4);v.writeFloatLE(g.attributes.station.array[i],i*16+12)}
for(let i=0;i<264;i++)indices.writeUInt16LE(g.index.array[i],i*2)
const packed=Buffer.concat([v,indices]);fs.writeFileSync(path.join(out,'ReefBoundary.mesh.bin'),packed)
fs.writeFileSync(path.join(out,'ReefBoundary.vert.glsl'),m.vertexShader);fs.writeFileSync(path.join(out,'ReefBoundary.frag.glsl'),m.fragmentShader)
const tideGenerator=ocean.tideField();let tide
for(;;){const r=tideGenerator.next();if(r.done){tide=r.value;break}}
assert.equal(tide.image.width,192);assert.equal(tide.image.height,192);assert.equal(tide.wrapS,T.RepeatWrapping);assert.equal(tide.wrapT,T.RepeatWrapping);assert.equal(tide.magFilter,T.LinearFilter);assert.equal(tide.minFilter,T.LinearMipmapLinearFilter);assert.equal(tide.generateMipmaps,true)
const tideBytes=Buffer.from(tide.image.data);assert.equal(sha(tideBytes),'50a4dddd69ce81eaa17fcd3c855b8c6f210fc46eaade0c4a9735efedd9401d06')
u.tideMap.value=tide
const vis=(x,z)=>{update({x,z});const distance=atlas.reefBoundary(x,z),visible=wall.visible;assert.equal(visible,Math.abs(distance)<182);wall.updateMatrixWorld(true);return {x,z,distance,visible,origin:visible?wall.position.toArray():null,matrix:visible?wall.matrixWorld.toArray():null,abyss:atlas.oceanDepth(x,z)}}
const specs=[
 ['north-spine','d74b6b936671890c2eca2216b1525ef02aeb1b2009620b52614df84881167914',12582],
 ['east-glassline','5004a4cffa02d2e39f94a872ded51269b4c8bc81ce41c03f6632a2a716b07e5b',22919],
 ['west-lateral','6fc7e902f95c19f4487465a42a3a8b9268394a560adc630028aaff58ab8fb0cb',12783],
 ['west-bridge','b3f851550658a5c64917a96f1327a82502ab69f78a4df9b20dfad62ef4518cb4',14767]
]
const sv='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
let counts={rows:0,visible:0,hidden:0,dryVisible:0,reefHidden:0,reefVisible:0,changes:0}
const summary=[]
for(const [label,pin,n]of specs){
  const bytes=fs.readFileSync(path.join(tapes,label+'.json'));assert.equal(sha(bytes),pin)
  const t=JSON.parse(bytes);assert.equal(t.sourceRevision,sv);assert.equal(t.sourceTree,tree);assert.equal(t.rows.length,n)
  // 4 Float64 values: signed distance, visibility bit as 0/1, periodic X/Z origin.
  // Invisible origin is intentionally zero: original leaves stale transform but no draw.
  const data=Buffer.alloc((n+1)*32);let visible=0,dryVisible=0,reefHidden=0,changes=[],previous=null
  for(const [i,row]of [{state:{x:0,z:127,owner:189}}].concat(t.rows).entries()){
    const s=row.state,q=vis(s.x,s.z);assert.equal(atlas.oceanDepth(s.x,s.z),q.abyss)
    if(q.visible){visible++;counts.visible++;if(q.abyss===0){dryVisible++;counts.dryVisible++}else counts.reefVisible++}
    else{counts.hidden++;if(q.abyss>0){reefHidden++;counts.reefHidden++}}
    if(previous!==null&&previous!==q.visible)changes.push({tick:i,visible:q.visible,owner:s.owner,distance:q.distance,abyss:q.abyss});previous=q.visible
    counts.rows++;data.writeDoubleLE(q.distance,i*32);data.writeDoubleLE(q.visible?1:0,i*32+8);data.writeDoubleLE(q.origin?.[0]??0,i*32+16);data.writeDoubleLE(q.origin?.[2]??0,i*32+24)
  }
  counts.changes+=changes.length
  fs.writeFileSync(path.join(out,label+'.boundary.f64le'),data);summary.push({label,rows:n+1,visible,dryVisible,reefHidden,changes,sha:sha(data)})
  console.log('ORIGINAL_THREE_ROUTE_BOUNDARY',label,JSON.stringify(summary.at(-1)))
}
// Synthetic coordinate-only boundary and torus seam probes, not Stage permits.
// Actual update() called for every point. Strict equality at axial thresholds is tested.
const points=[]
for(const x of [0,169.999999,170,170.000001,351.999999,352,352.000001,533.999999,534,534.000001,-170,-534,320])points.push([x,-840])
for(const dz of [0,367.999999,368,368.000001,549.999999,550,550.000001,731.999999,732,732.000001,-368,-732])points.push([0,-840+dz])
for(const q of [0,1,2,3]){
 const a=q*Math.PI/2+Math.PI/4,bx=320*Math.sign(Math.cos(a)),bz=518*Math.sign(Math.sin(a))-840
 for(const radius of [0,31.999999,32,32.000001,213.999999,214.000001,215])points.push([bx+radius*Math.cos(a),bz+radius*Math.sin(a)])
}
for(const x of [0,160,169.999999,170,351.999999,352,533.999999])for(const z of [-1080.000001,-1080,-1079.999999,1079.999999,1080,1080.000001])points.push([x,z])
const seam=[];let nonzeroShift=0
for(const [x,z]of points)for(const ox of [-4320,-2160,0,2160,4320])for(const oz of [-4320,-2160,0,2160,4320]){
 const q=vis(x+ox,z+oz);seam.push(q);if(q.origin&&(q.origin[0]!==0||q.origin[2]!==0))nonzeroShift++
 if(q.visible)assert(q.origin[0]%2160===0);if(q.visible)assert(q.origin[2]%2160===0)
}
const seamBytes=Buffer.from(JSON.stringify(seam)+'\n');fs.writeFileSync(path.join(out,'boundary-seams.json'),seamBytes)
const meta={sourceRevision:sv,sourceTree:tree,source:{reefBoundary:sha(fs.readFileSync(file('src/city/reef-boundary.js'))),atlas:sha(fs.readFileSync(file('src/city/atlas.js'))),ocean:sha(fs.readFileSync(file('src/city/ocean.js')))},geometry:{vertices:90,vertexStride:16,vertexBytes:v.length,indices:264,indexBytes:indices.length,vertexSHA:sha(v),indexSHA:sha(indices),meshSHA:sha(packed),vertexShaderSHA:sha(m.vertexShader),fragmentShaderSHA:sha(m.fragmentShader),renderOrder:wall.renderOrder,side:'DoubleSide',transparent:true,depthWrite:false,depthTest:true,forceSinglePass:true,blending:'NormalBlending',frustumCulled:false,depthFunc:'LessEqualDepth',colorWrite:true,opacity:1,stencilWrite:false,castShadow:false,receiveShadow:false},texture:{sha:sha(tideBytes),bytes:tideBytes.length,width:192,height:192,mipmapped:true},orderedTapes:summary,counts,seams:{rows:seam.length,shiftedVisible:nonzeroShift,sha:sha(seamBytes)}}
fs.writeFileSync(path.join(out,'boundary-source.json'),JSON.stringify(meta,null,2)+'\n')
console.log('ORIGINAL_THREE_BOUNDARY_PASS',JSON.stringify(meta))
