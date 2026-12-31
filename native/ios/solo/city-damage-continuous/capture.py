"""Generate one uninterrupted ORIGINAL City drive. No runtime autopilot.
The native test only replays the resulting discrete arrows and pedal inputs.
"""
import hashlib,sys,subprocess,tempfile,re
from pathlib import Path
owner,out=map(lambda p:Path(p).resolve(),sys.argv[1:])
p=owner/'native/ios/city-lab/world/vehicle-session/tests/generate-session-oracle.mjs'
b=p.read_bytes()
assert hashlib.sha256(b).hexdigest()=='86b52a077920e09f32b268b84c065d110b9c167819d1142815096c67fe79b2ef'
s=b.decode().split(' const starts=')[0]
s=re.sub(r"from '(\.\./[^']+)'",lambda m:"from '"+(p.parent/m[1]).resolve().as_uri()+"'",s)
s=s.replace("const root=fileURLToPath(new URL('../../../../../../',import.meta.url))","const root="+repr(str(owner)+'/'))
s+=r"""
 const sealed=new Set([126,127,128,129,130,131,132,133,134,135,136,144,145,146,147,148,149,150,151,154,162,163,164,165,167,168,169,170,171,180,182,183,185,186,187,188,189,190])
 const g=city(),initial=snapshot(g,0),rows=[],owners=new Set([blocks.chunkIndex(g.player.x,g.player.z)])
 const angle=x=>Math.atan2(Math.sin(x),Math.cos(x))
 let phase=0
 for(let i=1;i<=20000;i++){
   const p=g.player
   if(phase===0&&p.x<-425)phase=1
   if(phase===1&&p.z<-24)phase=2
   if(phase===2&&p.x<-520)break
   // These values were found by testing the unmodified original source.
   // Fixed 7 m/s test cruise, discrete steering, zero/0.4 pedal commands.
   let tx=p.x-15,tz=110
   if(phase===1){tx=-445;tz=p.z-15}
   if(phase===2){tx=p.x-15;tz=-66}
   const heading=Math.atan2(tx-p.x,-(tz-p.z))
   const error=angle(heading-p.azimuth)-.22*p.dynamics.yawRate
   const raw={throttle:p.v<7?.4:0,brake:p.v>8?.4:0,steer:Math.abs(error)>.035?Math.sign(error):0,handbrake:0,nitro:false}
   g.step(dt,raw)
   assert([-9,9].every(dx=>[-9,9].every(dz=>sealed.has(blocks.chunkIndex(p.x+dx,p.z+dz)))))
   assert(!p.airborne&&!p.ridge&&g.hits===0&&g.streets.total===0&&g.trafficFlow.destroyed===0)
   owners.add(blocks.chunkIndex(p.x,p.z))
   rows.push({command:raw,expected:snapshot(g,i)})
 }
 assert.equal(rows.length,11262)
 assert.deepEqual([...owners],[189,188,170,169,168,167,149,148])
 assert.equal(g.warps,initial.recoveryWarp)
 assert(g.player.x<-520&&g.player.z<-60)
 await writeFile(output,JSON.stringify({sourceRevision:pin,sourceTree:tree,traces:[{name:'orbitalContinuous',start:'orbital',initial,rows,blocked:null}],probes:[],contactKinds:[]})+'\n',{flag:'wx'})
 console.log('ASHLEY_CITY_CONTINUOUS_ORIGINAL_PASS ticks='+rows.length+' owners='+owners.size+' newOwners=2 trafficHits=0 streetHits=0 wallHits=0 noTravelAfterStart=true')
 }finally{await rm(work,{recursive:true,force:true})}
"""
with tempfile.TemporaryDirectory(prefix='city-continuous-source-') as d:
 q=Path(d)/'capture.mjs';q.write_text(s)
 subprocess.run(['node',q,out,'--recover'],check=True)
print('ASHLEY_CITY_CONTINUOUS_ORIGINAL_SHA',hashlib.sha256(out.read_bytes()).hexdigest())
