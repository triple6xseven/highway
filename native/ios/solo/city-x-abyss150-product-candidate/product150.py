#!/usr/bin/env python3
"""Explicit private City150 product-selection overlay. No public activation or IPA.
The input graph and flags are a verified Build68 source-only handoff.
"""
from pathlib import Path
import json,sys,subprocess,os
SOLO=Path(__file__).resolve().parent.parent
sys.path.insert(0,str(SOLO/'city-x-abyss150-combined'))
import combined as combined
n=combined.n;require=n.require;exact=n.exact
P='HIGHWAY_CITY_X_ABYSS_150_PRODUCT_CANDIDATE'
R='HIGHWAY_CITY_X_ABYSS_150_RENDER_QUALIFIED'
VIS='HIGHWAY_CITY_X_ABYSS_150_VISUAL_QUALIFICATION'
MATCH='HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE'
EXTRA=[n.FLAG,combined.a.FLAG,VIS,combined.r.FLAG,P,R]
GATE=' && '.join(EXTRA+[MATCH])
ENABLE='(HIGHWAY_CITY_STAGE_HOST_ONLY || ('+GATE+'))'
INPUTS={
'CityTileArchive.swift':'36a6c679311b7ed9cf9dac06d78a659ab4d6de47cf3c7961c3967ade8c273132',
'CityHeliosProductBindingX44.swift':'821c6fdf9e5ddfdd079219f4bffeb74766f7786053902ce36916eb8d24c37a98',
'CityVehicleSupport.swift':'dedae551bb8ed337e82c98ff1cd171b38854286647bf277f2ee156f24c01d21f',
'CityAsterionSourcePalette.swift':'98342193930a3fbccf524f04ca2fa0cf47a49ee9acd14ca7d81630c140188d53',
'CityStreetResponse.swift':'492f7422c31bc371c72570503a636476566f2204ba04c417702b678efcd59356',
}
ASSETS={'terrain-city-x-glassline-149.json':n.ARCHIVES[149][1],
        'terrain-city-x-abyss-150.json':combined.a.e.PIN150}
def transform(name,raw):
    require(n.H(raw)==INPUTS[name],'exact qualified preimage '+name)
    s=raw.decode()
    if name=='CityTileArchive.swift':
        anchor='        if CityPhysicalArchiveScope.observedWestOrchid147ProductEnabled{return CityExpandedScopeSeal.observedWestOrchid147.ids}'
        s=exact(s,anchor,'        if CityPhysicalArchiveScope.observedAbyss150ProductEnabled{return CityExpandedScopeSeal.observedAbyss150.ids}\n'+anchor)
        anchor='    static let observedWestOrchid147ProductEnabled:Bool = {'
        s=exact(s,anchor,'''    // Private product150 requires both gates and an exact monotonic sealed domain.
    static let observedAbyss150ProductEnabled:Bool = {
        #if '''+GATE+'''
        let prior=CityExpandedScopeSeal.observedWestOrchid147.ids,mid=CityExpandedScopeSeal.observedGlassline149.ids,expanded=CityExpandedScopeSeal.observedAbyss150.ids
        let scope=CityPhysicalArchiveScope.qualifiedAsterionObservedAbyssX
        return observedWestOrchid147ProductEnabled && scope.extraEnabled && scope.requiresMatchedCollision && prior.count==147 && mid.count==149 && mid==(prior+[123,141]).sorted() && expanded.count==150 && expanded==(mid+[43]).sorted() && scope.damageFamilyIDs==expanded
        #else
        return false
        #endif
    }()
'''+anchor)
        s=exact(s,'#if HIGHWAY_CITY_STAGE_HOST_ONLY && '+n.FLAG,'#if '+ENABLE+' && '+n.FLAG,2)
    elif name=='CityHeliosProductBindingX44.swift':
        anchor='        if CityPhysicalArchiveScope.observedWestOrchid147ProductEnabled{return .observedWestOrchid147}'
        s=exact(s,anchor,'        if CityPhysicalArchiveScope.observedAbyss150ProductEnabled{return .observedAbyss150}\n'+anchor)
    elif name=='CityVehicleSupport.swift':
        s=exact(s,'#if HIGHWAY_CITY_STAGE_HOST_ONLY && '+n.FLAG,'#if '+ENABLE+' && '+n.FLAG,2)
    elif name=='CityAsterionSourcePalette.swift':
        anchor='        if archive.scope == .qualifiedAsterionObservedAbyssX {'
        s=exact(s,anchor,anchor+'''
            #if '''+GATE+'''
            if CityPhysicalArchiveScope.observedAbyss150ProductEnabled {
                guard archive.scope.extraEnabled,archive.matchedCollisionReceipt != nil,
                      archive.tileIDs==CityExpandedScopeSeal.observedAbyss150.ids,
                      CityExpandedWorldDomain.product == .observedAbyss150,
                      CityTileGrid.asterionSceneIDs==archive.tileIDs else{throw CityAsterionSourcePalette.Failure.scope}
                privateWest147=false;return
            }
            #endif''')
    elif name=='CityStreetResponse.swift':
        s=exact(s,'#if HIGHWAY_CITY_STAGE_HOST_ONLY && '+n.FLAG,'#if '+ENABLE+' && '+n.FLAG)
        anchor='                var qualified719=false'
        s=exact(s,anchor,'''                #if HIGHWAY_CITY_STAGE_HOST_ONLY
                let qualifiedSelection=(CityPhysicalArchiveScope.observedAbyss150ProductEnabled && CityExpandedWorldDomain.product == .observedAbyss150) || CityExpandedWorldDomain.product == .observedWestOrchid147
                #else
                let qualifiedSelection=CityPhysicalArchiveScope.observedAbyss150ProductEnabled && CityExpandedWorldDomain.product == .observedAbyss150
                #endif
'''+anchor)
        s=exact(s,'                    CityExpandedWorldDomain.product == .observedWestOrchid147 &&','                    qualifiedSelection &&')
    else:raise ValueError(name)
    return s.encode()
