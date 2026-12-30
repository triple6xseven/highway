"""Actual expanded Stage route, source comparisons and new one-shot scene packets."""
import importlib.util,sys
from pathlib import Path
HERE=Path(__file__).resolve().parent
OLD=HERE.parent/'city-asterion-population'
spec=importlib.util.spec_from_file_location('overlay',OLD/'overlay.py');overlay=importlib.util.module_from_spec(spec);spec.loader.exec_module(overlay)
sys.modules['overlay']=overlay
owner,g,corridor,registry,frame,pop,traffic,facades,damage,witness,drive=map(lambda p:Path(p).resolve(),sys.argv[1:])
p=OLD/'verify-host.py';s=p.read_text()
s=overlay.edit(s,"EXPECTED='7aec9598cf3a530ff112b6f8407547ef5bd7fb754ac98b539e5831dcc43fc309'","EXPECTED='122e76d6f1c6fe5a4cfc46a876f901eac2c401f727ad494de7acca24023c3bb5'")
s=overlay.edit(s,"  harness=d/'HostChecks.swift';harness.write_text(comp+(HERE/'PopulationAudit.swift.txt').read_text()+(HERE/'FrameAudit.swift.txt').read_text()+prefix+tail+'    }\\n}\\n')",'''  audit=(HERE/'FrameAudit.swift.txt').read_text()
  audit=overlay.edit(audit,'    let pop:PopulationAudit','    let pop:PopulationAudit\\n    let scene=SceneAudit()')
  audit=overlay.edit(audit,'        try pop.frame(f);prior=f;count+=1','        try scene.frame(stage,f,expected:pop.source[count]);try pop.frame(f);prior=f;count+=1')
  audit=overlay.edit(audit,'        try pop.finish()','        try scene.finish();try pop.finish()')
  harness=d/'HostChecks.swift';harness.write_text(comp+(HERE/'PopulationAudit.swift.txt').read_text().replace('let tick:Int,dynamicRanges','let glowPoints:Int\\n        let tick:Int,dynamicRanges')+audit+SCENE_AUDIT+prefix+tail+'    }\\n}\\n')''')
s=overlay.edit(s,"'CityAsterionSourcePalette.swift']","'CityAsterionSourcePalette.swift','CityBiomeAir.swift','CityAsterionScenePacket.swift']")
sys.argv=[str(p),*map(str,[owner,g,corridor,registry,frame,pop,traffic,facades])]
audit=(HERE.parent/'city-asterion-shared-scene/SceneAudit.swift.txt').read_text()
audit=overlay.edit(audit,'func frame(_ stage:CityHeliosProductBindingX44,_ f:CityAsterionSourceFrame)throws','func frame(_ stage:CityHeliosProductBindingX44,_ f:CityAsterionSourceFrame,expected:PopulationWire.Row)throws')
audit=overlay.edit(audit,'    var extra=Set<Int>()','    let core=CoreAudit()\n    let decor=DecorAudit()\n    var extra=Set<Int>()')
audit=overlay.edit(audit,'            terrainBatches+=','            try core.inspect(p,expected:expected.ordered)\n            try decor.inspect(p,expected:expected)\n            terrainBatches+=')
audit=overlay.edit(audit,'        print("ASHLEY_ASTERION_SHARED_SCENE_HOST_PASS','        try core.finish()\n        try decor.finish()\n        print("ASHLEY_ASTERION_SHARED_SCENE_HOST_PASS')
# The source fixture uses actual appearance owner and separate mock GPU asset
# representation on Linux only. Apple test uses real original mesh assets.
s=overlay.edit(s,'        let pop=CityAsterionPopulationAssets(facades:pack,skyline:skyline,palms:palms)','''        let reg=try CityTrafficRegistry(data:productAssets.registry)
        let parked=try CityParkedTrafficArchive(data:Data(contentsOf:fixtures.appendingPathComponent("frame/stage-populated-metal-x34/ParkedTraffic.native.bin")),registry:reg)
        try parkedSortCheck(reg,parked)
        let store=ZxcAccessoryKitStore("ffb7e2f0ce846666646cec5eecec50fa1e44b368950b50899912c059e202be81")
        let stock=try NativeBodyAppearanceDescriptor(vehicleID:31,equipped:.stock)
        let kit=try NativeBodyAppearanceDescriptor(vehicleID:31,equipped:NativeBodyKitCode.stock.signatureKit())
        let factory=try NativeVehicleFinish.stock(vehicleID:31)
        let appearance=try ZxcAppearanceSelectionOwner(store:store,initial:stock,projectedPixels:512,finish:factory)
        let landmarks=try CityLandmarkDrawData(CityHeliosRailRelicAssets.load(from:fixtures.appendingPathComponent("frame/helios-product-skyrail-relic-x42/AssetPack.v1.json")))
        let glow=try CityBuildingGlowPack.load(root:fixtures.appendingPathComponent("frame/helios-product-glow-x42"))
        let decor=CityAsterionDecorationAssets(landmarks:landmarks,glow:glow,hunt:NativeRelicHunt())
        let pop=CityAsterionPopulationAssets(facades:pack,skyline:skyline,palms:palms,parked:parked,appearance:appearance,decoration:decor)''')
