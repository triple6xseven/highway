"""Actual expanded Stage route, source comparisons and new one-shot scene packets."""
import importlib.util,sys
from pathlib import Path
HERE=Path(__file__).resolve().parent
OLD=HERE.parent/'city-asterion-population'
spec=importlib.util.spec_from_file_location('overlay',OLD/'overlay.py');overlay=importlib.util.module_from_spec(spec);spec.loader.exec_module(overlay)
sys.modules['overlay']=overlay
owner,g,corridor,registry,frame,pop,traffic,facades=map(lambda p:Path(p).resolve(),sys.argv[1:])
p=OLD/'verify-host.py';s=p.read_text()
s=overlay.edit(s,"EXPECTED='7aec9598cf3a530ff112b6f8407547ef5bd7fb754ac98b539e5831dcc43fc309'","EXPECTED='4515e4507152e14d4ff11df32df43ebfa2dead2c6c5547ff3cbb2d9720bb8c33'")
s=overlay.edit(s,"  harness=d/'HostChecks.swift';harness.write_text(comp+(HERE/'PopulationAudit.swift.txt').read_text()+(HERE/'FrameAudit.swift.txt').read_text()+prefix+tail+'    }\\n}\\n')",'''  audit=(HERE/'FrameAudit.swift.txt').read_text()
  audit=overlay.edit(audit,'    let pop:PopulationAudit','    let pop:PopulationAudit\\n    let scene=SceneAudit()')
  audit=overlay.edit(audit,'        try pop.frame(f);prior=f;count+=1','        try scene.frame(stage,f);try pop.frame(f);prior=f;count+=1')
  audit=overlay.edit(audit,'        try pop.finish()','        try scene.finish();try pop.finish()')
  harness=d/'HostChecks.swift';harness.write_text(comp+(HERE/'PopulationAudit.swift.txt').read_text()+audit+SCENE_AUDIT+prefix+tail+'    }\\n}\\n')''')
s=overlay.edit(s,"'CityAsterionSourcePalette.swift']","'CityAsterionSourcePalette.swift','CityBiomeAir.swift','CityAsterionScenePacket.swift']")
sys.argv=[str(p),*map(str,[owner,g,corridor,registry,frame,pop,traffic,facades])]
ns={'__file__':str(p),'__name__':'scene_host','SCENE_AUDIT':(HERE/'SceneAudit.swift.txt').read_text()}
exec(compile(s,str(p),'exec'),ns);ns['main']()
