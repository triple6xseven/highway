"""Actual compiler qualification of the disposable X31 Stage seam.
Independent runtime/lifecycle checks are in the separate lifecycle owner.
No application, GPU, presentation, or substituted Apple compiler."""
import argparse, hashlib, platform, subprocess, sys
from pathlib import Path
from tempfile import TemporaryDirectory
HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[4]
CITY=HERE.parent.parent
WORLD=CITY/'world';FRAME=CITY/'frame';TERRAIN=FRAME/'terrain';RENDERER=CITY.parent/'renderer'
ASSETS=RENDERER/'assets/contract';PALM=ASSETS/'palm-pack'
BASE='5d41369275626990abbf399d1ba007d9dbe117d7'
def run(*a,**kw):return subprocess.run(list(map(str,a)),check=True,**kw)
def sources():
    files=[]
    for row in (WORLD/'platform-qualification/swift-sha256.txt').read_text().splitlines():
        sha,p=row.split('  ')
        if p.endswith('/vehicle-session/tests/CityVehicleSessionChecks.swift'):continue
        f=ROOT/p
        if hashlib.sha256(f.read_bytes()).hexdigest()!=sha:raise ValueError('sealed source changed: '+p)
        files.append(f)
    if len(files)!=32:raise ValueError('original owner source count')
    files.extend([RENDERER/'NativeRendererMath.swift',FRAME/'vehicle-pose/CityVehiclePose.swift',ASSETS/'NativeAssetCatalog.swift',
        FRAME/'CityFrameBinding.swift',TERRAIN/'CityTerrainPack.swift',PALM/'NativePalmPack.swift',PALM/'NativePalmInstance.swift',
        PALM/'metal/NativePalmDrawContract.swift',CITY/'visual-replay/CityVisualReplay.swift',TERRAIN/'metal/CityStockTerrainContract.swift',
        FRAME/'composite-metal/CityCompositeAdmission.swift',FRAME/'vehicle-draw/CityVehicleDrawContract.swift',
        FRAME/'chase-camera/CityChaseWorld.swift',FRAME/'chase-camera/CityChaseCamera.swift',FRAME/'composite-metal/CitySharedChaseView.swift',
        FRAME/'live-material-qualification/CityLiveClearMaterial.swift',TERRAIN/'visual-context-selection/CityTerrainVisualSelection.swift',
        TERRAIN/'visual-context-resource/CityTerrainVisualResource.swift',TERRAIN/'visual-context-draw/CityTerrainContextDrawPlan.swift',
        WORLD/'vehicle-traffic-visual-qualification/CityTrafficVisualAuthority.swift',WORLD/'vehicle-traffic-material-metal/CityTrafficMaterial.swift',
        WORLD/'vehicle-traffic-mesh-qualification/CityTrafficMeshArchive.swift',WORLD/'vehicle-traffic-composed-metal/CityTrafficFullContextAuthority.swift',
        WORLD/'vehicle-street-visual-qualification/CityStreetVisualQualification.swift',WORLD/'vehicle-street-mesh-qualification/CityStreetMeshPack.swift',
        WORLD/'street-advert-texture/CityStreetAdvertAtlas.swift',CITY/'package/composed-visual-v1/CityComposedVisualResources.swift'])
    for f in files:
        p=str(f.relative_to(ROOT))
        original=subprocess.check_output(['git','-C',str(ROOT),'show',BASE+':'+p])
        if f.is_symlink() or f.read_bytes()!=original:raise ValueError('reviewed X30 dependency differs: '+p)
    return files
HOST_FLAGS=['-D','HIGHWAY_ASSET_CONTRACT_HOST_ONLY','-D','HIGHWAY_PALM_PACK_HOST_ONLY','-D','HIGHWAY_CITY_TERRAIN_HOST_ONLY',
 '-D','HIGHWAY_CITY_VISUAL_REPLAY_HOST_ONLY','-D','HIGHWAY_STOCK_TERRAIN_HOST_ONLY','-D','HIGHWAY_CITY_CHASE_HOST_ONLY']
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('action',choices=['host','negative','apple-sdk']);a=p.parse_args()
    if a.action=='apple-sdk' and platform.system()!='Darwin':raise ValueError('actual Apple SDK required')
    if a.action!='apple-sdk' and platform.system()!='Linux':raise ValueError('actual Linux host required')
    src=sources()
    with TemporaryDirectory() as temp:
        w=Path(temp);overlay=w/'CityPracticeStage.swift'
        run(sys.executable,HERE/'make-stage-overlay.py',overlay)
        base=['swiftc','-swift-version','5','-parse-as-library','-typecheck','-module-cache-path',w/'cache','-D','HIGHWAY_CITY_CHASE_VIEW']
        own=[HERE/'CityStageComposedSourceBinding.swift',overlay]
        if a.action=='apple-sdk':
            sdk=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip()
            run('xcrun','--sdk','iphoneos',*base,'-target','arm64-apple-ios18.0','-sdk',sdk,*src,*own)
            print('X31 actual iPhoneOS SDK source-only Stage seam typecheck PASS');return
        if a.action=='host':
            run(*base,*HOST_FLAGS,'-D','HIGHWAY_CITY_STAGE_HOST_ONLY',*src,*own)
            run(*base,*HOST_FLAGS,*src,*own)
            print('X31 Linux Stage seam typecheck both host and no Stage-host-only flags PASS');return
        negatives=[
            ('permit',"""
@MainActor func forbiddenPermit(_ s:CityStageComposedStamp, lease:CityTileLease) {
    _=CityStageComposedReadPermit(stageID:s.stageID,bindingID:s.bindingID,physicalOwner:s.physicalOwner,lease:lease,current:{_ in true})
}""",'fileprivate',True),
            ('camera',"""
func forbiddenReceipt(_ s:CityStageComposedStamp,_ input:CityStageComposedInput) {
    _=CityStageComposedCameraReceipt(stamp:s,input:input,look:1)
}""",'fileprivate',True),
            ('host-mint',"""
@MainActor func forbiddenHostMint(_ stage:CityPracticeStage,_ b:CityStageComposedSourceBinding<Int>,_ run:CityStageRun,_ input:CityStageComposedInput) {
    _=stage.controlledComposedSourceForHost(binding:b,run:run,input:input,viewID:UUID(),materialID:UUID(),look:0)
}""",'no member',False),
        ]
        for label,code,why,host in negatives:
            fixture=w/(label+'.swift');fixture.write_text('import Foundation\n'+code)
            cmd=base+HOST_FLAGS+(['-D','HIGHWAY_CITY_STAGE_HOST_ONLY'] if host else [])+src+own+[fixture]
            result=subprocess.run(list(map(str,cmd)),text=True,capture_output=True)
            out=result.stdout+result.stderr
            if result.returncode==0 or why not in out or fixture.name not in out:raise ValueError('wrong compile negative '+label+out[:500])
            print('X31 actual compiler refuses '+label,flush=True)
if __name__=='__main__':
    try:main()
    except (ValueError,OSError,subprocess.CalledProcessError) as e:sys.exit(str(e))
