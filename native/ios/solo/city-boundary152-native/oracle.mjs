import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {pathToFileURL} from 'node:url';import {createHash} from 'node:crypto';
const [src,capsule,out]=process.argv.slice(2),cmd=JSON.parse(fs.readFileSync(capsule));assert.equal(createHash('sha256').update(JSON.stringify(cmd)).digest('hex'),'0385d37d5651f737fae2f2de5b1321fc41d4d51d73b7da9c0cc64e47e84fdf58');
const load=id=>import(pathToFileURL(path.resolve(src,'src',id+'.js')));
const {City}=await load('city/drive'),{setWeather}=await load('conditions'),{chunkIndex}=await load('city/blocks');const g=new City(668,31,'sport');setWeather(g,'clear');const p=g.player;let rows=[];
for(const c of cmd){g.step(1/120,c);rows.push({c,pose:[p.x,p.z,p.altitude,p.azimuth,p.v,p.s,p.mx,p.mz,p.dynamics.yawRate],owner:chunkIndex(p.x,p.z)})}
const receipt=g.recoveryPoint();fs.writeFileSync(out,JSON.stringify({rows,recover:[receipt.x,receipt.z,receipt.azimuth,receipt.s]})+'\n',{flag:'wx'})