def candidate_flags(flags):
    orig=json.loads(n.pinned(flags,combined.DONOR_FLAGS))
    require(len(orig)==len(set(orig))==77 and MATCH in orig and not set(orig)&set(EXTRA),'original Build68 flags')
    require('HIGHWAY_CITY_STAGE_HOST_ONLY' not in orig and 'HIGHWAY_CITY_STAGE_METAL_TEST' not in orig,'no host test authority in product')
    return orig+EXTRA
def prepare(graph,receipt,flags,assets,out):
    base=combined.check_graph(graph,receipt);private=candidate_flags(flags)
    for name,pin in ASSETS.items():n.pinned(assets/name,pin)
    out.mkdir();code=out/'selected';code.mkdir()
    for name,h in base.items():
        raw=n.pinned(graph/name,h)
        (code/name).write_bytes(transform(name,raw) if name in INPUTS else raw)
    after=n.roster(code)
    require(set(base)==set(after) and {k for k in base if base[k]!=after[k]}==set(INPUTS) and n.roster(graph)==base,'five isolated City files only')
    (out/'PRIVATE-PRODUCT-FLAGS.json').write_bytes(n.C(private))
    p={'base':combined.GRAPH,'candidate':n.H(n.C(after)),'count':len(after),'changed':{k:{'before':base[k],'after':after[k]} for k in sorted(INPUTS)},'privateFlagsSHA256':n.H(n.C(private)),'candidateSelection':150,'defaultSelection':147,'publicActivation':False,'actualLink':False,'physicalIPhone':False,'additionalAssets':ASSETS}
    (out/'CANDIDATE.json').write_bytes(n.C(p));print(json.dumps(p,sort_keys=True))
