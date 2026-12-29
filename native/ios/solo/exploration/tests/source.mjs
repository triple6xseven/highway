import fs from 'node:fs';
import {relics,RelicHunt} from '../../../../../src/city/relics.js';
import {makeRelics} from '../../../../../src/city/relic-view.js';
import * as T from 'three';
const out=process.argv[2];fs.mkdirSync(out,{recursive:true});
const storage=()=>({m:new Map(),getItem(k){return this.m.get(k)??null},setItem(k,v){this.m.set(k,v)}});
let cases=[];
for(const r of relics) {
  for(const [dx,dz,dy,air] of [[0,0,0,false],[0,0,0,true],[2.39,0,0,true],[2.41,0,0,true],[0,0,1.54,true],[0,0,1.56,true],[0,0,2.44,true],[0,0,2.46,true],[2160,0,0,true],[0,-2160,0,true]]) {
    let pose={x:r.x+dx,z:r.z+dz,altitude:r.y+dy,airborne:air};
    let h=new RelicHunt(storage());h.tick(pose);
    cases.push({pose,found:[...h.found]});
  }
}
let scene=new T.Scene(),render=makeRelics(scene),mesh=scene.children[0],g=mesh.geometry;
let bytes=Buffer.alloc(g.attributes.position.count*24);
for(let i=0;i<g.attributes.position.count;i++) {
 for(let j=0;j<3;j++){bytes.writeFloatLE(g.attributes.position.array[i*3+j],i*24+j*4);bytes.writeFloatLE(g.attributes.color.array[i*3+j],i*24+12+j*4)}
}
fs.writeFileSync(out+'/reflex-badge.bin',bytes);
const draw=[];
for(let i=0;i<relics.length;i++) {
 let p={x:relics[i].x+2160,z:relics[i].z},hunt=new RelicHunt(storage());
 if(i%3===0)hunt.found.add(i);
 for(const reduced of [false,true]) {
   const time=i/13;render({player:p,hunt,time},{intersectsSphere:()=>true},reduced);
   draw.push({x:p.x,z:p.z,time,reduced,found:[...hunt.found],matrices:Array.from(mesh.instanceMatrix.array.slice(0,mesh.count*16))});
 }
}
fs.writeFileSync(out+'/oracle.json',JSON.stringify({relics,cases,draw}));
fs.writeFileSync(out+'/NativeRelicCatalog.generated.swift','// Generated from original src/city/relics.js; ID is append-only.\nimport Foundation\nextension NativeRelic {\n    static let original: [NativeRelic] = [\n'+relics.map(r=>'        .init(id: '+r.id+', x: '+r.x+', z: '+r.z+', y: '+r.y+', jump: '+r.jump+', zone: '+r.zone+')').join(',\n')+'\n    ]\n}\n');
console.log('ORIGINAL_RELIC_PASS',relics.length,cases.length,draw.length,bytes.length);
