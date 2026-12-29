import {writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {DEFAULT_WIDE_FISHEYE,wideFisheyeFov,wideBarrelCoefficient,projectWideLabel,lensOpticsGLSL} from '../../../../../src/lens-optics.js'
const root=fileURLToPath(new URL('../../../../../',import.meta.url))
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim()
assert.equal(git('rev-parse','HEAD:src'),'bdbde5d7dbbece7035d350a02891de8e59e17daf')
assert.equal(git('status','--porcelain','--','src'),'')
assert.equal(DEFAULT_WIDE_FISHEYE,.7)
const sha=createHash('sha256').update(lensOpticsGLSL).digest('hex')
assert.equal(sha,'4cf7468bb7b66809e38bcbd665ddf848d3b1ad56cec5e9dda1c34451890767e9')
const cases=[]
// Original City/Canyon base aperture plus supporting ranges; original inverse
// serves as the independent oracle for the shader sampling location.
for(const fov of [28,42,53,64,68,90,120,139])for(const strength of [0,1,25,70,100])for(const [w,h] of [[128,64],[64,128],[96,96],[896,414]]){
 const capture=wideFisheyeFov(fov,strength/100),k=wideBarrelCoefficient(fov,capture,strength/100)
 const d=Math.hypot(w,h),sx=w/d,sy=h/d
 const samples=[]
 for(let j=0;j<=10;j++)for(let i=0;i<=10;i++){
  const uv=[i/10,j/10],p=[(2*uv[0]-1)*sx,(2*uv[1]-1)*sy]
  const scale=(1-k)/(1-k*(p[0]**2+p[1]**2))
  const lookup=uv.map(a=>.5+(a-.5)*scale)
  // Run original JavaScript inverse on the exact shader lookup.
  const projected=projectWideLabel({x:lookup[0]*2-1,y:lookup[1]*2-1},sx,sy,k)
  assert.ok(Math.abs(projected.x-(2*uv[0]-1))<2e-14)
  assert.ok(Math.abs(projected.y-(2*uv[1]-1))<2e-14)
  samples.push({uv,lookup,projected:[projected.x,projected.y]})
 }
 cases.push({fov,strength,w,h,capture,k,sensor:[sx,sy],samples})
}
const srgbToLin=x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}
const linToSrgb=x=>Math.round(255*Math.max(0,Math.min(1,x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055)))
const images=[]
for(const [fov,strength,w,h] of [[53,70,128,64],[68,70,128,64],[64,100,64,128],[53,25,96,96],[68,1,128,64],[68,100,96,96]]){
 const capture=wideFisheyeFov(fov,strength/100),k=wideBarrelCoefficient(fov,capture,strength/100),d=Math.hypot(w,h),sensor=[w/d,h/d]
 const source=Buffer.alloc(w*h*4),expected=Buffer.alloc(source.length)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=(y*w+x)*4
  // Distinct B,G,R axes and diagonal; catches flips/swizzles/identity.
  source[i]=Math.round(16+210*x/(w-1))
  source[i+1]=Math.round(18+194*y/(h-1))
  source[i+2]=Math.round(22+199*(x+y)/(w+h-2));source[i+3]=255
 }
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const u=(x+.5)/w,v=(y+.5)/h
  const p=[(2*u-1)*sensor[0],(2*v-1)*sensor[1]],scale=(1-k)/(1-k*(p[0]**2+p[1]**2))
  const xx=Math.max(0,Math.min(w-1,(.5+(u-.5)*scale)*w-.5))
  const yy=Math.max(0,Math.min(h-1,(.5+(v-.5)*scale)*h-.5))
  const a=Math.floor(xx),b=Math.floor(yy),fx=xx-a,fy=yy-b
  const sample=(sx,sy,c)=>srgbToLin(source[(Math.min(h-1,sy)*w+Math.min(w-1,sx))*4+c])
  const i=(y*w+x)*4
  for(let c=0;c<3;c++){
   const q=sample(a,b,c)*(1-fx)+sample(a+1,b,c)*fx
   const r=sample(a,b+1,c)*(1-fx)+sample(a+1,b+1,c)*fx
   expected[i+c]=linToSrgb(q*(1-fy)+r*fy)
  }
  expected[i+3]=255
 }
 images.push({fov,strength,w,h,capture,k,sensor,source:source.toString('base64'),expected:expected.toString('base64')})
}
writeFileSync(process.argv[2],JSON.stringify({shader: lensOpticsGLSL,shaderSHA256:sha,cases,images}))
console.log(`ASHLEY_WIDE_ORIGINAL_SOURCE_PASS plans=${cases.length} samples=${cases.reduce((a,c)=>a+c.samples.length,0)} images=${images.length} actualJS=true`)
