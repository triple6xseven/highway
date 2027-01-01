#!/usr/bin/env python3
"""Pinned prior original wall-oracle generator adapted ONLY for wave48 cohort."""
from pathlib import Path
import hashlib,sys
p,out=map(Path,sys.argv[1:]);raw=p.read_bytes();assert hashlib.sha256(raw).hexdigest()=='568812c6e475c569e602129ad9eb4716da074a047597bcc273364ecbe427c45a'
s=raw.decode()
def edit(a,b):
 global s
 assert s.count(a)==1,(a,s.count(a));s=s.replace(a,b)
edit("const root=fileURLToPath(new URL('../../../../../',import.meta.url))","const root=process.argv[2];assert(root&&process.argv.length===5&&process.version==='v24.24.0')")
edit("const output=process.argv[2];assert(output&&process.argv.length===3)","const fixturePath=process.argv[3],output=process.argv[4];assert(output&&fixturePath)")
edit("const dt=1/120,ids=[126,127,128,129,130,131,132,144,145,146,147,149,150,162,163,164,165,168,180,182,183,185,186],qualified=(x,z)=>x>=-1080&&x<1080&&z>=-1080&&z<1080&&ids.includes(blocks.chunkIndex(x,z))", "const dt=1/120,ids=[137,155,173,191,206,208,209],serials=[339,340,341,342,384,385,386,433,434,435,436,484,485,486,487,530,531,533,534,743,747,748],qualified=(x,z)=>x>=-1080&&x<1080&&z>=-1080&&z<1080&&ids.includes(blocks.chunkIndex(x,z))")
edit("hw=b.w*.5,hd=b.d*.5", "hw=b.w*.5+(b.kind==='tower'?.21:0),hd=b.d*.5+(b.kind==='tower'?.21:0)")
edit("const geometry=['marble','column','sceneProp'].includes(collider.kind)&&collider.area===3?faceGeometry(collider,before.body,after.body):null", "const geometry=serials.includes(collider.serial)&&['tower','house','keep','spire'].includes(collider.kind)?faceGeometry(collider,before.body,after.body):null")
edit("const fixture=JSON.parse(await readFile(fileURLToPath(new URL('./terrain-asterion-36.json',import.meta.url))))\n assert.equal(fixture.sourceRevision,pin)\n const records=fixture.staticRecords.filter(r=>r.area===3).map(r=>blocks.obstacles[r.serial]);assert.equal(records.length,75)", """const fixtureBytes=await readFile(fixturePath),crypto=await import('node:crypto');assert.equal(crypto.createHash('sha256').update(fixtureBytes).digest('hex'),'1fee7976ca794087dd37ac4913ae39984ca410973ba303aef78b29e769436949')
 const fixture=JSON.parse(fixtureBytes);assert.equal(fixture.sourceRevision,pin);assert.equal(fixture.sourceTree,tree)
 const records=fixture.staticRecords.filter(r=>serials.includes(r.serial)).map(r=>{const o=blocks.obstacles[r.serial];for(const k of Object.keys(r))assert.deepEqual(o[k],r[k]);assert.deepEqual(Object.keys(o).sort(),Object.keys(r).sort());return o});assert.equal(records.length,22)
 const scopeIDs=new Set(fixture.tiles.map(t=>t.id)),inScope=(x,z)=>scopeIDs.has(blocks.chunkIndex(x,z))
 let skippedFloor=0,skippedScope=0,skippedProjection=0""")
edit("if(!qualified(x,z))return null\n   const y=atlas.elevation(x,z),g=drive.floorAt(x,z,y);if(g.structure||g.ramp)return null", "if(!qualified(x,z)||![[x-1,z],[x+1,z],[x,z-1],[x,z+1]].every(([u,v])=>inScope(u,v))){skippedScope++;return null}\n   const y=atlas.elevation(x,z),g=drive.floorAt(x,z,y);if(g.structure||g.ramp){skippedFloor++;return null}")
edit("if(row.reason==='projection'&&!qualified(row.expected.body.x,row.expected.body.z))return null", "if(row.reason==='projection'&&!inScope(row.expected.body.x,row.expected.body.z)){skippedProjection++;return null}")
edit("hw=o.w*.5,hd=o.d*.5,ex=", "hw=o.w*.5+(o.kind==='tower'?.21:0),hd=o.d*.5+(o.kind==='tower'?.21:0),ex=")
edit("o.w*.5+1.14-.135+gap),z=o.z+nz*(o.d*.5+2.38-.135+gap)", "o.w*.5+(o.kind==='tower'?.21:0)+1.14-.135+gap),z=o.z+nz*(o.d*.5+(o.kind==='tower'?.21:0)+2.38-.135+gap)")
edit("JSON.stringify({sourceRevision:pin,sourceTree:tree,direct,traces:[],coverage})", "JSON.stringify({sourceRevision:pin,sourceTree:tree,direct,traces:[],coverage,skippedFloor,skippedScope,skippedProjection})")
edit("console.log('X44_ASTERION_WALL_SOURCE',JSON.stringify({direct:direct.length,coverage,ids:[...idsHit].sort()}))", "console.log('WAVE48_WALL_SOURCE',JSON.stringify({direct:direct.length,coverage,skippedFloor,skippedScope,skippedProjection,ids:[...idsHit].sort((a,b)=>a-b)}))")
out.write_text(s)
