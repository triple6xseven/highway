#!/usr/bin/env python3
"""Real source Stage with previously qualified host appearance-store fixture."""
import importlib.util,json,os,sys,tempfile
from pathlib import Path
HERE=Path(__file__).resolve().parent
P=HERE.parent/'paused-garage'
spec=importlib.util.spec_from_file_location('paused_verify',P/'verify.py');v=importlib.util.module_from_spec(spec);spec.loader.exec_module(v)
def main():
 x,graph,assets=map(lambda x:Path(x).resolve(),sys.argv[1:])
 names=json.loads((P/'host-sources.json').read_text())
 if len(names)!=len(set(names)) or not all((graph/n).is_file() and Path(n).name==n for n in names):raise ValueError('host source list')
 extra=x/'native/ios/city-lab/frame/helios-product-visual-admission-x41/CityHeliosProductVisualAdmission.swift'
 v.pinned(extra,'335c87b6cca9da8fbf7683bfcf85bb9f86666d855e79d284261635144efeff51')
 cfg=x/'native/ios/city-lab/world/helios-product-tuning-x44/CityMechanicalConfigurationX44.swift'
 v.pinned(cfg,'9f2237217f19ee689afb3f3e5baf58f2b8b935ded4122370e99d78abe9598a7d')
 src=v.pinned(v.REPO/'native/ios/appearance/tests/ZxcSelectionHostChecks.swift','b03ebc34c70043294cb47b4e255e03658f176a8ddf7131f23a3e6da4911b8f86').decode()
 marker='@main @MainActor enum ZxcSelectionHostChecks'
 if src.count(marker)!=1:raise ValueError('fixture drift')
 s=(graph/'ZxcX34KitFrame.swift').read_text();a=s.index('    static func supports(');b=s.index('    init(accepted:',a)
 with tempfile.TemporaryDirectory(prefix='hwy-city-live-audio-stage-') as name:
  work=Path(name);fixture=work/'SelectionFixture.swift';fixture.write_text(src.split(marker)[0]+'\n@MainActor enum ZxcX34KitFrame {\n'+s[a:b]+'}\n')
  # Exact source list from the earlier genuine Stage tests; only new durable
  # startup selection and next test are added. No simulated solver.
  v.run(os.environ.get('SWIFTC','swiftc'),'-Onone','-whole-module-optimization','-parse-as-library','-swift-version','5',*(['-use-ld=lld'] if sys.platform.startswith('linux') else []),'-module-cache-path',work/'modules',*v.defs(v.FLAGS),*[graph/n for n in names],extra,cfg,fixture,*[graph/n for n in ('VehicleVoice.swift','VehicleVoice.generated.swift','VehicleRoadAudio.swift','VehicleAudioSession.swift','NativeDriveAudioTelemetry.swift')],HERE/'tests/AudioStageChecks.swift','-o',work/'host')
  v.run(work/'host',assets)
if __name__=='__main__':main()
