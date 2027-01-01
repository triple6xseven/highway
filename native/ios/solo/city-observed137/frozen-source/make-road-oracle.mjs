import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {pathToFileURL} from 'node:url'
const [original,out,...tapes]=process.argv.slice(2),sha=b=>createHash('sha256').update(b).digest('hex')
const file=path.resolve(original,'src/city/atlas.js');assert.equal(sha(fs.readFileSync(file)),'8f1f2ca732f8d10d860c593c5cedc489fb054803e8ea195053c135ca5981ead2')
const atlas=await import(pathToFileURL(file).href)
const wanted=new Set([110,111,112]),owner=(x,z)=>Math.floor((atlas.wrap(x)+1080)/120)+18*Math.floor((atlas.wrap(z)+1080)/120)
const pins=['a999382640f0c2c6d02eeb1f7dcbb12e718698364f256c3da21fff401cc4d7ca','7aa4be4ed5ca1b03ad5853441a765837263a2e472a98076702adee2a2c2df926','f2f46e40f17c6d63b31276d18fa3aae3200db88f9185b9246d3d85e4df89984f']
const rows=[];const counts={}
const save=(x,z,sourceTag)=>{const id=owner(x,z);assert(wanted.has(id));const street=atlas.street(x,z),buf=Buffer.alloc(8);buf.writeDoubleLE(street);rows.push({x,z,owner:id,street,word:buf.toString('hex'),sourceTag});counts[sourceTag]=(counts[sourceTag]??0)+1}
for(const [i,tape]of tapes.entries()){const raw=fs.readFileSync(tape);assert.equal(sha(raw),pins[i]);const t=JSON.parse(raw);for(const r of t.rows){const q=r.state;if(!wanted.has(q.owner))continue;assert.equal(owner(q.x,q.z),q.owner);assert.equal(atlas.street(q.x,q.z),q.roadDistance);save(q.x,q.z,t.label)}}
const fractions=[0,0.125,1,3,7.5,12,30,59.999999999,60,60.000000001,90,119.999999999]
for(const id of wanted){const x=(id%18)*120-1080,z=Math.floor(id/18)*120-1080;for(const dx of fractions)for(const dz of fractions)save(x+dx,z+dz,'new-owner-grid')}
for(const x of [-660.000000001,-660,-659.999999999,-600.000000001,-600,-599.999999999,-480.000000001])for(const z of [-359.999999999,-330,-300,-270,-240.000000001])save(x,z,'hairpin-boundary')
let bytes=Buffer.from(JSON.stringify({schema:1,sourceRevision:'9c9b6057e748332cb172de3b7a96a4158debb9c6',sourceTree:'b6ee798ba74c022ec92094864d083bbe56fb7cd1',rows,counts})+'\n');fs.writeFileSync(out,bytes);console.log('OBSERVED137_ORIGINAL_ROAD_ORACLE',rows.length,JSON.stringify(counts),sha(bytes))
