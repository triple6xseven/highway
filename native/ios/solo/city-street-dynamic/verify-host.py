"""Actual original dynamic street draw and current Stage history."""
import importlib.util,json,os,sys,subprocess,tempfile
from pathlib import Path
import overlay
HERE=Path(__file__).resolve().parent
EXPECTED='3226ad59bdb447aeb55f313e7eba0856d71ac3166c6e9f8e4003ddb768c77335'
def load(n,p):
 s=importlib.util.spec_from_file_location(n,p);m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
def run(*a,**kw):subprocess.run(list(map(str,a)),check=True,**kw)
def main():
 owner,g,corridor,registry,witness=map(lambda p:Path(p).resolve(),sys.argv[1:])
 overlay.need(overlay.digest({p.name:p.read_bytes() for p in g.iterdir()})==EXPECTED,'exact 294 graph')
 paused=load('paused',HERE.parents[1]/'appearance/integration/paused-garage/verify.py')
 world=owner/'native/ios/city-lab/world';lane=world/'helios-product-expansion-x44'
 comp=overlay.pinned(world/'vehicle-session/tests/CityVehicleSessionChecks.swift','f1afbbf10006d9f12a23004437c090a422e3268d566192f9702a5fd52912dc84').decode().split('@main struct CityVehicleSessionChecks')[0]
 tail=overlay.pinned(lane/'CorridorMain.swift.txt','860e4ae4294fe1233699c13aa8e862c77a2eb93486c8acab04f9e315d460a3ed').decode().split('        print("X44_PHYSICAL_PASS')[0]
 overlay.pinned(corridor,'f32167e4431675c33c746e4f92ceae1bf454594499c738b28d844da19145aa6b')
 old=world/'helios-tile132-qualification-x42/terrain-helios-14.json';overlay.pinned(old,'a29098fcd95edcd384287ac67f7e42e2a57a3c5f5d8b97f5ba40a3b0b1ad3528')
 with tempfile.TemporaryDirectory(prefix='asterion-integrated-') as name:
  d=Path(name);assets=paused.prepare_assets(owner,d)
  package=d/'CityHeliosPhysicalAssetsX44';package.mkdir()
  for p,n,h in [(lane/'terrain-asterion-36.json','terrain-asterion-36.json','d4cda080d15b0de3d7356ff642bd624a6c1ad571cfdbe9e4233e80946275e055'),(registry,'traffic-registry.json','913a47c3522023e703550920648cb84fd4dfaab7cd555b39fb7f66d0501944f5'),(world/'traffic-only-terrain-x36/traffic-only-elevation.bin','traffic-only-elevation.bin','b816980b3d43822ad0bc77ea602dee51ec4dfba28c20e7c28e08018c70eaf3b9')]:
   (package/n).write_bytes(overlay.pinned(p,h))
  print('ASHLEY_ASTERION_PACKAGE_PASS leaves=3 bytes='+str(sum(p.stat().st_size for p in package.iterdir()))+' sourceExact=true',flush=True)
  street=world.parent/'frame/helios-product-street-x44'
  overlay.need(overlay.sha(witness.read_bytes())=='78325518c860cf8fc6f15a32198ea81d147261d74f3a2f6a62560120f5c9a3d3','original dynamic witness')
  overlay.need(overlay.sha((street/'StreetPlacements.native.bin').read_bytes())=='e099dac426bc7603a6d7c693281d238563be43ccf229d3385e86697e4a7d1960','original street pack')
  prefix=(HERE.parent/'city-asterion-product/HostMain.swift.txt').read_text()
  prefix=overlay.edit(prefix,'a.count==5','a.count==7')
  prefix=overlay.edit(prefix,'        let point=NativeInputPoint', '        let damageAudit=try DamageAudit(assets:root,street:URL(fileURLWithPath:a[5]),witness:URL(fileURLWithPath:a[6]))\n        let point=NativeInputPoint')
  tail=overlay.edit(tail,'        var owners=[133]', '        try damageAudit.frame(west.readout.snapshot)\n        var owners=[133]')
  tail=overlay.edit(tail,'            let r=step.readout,p=r.snapshot.pose.body,id=try CityTileGrid.owner(p.x,p.z)', '            let r=step.readout,p=r.snapshot.pose.body,id=try CityTileGrid.owner(p.x,p.z)\n            try damageAudit.frame(r.snapshot)')
  tail=overlay.edit(tail,'        print("X44_PRODUCT_CORRIDOR_PASS','        try damageAudit.finish()\n        print("X44_PRODUCT_CORRIDOR_PASS')
  harness=d/'HostChecks.swift';harness.write_text(comp+(HERE/'StreetAudit.swift.txt').read_text()+prefix+tail+'    }\n}\n')
  names=json.loads((paused.HERE/'host-sources.json').read_text())+['NativeRelicHunt.swift','NativeRelicCatalog.generated.swift','NativeCityRelicProgress.swift','CityBuildingGlowOrder.swift','CityLandmarkDrawData.swift','NativeRelicDrawPlan.swift','CityHeliosProductBindingX44.swift','CityX44StreetPlacements.swift']
  overlay.need(len(names)==len(set(names)) and all((g/n).is_file() for n in names),'host source inventory')
  extra=world.parent/'frame/helios-product-visual-admission-x41/CityHeliosProductVisualAdmission.swift'
  cfg=world/'helios-product-tuning-x44/CityMechanicalConfigurationX44.swift'
  paused.pinned(extra,'335c87b6cca9da8fbf7683bfcf85bb9f86666d855e79d284261635144efeff51')
  paused.pinned(cfg,'9f2237217f19ee689afb3f3e5baf58f2b8b935ded4122370e99d78abe9598a7d')
  source=paused.pinned(paused.REPO/'native/ios/appearance/tests/ZxcSelectionHostChecks.swift','b03ebc34c70043294cb47b4e255e03658f176a8ddf7131f23a3e6da4911b8f86').decode()
  s=(g/'ZxcX34KitFrame.swift').read_text();i=s.index('    static func supports(');j=s.index('    init(accepted:',i)
  fixture=d/'SelectionFixture.swift';fixture.write_text(source.split('@main @MainActor enum ZxcSelectionHostChecks')[0]+'\n@MainActor enum ZxcX34KitFrame {\n'+s[i:j]+'}\n')
  run(os.environ.get('SWIFTC','swiftc'),'-Onone','-whole-module-optimization','-parse-as-library','-swift-version','5',*(['-use-ld=lld'] if sys.platform.startswith('linux') else []),'-module-cache-path',d/'modules',*paused.defs(paused.FLAGS+['HIGHWAY_STREET_DAMAGE_HOST_ONLY']),*[g/n for n in names],extra,cfg,fixture,harness,'-o',d/'host')
  run(d/'host',assets,package,corridor,old,street,witness)
if __name__=='__main__':main()
