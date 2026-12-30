import importlib.util,json,os,sys,subprocess,tempfile,uuid,shutil
from pathlib import Path
import overlay
HERE=Path(__file__).resolve().parent
def load(n,p):
 s=importlib.util.spec_from_file_location(n,p);m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
def run(*a):subprocess.run(list(map(str,a)),check=True)
def main():
 owner,g=map(lambda p:Path(p).resolve(),sys.argv[1:])
 paused=load('paused',HERE.parents[1]/'appearance/integration/paused-garage/verify.py')
 with tempfile.TemporaryDirectory(prefix='hwy-live-relic-') as name:
  d=Path(name);assets=paused.prepare_assets(owner,d)
  names=json.loads((paused.HERE/'host-sources.json').read_text())
  names+=['NativeRelicHunt.swift','NativeRelicCatalog.generated.swift','NativeCityRelicProgress.swift','CityBuildingGlowOrder.swift','CityLandmarkDrawData.swift','NativeRelicDrawPlan.swift']
  overlay.need(len(names)==len(set(names)) and all((g/n).is_file() for n in names),'actual host source manifest')
  extra=owner/'native/ios/city-lab/frame/helios-product-visual-admission-x41/CityHeliosProductVisualAdmission.swift'
  paused.pinned(extra,'335c87b6cca9da8fbf7683bfcf85bb9f86666d855e79d284261635144efeff51')
  cfg=owner/'native/ios/city-lab/world/helios-product-tuning-x44/CityMechanicalConfigurationX44.swift'
  paused.pinned(cfg,'9f2237217f19ee689afb3f3e5baf58f2b8b935ded4122370e99d78abe9598a7d')
  source=paused.pinned(paused.REPO/'native/ios/appearance/tests/ZxcSelectionHostChecks.swift','b03ebc34c70043294cb47b4e255e03658f176a8ddf7131f23a3e6da4911b8f86').decode()
  marker='@main @MainActor enum ZxcSelectionHostChecks';overlay.need(source.count(marker)==1,'host fixture')
  s=(g/'ZxcX34KitFrame.swift').read_text();a=s.index('    static func supports(');b=s.index('    init(accepted:',a)
  fixture=d/'SelectionFixture.swift';fixture.write_text(source.split(marker)[0]+'\n@MainActor enum ZxcX34KitFrame {\n'+s[a:b]+'}\n')
  swift=os.environ.get('SWIFTC','swiftc')
  harness=d/'HostChecks.swift';shutil.copyfile(HERE/'HostChecks.swift',harness)
  run(swift,'-Onone','-whole-module-optimization','-parse-as-library','-swift-version','5',*(['-use-ld=lld'] if sys.platform.startswith('linux') else []),'-module-cache-path',d/'modules',*paused.defs(paused.FLAGS),*[g/n for n in names],extra,cfg,fixture,harness,'-o',d/'host')
  primary=d/('relic-qual-'+str(uuid.uuid4()));home=d/'home';home.mkdir()
  env=dict(os.environ,HOME=str(home),XDG_CONFIG_HOME=str(home/'config'))
  subprocess.run([str(d/'host'),str(assets),str(primary)],env=env,check=True)
  subprocess.run([str(d/'host'),'--verify-atomic',str(primary)],env=env,check=True)
if __name__=='__main__':main()
