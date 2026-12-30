"""Extend the pinned actual 36-owner Stage test with source-only particles."""
import hashlib,importlib.util,sys
from pathlib import Path
HERE=Path(__file__).resolve().parent
OLD=HERE.parent/'city-asterion-population'
spec=importlib.util.spec_from_file_location('overlay',OLD/'overlay.py');overlay=importlib.util.module_from_spec(spec);spec.loader.exec_module(overlay)
sys.modules['overlay']=overlay
owner,g,corridor,registry,frame,pop,traffic,facades,air=map(lambda p:Path(p).resolve(),sys.argv[1:])
assert hashlib.sha256(air.read_bytes()).hexdigest()=='c1e448c71acc9e234c111920557a52fc77c682c5be6f1f42bd504eacfa418458'
p=OLD/'verify-host.py';s=p.read_text()
s=overlay.edit(s,"EXPECTED='7aec9598cf3a530ff112b6f8407547ef5bd7fb754ac98b539e5831dcc43fc309'","EXPECTED='51193e4691981b93d524a32b7c6f9da94048f13fcb4e8a2d4e76e31e475513ae'")
s=overlay.edit(s,"prefix=overlay.edit(prefix,'a.count==5','a.count==11')","prefix=overlay.edit(prefix,'a.count==5','a.count==12')")
s=overlay.edit(s,'traffic:URL(fileURLWithPath:a[7]))','traffic:URL(fileURLWithPath:a[7]),air:URL(fileURLWithPath:a[11]))')
s=overlay.edit(s,"  harness=d/'HostChecks.swift';harness.write_text(comp+(HERE/'PopulationAudit.swift.txt').read_text()+(HERE/'FrameAudit.swift.txt').read_text()+prefix+tail+'    }\\n}\\n')",'''  audit=(HERE/'FrameAudit.swift.txt').read_text()
  audit=overlay.edit(audit,'    let pop:PopulationAudit','    let pop:PopulationAudit\n    let biome:BiomeAudit')
  audit=overlay.edit(audit,'init(_ url:URL,population:URL,traffic:URL)throws {','init(_ url:URL,population:URL,traffic:URL,air:URL)throws {\n        biome=try BiomeAudit(air)')
  audit=overlay.edit(audit,'        try pop.frame(f);prior=f;count+=1','        try biome.frame(f);try pop.frame(f);prior=f;count+=1')
  audit=overlay.edit(audit,'        try pop.finish()','        try biome.finish();try pop.finish()')
  harness=d/'HostChecks.swift';harness.write_text(comp+(HERE/'PopulationAudit.swift.txt').read_text()+audit+AIR_AUDIT+prefix+tail+'    }\\n}\\n')'''.replace("PopulationAudit\n","PopulationAudit\\n").replace(" {\n        biome"," {\\n        biome"))
s=overlay.edit(s,"'CityAsterionSourcePalette.swift']","'CityAsterionSourcePalette.swift','CityBiomeAir.swift']")
s=overlay.edit(s,'traffic,oldfacades,facades,owner)','traffic,oldfacades,facades,owner,AIR_WITNESS)')
sys.argv=[str(p),*map(str,[owner,g,corridor,registry,frame,pop,traffic,facades])]
ns={'__file__':str(p),'__name__':'biome_host','AIR_AUDIT':(HERE/'BiomeAudit.swift.txt').read_text(),'AIR_WITNESS':air}
exec(compile(s,str(p),'exec'),ns);ns['main']()
