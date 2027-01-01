#!/usr/bin/env python3
"""Read-only Build51 host graph + explicit scoped overlay. Never a release build."""
import hashlib,json,os,subprocess,sys
from pathlib import Path
src,overlay,repo,owner=map(Path,sys.argv[1:])
here=Path(__file__).resolve().parent
def pinned(p,sha):
 d=p.read_bytes()
 assert hashlib.sha256(d).hexdigest()==sha,p
 return d
p=repo/'native/ios/appearance/integration/paused-garage/host-sources.json'
names=json.loads(pinned(p,'ec0b82576f6c0d6cffcd325c3b36002cefb417ef66750729edf2c8587a6f13f3'))
names += [n+'.swift' for n in ('NativeRelicHunt NativeRelicCatalog.generated NativeCityRelicProgress CityBuildingGlowOrder CityLandmarkDrawData NativeRelicDrawPlan CityHeliosProductBindingX44 CityX44StreetPlacements CityStreetSharedPacket CityAsterionSourcePalette CityBiomeAir CityAsterionScenePacket CityAsterionParkedSort CityAsterionCorePacket CityAsterionDecoration CityFacadeDynamic CityShelterLedger CityFirstPresentationGate CityDriveLaunchReceipt CityAsterionPresentationProof NativePresentationRate NativeSoloSettings NativeSoloCameraCatalogue.generated NativeCityMap NativeCityMapSource.generated CityFullHeightStore CityRouteStopEvidence').split()]
names=list(dict.fromkeys(names))
assert all((src/n).is_file() for n in names)
flags=['HIGHWAY_ASSET_CONTRACT_HOST_ONLY','HIGHWAY_PALM_PACK_HOST_ONLY','HIGHWAY_CITY_TERRAIN_HOST_ONLY','HIGHWAY_CITY_VISUAL_REPLAY_HOST_ONLY','HIGHWAY_STOCK_TERRAIN_HOST_ONLY','HIGHWAY_CITY_STAGE_HOST_ONLY','HIGHWAY_CITY_CHASE_VIEW','HIGHWAY_CITY_CHASE_HOST_ONLY','HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK','HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE','HIGHWAY_CITY_STAGE_ADVANCED_X33_CANDIDATE','HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW','HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_RELICS','HIGHWAY_CITY_STAGE_SW205_HOST']
world=owner/'native/ios/city-lab/world'
extra=world.parent/'frame/helios-product-visual-admission-x41/CityHeliosProductVisualAdmission.swift'
cfg=world/'helios-product-tuning-x44/CityMechanicalConfigurationX44.swift'
pinned(extra,'335c87b6cca9da8fbf7683bfcf85bb9f86666d855e79d284261635144efeff51')
pinned(cfg,'9f2237217f19ee689afb3f3e5baf58f2b8b935ded4122370e99d78abe9598a7d')
source=pinned(repo/'native/ios/appearance/tests/ZxcSelectionHostChecks.swift','b03ebc34c70043294cb47b4e255e03658f176a8ddf7131f23a3e6da4911b8f86').decode()
text=(src/'ZxcX34KitFrame.swift').read_text();i=text.index('    static func supports(');j=text.index('    init(accepted:',i)
fixture=overlay/'SelectionFixture.swift'
fixture.write_text(source.split('@main @MainActor enum ZxcSelectionHostChecks')[0]+'\n@MainActor enum ZxcX34KitFrame {\n'+text[i:j]+'}\n')
# Host graph has the alternate prepared-kit compile fixture, but THIS test
# never fabricates a vehicle appearance: nil optional look, CPU source scene.
paths=[overlay/n if (overlay/n).exists() else src/n for n in names]
flags=[x for f in flags for x in ('-D',f)]
compiler=os.environ.get('SWIFTC','swiftc')
args=[compiler,'-Xfrontend','-warn-long-expression-type-checking','-Xfrontend','1000','-Onone','-whole-module-optimization','-parse-as-library','-swift-version','5','-use-ld=lld','-module-cache-path',overlay/'modules',*flags,*paths,extra,cfg,fixture,here/'StageChecks.swift','-o',overlay/'stage']
print('ASHLEY_EXIT205_STAGE_HOST_SOURCE_COUNT',len(paths)+4,flush=True)
subprocess.run(list(map(str,args)),check=True)
