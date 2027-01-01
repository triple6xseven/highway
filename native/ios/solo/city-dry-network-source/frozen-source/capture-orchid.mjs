import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {pathToFileURL} from 'node:url'
const [source,ledgerPath,out]=process.argv.slice(2),sha=b=>createHash('sha256').update(b).digest('hex'),read=(p,h)=>{const b=fs.readFileSync(p);assert.equal(sha(b),h,p);return b},load=p=>import(pathToFileURL(path.resolve(source,p)).href)
const ledger=JSON.parse(read(ledgerPath,'c442bac636cfc32f642d7fcfc65b0250157c26b0dfd7ffad21f1a307b741a788'));for(const [p,h]of Object.entries(ledger.sourcePins))read(path.join(source,p),h)
const [atlas,blocks,orchid,profile,drive,rock]=await Promise.all(['src/city/atlas.js','src/city/blocks.js','src/city/orchid-stems.js','src/city/column-profile.js','src/city/drive.js','src/city/rock-footprints.js'].map(load))
const bits=v=>{const b=Buffer.alloc(8);b.writeDoubleLE(v);return b.readBigUInt64LE().toString(16).padStart(16,'0')};
const shape=profile.columnShape(7);assert.deepEqual(shape,ledger.shape)
const records=[blocks.obstacles[1163],...ledger.statics.map(r=>blocks.obstacles[r.serial])],fixtures=[];let total={point:0,inside:0,outside:0,boom:0,boomHit:0,contact:0,contactHit:0,stockFloor:0,propSkipped:0};
for(const b of records){
 assert(b.orchidStem&&b.kind==='sceneProp');const stem=b.orchidStem,id=b.serial,owner=blocks.chunkIndex(b.x,b.z),points=[],booms=[],contacts=[],floors=[];
 for(const y of [0,.001,b.h*.25,b.h*.5,b.h*.95,b.h-1e-6,b.h,b.h+1e-6])for(const margin of [0,.15,.37])for(let dir=0;dir<7;dir++){
  const [nx,nz]=shape.faces[dir],support=(stem.base+(stem.tip-stem.base)*Math.max(0,Math.min(1,y/b.h)))*shape.apothem+margin;
  for(const delta of [-1e-7,1e-7,-.15,.15]){
   const x=nx*(support+delta),z=nz*(support+delta),absY=b.y+y,v=orchid.inOrchid(b,x,absY,z,margin);
   points.push({x,y:absY,z,margin,expected:v});total.point++;if(v)total.inside++;else total.outside++;
  }
 }
 for(const y of [-.4,-.14,0,b.h*.2,b.h*.5,b.h-.08,b.h+.14,b.h+.4])for(let d=0;d<7;d++){
  const [nx,nz]=shape.faces[d];
  for(const [dy,pad]of [[0,.37],[.12,.37],[-.12,.37],[0,0]]){
   const x=nx*(stem.base+2),z=nz*(stem.base+2),v=orchid.orchidBoom(b,x,b.y+y,z,-nx,dy,-nz,8,pad);booms.push({x,y:b.y+y,z,dx:-nx,dy,dz:-nz,limit:8,pad,expected:v,expectedBits:bits(v)});total.boom++;if(v<8)total.boomHit++;
  }
 }
 for(const yaw of [-Math.PI,-2.5,-1.7,-.51,0,.7,1.3,2.4,Math.PI]){
  const s=Math.sin(yaw),c=Math.cos(yaw),length=2.38-.135,width=1.14-.135,radius=.135;
  for(const y of [-.1,0,b.h*.25,b.h*.8,b.h-.04,b.h-.034,b.h+.01])for(const [x,z]of [[0,0],[stem.base,0],[stem.base+2,0],[0,stem.base+2],[0,stem.base+3],[stem.base*.5,-stem.base*.2],[4,4]]){
   const out={},v=orchid.orchidContact(out,b,b.y+y,x,z,s,c,length,width,radius),expected=v?{nx:out.nx,nz:out.nz,depth:out.depth,nxBits:bits(out.nx),nzBits:bits(out.nz),depthBits:bits(out.depth)}:null;contacts.push({x,y:b.y+y,z,s,c,length,width,radius,expected});total.contact++;if(v)total.contactHit++;
  }
 }
 for(const altitude of [b.y+.1,b.y+stem.h*.6,b.top+.3]){
  const out=drive.floorAt(b.x,b.z,altitude);
  assert.notEqual(out.structure,b,'original load-bearing trunk never creates a floor');assert(!out.structure&&!out.ramp);assert.equal(out.y,atlas.elevation(b.x,b.z));floors.push({x:b.x,z:b.z,altitude,y:out.y,gx:out.gx,gz:out.gz,kind:'terrain'});total.stockFloor++;
 }
 // Original world inside query uses strict original root and excludes
 // propPlacement, so authored tree does not reorder street props.
 for(const y of [b.y+.2,b.y+b.h*.5,b.top-.1]){assert(blocks.insideSolid(b.x,y,b.z));assert(!blocks.insideSolid(b.x,y,b.z,0,true));total.propSkipped++}
 fixtures.push({owner,id,record:b,points,booms,contacts,floors})
}
const r=blocks.obstacles[270],derivedProfile=rock.rockProfile(r);assert.deepEqual(r,ledger.excludedOwner109.sourceRock);assert.deepEqual(derivedProfile,ledger.excludedOwner109.derivedProfile)
const bytes=Buffer.from(JSON.stringify({schema:1,sourceRevision:ledger.sourceRevision,sourceTree:ledger.sourceTree,sourceOnly:true,ledgerSHA:sha(fs.readFileSync(ledgerPath)),sourceShape:shape,records:fixtures,counts:total,excludedProfile:{owner:109,record:r,profile:derivedProfile}})+'\n');fs.writeFileSync(out,bytes);console.log('ORIGINAL_ORCHID_KERNEL_WITNESS_PASS',JSON.stringify({records:fixtures.length,total,bytes:bytes.length,sha:sha(bytes)}))
