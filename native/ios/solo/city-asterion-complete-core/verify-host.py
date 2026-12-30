"""Actual expanded Stage route, source comparisons and new one-shot scene packets."""
import importlib.util,sys
from pathlib import Path
HERE=Path(__file__).resolve().parent
OLD=HERE.parent/'city-asterion-population'
spec=importlib.util.spec_from_file_location('overlay',OLD/'overlay.py');overlay=importlib.util.module_from_spec(spec);spec.loader.exec_module(overlay)
sys.modules['overlay']=overlay
owner,g,corridor,registry,frame,pop,traffic,facades=map(lambda p:Path(p).resolve(),sys.argv[1:])
p=OLD/'verify-host.py';s=p.read_text()
s=overlay.edit(s,"EXPECTED='7aec9598cf3a530ff112b6f8407547ef5bd7fb754ac98b539e5831dcc43fc309'","EXPECTED='cbda81b9e53b24e44a9d7379378d04531d3e95128a721505e994b219f205ce13'")
s=overlay.edit(s,"  harness=d/'HostChecks.swift';harness.write_text(comp+(HERE/'PopulationAudit.swift.txt').read_text()+(HERE/'FrameAudit.swift.txt').read_text()+prefix+tail+'    }\\n}\\n')",'''  audit=(HERE/'FrameAudit.swift.txt').read_text()
  audit=overlay.edit(audit,'    let pop:PopulationAudit','    let pop:PopulationAudit\\n    let scene=SceneAudit()')
  audit=overlay.edit(audit,'        try pop.frame(f);prior=f;count+=1','        try scene.frame(stage,f,expected:pop.source[count].ordered);try pop.frame(f);prior=f;count+=1')
  audit=overlay.edit(audit,'        try pop.finish()','        try scene.finish();try pop.finish()')
  harness=d/'HostChecks.swift';harness.write_text(comp+(HERE/'PopulationAudit.swift.txt').read_text()+audit+SCENE_AUDIT+prefix+tail+'    }\\n}\\n')''')
s=overlay.edit(s,"'CityAsterionSourcePalette.swift']","'CityAsterionSourcePalette.swift','CityBiomeAir.swift','CityAsterionScenePacket.swift']")
sys.argv=[str(p),*map(str,[owner,g,corridor,registry,frame,pop,traffic,facades])]
audit=(HERE.parent/'city-asterion-shared-scene/SceneAudit.swift.txt').read_text()
audit=overlay.edit(audit,'func frame(_ stage:CityHeliosProductBindingX44,_ f:CityAsterionSourceFrame)throws','func frame(_ stage:CityHeliosProductBindingX44,_ f:CityAsterionSourceFrame,expected:[[String]])throws')
audit=overlay.edit(audit,'    var extra=Set<Int>()','    let core=CoreAudit()\n    var extra=Set<Int>()')
audit=overlay.edit(audit,'            terrainBatches+=','            try core.inspect(p,expected:expected)\n            terrainBatches+=')
audit=overlay.edit(audit,'        print("ASHLEY_ASTERION_SHARED_SCENE_HOST_PASS','        try core.finish()\n        print("ASHLEY_ASTERION_SHARED_SCENE_HOST_PASS')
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
        let pop=CityAsterionPopulationAssets(facades:pack,skyline:skyline,palms:palms,parked:parked,appearance:appearance)''')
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
s=overlay.edit(s,"'CityAsterionScenePacket.swift']", "'CityAsterionScenePacket.swift','CityAsterionParkedSort.swift','CityAsterionCorePacket.swift']")
ns={'__file__':str(p),'__name__':'scene_host','SCENE_AUDIT':audit+(HERE/'CoreAudit.swift.txt').read_text()}
exec(compile(s,str(p),'exec'),ns);ns['main']()
