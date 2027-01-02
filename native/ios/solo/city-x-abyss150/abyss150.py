#!/usr/bin/env python3
"""Private physical-only 150-owner candidate. Sector43 wet/reef; never a dry scope."""
from pathlib import Path
import json,shutil,sys,subprocess,os
sys.path.insert(0,str(Path(__file__).resolve().parent.parent/'city-x-glassline149'))
import native149 as n
import export as e
FLAG='HIGHWAY_CITY_X_ABYSS_150_PHYSICAL_QUALIFICATION'
OLD='qualifiedAsterionObservedGlasslineX';NEW='qualifiedAsterionObservedAbyssX';OD='observedGlassline149';ND='observedAbyss150'
WET='terrain-city-x-abyss-150.json'
H=n.H;C=n.C;require=n.require;exact=n.exact

def export(archive,source,out):
    prior=json.loads(e.read_pin(archive,e.PIN149));full=json.loads(e.read_pin(source/'collision-source.json',e.PINS['collision-source.json']));height=e.read_pin(source/'height.bin',e.PINS['height.bin']);hm=json.loads(e.read_pin(source/'height.json',e.PINS['height.json']))
    wet,edges=e.project(prior,full,height,hm,[43],17);raw=e.serialize(wet);require(H(raw)==e.PIN150 and len(raw)==2775404 and [len(wet[k]) for k in ('tiles','staticRecords','streetRecords')]==[150,500,4862] and len(edges)==2,'exact source wet150 seal')
    out.mkdir();(out/WET).write_bytes(raw);receipt={'base':e.PIN149,'candidate':e.PIN150,'tiles':150,'statics':500,'streets':4862,'owners':[43],'seams':edges,'exactSeamWords':82,'wetSector':True,'physicalAdmission':False,'visualAdmission':False,'productActivation':False};(out/'ARCHIVE.json').write_bytes(C(receipt));print(json.dumps(receipt,sort_keys=True),flush=True)

