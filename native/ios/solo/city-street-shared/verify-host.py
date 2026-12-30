import gzip,importlib.util,json,os,subprocess,sys,tempfile
from pathlib import Path
import overlay
HERE=Path(__file__).resolve().parent
def load(n,p):
 s=importlib.util.spec_from_file_location(n,p);m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
def source_views(owner,d):
 raw=gzip.decompress((owner/'native/ios/city-lab/frame/helios-product-visual-admission-x41/SourceDynamic.v1.json.gz').read_bytes())
 overlay.need(overlay.sha(raw)=='9ad1f429c852f72326f54656d15a36fbb688560a8e6c821718ef86f571ea83e7','original source drift')
 rows=json.loads(raw)['rows'];selected=[r for r in rows if r['tick'] in (0,60,120,180,240,300)]
 overlay.need(len(selected)==12,'original source count')
 p=d/'source.json';p.write_text(json.dumps(selected));return p
def main():
 owner,g=map(lambda p:Path(p).resolve(),sys.argv[1:])
 overlay.need(overlay.digest({p.name:p.read_bytes() for p in g.iterdir()})=='5c7be17f4bb6a065b19b71428b6425a760f6d2c3d299eb0e1fb909bc126d93ca','exact 295-source graph')
 paused=load('paused',HERE.parents[1]/'appearance/integration/paused-garage/verify.py')
 with tempfile.TemporaryDirectory(prefix='hwy-shared-street-') as name:
  d=Path(name);witness=source_views(owner,d);assets=paused.prepare_assets(owner,d)
  street=owner/'native/ios/city-lab/frame/helios-product-street-x44'
  names=json.loads((paused.HERE/'host-sources.json').read_text())+['NativeRelicHunt.swift','NativeRelicCatalog.generated.swift','NativeCityRelicProgress.swift','CityBuildingGlowOrder.swift','CityLandmarkDrawData.swift','NativeRelicDrawPlan.swift','CityHeliosProductBindingX44.swift','CityX44StreetPlacements.swift','CityStreetSharedPacket.swift']
  extra=owner/'native/ios/city-lab/frame/helios-product-visual-admission-x41/CityHeliosProductVisualAdmission.swift'
  cfg=owner/'native/ios/city-lab/world/helios-product-tuning-x44/CityMechanicalConfigurationX44.swift'
  paused.pinned(extra,'335c87b6cca9da8fbf7683bfcf85bb9f86666d855e79d284261635144efeff51')
  paused.pinned(cfg,'9f2237217f19ee689afb3f3e5baf58f2b8b935ded4122370e99d78abe9598a7d')
  source=paused.pinned(paused.REPO/'native/ios/appearance/tests/ZxcSelectionHostChecks.swift','b03ebc34c70043294cb47b4e255e03658f176a8ddf7131f23a3e6da4911b8f86').decode()
  s=(g/'ZxcX34KitFrame.swift').read_text();i=s.index('    static func supports(');j=s.index('    init(accepted:',i)
  fixture=d/'SelectionFixture.swift';fixture.write_text(source.split('@main @MainActor enum ZxcSelectionHostChecks')[0]+'\n@MainActor enum ZxcX34KitFrame {\n'+s[i:j]+'}\n')
  paused.run(os.environ.get('SWIFTC','swiftc'),'-Onone','-whole-module-optimization','-parse-as-library','-swift-version','5',*(['-use-ld=lld'] if sys.platform.startswith('linux') else []),'-module-cache-path',d/'modules',*paused.defs(paused.FLAGS),*[g/n for n in names],extra,cfg,fixture,HERE/'HostChecks.swift','-o',d/'host')
  paused.run(d/'host',assets,street,witness)
if __name__=='__main__':main()
