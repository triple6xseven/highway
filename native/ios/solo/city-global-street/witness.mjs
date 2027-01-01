import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
const [owner,pinRoot,out] = process.argv.slice(2)
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
assert.equal(execFileSync('git',['-C',owner,'rev-parse',pin+':src'],{encoding:'utf8'}).trim(),tree)
const gitAtlas=execFileSync('git',['-C',owner,'show',pin+':src/city/atlas.js'])
assert(gitAtlas.equals(readFileSync(resolve(pinRoot,'src/city/atlas.js'))))
const tracked=execFileSync('git',['-C',owner,'ls-tree','-r','--name-only',pin,'--','src/city'],{encoding:'utf8'}).trim().split('\n').filter(x=>x.endsWith('.js'))
for(const path of tracked) assert(execFileSync('git',['-C',owner,'show',pin+':'+path]).equals(readFileSync(resolve(pinRoot,path))),path)
const {street,bends,wrap} = await import(pathToFileURL(resolve(pinRoot,'src/city/atlas.js')))
const bs=Buffer.alloc(2880);for(let n=0;n<720;n++)bs.writeFloatLE(bends[n],n*4)
assert.equal(createHash('sha256').update(bs).digest('hex'),'2a7c98b6301460c2a99492e48219496c6d7f6f7e949a9bf2372a2d96897afbc8')
const rows=[]
function sample(x,z) {
  const a=wrap(x),b=wrap(z),owner=Math.floor((a+1080)/120)+18*Math.floor((b+1080)/120)
  // Numerical boundary collapse out of atlas is not a valid native owner.
  if(owner<0||owner>323||a>=1080||b>=1080)return
  rows.push([x,z,owner,street(x,z)])
}
for(let id=0;id<324;id++){
 const x=(id%18)*120-1080,z=Math.floor(id/18)*120-1080
 for(const dx of [0,.001,3.713,29.9,59.999,60,60.001,91.37,119.999])
 for(const dz of [0,.001,3.713,29.9,59.999,60,60.001,91.37,119.999])sample(x+dx,z+dz)
}
for (const x of [-1080,-1079.999,-660.0000001,-660,-659.9999999,-600,-480,-360,-300.0000001,-300,-299.9999999,1079.999,1080,3240])
 for(let z=-1080;z<1080;z+=3) for(const offset of [0,.731]) sample(x,z+offset)
for (const x of [-9999999.75,-3240,-1080,0,1080,3240,9999999.75])
 for (const z of [-9999999.75,-3240,-1080,0,1080,3240,9999999.75]) sample(x,z)
let seed=1234567; const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
for(let i=0;i<20000;i++)sample(rand()*2160-1080,rand()*2160-1080)
writeFileSync(out,JSON.stringify({pin,tree,rows})+'\n')
console.log('STREET_FULL_SOURCE',rows.length,'all tiles',new Set(rows.map(r=>r[2])).size)
