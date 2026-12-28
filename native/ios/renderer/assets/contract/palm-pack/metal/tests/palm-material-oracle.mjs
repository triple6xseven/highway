// Independent original-source CPU raster/color oracle for the real Metal
// acceptance draw. This is not a WebGL screenshot or a GPU measurement.
// Exact source geometry/matrices/shaders are derived through existing game
// functions; only a bounded orthographic acceptance camera is synthetic.
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {islandGeometry} from '../../../../../../../../src/island-assets.js'
import {makePalms} from '../../../../../../../../src/city/nightlife.js'
import {forest} from '../../../../../../../../src/city/street-plan.js'
import {supportsPalmBlades,leafTransmissionGLSL} from '../../../../../../../../src/city/leaf-light.js'
import {coverageGLSL} from '../../../../../../../../src/visibility.js'

const root=fileURLToPath(new URL('../../../../../../../../',import.meta.url))
const git=(...args)=>execFileSync('git',['-C',root,...args]).toString().trim()
const sha=s=>createHash('sha256').update(s).digest('hex')
const pin='2bb35b1ea71b80acae63d5effbf8e616adc08274',tree='bdbde5d7dbbece7035d350a02891de8e59e17daf'
assert.equal(git('rev-parse','HEAD:src'),tree);assert.equal(git('rev-parse',pin+':src'),tree);assert.equal(T.REVISION,'187')
const raw=await readFile(new URL('../../../../../../../../public/islands.glb',import.meta.url))
assert.equal(sha(raw),'76fd5761deea3b84b820663d5f41f97208d60b6f6c7ffe627020df8f56e68e51')
const {palm}=islandGeometry(await new GLTFLoader().parseAsync(Uint8Array.from(raw).buffer,''))
assert(supportsPalmBlades(palm))
const u={reach:{value:5000},pcEffects:{value:0}},scene=new T.Scene(),iterator=makePalms(scene,u,palm,()=>{})
let step;do{step=iterator.next()}while(!step.done)
const mesh=scene.children.find(m=>m.geometry===palm)
const f=new T.Frustum(...Array.from({length:6},()=>new T.Plane(new T.Vector3(1,0,0),1e6)))
const player={x:0,z:0},game={player,time:0}
step.value(game,f,false,false)
const stockV=mesh.material.vertexShader,stockF=mesh.material.fragmentShader
assert.equal(mesh.material.side,T.DoubleSide);assert(mesh.material.vertexColors&&mesh.material.depthTest&&mesh.material.depthWrite)
assert.equal(mesh.material.depthFunc,T.LessEqualDepth);assert.equal(mesh.material.transparent,false)
assert(stockV.includes('v=(instanceMatrix*vec4(position,1.)).xyz;')&&stockV.includes('hue=color.rgb;'))
assert(stockF.includes(coverageGLSL))
assert(stockF.includes('if(dissolve(d,.37*reach,.61*reach))discard;'))
assert(stockF.includes('mix(hue,sRGBTransferEOTF(vec4(haze,1.)).rgb,.88*smoothstep(.03*reach,.64*reach,d))'))
assert(T.ShaderChunk.colorspace_pars_fragment.includes('0.9478672986')&&T.ShaderChunk.colorspace_pars_fragment.includes('0.0773993808'))
// Two actual source neighbors on opposing sides of the actual street.
// Get their matrices from the original renderer, not from our helper.
const sites=[6567,6605].map(id=>{
  const site=forest.palm.find(t=>t.id===id);assert(site)
  let matrix
  for(let i=0;i<mesh.count;i++){
    const m=new T.Matrix4();mesh.getMatrixAt(i,m)
    if(m.elements[12]===Math.fround(site.x)&&m.elements[14]===Math.fround(site.z)){assert(!matrix);matrix=m.elements}
  }
  assert(matrix)
  return {site:{id:site.id,x:site.x,y:site.y,z:site.z,angle:site.angle,scale:site.scale},matrix}
})
u.pcEffects.value=1;step.value(game,f,false,false)
const pcV=mesh.material.vertexShader,pcF=mesh.material.fragmentShader
assert(pcV.includes('gl_VertexID >= 704')&&pcV.includes('(gl_VertexID - 704) % 12 >= 4')&&pcV.includes('mix(.23,.82,float(gl_VertexID % 4 < 2))'))
assert(pcF.includes(leafTransmissionGLSL)&&pcF.includes('vec3 face=cross(dFdx(v),dFdy(v))'))
assert(pcF.includes('if(blade>.5)lit=leafTransmission(hue,v,face,(1.-submerged)*(1.-abyss)*(1.-.78*storm.z),leafDepth)'))
assert(pcF.includes('mix(lit,sRGBTransferEOTF(vec4(haze,1.)).rgb,.88*smoothstep(.03*reach,.64*reach,d))'))
step.value.releasePc()

