"""Optimized actual Stage host replay, with old and new checks interleaved."""
import importlib.util,json,os,sys,tempfile
from pathlib import Path
import overlay
HERE=Path(__file__).resolve().parent
EXPECTED='b3fa55e73742d77009774d27cdc47741f55e033526995dad7ab2ecdcf0502500'
def load(n,p):
 s=importlib.util.spec_from_file_location(n,p);m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
def main():
 owner,g=map(lambda p:Path(p).resolve(),sys.argv[1:])
 overlay.need(overlay.digest({p.name:p.read_bytes() for p in g.iterdir()})==EXPECTED,'exact 286 graph')
 paused=load('paused',HERE.parents[1]/'appearance/integration/paused-garage/verify.py')
 with tempfile.TemporaryDirectory(prefix='hwy-frame-validation-') as name:
  d=Path(name);assets=paused.prepare_assets(owner,d)
  names=json.loads((paused.HERE/'host-sources.json').read_text())
  extra=owner/'native/ios/city-lab/frame/helios-product-visual-admission-x41/CityHeliosProductVisualAdmission.swift'
  cfg=owner/'native/ios/city-lab/world/helios-product-tuning-x44/CityMechanicalConfigurationX44.swift'
  paused.pinned(extra,'335c87b6cca9da8fbf7683bfcf85bb9f86666d855e79d284261635144efeff51')
  paused.pinned(cfg,'9f2237217f19ee689afb3f3e5baf58f2b8b935ded4122370e99d78abe9598a7d')
  source=paused.pinned(paused.REPO/'native/ios/appearance/tests/ZxcSelectionHostChecks.swift','b03ebc34c70043294cb47b4e255e03658f176a8ddf7131f23a3e6da4911b8f86').decode()
  s=(g/'ZxcX34KitFrame.swift').read_text();i=s.index('    static func supports(');j=s.index('    init(accepted:',i)
  fixture=d/'SelectionFixture.swift';fixture.write_text(source.split('@main @MainActor enum ZxcSelectionHostChecks')[0]+'\n@MainActor enum ZxcX34KitFrame {\n'+s[i:j]+'}\n')
  paused.run(os.environ.get('SWIFTC','swiftc'),'-O','-whole-module-optimization','-parse-as-library','-swift-version','5',*(['-use-ld=lld'] if sys.platform.startswith('linux') else []),'-module-cache-path',d/'modules',*paused.defs(paused.FLAGS),*[g/n for n in names],extra,cfg,fixture,HERE/'HostChecks.swift','-o',d/'host')
  paused.run(d/'host',assets)
if __name__=='__main__':main()