def apply(name,s):
    require(NEW not in s and ND not in s,'double patch')
    if name=='CityTileArchive.swift':
        rows='''    private static let abyss43=Owner(id:43,region:1,pool:nil,statics:[:],streets:streets([("bench",[8511,8520,8522],true),("cone",[722],true),("crates",[721],true),("fountain",[8519],true),("hedge",[8510,8512,8521,8523],true),("lamp",[5571,5572,5573,5574],true),("railing",[8513,8514,8515,8516,8517,8518],true),("signal",[11230],true),("urn",[719,720,723],true)]))
    static let abyssIDs:Set<Int>=[43]
    static let observedAbyss150=Self(schema:17,staticCount:500,streetCount:4862,bytes:2775404,
        leaf:"terrain-city-x-abyss-150.json",sha:"35a781f26c87aa82456e9329acabb083de2ffe86c22f8032c77a701d1a9b6e71",
        checkpointZ:-1080...1080,checkpointXMax:1080,owners:Array(observedGlassline149.owners.values)+[abyss43],refusesUnqualifiedStreetContacts:true)
'''
        s=exact(s,'    static let southObservedNewIDs:Set<Int>=',rows+'    static let southObservedNewIDs:Set<Int>=')
        # Every inherited prior archive rule explicit; owner43 has no static collider.
        s=exact(s,' || schema==16',' || schema==16 || schema==17',8)
        s=exact(s,'(schema==16 && Self.glasslineIDs.contains(owner))','((schema==16 || schema==17) && Self.glasslineIDs.contains(owner))')
        s=exact(s,','+OLD+'\n',','+OLD+','+NEW+'\n')
        s=exact(s,'case .'+OLD+':return .'+OD+';default:', 'case .'+OLD+':return .'+OD+';case .'+NEW+':return .'+ND+';default:')
        lines=s.splitlines(keepends=True)
        for k in ('supportsWave48PhysicalCapabilities','requiresMatchedCollision','containsQualifiedSunriseSource','containsQualifiedPearlSource'):
            found=[i for i,l in enumerate(lines) if 'var '+k+':' in l];require(len(found)==1,k);i=found[0];lines[i]=exact(lines[i],'self == .'+OLD,'self == .'+OLD+' || self == .'+NEW)
        s=''.join(lines)
        s=exact(s,',.'+OLD+':preconditionFailure("missing sealed scope")',',.'+OLD+',.'+NEW+':preconditionFailure("missing sealed scope")',4)
        s=exact(s,'    var extraEnabled:Bool{','''    var extraEnabled:Bool{
        if self == .qualifiedAsterionObservedAbyssX {
            #if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_X_GLASSLINE_149_PHYSICAL_QUALIFICATION && HIGHWAY_CITY_X_ABYSS_150_PHYSICAL_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
            let prior=CityExpandedScopeSeal.observedGlassline149.ids,expanded=CityExpandedScopeSeal.observedAbyss150.ids
            return CityPhysicalArchiveScope.qualifiedAsterionObservedGlasslineX.extraEnabled && prior.count==149 && expanded.count==150 && expanded==(prior+[43]).sorted()
            #else
            return false
            #endif
        }''')
        s=exact(s,'archive.scope == .'+OLD+')','archive.scope == .'+OLD+' || archive.scope == .'+NEW+')')
    elif name=='CityCollisionSourceProjection.swift':
        s=exact(s,'(seal.schema==14 || seal.schema==15 || seal.schema==16)','(seal.schema==14 || seal.schema==15 || seal.schema==16 || seal.schema==17)')
    elif name=='CityCheckpoint.swift':
        a='(archive.scope == .qualifiedAsterionObservedGlasslineX && archive.scope.extraEnabled && archive.tileIDs==CityExpandedScopeSeal.observedGlassline149.ids && CityExpandedScopeSeal.observedGlassline149.ids==(CityExpandedScopeSeal.observedWestOrchid147.ids+Array(CityExpandedScopeSeal.glasslineIDs)).sorted())),'
        s=exact(s,a,a.replace('sorted())),','sorted()) ||\n                    (archive.scope == .qualifiedAsterionObservedAbyssX && archive.scope.extraEnabled && archive.tileIDs==CityExpandedScopeSeal.observedAbyss150.ids && CityExpandedScopeSeal.observedAbyss150.ids==(CityExpandedScopeSeal.observedGlassline149.ids+[43]).sorted())), '))
    elif name=='CityHeliosProductBindingX44.swift':
        s=exact(s,','+OD+'\n',','+OD+','+ND+'\n')
        s=exact(s,'case .'+OD+':return .'+OLD+'}', 'case .'+OD+':return .'+OLD+';case .'+ND+':return .'+NEW+'}')
        s=exact(s,',.'+OD+':return scope.extraEnabled',',.'+OD+',.'+ND+':return scope.extraEnabled')
        s=exact(s,',.'+OD+'].filter',',.'+OD+',.'+ND+'].filter')
    elif name=='CityVehicleSupport.swift':
        a='        broadNamedTravel=observed134Travel || observed136Travel || observedNorthReef137Travel || observedNorthCorridor144Travel || observedWestOrchid147Travel || observedGlassline149Travel'
        s=exact(s,a,'''        #if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_X_GLASSLINE_149_PHYSICAL_QUALIFICATION && HIGHWAY_CITY_X_ABYSS_150_PHYSICAL_QUALIFICATION
        let prior149=CityExpandedScopeSeal.observedGlassline149.ids,exact150=CityExpandedScopeSeal.observedAbyss150.ids
        let observedAbyss150Travel=archive.scope == .qualifiedAsterionObservedAbyssX && archive.scope.extraEnabled && archive.scope.requiresMatchedCollision && exact136Inherited && archive.tileIDs==exact150 && prior149==(CityExpandedScopeSeal.observedWestOrchid147.ids+[123,141]).sorted() && exact150==(prior149+[43]).sorted()
        #else
        let observedAbyss150Travel=false
        #endif
'''+a+' || observedAbyss150Travel')
    else:raise ValueError(name)
    return s

def prepare(base,receipt,out):
    r=json.loads(receipt.read_bytes());before=n.roster(base);require(r['base']==n.BASE and r['count']==451 and H(C(before))==r['candidate'] and set(r['leaves'])==set(n.PINS),'exact native149 graph receipt')
    out.mkdir()
    for name in before:shutil.copyfile(base/name,out/name)
    for name in n.PINS:
        p=out/name;p.write_text(apply(name,p.read_text()))
    after=n.roster(out);require({name for name in before if before[name]!=after[name]}==set(n.PINS) and n.roster(base)==before,'exact City-only candidate')
    proof={'base':r['candidate'],'candidate':H(C(after)),'count':451,'leaves':{k:{'before':before[k],'after':after[k]} for k in sorted(n.PINS)},'hostOnlyFlag':FLAG,'wetOnly43':True,'productActivation':False};print(json.dumps(proof,sort_keys=True),flush=True);return proof

