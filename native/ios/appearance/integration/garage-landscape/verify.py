#!/usr/bin/env python3
"""Frozen real Stage camera + actual stock/22 accessory vertices. No GPU."""
import json,os,subprocess,sys,tempfile
from pathlib import Path
import importlib.util
HERE=Path(__file__).resolve().parent
REPO=HERE.parents[4]
def main():
 owner,graph,assets=map(lambda x:Path(x).resolve(),sys.argv[1:4])
 prev=HERE.parent/'paused-garage'
 spec=importlib.util.spec_from_file_location('paused',prev/'verify.py')
 m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
 names=json.loads((prev/'host-sources.json').read_text())
 extra=owner/'native/ios/city-lab/frame/helios-product-visual-admission-x41/CityHeliosProductVisualAdmission.swift'
 m.pinned(extra,'335c87b6cca9da8fbf7683bfcf85bb9f86666d855e79d284261635144efeff51')
 cfg=owner/'native/ios/city-lab/world/helios-product-tuning-x44/CityMechanicalConfigurationX44.swift'
 m.pinned(cfg,'9f2237217f19ee689afb3f3e5baf58f2b8b935ded4122370e99d78abe9598a7d')
 source=m.pinned(REPO/'native/ios/appearance/tests/ZxcSelectionHostChecks.swift','b03ebc34c70043294cb47b4e255e03658f176a8ddf7131f23a3e6da4911b8f86').decode()
 s=(graph/'ZxcX34KitFrame.swift').read_text();a=s.index('    static func supports(');b=s.index('    init(accepted:',a)
 with tempfile.TemporaryDirectory(prefix='hwy-garage-landscape-') as name:
  work=Path(name);fixture=work/'SelectionFixture.swift'
  fixture.write_text(source.split('@main @MainActor enum ZxcSelectionHostChecks')[0]+'\n@MainActor enum ZxcX34KitFrame {\n'+s[a:b]+'}\n')
  swift=os.environ.get('SWIFTC','swiftc')
  args=['-use-ld=lld'] if sys.platform.startswith('linux') else []
  extraSources=[] if 'CitySourceEcoResolution.swift' in names else [graph/'CitySourceEcoResolution.swift']
  m.run(swift,'-Onone','-whole-module-optimization','-parse-as-library','-swift-version','5',*args,'-module-cache-path',work/'modules',
        *m.defs(m.FLAGS),*[graph/n for n in names],extra,cfg,fixture,*extraSources,
        HERE/'NativeGarageLandscapePreview.swift',HERE/'tests/LandscapeStageChecks.swift','-o',work/'stage')
  m.run(work/'stage',assets)
if __name__=='__main__':main()