def host_harness():
    s=combined.host_harness()
    s=exact(s,'CityExpandedWorldDomain.product==old&&CityTileGrid.asterionSceneIDs==old.tileIDs','CityExpandedWorldDomain.product==abyss&&CityTileGrid.asterionSceneIDs==abyss.tileIDs')
    s=exact(s,'exact wet150 host-only, product147 unchanged','private selected City150 exact seals')
    s=exact(s,'let selected=try CityHeliosProductSession.openSelectedDrawablePreviewHost(legacy.stageAssets,physical:oldPhysical,domain:old,','let selected=try CityHeliosProductSession.openSelectedDrawablePreviewHost(legacy.stageAssets,physical:wetPhysical,domain:abyss,')
    s=exact(s,'existing selected147 factory no presentation lease','selected150 factory no presentation lease')
    s=exact(s,'try reject("wet150 still no product drawable permit"){','try reject("old147 no longer selected drawable permit"){')
    s=exact(s,'_=try CityHeliosProductSession.openSelectedDrawablePreviewHost(legacy.stageAssets,physical:wetPhysical,domain:abyss,','_=try CityHeliosProductSession.openSelectedDrawablePreviewHost(legacy.stageAssets,physical:oldPhysical,domain:old,')
    anchor='        try selected.retire()'
    s=exact(s,anchor,anchor+r"""
        let mapAtlas=try NativeCityMapAtlas.load()
        let mapOld=try NativeCityMapSnapshot(x:0,z:127,azimuth:0,tick:0,sealed:old.tileIDs,resident:[189],atlas:mapAtlas)
        let mapNew=try NativeCityMapSnapshot(x:0,z:127,azimuth:0,tick:0,sealed:abyss.tileIDs,resident:[189],atlas:mapAtlas)
        func edgeKeys(_ map:NativeCityMapSnapshot)->Set<String>{
            Set(map.scopeEdges.map{ "\($0.0.x),\($0.0.z):\($0.1.x),\($0.1.z)" })
        }
        let priorEdges=edgeKeys(mapOld),newEdges=edgeKeys(mapNew)
        try require(priorEdges.count==120&&newEdges.count==120&&priorEdges.subtracting(newEdges).count==5&&newEdges.subtracting(priorEdges).count==5,"actual product map outline")
        var zoneCounts=[Int](repeating:0,count:9)
        for id in abyss.tileIDs{
            let origin=NativeCityMapSnapshot.tileOrigin(id)
            zoneCounts[mapAtlas.zone(origin.x-1020,origin.z-1020)]+=1
        }
        try require(zoneCounts==[0,28,16,24,33,6,0,18,25],"all 150 selected sectors in native map")
        for (x,z,id) in [(780.0,-300.0,123),(780.0,-180.0,141),(-180.0,-780.0,43)]{
            let marker=try NativeCityMapSnapshot(x:x,z:z,azimuth:0,tick:0,sealed:abyss.tileIDs,resident:[id],atlas:mapAtlas)
            try require(marker.tile==id&&marker.point==NativeCityMapPoint(x+1080,z+1080),"exact new product map marker")
            try reject("old scope cannot map new owner"){_=try NativeCityMapSnapshot(x:x,z:z,azimuth:0,tick:0,sealed:old.tileIDs,resident:[id],atlas:mapAtlas)}
        }
        print("CITY150_PRIVATE_SELECTED_FACTORY_AND_MAP_PASS display=false")
""")
    return s
def check_candidate(candidate,base,receipt,flags):
    old=combined.check_graph(base,receipt)
    private=candidate_flags(flags);actual=n.roster(candidate/'selected')
    expected=dict(old)
    for name in INPUTS:expected[name]=n.H(transform(name,n.pinned(base/name,old[name])))
    require(actual==expected and len(actual)==453,'reconstruct every candidate source hash')
    require((candidate/'PRIVATE-PRODUCT-FLAGS.json').read_bytes()==n.C(private),'exact private product flags')
    info=json.loads((candidate/'CANDIDATE.json').read_bytes())
    require(info['candidate']==n.H(n.C(expected)) and info['publicActivation'] is False,'exact private receipt')
    return actual
