"""Compile the actual selected physical owner on host, then A/B source route."""
from pathlib import Path
import hashlib,os,subprocess,sys
HERE=Path(__file__).resolve().parent
# Use the exact retained CPU Stage host inventory, including the original
# shared visual type declarations needed by the shelter ledger. No new
# mocked physics/collision implementation.
import json,tempfile
PAUSED=HERE.parents[1]/'appearance/integration/paused-garage'
NAMES=json.loads((PAUSED/'host-sources.json').read_text())+['NativeRelicHunt.swift', 'NativeRelicCatalog.generated.swift', 'NativeCityRelicProgress.swift', 'CityBuildingGlowOrder.swift', 'CityLandmarkDrawData.swift', 'NativeRelicDrawPlan.swift', 'CityHeliosProductBindingX44.swift', 'CityX44StreetPlacements.swift', 'CityStreetSharedPacket.swift', 'CityAsterionSourcePalette.swift', 'CityBiomeAir.swift', 'CityAsterionScenePacket.swift', 'CityAsterionParkedSort.swift', 'CityAsterionCorePacket.swift', 'CityAsterionDecoration.swift', 'CityFacadeDynamic.swift', 'CityShelterLedger.swift', 'CityFirstPresentationGate.swift', 'CityDriveLaunchReceipt.swift', 'CityAsterionPresentationProof.swift', 'NativePresentationRate.swift', 'NativeSoloSettings.swift', 'NativeSoloCameraCatalogue.generated.swift', 'NativeCityMap.swift', 'NativeCityMapSource.generated.swift', 'CityFullHeightStore.swift', 'CityFullGroundSampler.swift']
FLAGS=['HIGHWAY_ASSET_CONTRACT_HOST_ONLY','HIGHWAY_PALM_PACK_HOST_ONLY','HIGHWAY_CITY_TERRAIN_HOST_ONLY','HIGHWAY_CITY_VISUAL_REPLAY_HOST_ONLY','HIGHWAY_STOCK_TERRAIN_HOST_ONLY','HIGHWAY_CITY_STAGE_HOST_ONLY','HIGHWAY_CITY_CHASE_VIEW','HIGHWAY_CITY_CHASE_HOST_ONLY','HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK','HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE','HIGHWAY_CITY_STAGE_ADVANCED_X33_CANDIDATE','HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW','HIGHWAY_CITY_DAMAGE_CONTINUOUS_WITNESS','HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_RELICS']
owner,graph,exe,archive,root,registry,npc,route=map(Path,sys.argv[1:]);assert len(NAMES)==len(set(NAMES))
import overlay
files={p.name:p.read_bytes() for p in graph.iterdir()}
assert len(files)==316 and overlay.digest(files)==overlay.digest(overlay.transform({p.name:p.read_bytes() for p in graph.with_name('expanded-admission').iterdir()}))=='c577506f0825efd72daa8c9be49fa9a759853ad8a8c91593d1ac506e7c441fda'
paths=[graph/n for n in NAMES];assert all(p.is_file() for p in paths)
compiler=os.environ.get('SWIFTC','swiftc')
world=owner/'native/ios/city-lab/world'
extra=world.parent/'frame/helios-product-visual-admission-x41/CityHeliosProductVisualAdmission.swift'
cfg=world/'helios-product-tuning-x44/CityMechanicalConfigurationX44.swift'
assert hashlib.sha256(extra.read_bytes()).hexdigest()=='335c87b6cca9da8fbf7683bfcf85bb9f86666d855e79d284261635144efeff51'
assert hashlib.sha256(cfg.read_bytes()).hexdigest()=='9f2237217f19ee689afb3f3e5baf58f2b8b935ded4122370e99d78abe9598a7d'
source=(HERE.parents[1]/'appearance/tests/ZxcSelectionHostChecks.swift').read_bytes()
assert hashlib.sha256(source).hexdigest()=='b03ebc34c70043294cb47b4e255e03658f176a8ddf7131f23a3e6da4911b8f86'
s=(graph/'ZxcX34KitFrame.swift').read_text();i=s.index('    static func supports(');j=s.index('    init(accepted:',i)
with tempfile.TemporaryDirectory(prefix='hwy-seek-host-') as name:
 d=Path(name);fixture=d/'SelectionFixture.swift';fixture.write_text(source.decode().split('@main @MainActor enum ZxcSelectionHostChecks')[0]+'\n@MainActor enum ZxcX34KitFrame {\n'+s[i:j]+'}\n')
 subprocess.run([compiler,'-O','-whole-module-optimization','-swift-version','5','-parse-as-library',*(['-use-ld=lld'] if sys.platform.startswith('linux') else []),'-module-cache-path',str(d/'modules'),*[x for f in FLAGS for x in ('-D',f)],*map(str,paths),str(extra),str(cfg),str(fixture),str(HERE/'TransportChecks.swift'),'-o',str(exe)],check=True)
subprocess.run([str(exe),*map(str,[archive,root,registry,npc,route])],check=True)