// Linux source-equation guard: prevent a stock/PC approximation from
// silently replacing an exact source term. Actual MSL is exercised only
// by the Apple GPU test below, not by these string checks.
const msl=await readFile(new URL('../PalmMaterial.metal',import.meta.url),'utf8')
for(const token of ['in.color.rgb','models[instanceID]','vertexID>=704u','(vertexID-704u)%12u>=4u',
  'mix(0.23f,0.82f','[[centroid_perspective]]','[[flat]]','0.9478672986f','0.0521327014f','0.0773993808f','0.04045f',
  'framebufferHeight-metalPixel.y','52.982f','0.06711056f,0.00583715f','0.37f*reach','0.61f*reach',
  '0.88f*smoothstep(0.03f*reach,0.64f*reach,d)','cross(dfdx(in.world),-dfdy(in.world))',
  'float3(-0.171f,0.19f,-1.0f)','float3(2.55f,2.40f,2.75f)','float3(0.40f,0.37f,0.49f)',
  '0.5f*clamp(thicknessMm,0.18f,2.0f)','exp(-extinction*min(path,10.0f))','0.32f+0.68f*facing*facing',
  '(1.0f-u.weather.x)*(1.0f-u.weather.y)*(1.0f-0.78f*u.weather.z)'])assert(msl.includes(token),'missing exact material term '+token)
assert(!msl.includes('texture2d'),'Palm source material has no texture')
const stockMetalVertex=msl.slice(msl.indexOf('vertex PalmStockOut'),msl.indexOf('vertex PalmPCOut'))
assert(stockMetalVertex.includes('palmCityStockVertex')&&!stockMetalVertex.includes('vertexID')&&!stockMetalVertex.includes('leafDepth'),'stock vertex stage must not execute PC mask')

const width=512,height=320,eye=[0,8,120],haze=[.42,.28,.62].map(Math.fround)
const projection=Array.from(new Float32Array([1/30,0,0,0,0,1/12,0,0,0,0,-1/120,0,0,-8/12,1,1]))
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),unit=x=>clamp(x,0,1),mix=(a,b,t)=>a+(b-a)*t
const smooth=(a,b,x)=>{const t=unit((x-a)/(b-a));return t*t*(3-2*t)}
const vmap=(v,f)=>v.map(f),vmix=(a,b,t)=>a.map((x,i)=>mix(x,b[i],t)),sub=(a,b)=>a.map((x,i)=>x-b[i])
const dot=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],length=a=>Math.hypot(...a)
const normalized=a=>vmap(a,x=>x/length(a)),eotf=x=>x<=.04045?x*.0773993808:Math.pow(x*.9478672986+.0521327014,2.4)
const srgb=x=>{x=unit(x);return Math.round(255*(x<=.0031308?12.92*x:1.055*Math.pow(x,1/2.4)-.055))}
const fract=x=>x-Math.floor(x)
function coverage(x,y){
  // Estimate GLSL Float32 screen math independent of the MSL expression;
  // reject all raster samples near a discontinuous edge/threshold.
  const f=Math.fround
  const glY=height-y
  return fract(f(52.982*fract(f(f(x*f(.06711056))+f(glY*f(.00583715))))))
}
const sun=normalized([-.171,.19,-1])
function transmission(hue,world,face,dry,thickness){
  const n2=dot(face,face),view=sub(eye,world),v2=dot(view,view)
  if(!(n2>1e-14&&n2<1e12&&v2>1e-8&&v2<1e12&&dry>0&&thickness>0))return hue
  let n=vmap(face,x=>x/Math.sqrt(n2));const v=vmap(view,x=>x/Math.sqrt(v2))
  if(dot(n,v)<0)n=vmap(n,x=>-x)
  const back=unit(-dot(n,sun));if(back<=0)return hue
  const outgoing=unit(dot(n,v)),facing=unit(dot(v,sun))
  const pigment=vmap(hue,x=>Math.sqrt(unit(x)))
  const extinction=[2.55,2.40,2.75].map((x,i)=>mix(x,[.40,.37,.49][i],pigment[i]))
  const path=.5*clamp(thickness,.18,2)*(1/Math.max(.18,back)+1/Math.max(.25,outgoing))
  const scattered=pigment.map((p,i)=>mix(.22,p,.78)*Math.exp(-extinction[i]*Math.min(path,10)))
  const illumination=back*(.32+.68*facing*facing)*unit(dry)
  return hue.map((x,i)=>x+illumination*scattered[i])
}

