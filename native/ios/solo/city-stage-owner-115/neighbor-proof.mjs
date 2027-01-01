import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const [pin]=process.argv.slice(2)
const load=p=>import(pathToFileURL(join(resolve(pin),'src','city',p+'.js')).href)
const [b,d,r,w]=await Promise.all(['blocks','drive','rock-footprints','walls'].map(load))
const result=[]
for(const id of [114,116]){
 const t=b.chunks[id],rock=t.nearby.find(o=>o.kind==='rock'),profile=r.rockProfile(rock)
 assert(rock)
 const cornerX=rock.w*.49,cornerZ=rock.d*.49,worldX=rock.x+cornerX,worldZ=rock.z+cornerZ
 const crown=r.rockTopContains(rock,cornerX,cornerZ)
 const floor=d.floorAt(worldX,worldZ,rock.top,{})
 const center=d.floorAt(rock.x,rock.z,rock.top,{})
 const out={}
 const contact=profile?r.rockContact(out,profile,rock,rock.y+.1,0,0,0,1,2.38-.135,1.14-.135,.135):false
 let outsideBox=0
 for(let j=0;j<16;j++)for(let i=0;i<16;i++){
  const x=t.x-60+(i+.5)*7.5,z=t.z-60+(j+.5)*7.5
  const contains=w.bodyWallCandidates(x,z).some(q=>q.serial===rock.serial)
  if(contains&&Math.abs(x-rock.x)>rock.w*.5+3.1)outsideBox++
 }
 result.push({tile:id,serial:rock.serial,profile:profile?{ratio:profile.ratio,base:profile.base,middle:profile.middle,end:profile.end,split:profile.split}:null,crownAtInsideAABBCorner:crown,cornerFloor:floor.y,cornerStructure:floor.structure?.serial??null,centerFloor:center.y,centerStructure:center.structure?.serial??null,sourceCenterWallContact:contact,sourceCenterContactDepth:out.depth??null,wallMaskOutsideGenericBox:outsideBox,otherStatic:t.nearby.filter(o=>o!==rock).map(o=>({id:o.serial,kind:o.kind,districtFixture:o.districtFixture??null}))})
}
assert(result[0].profile&&result[0].crownAtInsideAABBCorner===false&&result[0].centerStructure===272&&result[0].cornerStructure!==272)
assert(result[1].serial===273&&result[1].otherStatic.some(o=>o.districtFixture==='reef-lock'))
console.log(JSON.stringify(result))
