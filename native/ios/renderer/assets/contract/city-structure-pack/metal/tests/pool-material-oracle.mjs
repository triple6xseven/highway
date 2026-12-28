// Independent original TileWriter geometry receipt (existing pack oracle),
// actual source stock facade, actual source palette/roughness and stable
// source triangle pixel witness, not a Metal/CPU substitute renderer.
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {lockedSource,SOURCE,SRC_TREE,sha} from '../../source-fixture.mjs'
const [source,geometryFile,roughOut,output]=process.argv.slice(2);assert(source&&geometryFile&&roughOut&&output)
const src=await lockedSource(source),load=p=>import(pathToFileURL(join(src.root,p)).href)
const [T,{facadeMaterial},{makeAtmosphere},{asphalt}]=await Promise.all([load('node_modules/three/build/three.module.js'),load('src/city/blocks-view.js'),load('src/city/air.js'),load('src/asphalt.js')])
const original=JSON.parse(await readFile(geometryFile,'utf8')),receipt=JSON.parse(await readFile(new URL('../source-material.json',import.meta.url),'utf8'))
assert.equal(original.pin,SOURCE);assert.equal(original.tree,SRC_TREE);assert.equal(original.packSHA256,'c0d4e44a68f4be72b433c9f3cc134b568aeb858c38a290d0d36de0c7c3620d95')
const material=facadeMaterial({},true,false),f=material.fragmentShader
assert.equal(sha(Buffer.from(f)),receipt.fragmentShaderSHA256);assert.equal(sha(Buffer.from(material.vertexShader)),receipt.vertexShaderSHA256)
assert.equal(material.transparent,false);assert.equal(material.opacity,1);assert.deepEqual(material.defines,{INSIDE_FACADE:1})
for(const clause of ['float light=.54+.3*n.y+.18*n.z-.12*n.x;','if(kind<.5)color*=light;','}else if(kind<2.5)color*=1.22;','color*=light+.19*texture2D(rough,wall/24.).g;','float flash=.14*sin(2.7*clock+.31*v.y);','color*=(.65+rim*.54+abs(n.x)*.22+flash);','color+=vec3(.22,.2,.26)*pow(rim,2.);','vec3 lit=mix(color,silhouette,smoothstep(reach*.22,cutoff*.94,dist));','gl_FragColor=sRGBTransferEOTF(vec4(lit,1.));'])assert(f.includes(clause),'source numeric expression '+clause)
const rough=asphalt(),bytes=Buffer.from(rough.image.data.buffer,rough.image.data.byteOffset,rough.image.data.byteLength)
assert.equal(sha(bytes),receipt.rough.sha256);assert.equal(bytes.length,1048576);await writeFile(roughOut,bytes)
const u={};for(const [name,value] of Object.entries({clock:17,tideTime:17,abyss:0,magic:0,submerged:0,storm:new T.Vector4(0,0,0,0),squall:new T.Vector4(0,0,0,0),groundTint:new T.Vector3(),horizonColor:new T.Vector3()}))u[name]={value}
const weather=makeAtmosphere(new T.Scene(),u)
const pos=Array.from(new Float32Array(Uint32Array.from(original.positionWords).buffer)),indices=original.indices,tint=original.tintWords
assert.equal(pos.length,828);assert.equal(indices.length,864);assert.equal(tint.length,1104)
const v3=(x,y,z)=>[x,y,z],plus=(a,b)=>a.map((x,i)=>x+b[i]),minus=(a,b)=>a.map((x,i)=>x-b[i]),scale=(a,s)=>a.map(x=>x*s),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],length=a=>Math.hypot(...a),norm=a=>scale(a,1/length(a)),mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t),smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)},mod=(x,y)=>x-y*Math.floor(x/y)
const f32=a=>a.map(Math.fround),rgb=v=>v.toArray().slice(0,3)
function green(u,v){const n=512,x=u*n-.5,y=v*n-.5,i=Math.floor(x),j=Math.floor(y),fx=x-i,fy=y-j,at=(i,j)=>bytes[(mod(j,n)*n+mod(i,n))*4+1]/255;return (at(i,j)*(1-fx)+at(i+1,j)*fx)*(1-fy)+(at(i,j+1)*(1-fx)+at(i+1,j+1)*fx)*fy}
function shade(input,uniform){
  const [v,uv,n,p]=input,kind=v[3],w=v.slice(0,3),eye=uniform[0].slice(0,3),reach=uniform[0][3],haze=uniform[1].slice(0,3),zenith=uniform[2].slice(0,3),accent=uniform[3].slice(0,3),clock=uniform[4][0],horizon=uniform[4][1],storm=uniform[5][2]
  const delta=minus(eye,w),d=length(delta),solid=kind===0||kind===4,cutoff=solid?reach:.88*reach,light=.54+.3*n[1]+.18*n[2]-.12*n[0],rim=1-Math.abs(dot(n.slice(0,3),delta))/Math.max(.001,d)
  const paint=p.slice(0,3);let c
  if(kind===0)c=scale(paint,light)
  else if(kind===2)c=scale(paint,1.22)
  else if(kind===4)c=scale(paint,light+.19*green((Math.abs(n[2])>.5?uv[0]:uv[1])/24,w[1]/24))
  else if(kind===7)c=plus(scale(paint,.65+.54*rim+.22*Math.abs(n[0])+.14*Math.sin(2.7*clock+.31*w[1])),scale([.22,.2,.26],rim*rim))
  else throw Error('unsupported material')
  const facing=.48+.14*n[2]-.1*n[0]+.16*n[1],base=plus(plus(scale(zenith,.62),[.023,.011,.078]),scale(accent,.065))
  const silhouette=solid?mix(base,haze,facing+(1-facing)*smooth(.59*reach,horizon,d)):haze
  let lit=mix(c,silhouette,smooth(.22*reach,.94*cutoff,d))
  if(storm>.001){
    const bright=smooth(.64,1.07,Math.max(...lit));lit=mix(lit,haze,storm*smooth(26,.55*reach,d)*(.87-.39*bright))
    if(storm>=.002&&d>6){
      const above=w[1]-eye[1]>=33,distant=d>=.82*reach;let current=0,bank=0
      if(!above||!distant){const x=w[0]*.002908882,z=w[2]*.002908882;current=Math.sin(x*19+z*11+clock*.081);if(!above){const eddy=Math.sin(z*33-x*8-clock*.063),layer=1-smooth(1,26,w[1]-eye[1]+current*4+eddy*3);bank=layer*(.62+.23*current+.15*eddy)}}
      const thick=storm*(.25+.75*storm)*smooth(6,66,d)*(.26+.54*bank),hot=smooth(.57,1.18,Math.max(...lit));let cloud=haze
      if(!distant){const glow=mix([.21,.49,.59],[.53,.19,.53],.5+.5*current);cloud=mix(mix(haze,glow,.48+.27*bank),haze,smooth(.44*reach,.82*reach,d))}
      lit=mix(lit,cloud,thick*(1-.55*hot))
    }
  }
  function eotf(c){return c<=.04045?c*.0773993808:Math.pow(c*.9478672986+.0521327014,2.4)}
  return f32([...lit.map(eotf),1])
}
function encode(x){x=Math.max(0,Math.min(1,x));return Math.round(255*(x<=.0031308?12.92*x:1.055*Math.pow(x,1/2.4)-.055))}
const size=1024,frames=[]
for(const [name,clock,rain,mist,oblique,wrap] of [['overhead-dry',17,0,0,false,0],['overhead-wet',17,.8,0,false,0],['overhead-water-later',18.4,0,0,false,0],['oblique-dry',17,0,0,true,0],['oblique-mist',17,.45,.33,true,0],['wrapped-overhead',17,0,0,false,2160]]){
  const eye=oblique?[-27+wrap,30,46+wrap]:[-52+wrap,36,76+wrap],target=[-52+wrap,2,76+wrap],shift=[wrap,0,wrap]
  const camera=new T.OrthographicCamera(-16,16,16,-16,.1,120);camera.position.fromArray(eye);camera.up.set(...(oblique?[0,1,0]:[0,0,-1]));camera.lookAt(...target);camera.updateMatrixWorld(true)
  u.clock.value=clock;u.tideTime.value=clock;u.storm.value.set(0,rain,mist,0);weather({x:-52+wrap,z:76+wrap,nitro:0,airY:0},camera,false)
  assert.equal(u.abyss.value,0);assert.equal(u.squall.value.x,0)
  const uniform=[[...eye,u.reach.value],[...rgb(u.haze.value),0],[...rgb(u.zenith.value),0],[...rgb(u.accent.value),0],[clock,u.horizonRange.value,u.abyss.value,u.squall.value.x],u.storm.value.toArray()].map(f32)
  // Original GL clip to Metal z: z'=0.5(z+w); x/y/w unchanged.
  const clip=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),m=Array.from(clip.elements)
  for(let i=0;i<4;i++){const k=i*4;m[k+2]=.5*(m[k+2]+m[k+3])}
  const matrix=Array.from({length:4},(_,i)=>f32(m.slice(i*4,i*4+4)))
  const points=Array.from({length:276},(_,i)=>{const canonical=pos.slice(i*3,i*3+3),world=plus(canonical,shift),q=new T.Vector4(...world,1).applyMatrix4(clip);return{canonical,world,screen:[(q.x/q.w+1)*size/2,(1-q.y/q.w)*size/2,(q.z/q.w+1)/2],paint:tint.slice(i*4,i*4+3).map(x=>x/255),kind:tint[i*4+3]}})
  const view=minus(eye,target),triangles=[]
  for(let i=0;i<indices.length;i+=3){const p=indices.slice(i,i+3).map(i=>points[i]),face=cross(minus(p[1].world,p[0].world),minus(p[2].world,p[0].world));if(length(face)<1e-8)continue;let n=norm(face);if(dot(n,view)<0)n=scale(n,-1);assert(p.every(v=>v.kind===p[0].kind));const [a,b,c]=p.map(v=>v.screen),area=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);if(Math.abs(area)<1e-8)continue;triangles.push({p,n,area,kind:p[0].kind})}
  function weights(t,x,y){const [a,b,c]=t.p.map(v=>v.screen),w1=((x-a[0])*(c[1]-a[1])-(y-a[1])*(c[0]-a[0]))/t.area,w2=((b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(x-a[0]))/t.area;return [1-w1-w2,w1,w2]}
  function interpolated(t,w,key){const a=t.p.map(p=>p[key]);return a[0].map((x,i)=>w[0]*x+w[1]*a[1][i]+w[2]*a[2][i])}
  function input(t,w){const world=interpolated(t,w,'world'),canonical=interpolated(t,w,'canonical'),paint=interpolated(t,w,'paint');return [[...world,t.kind],[canonical[0],canonical[2],0,0],[...t.n,0],[...paint,1]].map(f32)}
  const probes=[];for(const kind of [0,2,4,7]){const group=triangles.filter(t=>t.kind===kind);assert(group.length);for(const t of group.slice(0,4)){const values=input(t,[1/3,1/3,1/3]);probes.push({values,expected:shade(values,uniform)})}}
  const samples=[],counts={0:0,2:0,4:0,7:0},seen=new Set()
  for(const tri of triangles){if(counts[tri.kind]>=10)continue
    for(const w of [[1/3,1/3,1/3],[.2,.3,.5],[.5,.2,.3],[.3,.5,.2]]){
      const [x0,y0]=interpolated(tri,w,'screen'),x=Math.floor(x0),y=Math.floor(y0),key=y*size+x
      if(x<2||y<2||x>=size-2||y>=size-2||seen.has(key))continue
      const hits=[];for(const t of triangles){const q=weights(t,x+.5,y+.5);if(q.every(v=>v>=0))hits.push({t,q,depth:interpolated(t,q,'screen')[2]})}
      hits.sort((a,b)=>a.depth-b.depth);if(!hits.length||hits[0].t!==tri||hits[0].q.some(v=>v<.13)||hits.length>1&&hits[1].depth-hits[0].depth<1e-4)continue
      const q=hits[0].q,values=input(tri,q)
      if(tri.kind===4){const wall=vals=>[Math.abs(vals[2][2])>.5?vals[1][0]:vals[1][1],vals[0][1]],r=wall(values),rx=wall(input(tri,weights(tri,x+1.5,y+.5))),ry=wall(input(tri,weights(tri,x+.5,y+1.5)));if(Math.max(length(minus(rx,r)),length(minus(ry,r)))*512/24>.8)continue}
      seen.add(key);counts[tri.kind]++;samples.push({x,y,kind:tri.kind,rgba:shade(values,uniform).map(encode)});if(counts[tri.kind]>=10)break
    }
  }
  // Overhead view cannot see many vertical stone faces; aggregate the exact
  // source visible mode samples across both camera views instead of inventing one.
  assert(samples.length>=12&&counts[7]>=3&&counts[2]>=3,`${name} stable authored geometry samples ${JSON.stringify(counts)}`)
  frames.push({name,uniform,matrix,translation:f32([...shift,0]),player:[-52+wrap,76+wrap],probes,samples,counts})
}
for(const mode of [0,2,4,7])assert(frames.some(f=>f.counts[mode]>=3),'actual image sample for mode '+mode)
await writeFile(output,JSON.stringify({pin:SOURCE,tree:SRC_TREE,packSHA256:original.packSHA256,placementSHA256:original.placementSHA256,roughSHA256:receipt.rough.sha256,vertexShaderSHA256:receipt.vertexShaderSHA256,fragmentShaderSHA256:receipt.fragmentShaderSHA256,size,frames}))
console.log('HELIOS_POOL_SOURCE_MATERIAL_ORACLE',JSON.stringify({frames:frames.length,numericProbes:frames.reduce((n,f)=>n+f.probes.length,0),stableSourcePixels:frames.reduce((n,f)=>n+f.samples.length,0),modeSamples:frames.map(f=>[f.name,f.counts]),opaque:true,roughBytes:bytes.length}))
