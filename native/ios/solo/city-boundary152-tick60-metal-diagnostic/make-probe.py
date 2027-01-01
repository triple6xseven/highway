#!/usr/bin/env python3
"""Derive bounded actual Metal A1/A2/B1/B2 from exact failed driver."""
from pathlib import Path
import hashlib,sys,subprocess,tempfile
repo,out=map(Path,sys.argv[1:]);lane=repo/'native/ios/solo/city-boundary152-apple'
pins={'probe.py':'449cef7e676df4542da0e92ab7b0b667db60271ef8ed89c51874ee5b31ee2ef7','ActualDraw.swift.txt':'b4ae918a7a9b4a0e09a34116395dc4902dccca2ec549ee1d8c597ff86153d2a4','RenderSetup.swift.txt':'1580ce77e3c499d25a5a2c2db88caf90729dc0dee38263ed5ff5049d9070953d','InitialGate.swift.txt':'9f37a2bea33c28af0600a2afde2b3c4b7cb5aeab1fa56e1c13013892d163c516','AppleSupport.swift':'df7304680f8d8d305739185a59b16933dee10fa64d904825c05a94e881388e91'}
for n,h in pins.items():assert hashlib.sha256((lane/n).read_bytes()).hexdigest()==h,n
with tempfile.TemporaryDirectory() as name:
 old=Path(name)/'old.swift';subprocess.run([sys.executable,'-B',str(lane/'probe.py'),str(repo),str(old)],check=True);s=old.read_text()
def replace(a,b):
 global s
 assert s.count(a)==1,(a[:120],s.count(a));s=s.replace(a,b)
replace('for (physical,domain,archive,palm,scope) in [(old,CityExpandedWorldDomain.extended48,oldArchive,oldPalms,oldScope),(next,.source152,newArchive,newPalms,newScope)]{','for (arm,physical,domain,archive,palm,scope) in [("A1",old,CityExpandedWorldDomain.extended48,oldArchive,oldPalms,oldScope),("A2",old,.extended48,oldArchive,oldPalms,oldScope),("B1",next,.source152,newArchive,newPalms,newScope),("B2",next,.source152,newArchive,newPalms,newScope)]{')
replace('                    let cmd=try target.makeCommand()\n                    let count=try gpu.encode(p,authority:authority,run:trafficRun,command:cmd,color:target.color,depth:target.depth,current:current)','''                    // Freeze actual current source BEFORE any draw/compare can throw.
                    let pose=f.camera.pose.pose
                    for m in [pose.chassis,pose.sprung,pose.frontLeft,pose.frontRight,pose.rearLeft,pose.rearRight]{s.doubles(m.columns)}
                    s.doubles([pose.direction,pose.sceneBearing,pose.verticalBase,pose.frontSpin,pose.rearSpin,pose.braking])
                    s.vectors(p.clip);s.vectors(p.street.words);s.vectors(p.skyline.uniforms)
                    for row in p.terrain.batches{s.ints([row.bin,row.vertexOffset,row.indexOffset,row.indexCount,row.vertexCount]);s.words(row.origins.flatMap{[$0.x,$0.y]})}
                    func doubles(_ v:[SIMD4<Double>])->[Double]{v.flatMap{[$0.x,$0.y,$0.z,$0.w]}}
                    func floats(_ v:[SIMD4<Float>])->[UInt32]{v.flatMap{[$0.x.bitPattern,$0.y.bitPattern,$0.z.bitPattern,$0.w.bitPattern]}}
                    let rows:[[String:Any]]=p.facadeRows.map{r in ["mesh":r.mesh.id,"lane":String(describing:r.mesh.lane),"offsetX":r.offsetX,"offsetZ":r.offsetZ,"vertexOffset":r.mesh.vertexOffset,"indexOffset":r.mesh.indexOffset,"vertices":r.mesh.vertices,"indices":r.mesh.indices,"indexStride":r.mesh.indexStride,"start":r.start,"count":r.count,"runs":r.runs.map{[$0.lowerBound,$0.upperBound]},"omitted":r.omitted]}
                    let source:[String:Any]=["tick":index,"sourceDigest":CityArchiveDigest.hex(s.data),"cameraGLClip":doubles(f.camera.view.glClip),"cameraView":doubles(f.camera.view.view),"cameraProjection":doubles(f.camera.view.glProjection),"eye":p.input.eye,"materialFloatBits":floats(p.material.vectors),"clipFloatBits":floats(p.clip),"facadeRows":rows,"streetGlowIDs":street.glowIDs,"buildingGlowIDs":deco.glow.ids.map(Int.init),"streetGlowWords":floats(street.glowWords),"owner":f.palette.owner]
                    try comparison.before(s.data,source,index,arm:arm)
                    let cmd=try target.makeCommand()
                    let count=try gpu.encode(p,authority:authority,run:trafficRun,command:cmd,color:target.color,depth:target.depth,current:current)''')
replace('try comparison.observe(pixels,index,new:extended,counts:count,cmd:cmd)','try comparison.observe(pixels,index,arm:arm,counts:count,cmd:cmd)')
replace('''                if compare && index<=2057{
                    if extended{try test(previous[index]==digest,"shared source changed at \\(index)");oldMatches+=1}else{previous[index]=digest}
                }''','''                print("CITY152_TICK60_DIAGNOSTIC_SOURCE arm=\\(arm) tick=\\(index) digest=\\(digest)")''')
replace('for (i,row) in w.rows.enumerated(){','for (i,row) in w.rows.prefix(60).enumerated(){')
a=s.index('            if extended{\n                try test(stopped==0');b=s.index('\n            try session.retire()',a)
s=s[:a]+'''            try test(stopped==0 && session.readout.snapshot.ticks==60 && frameCount==2 && observed==59,"bounded diagnostic authentic route prefix changed")
            oldLast=last
            print("CITY152_TICK60_DIAGNOSTIC_ARM_COMPLETE arm=\\(arm) ticks=60 actualFrames=2 observations=59")'''+s[b:]
a=s.index('        try test(oldMatches==previous.count');b=s.index('\n    }',a)
s=s[:a]+'''        try test(comparison.rows.count==8 && comparison.sourceCount==8,"missing diagnostic captures")
        print("CITY152_TICK60_DIAGNOSTIC_CAPTURE_COMPLETE MetalDevice=\\(target.device.name) commands=8 initialGateExtra=1 actualOffscreen=true actualDrawable=false productActivation=false noQualification=true")'''+s[b:]
assert 'w.rows.prefix(60)' in s and 'comparison.comparisons==36' not in s and 'CITY152_ACTUAL_OFFSCREEN_PASS MetalDevice=' not in s
out.write_text(s)
