"""Private actual original Saffron stock-ZXC practice oracle, adapted from the pinned original Canyon test.
No player state injection or alternate solver. Only route identity, bounded commands, and reporting change.
"""
from pathlib import Path
import hashlib,json,sys
repo,out=map(lambda p:Path(p).resolve(),sys.argv[1:])
raw=(repo/'native/ios/core/physics/ride/tests/generate-ride-oracle.mjs').read_bytes()
assert hashlib.sha256(raw).hexdigest()=='fc5d8bb80c0c51d1f04d86e314cd0e7fb629c3df83e5d59672546dd0f9c3839d'
s=raw.decode()
def edit(a,b):
 global s
 assert s.count(a)==1,(a,s.count(a));s=s.replace(a,b)
edit("const root=fileURLToPath(new URL('../../../../../../',import.meta.url))","const root="+json.dumps(str(repo)))
edit("const action=process.argv[2],output=process.argv[3]\nassert(['--check','--write'].includes(action)&&process.argv.length<5,'Use --check or --write [output.json]')","const output=process.argv[2]\nassert.equal(process.argv.length,3,'Output fresh oracle JSON')")
edit('const course=tougeCourse(1,0)','const course=tougeCourse(1,1)')
edit('[0,1,1,4,2400,6.4,false,false]','[1,1,1,4,2400,6.4,false,false]')
edit("  if(action==='--write')await writeFile(lockFile,lock)\n  else assert.equal(await readFile(lockFile,'utf8'),lock,'Original source pin changed')","  assert.equal(git('rev-parse',revision+':src'),sourceTree)")
edit("route:{index:0,layout:1,direction:1,courseVersion:4},vehicleIDs:[1,31],handling:['sport','pro','noobies']","route:{index:1,layout:1,direction:1,courseVersion:4},vehicleIDs:[31],handling:['sport']")
edit("assert(startPass(g,'practice',1,{index:0,preset:handling}))","assert(startPass(g,'practice',1,{index:1,preset:handling}));assert.equal(g.course.index,1);assert.equal(g.course.layout,1);assert.equal(g.course.halfWidth,6.4)")
edit("    if(kind==='reverse-stop')", """    if(kind==='cruise-route'){
      const speed=Math.max(9,p.v),rate=(course.curvature(p.s+5)*speed*speed-1.6*p.x-2.85*p.vx)/speed
      const angle=rate*(g.setup.wheelbase/speed+.067)+.115*(rate-p.dynamics.yawRate)-.16*p.slip
      const rack=g.setup.lock*.86*(1-.91*speed*speed/(135+speed*speed))
      const target=17
      return command(clamp(angle/rack,-1,1),clamp(.12+.4*(target-p.v),0,1),clamp(.3*(p.v-target-.2),0,.5))
    }
    if(kind==='reverse-stop')""")
edit("    if(kind==='rail-scrapes'){assert(!blocked&&scenarioHits>=2&&g.pass.ticks===960,'Missing grounded rail trace');assert.equal(g.pass.finished,false)}\n    else assert(blocked,kind+' did not reach actual unsupported source branch')", """    if(kind==='rail-scrapes'){assert(!blocked&&scenarioHits>=2&&g.pass.ticks===960,'Missing grounded rail trace');assert.equal(g.pass.finished,false)}
    else if(kind==='cruise-route'){assert(!blocked&&g.pass.ticks===3600&&g.player.s>400,'Missing real grounded distinct-route drive');assert.equal(g.pass.finished,false)}
    else assert(blocked,kind+' did not reach actual unsupported source branch')""")
edit("  for(const id of [1,31])for(const handling of ['sport','pro','noobies'])run(id,handling,'rail-scrapes',960)\n  for(const id of [1,31])run(id,'sport','reverse-stop',900)\n  run(31,'sport','takeoff-stop',800)","  run(31,'sport','cruise-route',3600)\n  run(31,'sport','rail-scrapes',960)\n  run(31,'sport','reverse-stop',900)\n  run(31,'sport','takeoff-stop',800)")
edit("  assert(Object.values(coverage).every(n=>n>0),JSON.stringify(coverage))","  assert.equal(coverage.sourceAwardChanged,0);assert(Object.entries(coverage).filter(([k])=>k!=='sourceAwardChanged').every(([k,n])=>n>0),JSON.stringify(coverage))")
edit('    scenarios.push({vehicleID,vehicleName:profiles[vehicleID].name,handling,kind,initial,steps})','    for(const row of steps){const p=row.expected.ground.motion;row.world=course.point(p.s,p.x,{})}\n    scenarios.push({vehicleID,vehicleName:profiles[vehicleID].name,handling,kind,initial,steps})')
edit("  const result={schemaVersion:1,sourceRevision,ruleset,coverage,scenarios}","  const result={schemaVersion:1,sourceRevision,sourceTree,ruleset,route:{id:'ridge1',index:1,layout:1,direction:1},coverage,scenarios}")
edit('  if(output)await writeFile(output,bytes)','  if(output)await writeFile(output,bytes,{flag:"wx"})')
out.write_text(s)