const pos=palm.attributes.position,col=palm.attributes.color,idx=palm.index
const vertices=sites.map(site=>{
  const mat=new T.Matrix4().fromArray(site.matrix)
  return Array.from({length:pos.count},(_,i)=>{
    const w=new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(mat).toArray()
    const clip=[projection[0]*w[0],projection[5]*w[1]+projection[13],projection[10]*w[2]+projection[14]]
    assert(clip.every(Number.isFinite)&&clip[2]>=0&&clip[2]<=1)
    return {world:w,x:(clip[0]*.5+.5)*width,y:(.5-clip[1]*.5)*height,z:clip[2],
      color:[col.getX(i),col.getY(i),col.getZ(i)],thickness:i%4<2?.82:.23,blade:i>=704&&(i-704)%12>=4}
  })
})
const hazeLinear=haze.map(eotf),npx=width*height
function raster(reach,pc,submerged,abyss,storm){
  const depth=new Float64Array(npx).fill(Infinity),second=new Float64Array(npx).fill(Infinity)
  const rgba=new Uint8Array(npx*4),edge=new Float32Array(npx),geometricInterior=new Float32Array(npx)
  const material=new Uint8Array(npx),siteNumber=new Uint8Array(npx),uncertain=new Uint8Array(npx),touch=new Uint8Array(npx)
  const dry=(1-submerged)*(1-abyss)*(1-.78*storm)
  for(const [which,verts] of vertices.entries())for(let j=0;j<idx.count;j+=3){
    const t=[verts[idx.getX(j)],verts[idx.getX(j+1)],verts[idx.getX(j+2)]]
    const [a,b,c]=t
    assert(a.blade===b.blade&&a.blade===c.blade)
    const dx1=b.x-a.x,dy1=b.y-a.y,dx2=c.x-a.x,dy2=c.y-a.y,area=dx1*dy2-dy1*dx2
    if(Math.abs(area)<1e-7)continue
    const dbdx=dy2/area,dbdy=-dx2/area,dcdx=-dy1/area,dcdy=dx1/area
    const dw1=sub(b.world,a.world),dw2=sub(c.world,a.world)
    const face=cross(dw1.map((x,k)=>x*dbdx+dw2[k]*dcdx),dw1.map((x,k)=>-x*dbdy-dw2[k]*dcdy))
    const x0=Math.max(0,Math.floor(Math.min(...t.map(v=>v.x)))-1),x1=Math.min(width-1,Math.ceil(Math.max(...t.map(v=>v.x)))+1)
    const y0=Math.max(0,Math.floor(Math.min(...t.map(v=>v.y)))-1),y1=Math.min(height-1,Math.ceil(Math.max(...t.map(v=>v.y)))+1)
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
      const i=y*width+x;touch[i]=1
      const px=x+.5,py=y+.5,B=(px-a.x)*dbdx+(py-a.y)*dbdy,C=(px-a.x)*dcdx+(py-a.y)*dcdy,A=1-B-C
      const margin=Math.min(A,B,C)
      if(margin<0)continue
      geometricInterior[i]=Math.max(geometricInterior[i],margin)
      const z=A*a.z+B*b.z+C*c.z
      const interp=(k,key)=>A*a[key][k]+B*b[key][k]+C*c[key][k]
      const world=[0,1,2].map(k=>interp(k,'world'))
      const d=length(sub(eye,world)),start=.37*reach,end=.61*reach
      let visible=true
      if(d>start){
        if(d>=end)visible=false
        else{
          const q=smooth(start,end,d),h=coverage(px,py)
          if(Math.abs(q-h)<.05)uncertain[i]=1
          visible=q<=h
        }
      }
      if(!visible)continue
      if(z>depth[i]){second[i]=Math.min(second[i],z);continue}
      second[i]=depth[i];depth[i]=z;edge[i]=margin
      let hue=[0,1,2].map(k=>interp(k,'color'))
      if(pc&&a.blade)hue=transmission(hue,world,face,dry,A*a.thickness+B*b.thickness+C*c.thickness)
      const result=vmix(hue,hazeLinear,.88*smooth(.03*reach,.64*reach,d))
      // Actual target writes linear RGB into BGRA8 sRGB. Hardware output
      // conversion is tested, not another application of source EOTF.
      for(let k=0;k<3;k++)rgba[i*4+k]=srgb(result[k])
      rgba[i*4+3]=255;material[i]=a.blade?2:1;siteNumber[i]=which+1
    }
  }
  return {rgba,depth,second,edge,geometricInterior,material,siteNumber,uncertain,touch}
}
const specs=[
  {name:'stock',reach:380,pc:false,submerged:0,abyss:0,storm:0},
  {name:'pc-dry',reach:380,pc:true,submerged:0,abyss:0,storm:0},
  {name:'pc-submerged',reach:380,pc:true,submerged:1,abyss:0,storm:0},
  {name:'pc-weather',reach:380,pc:true,submerged:.2,abyss:.1,storm:.55},
  {name:'dissolve',reach:90,pc:false,submerged:0,abyss:0,storm:0},
  {name:'far-hidden',reach:20,pc:false,submerged:0,abyss:0,storm:0}
]
const rasters=specs.map(s=>raster(s.reach,s.pc,s.submerged,s.abyss,s.storm))
const stable=(r,i)=>r.rgba[i*4+3]===255&&r.edge[i]>.12&&r.second[i]-r.depth[i]>.00002&&!r.uncertain[i]
const take=(xs,n)=>xs.length<=n?xs:Array.from({length:n},(_,i)=>xs[Math.floor((i+.5)*xs.length/n)])
function colorDelta(a,b,i){return Math.max(...[0,1,2].map(k=>Math.abs(a.rgba[i*4+k]-b.rgba[i*4+k])))}
const drySensitive=[]
for(let i=0;i<npx;i++)if(stable(rasters[0],i)&&stable(rasters[1],i)&&rasters[0].material[i]===2&&colorDelta(rasters[0],rasters[1],i)>=5)drySensitive.push(i)
assert(drySensitive.length>=12,'PC source leaf response must discriminate real blade samples')
assert.deepEqual(rasters[0].rgba,rasters[2].rgba,'submerged PC exactly matches stock source')
const sensitive=take(drySensitive,80)
const frames=specs.map((spec,n)=>{
  const r=rasters[n],groups=new Map(),hidden=[],background=[]
  for(let i=0;i<npx;i++){
    if(stable(r,i)){
      const key=r.siteNumber[i]*10+r.material[i]
      if(!groups.has(key))groups.set(key,[])
      groups.get(key).push(i)
    }else if(r.rgba[i*4+3]===0){
      if(r.geometricInterior[i]>.12&&!r.uncertain[i])hidden.push(i)
      else if(!r.touch[i])background.push(i)
    }
  }
  const visible=[...groups.values()].flatMap(xs=>take(xs,96))
  const select=new Set([...visible,...take(hidden,80),...take(background,24)])
  if(n<4)for(const i of sensitive)select.add(i)
  if(n<4)assert(groups.size===4&&visible.length>=80,'each real instance, trunk and blade must render')
  if(spec.name==='dissolve')assert(visible.length>40&&hidden.length>40,'partial source coverage discrimination')
  if(spec.name==='far-hidden')assert(r.rgba.every(x=>x===0),'all source fragments beyond fade')
  const samples=[...select].map(i=>({x:i%width,y:Math.floor(i/width),rgba:Array.from(r.rgba.slice(4*i,4*i+4))}))
  return {...spec,samples,visiblePixels:r.rgba.filter((x,i)=>i%4===3&&x===255).length,stableVisibleSamples:visible.length,
    stableHiddenSamples:take(hidden,80).length,sensitiveCount:n<4?sensitive.length:0}
})
assert(frames[4].visiblePixels<frames[0].visiblePixels&&frames[4].visiblePixels>0)
const fixture={sourceRevision:pin,packSHA:'0346dca7d39af6d426dae872dcea8bd548ac73b3cf08467a009a84626b6b5d19',
  shaderSHA:{stockV:sha(stockV),stockF:sha(stockF),pcV:sha(pcV),pcF:sha(pcF)},
  width,height,eye,haze,projection,player,sites,frames,sensitive:sensitive.map(i=>({x:i%width,y:Math.floor(i/width),delta:colorDelta(rasters[0],rasters[1],i)}))}
await writeFile(process.argv[2],JSON.stringify(fixture))
console.log('NATIVE_PALM_MATERIAL_SOURCE_ORACLE',JSON.stringify({sites:sites.map(s=>s.site.id),triangles:idx.count/3*sites.length,shaderSHA:fixture.shaderSHA,
  frames:frames.map(f=>[f.name,f.visiblePixels,f.samples.length,f.stableVisibleSamples,f.stableHiddenSamples]),pcSensitive:drySensitive.length}))
