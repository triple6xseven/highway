import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {pathToFileURL} from 'node:url';import {createHash} from 'node:crypto'
const [root,witness,out]=process.argv.slice(2)
const hash=b=>createHash('sha256').update(b).digest('hex'),load=p=>import(pathToFileURL(path.resolve(root,p)).href)
const raw=fs.readFileSync(witness);assert.equal(hash(raw),'a999382640f0c2c6d02eeb1f7dcbb12e718698364f256c3da21fff401cc4d7ca')
const [T,air,atlas]=await Promise.all([load('node_modules/three/build/three.module.js'),load('src/city/air.js'),load('src/city/atlas.js')])
assert.equal(T.REVISION,'187')
const scene=new T.Scene(),u={}
for(const [key,value]of Object.entries({clock:0,tideTime:0,flow:0,abyss:0,magic:0,submerged:0,groundTint:new T.Vector3(),horizonColor:new T.Vector3(),storm:new T.Vector4(0,0,0,0),squall:new T.Vector4(0,0,0,0)}))u[key]={value}
const sky=air.makeAtmosphere(scene,u),camera=new T.PerspectiveCamera()
const w=JSON.parse(raw);assert(w.ticks===11922&&w.recoveryOwner===112);const values=[[0,127,1],...w.rows.map(r=>[r.state.x,r.state.z,r.state.y]),[w.recovery.x,w.recovery.z,atlas.elevation(w.recovery.x,w.recovery.z)]]
let rows=[];
for(const [i,[x,z,y]]of values.entries()){
 const time=Math.min(i,11922)/120;u.clock.value=time;u.tideTime.value=time*.31
 camera.position.set(x,y+3,z);sky({x,z,airY:0,nitro:0},camera,true)
 const words=[...u.zenith.value.toArray(),...u.haze.value.toArray(),...u.accent.value.toArray(),...u.groundTint.value.toArray(),u.submerged.value,u.abyss.value,u.twilight.value,u.magic.value]
 assert.equal(words[13],atlas.oceanDepth(x,z));assert.equal(words.length,16);assert(words.every(x=>Number.isFinite(x)&&x>=0&&x<=1))
 rows.push([...words.map(Math.fround)])
}
const b=Buffer.from(JSON.stringify(rows)+'\n');fs.writeFileSync(out,b,{flag:'wx'})
console.log('ORIGINAL_THREE_CLEAR_PALETTE',rows.length,'rows',rows.length*16,'words sha',hash(b))
