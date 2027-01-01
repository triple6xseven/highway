#!/usr/bin/env python3
"""Type-check actual numeric/ownership adapter separately, no Metal mocks."""
from pathlib import Path
import hashlib,sys,json,subprocess,os
D=Path(__file__).parent
repo,owner,graph,dynamic,generated,out=map(Path,sys.argv[1:]);assert not out.exists();out.mkdir()
flags='HIGHWAY_ASSET_CONTRACT_HOST_ONLY HIGHWAY_PALM_PACK_HOST_ONLY HIGHWAY_CITY_TERRAIN_HOST_ONLY HIGHWAY_CITY_VISUAL_REPLAY_HOST_ONLY HIGHWAY_STOCK_TERRAIN_HOST_ONLY HIGHWAY_CITY_STAGE_HOST_ONLY HIGHWAY_CITY_CHASE_VIEW HIGHWAY_CITY_CHASE_HOST_ONLY HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE HIGHWAY_CITY_STAGE_ADVANCED_X33_CANDIDATE HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE HIGHWAY_CITY_EXPANDED_RELICS HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE HIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE HIGHWAY_CITY_EXPANDED_48_PRODUCT_CANDIDATE HIGHWAY_CITY_EXPANDED_91_SCOPE_QUALIFICATION HIGHWAY_CITY_EXPANDED_134_SCOPE_QUALIFICATION HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE HIGHWAY_CITY_LIGHT_PROP_SOURCE_QUALIFICATION HIGHWAY_CITY_DRY134_CAMERA_SOURCE_QUALIFICATION HIGHWAY_CITY_DRY134_SCENE_SOURCE_QUALIFICATION HIGHWAY_CITY_DRY134_DYNAMIC_SCENE_QUALIFICATION HIGHWAY_CITY_DRY134_APPLE_OFFSCREEN_QUALIFICATION'.split()
def sha(b):return hashlib.sha256(b).hexdigest()
files={p.name:sha(p.read_bytes()) for p in graph.iterdir()};assert len(files)==347 and sha((json.dumps(files,sort_keys=True,separators=(',',':'))+'\n').encode())=='41aaa0a0665921ea81f7adbf5514c41b09ff7acc9da83e20e23980347c3f839c'
base=repo/'native/ios/appearance/integration/paused-garage/host-sources.json';assert sha(base.read_bytes())=='ec0b82576f6c0d6cffcd325c3b36002cefb417ef66750729edf2c8587a6f13f3'
names=list(dict.fromkeys(json.loads(base.read_text())+[n+'.swift' for n in ('NativeRelicHunt NativeRelicCatalog.generated NativeCityRelicProgress CityBuildingGlowOrder CityLandmarkDrawData NativeRelicDrawPlan CityHeliosProductBindingX44 CityX44StreetPlacements CityStreetSharedPacket CityAsterionSourcePalette CityBiomeAir CityAsterionScenePacket CityAsterionParkedSort CityAsterionCorePacket CityAsterionDecoration CityFacadeDynamic CityShelterLedger CityFirstPresentationGate CityDriveLaunchReceipt CityAsterionPresentationProof NativePresentationRate NativeSoloSettings NativeSoloCameraCatalogue.generated NativeCityMap NativeCityMapSource.generated CityFullHeightStore CityFullGroundSampler CityRouteStopEvidence CityFullCollisionStore CityCollisionSourceProjection CitySourceCollisionResidency CityDry134PineSource CityDry134SceneSource CityDry134DynamicSource').split()]))
# Host typechecks only the new genuine Stage-to-source adaptation and numeric
# constructor; remove the macOS-only factory before checking. It does NOT
# substitute GPU types, create a drawable, run a new route or validate Metal.
for n in ('CityPracticeStage.swift','CityAsterionScenePacket.swift'):
 s=(generated/n).read_text();f='canImport(Metal) && HIGHWAY_CITY_STAGE_METAL_TEST && HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_DRY134_DYNAMIC_SCENE_QUALIFICATION && HIGHWAY_CITY_DRY134_APPLE_OFFSCREEN_QUALIFICATION';assert f in s;s=s.replace(f,'HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_DRY134_DYNAMIC_SCENE_QUALIFICATION && HIGHWAY_CITY_DRY134_APPLE_OFFSCREEN_QUALIFICATION')
 if n=='CityPracticeStage.swift':
  a=s.index('    static func qualifyDry134ForAppleOffscreen(');b=s.index('    func dry134OffscreenCoreResources(run request:',a);s=s[:a]+s[b:]
 (out/n).write_text(s)
paths=[out/n if (out/n).is_file() else dynamic/n if (dynamic/n).is_file() else graph/n for n in names];assert all(p.is_file() for p in paths)
world=owner/'native/ios/city-lab/world';extra=world.parent/'frame/helios-product-visual-admission-x41/CityHeliosProductVisualAdmission.swift';cfg=world/'helios-product-tuning-x44/CityMechanicalConfigurationX44.swift';assert sha(extra.read_bytes())=='335c87b6cca9da8fbf7683bfcf85bb9f86666d855e79d284261635144efeff51' and sha(cfg.read_bytes())=='9f2237217f19ee689afb3f3e5baf58f2b8b935ded4122370e99d78abe9598a7d'
fixtureSource=repo/'native/ios/appearance/tests/ZxcSelectionHostChecks.swift';assert sha(fixtureSource.read_bytes())=='b03ebc34c70043294cb47b4e255e03658f176a8ddf7131f23a3e6da4911b8f86'
src=(graph/'ZxcX34KitFrame.swift').read_text();i=src.index('    static func supports(');j=src.index('    init(accepted:',i);fixture=out/'SelectionFixture.swift';fixture.write_text(fixtureSource.read_text().split('@main @MainActor enum ZxcSelectionHostChecks')[0]+'\n@MainActor enum ZxcX34KitFrame {\n'+src[i:j]+'}\n')
rows=[*paths,extra,cfg,fixture];print('DRY134_ADAPTER_ACTUAL_HOST_TYPES_START swift='+str(len(rows)),flush=True)
compiler=os.environ.get('SWIFTC','swiftc');args=[compiler,'-typecheck','-parse-as-library','-swift-version','5','-whole-module-optimization','-module-cache-path',out/'modules',*[x for f in flags for x in ('-D',f)],*rows];subprocess.run(list(map(str,args)),check=True)
print('DRY134_ADAPTER_ACTUAL_HOST_TYPES_PASS noMetalMocks=true noGPUClaims=true noProduct=true',flush=True)