def host_harness():
    s=n.host_harness()
    s=exact(s,'let old=CityExpandedWorldDomain.observedWestOrchid147,new=CityExpandedWorldDomain.observedGlassline149','let old=CityExpandedWorldDomain.observedWestOrchid147,new=CityExpandedWorldDomain.observedGlassline149,abyss=CityExpandedWorldDomain.observedAbyss150')
    s=exact(s,'new.tileIDs.count==149,"exact independent host-only 149 scope, product147 unchanged"','new.tileIDs.count==149&&abyss.available&&abyss.tileIDs==(new.tileIDs+[43]).sorted()&&abyss.tileIDs.count==150,"exact wet150 host-only, product147 unchanged"')
    s=exact(s,'        let oldReceipt=','        let wetPhysical=try CityHeliosPhysicalResourcesX44.load(root:pRoot,domain:abyss,heightRoot:height)\n        let wetReceipt=try need(wetPhysical.matchedCollisionReceipt,"wet matched sibling")\n        let a150=try CityTileArchive(data:wetPhysical.terrain,scope:wetPhysical.scope,heightRoot:wetPhysical.heightRoot,matchedCollision:wetReceipt)\n        try require(a150.tileIDs.count==150&&a150.staticCount==500&&a150.streetCount==4862,"exact typed wet archive")\n        let oldReceipt=')
    s=exact(s,'[(old,a147),(new,a149)]','[(old,a147),(new,a149),(abyss,a150)]')
    s=exact(s,'(domain==old ? [123,141,43,122,140] : [43,122,140])','(domain==old ? [123,141,43,122,140] : domain==new ? [43,122,140]:[122,140])')
    s=exact(s,'if domain==new{','if domain==new || domain==abyss{')
    s=exact(s,'            let stale=lease;','            if domain==abyss {\n                let q=try need(try cache.admit([43,44,61,62],lease:lease),"matched four real wet owners")\n                let raw=try q.readOnlyCollisionTile(43);try require(raw.staticRecords.isEmpty&&raw.ramps.isEmpty&&raw.pool==nil,"wet owner has no new static authority")\n            }\n            let stale=lease;')
    a=s.index('        let routes:');b=s.index('        for (domain,file,label,ticks,tower)',a)
    s=s[:a]+'        try reject("wet150 still no product drawable permit"){\n            _=try CityHeliosProductSession.openSelectedDrawablePreviewHost(legacy.stageAssets,physical:wetPhysical,domain:abyss,streamDigest:stream,digest:digest)\n        }\n        let routes:[(CityExpandedWorldDomain,String,String,Int,Int?)]=[\n            (abyss,args[2],"glassline-149",21233,nil),(abyss,args[3],"glassline-other-lane",20122,nil),\n            (new,args[4],"abyss43-wet-negative",14071,nil),(abyss,args[4],"abyss43-wet-negative",14071,nil),\n            (abyss,args[5],"glassline-tower297",19791,297),(abyss,args[6],"glassline-tower350",21008,350)]\n'+s[b:]
    s=exact(s,'let physical=domain==old ? oldPhysical:newPhysical','let physical=domain==old ? oldPhysical:domain==new ? newPhysical:wetPhysical')
    s=exact(s,'let bound=domain==old ? w.first147:w.first149','let bound:Witness.Boundary?=domain==abyss&&label=="abyss43-wet-negative" ? nil : domain==old ? w.first147:w.first149')
    s=exact(s,'domain==new&&w.recoveryOwner==141','domain==abyss&&w.recoveryOwner==(label=="abyss43-wet-negative" ? 43:141)')
    s=exact(s,'map.sealed.count==149','map.sealed.count==150')
    s=exact(s,'sealed:old.tileIDs','sealed:(label=="abyss43-wet-negative" ? new.tileIDs:old.tileIDs)')
    s=exact(s,'CITY149_ATOMIC_REFUSAL','CITY150_ATOMIC_REFUSAL');s=exact(s,'CITY149_REAL_STAGE_PASS','CITY150_REAL_STAGE_PASS')
    return s

