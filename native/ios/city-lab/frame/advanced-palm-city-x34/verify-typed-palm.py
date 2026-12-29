"""Extend exact existing X32 real-Stage host source test in a disposable copy."""
import argparse,hashlib,importlib.util,json,os,subprocess,sys,tempfile
from pathlib import Path
sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parent;FRAME=HERE.parent;LAB=FRAME.parent;ROOT=LAB.parents[2]
def run(*a,**kw):return subprocess.run(list(map(str,a)),check=True,**kw)
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def main():
    p=argparse.ArgumentParser(description=__doc__)
    for i in ['actual','legacy','advanced','composed','obstacles']:p.add_argument(i,type=Path)
    a=p.parse_args();prior=LAB/'app/advanced-view-admission-x32/tests/verify-admission.py'
    spec=importlib.util.spec_from_file_location('x32',prior);mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
    if sha(mod.BASE)!=mod.STAGE_SHA or sha(mod.BINDING/'CityStageComposedSourceBinding.swift')!=mod.BINDER_SHA:raise ValueError('wrong exact X32 Stage/binder')
    if sha(a.actual)!=mod.SOURCE_SHA or sha(a.obstacles)!=mod.OBSTACLE_SHA:raise ValueError('wrong exact X32 source input')
    root=json.loads(a.actual.read_text());trace=next(t for t in root['traces'] if t['name']=='recover-orbital-stopped')
    first={'pin':root['pin'],'tree':root['tree'],'traces':[{'name':trace['name'],'start':trace['start'],'rows':[trace['rows'][0]]}]}
    flags=[x for f in ('HIGHWAY_ASSET_CONTRACT_HOST_ONLY','HIGHWAY_PALM_PACK_HOST_ONLY','HIGHWAY_CITY_TERRAIN_HOST_ONLY',
        'HIGHWAY_CITY_VISUAL_REPLAY_HOST_ONLY','HIGHWAY_STOCK_TERRAIN_HOST_ONLY','HIGHWAY_CITY_STAGE_HOST_ONLY','HIGHWAY_CITY_CHASE_VIEW',
        'HIGHWAY_CITY_CHASE_HOST_ONLY','HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK','HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE') for x in ('-D',f)]
    with tempfile.TemporaryDirectory(prefix='x34-palm-typed-') as name:
        t=Path(name);row=t/'first-source-row.json';row.write_text(json.dumps(first,separators=(',',':')))
        stage=t/'CityPracticeStage.swift';run(sys.executable,mod.BINDING/'make-stage-overlay.py',stage)
        if sha(stage)!=mod.OVERLAY_SHA:raise ValueError('wrong reviewed Stage host overlay')
        with stage.open('a') as f:f.write('\n'+(mod.HERE/'StagePoseFactoryForHost.swift.txt').read_text())
        ash='fc5f2e3b8ffe782d9548f0f5b302f92e88ecb46f'
        def git(*args):return subprocess.check_output(['git','-C',str(ROOT),*args])
        if git('rev-parse',ash+':native/ios/appearance').decode().strip()!='6bd93c11701b2041c759f6105c1597246fc93d60':raise ValueError('wrong pinned appearance owner')
        appearance=[]
        for f in ['BodyKitSelection.swift','BodyLookBook.swift','ZxcAppearanceSelectionOwner.swift','tests/ZxcSelectionHostChecks.swift']:
            raw=git('show',ash+':native/ios/appearance/'+f).decode()
            if f.startswith('tests/'):
                anchor='@main @MainActor enum ZxcSelectionHostChecks';assert raw.count(anchor)==1;raw=raw.split(anchor)[0];f='StoreFixture.swift'
            path=t/f;path.write_text(raw);appearance.append(path)
        # Do not change tracked original admission test. Add scoped palm
        # assertions to the exact actual source test at reviewed anchors.
        test=(mod.HERE/'AdvancedViewAdmissionChecks.swift').read_text()
        def edit(a,b):
            nonlocal test
            assert test.count(a)==1,a;test=test.replace(a,b,1)
        edit('args.count==6','args.count==7')
        edit('let physical=CityStageQualifiedRecoveryAssets(world:advanced.terrainWest,trafficRegistry:advanced.trafficRegistry)',
             '''let physical=CityStageQualifiedRecoveryAssets(world:advanced.terrainWest,trafficRegistry:advanced.trafficRegistry)
        let palmCatalogue=try CityAdvancedPalmCatalogue.load(data:Data(contentsOf:URL(fileURLWithPath:args[6])),archive:CityTileArchive(data:advanced.terrainWest,scope:.qualifiedWest))''')
        edit('let ground=try CityTerrainContextDrawPlan(accepted.frame.terrain.bins,mesh:resources.terrain)', '''let palm=try CityAdvancedPalmPacket.prepare(catalogue:palmCatalogue,accepted:accepted,current:current)
            let expectedIDs=[6559,6562,6564,6567,6570,6560,6563,6597,6600,6602,6605,6608,6598,6601]
            try check(palm.selection.batch.siteIDs==expectedIDs && palm.selection.physicalIDs.count==10 && palm.selection.contextIDs.count==4,
                      "actual first source palm full visual context")
            var bytes=Data()
            for m in palm.selection.batch.models {for word in m.elements.map(\\.bitPattern){var w=word.littleEndian;withUnsafeBytes(of:&w){bytes.append(contentsOf:$0)}}}
            try check(CityArchiveDigest.hex(bytes)=="2d06124a72c5426dd6ee583e40d6ec8b7e8201031ba7a648dee931613161729c","actual first source palm matrix digest")
            try check(palm.metalClip==accepted.glClipColumns.map{SIMD4(Float($0.x),Float($0.y),Float(($0.z+$0.w)*0.5),Float($0.w))}
                && palm.material.eyeReach==SIMD4(Float(v.eye.x),Float(v.eye.y),Float(v.eye.z),Float(expectedGround.reach))
                && palm.material.hazeHeight==SIMD4(accepted.material.vectors[2].x,accepted.material.vectors[2].y,accepted.material.vectors[2].z,Float(row.height)),
                "same actual source GL-to-Metal clip/material, no independent camera")
            do{_=try CityAdvancedPalmPacket.prepare(catalogue:palmCatalogue,accepted:accepted,current:{false});throw Failure("invalid current Palm prepared")}
            catch CityAdvancedPalmError.stale{}
            print("X34_PALM_TYPED_SOURCE_PASS actual guarded Stage, ordered 14 palms (10 physical +4 context), same clip/material and stale-scope negative")
            let ground=try CityTerrainContextDrawPlan(accepted.frame.terrain.bins,mesh:resources.terrain)''')
        edit('let revoked:Bool?=try lane.admission.withAccepted(revoke){_,_,current in','let revoked:Bool?=try lane.admission.withAccepted(revoke){_,accepted,current in')
        edit('try check(!current(),"scope revocation immediate")','''try check(!current(),"scope revocation immediate")
            do{_=try CityAdvancedPalmPacket.prepare(catalogue:palmCatalogue,accepted:accepted,current:current);throw Failure("revoked Palm prepared")}
            catch CityAdvancedPalmError.stale{}''')
        host=t/'AdvancedViewAdmissionPalmChecks.swift';host.write_text(test)
        fs=mod.sources()+[stage,mod.BINDING/'CityStageComposedSourceBinding.swift',*appearance,FRAME/'advanced-pose-x32/CityAdvancedVehiclePoseBinding.swift',
            FRAME/'advanced-chase-world-x32/CityAdvancedChaseCamera.swift',FRAME/'advanced-chase-world-x32/CityAdvancedChaseWorld.swift',FRAME/'advanced-look-x32/CityAdvancedClearMaterial.swift',
            LAB/'app/advanced-view-admission-x32/CityAdvancedViewAdmission.swift',HERE/'CityAdvancedPalmCatalogue.swift',HERE/'CityAdvancedPalmPacket.swift',host]
        swift=os.environ.get('SWIFTC','swiftc');run(swift,'-Onone','-whole-module-optimization','-swift-version','5','-parse-as-library','-module-cache-path',t/'modules',*flags,*fs,'-o',t/'actual')
        run(t/'actual',row,a.legacy,a.advanced,a.composed,a.obstacles,HERE/'fixtures/PalmCityPlacements.json')
    if sha(mod.BASE)!=mod.STAGE_SHA:raise ValueError('tracked Stage changed')
if __name__=='__main__':
    try:main()
    except (ValueError,OSError,subprocess.CalledProcessError) as e:sys.exit(str(e))