def host(candidate,base,receipt,flags,resources,tapes,coast,tail_dir,west,westcoast,throttle,out):
    graph=candidate/'selected';before=check_candidate(candidate,base,receipt,flags)
    paths=resources/'CityHeliosPhysicalAssetsX44'
    for name,h in [*n.ARCHIVES.values(),(combined.a.WET,combined.a.e.PIN150)]:n.pinned(paths/name,h)
    names=json.loads((SOLO/'city-west-orchid147/HOST-ROSTER.json').read_bytes())
    hostflags=json.loads((SOLO/'city-west-orchid147/HOST-FLAGS.json').read_bytes())
    require(len(names)==len(set(names))==258 and len(hostflags)==len(set(hostflags))==56,'baseline host roster')
    names+=combined.EXTRA_NAMES;hostflags+=combined.EXTRA_FLAGS+[VIS,P,R]
    require(len(names)==len(set(names))==261 and len(hostflags)==len(set(hostflags))==66,'private selected host roster')
    out.mkdir();combined.r.tape(tapes,coast,out/'combined.json');combined.r.negative_tapes(tapes,tail_dir,out);combined.west_tapes(west,westcoast,throttle,out)
    for name,pin in n.TAPES.items():n.pinned(tapes/(name+'.json'),pin)
    ext=(SOLO/'city-observed137/frozen-source/StageHostExtension.swift.txt').read_bytes()
    (out/'CityPracticeStage.swift').write_bytes((graph/'CityPracticeStage.swift').read_bytes()+b'\n'+ext)
    x41=subprocess.check_output(['git','-C',str(n.ROOT),'show','c2400efa5cdf94075fe21b2c36635b503bda8bf2:native/ios/city-lab/frame/helios-product-visual-admission-x41/CityHeliosProductVisualAdmission.swift'])
    require(n.H(x41)=='335c87b6cca9da8fbf7683bfcf85bb9f86666d855e79d284261635144efeff51','X41 witness pin')
    (out/'CityHeliosProductVisualAdmission.swift').write_bytes(x41)
    fixture=n.pinned(n.ROOT/'native/ios/appearance/tests/ZxcSelectionHostChecks.swift','b03ebc34c70043294cb47b4e255e03658f176a8ddf7131f23a3e6da4911b8f86')
    s=(graph/'ZxcX34KitFrame.swift').read_text();i=s.index('    static func supports(');j=s.index('    init(accepted:',i)
    (out/'SelectionFixture.swift').write_text(fixture.decode().split('@main @MainActor enum ZxcSelectionHostChecks')[0]+'\n@MainActor enum ZxcX34KitFrame {\n'+s[i:j]+'}\n')
    h=out/'ProductCityChecks.swift';h.write_text(host_harness())
    src=[out/name if (out/name).exists() else graph/name for name in names]
    require(all(p.is_file() for p in src),'exact private host paths')
    cmd=[os.environ.get('SWIFTC','swiftc'),'-Onone','-whole-module-optimization','-parse-as-library','-swift-version','5','-module-cache-path',out/'cache']
    if sys.platform.startswith('linux'):cmd+=['-use-ld=lld']
    n.run(*cmd,*[x for f in hostflags for x in ('-D',f)],*src,out/'SelectionFixture.swift',out/'CityHeliosProductVisualAdmission.swift',h,'-o',out/'stage')
    args=[out/'combined.json',*[out/(label+'.json') for label in combined.r.NEGATIVES],tapes/'glassline-149.json',tapes/'abyss43-wet-negative.json',tapes/'glassline-other-lane.json',tapes/'abyss43-wet-negative.json',out/'1166-coast.json',out/'1166-throttle.json']
    with (out/'STAGE-RESULTS.txt').open('w') as log:
        result=subprocess.run([out/'stage',resources,*args],stdout=log,stderr=subprocess.STDOUT)
    log=(out/'STAGE-RESULTS.txt').read_text();print(log,flush=True)
    require(result.returncode==0 and log.count('CITY150_PRIVATE_SELECTED_FACTORY_AND_MAP_PASS')==1 and log.count('COMBINED150_STAGE_PASS')==5 and log.count('COMBINED150_ATOMIC_REFUSAL')==5,'selected map factory and all ten real routes')
    require(n.roster(graph)==before,'exact private source graph unchanged')
def sdk(candidate,base,receipt,flags,out):
    graph=candidate/'selected';before=check_candidate(candidate,base,receipt,flags)
    private=candidate_flags(flags);require(len(private)==len(set(private))==83,'exact device candidate flags')
    out.mkdir();sdk_path=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip()
    n.run('xcrun','--sdk','iphoneos','swiftc','-target','arm64-apple-ios16.0','-sdk',sdk_path,'-module-name','City150PrivateProduct','-swift-version','5','-parse-as-library','-module-cache-path',out/'cache',*[a for flag in private for a in ('-D',flag)],*sorted(graph.glob('*.swift')),'-typecheck')
    require(n.roster(graph)==before,'unaltered product graph')
    print('CITY150_PRIVATE_PRODUCT_SDK_TYPECHECK_PASS',n.H(n.C(before)),'actualLink=false physicalIPhone=false publicActivation=false')
def self_test(source,out):
    out.mkdir()
    for name,pin in INPUTS.items():
        raw=n.pinned(source/name,pin);changed=transform(name,raw)
        require(changed!=raw,'nonempty edit')
        (out/name).write_bytes(changed)
        try:transform(name,changed)
        except ValueError:pass
        else:raise ValueError('double-patch was accepted')
        try:transform(name,raw+b'\n')
        except ValueError:pass
        else:raise ValueError('mutant was accepted')
    print('CITY150_PRIVATE_SELECTION_TRANSFORMS_PASS five leaves; 10 rejected mutations; no compiled proof',n.H(n.C(n.roster(out))))
if __name__=='__main__':
    cmd=sys.argv[1]
    require(cmd in ('prepare','self_test','host','sdk'),'explicit command')
    globals()[cmd](*map(Path,sys.argv[2:]))
