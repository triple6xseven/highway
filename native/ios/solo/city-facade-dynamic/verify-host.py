import importlib.util,json,os,subprocess,sys,tempfile
from pathlib import Path
HERE=Path(__file__).resolve().parent
def load(n,p):
 s=importlib.util.spec_from_file_location(n,p);m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
owner,g,witness,pop,facades=map(lambda p:Path(p).resolve(),sys.argv[1:])
overlay=load('population_overlay',HERE.parent/'city-asterion-population/overlay.py')
overlay.need(overlay.digest({p.name:p.read_bytes() for p in g.iterdir()})=='7aec9598cf3a530ff112b6f8407547ef5bd7fb754ac98b539e5831dcc43fc309','exact prior graph')
paused=load('paused',HERE.parents[1]/'appearance/integration/paused-garage/verify.py')
world=owner/'native/ios/city-lab/world'
with tempfile.TemporaryDirectory(prefix='hwy-facade-dynamic-host-') as name:
 d=Path(name);old=d/'old-facades'
 paused.run(sys.executable,owner/'native/ios/city-lab/frame/helios-facade-loader-x36/prepare.py','--prepare',old)
 names=json.loads((paused.HERE/'host-sources.json').read_text())+['NativeRelicHunt.swift','NativeRelicCatalog.generated.swift','NativeCityRelicProgress.swift','CityBuildingGlowOrder.swift','CityLandmarkDrawData.swift','NativeRelicDrawPlan.swift','CityHeliosProductBindingX44.swift','CityX44StreetPlacements.swift','CityStreetSharedPacket.swift','CityAsterionSourcePalette.swift']
 extra=world.parent/'frame/helios-product-visual-admission-x41/CityHeliosProductVisualAdmission.swift';cfg=world/'helios-product-tuning-x44/CityMechanicalConfigurationX44.swift'
 paused.pinned(extra,'335c87b6cca9da8fbf7683bfcf85bb9f86666d855e79d284261635144efeff51');paused.pinned(cfg,'9f2237217f19ee689afb3f3e5baf58f2b8b935ded4122370e99d78abe9598a7d')
 source=paused.pinned(paused.REPO/'native/ios/appearance/tests/ZxcSelectionHostChecks.swift','b03ebc34c70043294cb47b4e255e03658f176a8ddf7131f23a3e6da4911b8f86').decode()
 s=(g/'ZxcX34KitFrame.swift').read_text();i=s.index('    static func supports(');j=s.index('    init(accepted:',i)
 fixture=d/'SelectionFixture.swift';fixture.write_text(source.split('@main @MainActor enum ZxcSelectionHostChecks')[0]+'\n@MainActor enum ZxcX34KitFrame {\n'+s[i:j]+'}\n')
 paused.run(os.environ.get('SWIFTC','swiftc'),'-Onone','-whole-module-optimization','-parse-as-library','-swift-version','5',*(['-use-ld=lld'] if sys.platform.startswith('linux') else []),'-module-cache-path',d/'modules',*paused.defs(paused.FLAGS),*[g/n for n in names],extra,cfg,fixture,HERE/'CityFacadeDynamic.swift',HERE/'HostChecks.swift','-o',d/'host')
 paused.run(d/'host',old,facades,witness,world/'traffic-only-terrain-x36/traffic-only-elevation.bin',pop)