def host(graph,resources,tapes,towers,out):
    for name,h in n.TAPES.items(): n.pinned(tapes/(name+'.json'),h)
    paths=resources/'CityHeliosPhysicalAssetsX44'
    for leaf,h in [*n.ARCHIVES.values(),(WET,e.PIN150)]:n.pinned(paths/leaf,h)
    names=json.loads((n.SOLO/'city-west-orchid147/HOST-ROSTER.json').read_bytes()); flags=json.loads((n.SOLO/'city-west-orchid147/HOST-FLAGS.json').read_bytes());require(len(names)==len(set(names))==258 and len(flags)==len(set(flags))==56,'baseline host roster')
    names.append('NativeRideChaseProfile.swift'); flags+=['HIGHWAY_CITY_EXPANDED_WEST_ORCHID_147_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_WEST_ORCHID_147_RENDER_QUALIFIED','HIGHWAY_CITY_COMMON_CHASE_FRAMING_CANDIDATE',n.FLAG,FLAG]
    out.mkdir(); ext=(n.SOLO/'city-observed137/frozen-source/StageHostExtension.swift.txt').read_bytes();(out/'CityPracticeStage.swift').write_bytes((graph/'CityPracticeStage.swift').read_bytes()+b'\n'+ext)
    x41=subprocess.check_output(['git','-C',str(n.ROOT),'show','c2400efa5cdf94075fe21b2c36635b503bda8bf2:native/ios/city-lab/frame/helios-product-visual-admission-x41/CityHeliosProductVisualAdmission.swift']);require(H(x41)=='335c87b6cca9da8fbf7683bfcf85bb9f86666d855e79d284261635144efeff51','X41 witness pin');(out/'CityHeliosProductVisualAdmission.swift').write_bytes(x41)
    fixture=n.pinned(n.ROOT/'native/ios/appearance/tests/ZxcSelectionHostChecks.swift','b03ebc34c70043294cb47b4e255e03658f176a8ddf7131f23a3e6da4911b8f86');s=(graph/'ZxcX34KitFrame.swift').read_text();i=s.index('    static func supports(');j=s.index('    init(accepted:',i)
    (out/'SelectionFixture.swift').write_text(fixture.decode().split('@main @MainActor enum ZxcSelectionHostChecks')[0]+'\n@MainActor enum ZxcX34KitFrame {\n'+s[i:j]+'}\n')
    h=out/'GlasslineChecks.swift';h.write_text(host_harness());src=[out/name if (out/name).exists() else graph/name for name in names];require(all(p.is_file() for p in src),'exact host paths')
    cmd=[os.environ.get('SWIFTC','swiftc'),'-Onone','-whole-module-optimization','-parse-as-library','-swift-version','5','-module-cache-path',out/'cache'];
    if sys.platform.startswith('linux'):cmd+=['-use-ld=lld']
    n.run(*cmd,*[x for f in flags for x in ('-D',f)],*src,out/'SelectionFixture.swift',out/'CityHeliosProductVisualAdmission.swift',h,'-o',out/'stage')
    merged=out/'towers';n.tower_corpus(tapes,towers,merged)
    args=[tapes/(name+'.json') for name in n.TAPES]+[merged/f'glassline-tower{i}.json' for i in n.TAILS]
    with (out/'STAGE-RESULTS.txt').open('w') as log:
        result=subprocess.run([out/'stage',resources,*args],stdout=log,stderr=subprocess.STDOUT)
    receipt=(out/'STAGE-RESULTS.txt').read_text();print(receipt,flush=True);require(result.returncode==0,'native stage execution failed')
    for scope,label,tick in [(150,'glassline-other-lane',18238),(149,'abyss43-wet-negative',13325),(150,'glassline-tower297',19791),(150,'glassline-tower350',21008)]:require(f'CITY150_ATOMIC_REFUSAL scope={scope} route={label} callback={tick} committed={tick-1}' in receipt,'negative route absent '+label)
    for label,ticks in [('glassline-149',21233),('abyss43-wet-negative',14071)]:require(f'CITY150_REAL_STAGE_PASS route={label} committed={ticks}' in receipt,'positive route absent '+label)

if __name__=='__main__':
    cmd=sys.argv[1];paths=list(map(Path,sys.argv[2:]));
    if cmd=='export':export(*paths)
    elif cmd=='prepare':prepare(*paths)
    elif cmd=='host':host(*paths)
    elif cmd=='self-test': print('ABYSS150_HARNESS_TRANSFORMS_PASS',len(host_harness()))
    else:raise ValueError(cmd)