oldline="  tail=overlay.edit(tail,'        var owners=[133]','        try audit.frame(west,wr)\\n        var owners=[133]')"
before='            if i==170{wt.end(31,terminal:.ended,point:point)}'
after=before+"""
            if [599,1199,1799].contains(i){
                let desc=i==1799 ? stock:kit,finish=i==1799 ? factory:try factory.custom(i==599 ? 0xA14AFF:0x12BEEF)
                let t=try appearance.request(desc,store:store,finish:finish)
                let prepared=try need(appearance.prepare(t,projectedPixels:512),"prepare actual look")
                _=try need(appearance.commit(prepared),"commit actual look")
            }"""
s=overlay.edit(s,oldline,'  tail=overlay.edit(tail,'+repr(before)+','+repr(after)+')\n'+oldline)
# Add CPU-only source plan to actual host inventory.
s=overlay.edit(s,"'CityAsterionScenePacket.swift']", "'CityAsterionScenePacket.swift','CityAsterionParkedSort.swift','CityAsterionCorePacket.swift','CityAsterionDecoration.swift','CityFacadeDynamic.swift','CityShelterLedger.swift']")
s=overlay.edit(s,"  harness=d/'HostChecks.swift';", "  tail=tail+"+repr((HERE.parent/'city-asterion-orbital/OrbitalAudit.swift.txt').read_text())+"\n  harness=d/'HostChecks.swift';")
s=overlay.edit(s,"'a.count==11'","'a.count==14'")
s=overlay.edit(s,"  prefix=overlay.edit(prefix,'a.count==5','a.count==14')","  prefix=overlay.edit(prefix,'a.count==5','a.count==14')\n  prefix=prefix.replace('        let root=URL(fileURLWithPath:a[1],isDirectory:true)', '        try damageCheck(archiveURL:URL(fileURLWithPath:a[11]),witnessURL:URL(fileURLWithPath:a[12]))\\n        let root=URL(fileURLWithPath:a[1],isDirectory:true)',1)")
s=overlay.edit(s,"run(d/'host',assets,package,corridor,old,witness,population,traffic,oldfacades,facades,owner)","run(d/'host',assets,package,corridor,old,witness,population,traffic,oldfacades,facades,owner,DAMAGE,DAMAGE_WITNESS,DRIVE_WITNESS)")
overlay.pinned(drive,'f9d4f34456ac64d217b0c69d86a97f9e7db36c81a9f93db3959aa2905673b69a')
s=overlay.edit(s,"  harness=d/'HostChecks.swift';", "  tail=tail+"+repr((HERE.parent/'city-asterion-damage-drive/DriveTail.swift.txt').read_text())+"\n  harness=d/'HostChecks.swift';")
original='if let a=k.audio,let b=h.audio{try streetHit(a,b,label+" audio")}else{try require(k.audio==nil&&h.audio==nil,label+" sticky local audio")}'
replacement='if let sh=k.shelterAudio,let b=h.audio{try require(k.audio==nil&&sh.id==b.id&&sh.seq==b.seq&&sh.sound==b.sound&&sh.at==b.at,label+" real shelter audio identity");try numbers([sh.vx,sh.vz],[b.vx,b.vz],label+" shelter audio",stage:\\.wall)}else{'+original+'}'
s=overlay.edit(s,"  harness=d/'HostChecks.swift';", "  comp=overlay.edit(comp,"+repr(original)+","+repr(replacement)+")\n  harness=d/'HostChecks.swift';")
s=overlay.edit(s,"  harness=d/'HostChecks.swift';", "  tail=tail+"+repr((HERE/'DrawableTail.swift.txt').read_text())+"\n  harness=d/'HostChecks.swift';")
s=overlay.edit(s,"'CityShelterLedger.swift']", "'CityShelterLedger.swift','CityFirstPresentationGate.swift','CityDriveLaunchReceipt.swift','CityAsterionPresentationProof.swift']")
s=overlay.edit(s,"*paused.defs(paused.FLAGS)", "*paused.defs(paused.FLAGS+['HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW'])")
ns={'DAMAGE':damage,'DAMAGE_WITNESS':witness,'DRIVE_WITNESS':drive,'__file__':str(p),'__name__':'scene_host','SCENE_AUDIT':audit+(HERE.parent/'city-asterion-complete-core/CoreAudit.swift.txt').read_text()+(HERE.parent/'city-asterion-decoration/DecorAudit.swift.txt').read_text()+(HERE.parent/'city-asterion-damage/DamageAudit.swift.txt').read_text()+(HERE.parent/'city-asterion-damage-drive/DriveAudit.swift.txt').read_text()}
exec(compile(s,str(p),'exec'),ns);ns['main']()
