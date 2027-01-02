#!/usr/bin/env python3
"""Materialize a separate native City149 physical scope from the exact selected Build66 graph."""
from pathlib import Path
import hashlib,json,shutil,subprocess,sys,os
ROOT=Path(__file__).resolve().parents[4]; SOLO=ROOT/'native/ios/solo'; LANE=Path(__file__).parent
BASE='93fdc7529d72c942fdd3abca3ec6173c7e9df73b44dcdd6f7196f659762b1e1d'
FLAG='HIGHWAY_CITY_X_GLASSLINE_149_PHYSICAL_QUALIFICATION'
SCOPE='qualifiedAsterionObservedGlasslineX'; DOMAIN='observedGlassline149'; OLD='qualifiedAsterionObservedWestX54'; OLD_DOMAIN='observedWestOrchid147'
PINS={'CityCheckpoint.swift':'78693df246e9cf965660eaaf4a28e86030d3f0773f6b70b4b0f02f717bec766b','CityCollisionSourceProjection.swift':'bd1ad7c2d2ed5e6538f52b5a161a5aebb4fab427875c443630522f69382886a5','CityHeliosProductBindingX44.swift':'f442f01bbcde46a5108e9427dc2d1416e5077f9f0702a4ecd37b2119e65e2ff9','CityTileArchive.swift':'8abcf325bfd83a07379b67093d20bdfbcefeb1eb8cc2a438fe1408fa20ab10ef','CityVehicleSupport.swift':'5031ea134346e3471b16bfd66085f729a3ff48ba8f5f2a2726ed605d18b8f28a'}
ARCHIVES={147:('terrain-observed-west-orchid-147.json','06b0659d0c8cc4592720bcfeeba8aef6a0fc8360f1749c944c46236d0ae81a5c'),149:('terrain-city-x-glassline-149.json','2dba39472095a9c56163ab2e719727e7b2cc5539c1e958c4e2bba719803cab0e')}
TAPES={'glassline-149':'0a60c33ee22023f374e1af18228da420b7585415c32fed9d9eec29e18dc142bf','glassline-other-lane':'d210c7e0eb7f61d64500c816709958094c06f4e8372f2a01f662175138bd922d','abyss43-wet-negative':'3a867d1670a5f93b1d7faf0c8990136250b4d7c49405368632ce5a040afce8d7'}
H=lambda x:hashlib.sha256(x).hexdigest(); C=lambda a:(json.dumps(a,sort_keys=True,separators=(',',':'))+'\n').encode()
def require(q,label):
    if not q: raise ValueError(label)
def pinned(p,h):
    b=p.read_bytes();require(H(b)==h,str(p)+' pin mismatch');return b
def exact(s,a,b,n=1):
    require(s.count(a)==n,'anchor count '+str(s.count(a))+' != '+str(n)+': '+a[:220]);return s.replace(a,b)
def roster(d):return {p.name:H(p.read_bytes()) for p in d.glob('*.swift') if p.is_file() and not p.is_symlink()}
def apply_text(name,s):
    require(SCOPE not in s and DOMAIN not in s,'double patch')
    if name=='CityTileArchive.swift':
        rows='''    private static let glassline123=Owner(id:123,region:2,pool:nil,statics:observedStaticRules([("tower",2,nil,nil,[294,295,296,297])]),streets:streets([("bench",[2048,9380,9382],true),("bin",[2043,2049,2054,2058,2064,2066],true),("board",[2052,2057],true),("cone",[2059,2060,2061],true),("hedge",[9371,9373,9374,9376,9378,9381,9383],true),("kiosk",[2042,2063,2065],true),("lamp",[2044,2050,2055,2062,5866,5867,5868,5869],true),("phone",[9375],true),("pot",[2045,2046,2047,2051,2053,2056],true),("railing",[9372,9377],true),("table",[9379],true)]))
    private static let glassline141=Owner(id:141,region:5,pool:nil,statics:observedStaticRules([("tower",5,nil,nil,[347,348,349,350])]),streets:streets([("bench",[2475,9551],true),("bin",[2465,2472,2476,9550],true),("cone",[2462,2463,2464,2468,2469,2470,2477,2478,2479],true),("crates",[2483],true),("hedge",[9548,9552],true),("kiosk",[2461,2484],true),("lamp",[2458,2459,2466,2471,2473,2481,5931,5932,5933,5934],true),("pot",[2460,2467,2474,2480,2482],true),("railing",[9546,9547],true),("shelter",[9549],true)]))
    static let glasslineIDs:Set<Int>=[123,141]
    static let observedGlassline149=Self(schema:16,staticCount:500,streetCount:4838,bytes:2759339,
        leaf:"terrain-city-x-glassline-149.json",sha:"2dba39472095a9c56163ab2e719727e7b2cc5539c1e958c4e2bba719803cab0e",
        checkpointZ:-1080...1080,checkpointXMax:1080,owners:Array(observedWestOrchid147.owners.values)+[glassline123,glassline141],refusesUnqualifiedStreetContacts:true)
'''
        s=exact(s,'    static let southObservedNewIDs:Set<Int>=',rows+'    static let southObservedNewIDs:Set<Int>=')
        # Only exact inherited schema15 predicates, not broad numeric schema permission.
        s=exact(s,' || schema==15',' || schema==15 || schema==16',6)
        s=exact(s,'(schema==15 && Self.orchidWestIDs.contains(owner)))','((schema==15 || schema==16) && Self.orchidWestIDs.contains(owner)) || (schema==16 && Self.glasslineIDs.contains(owner)))')
        s=exact(s,'        schema==15 && Self.orchidWestIDs.contains(owner)','        (schema==15 || schema==16) && Self.orchidWestIDs.contains(owner)')
        s=exact(s,','+OLD+'\n',','+OLD+','+SCOPE+'\n')
        s=exact(s,'case .'+OLD+':return .'+OLD_DOMAIN+';default:', 'case .'+OLD+':return .'+OLD_DOMAIN+';case .'+SCOPE+':return .'+DOMAIN+';default:')
        # Only the four explicitly inherited capability properties.
        lines=s.splitlines(keepends=True)
        for k in ('supportsWave48PhysicalCapabilities','requiresMatchedCollision','containsQualifiedSunriseSource','containsQualifiedPearlSource'):
            found=[i for i,l in enumerate(lines) if 'var '+k+':' in l];require(len(found)==1,k)
            i=found[0];lines[i]=exact(lines[i],'self == .'+OLD,'self == .'+OLD+' || self == .'+SCOPE)
        s=''.join(lines)
        s=exact(s,','+'.'+OLD+':preconditionFailure("missing sealed scope")',','+'.'+OLD+',.'+SCOPE+':preconditionFailure("missing sealed scope")',4)
        s=exact(s,'    var extraEnabled:Bool{','''    var extraEnabled:Bool{
        if self == .qualifiedAsterionObservedGlasslineX {
            #if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_X_GLASSLINE_149_PHYSICAL_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
            let prior=CityExpandedScopeSeal.observedWestOrchid147.ids,expanded=CityExpandedScopeSeal.observedGlassline149.ids
            return CityPhysicalArchiveScope.qualifiedAsterionObservedWestX54.extraEnabled && CityPhysicalArchiveScope.observedWestOrchid147ProductEnabled && prior.count==147 && expanded.count==149 && expanded==(prior+[123,141]).sorted()
            #else
            return false
            #endif
        }''')
        s=exact(s,'matchedWestHairpin:archive.scope == .'+OLD+')','matchedWestHairpin:archive.scope == .'+OLD+' || archive.scope == .'+SCOPE+')')
    elif name=='CityCollisionSourceProjection.swift':
        s=exact(s,'(seal.schema==14 || seal.schema==15)','(seal.schema==14 || seal.schema==15 || seal.schema==16)')
    elif name=='CityCheckpoint.swift':
        a='(archive.scope == .qualifiedAsterionObservedWestX54 && archive.tileIDs==CityExpandedScopeSeal.observedWestOrchid147.ids && CityExpandedScopeSeal.observedWestOrchid147.ids==(CityExpandedScopeSeal.observedNorthCorridor144.ids+Array(CityExpandedScopeSeal.orchidWestIDs)).sorted())),'
        b=a[:-3]+') ||\n                    (archive.scope == .qualifiedAsterionObservedGlasslineX && archive.scope.extraEnabled && archive.tileIDs==CityExpandedScopeSeal.observedGlassline149.ids && CityExpandedScopeSeal.observedGlassline149.ids==(CityExpandedScopeSeal.observedWestOrchid147.ids+Array(CityExpandedScopeSeal.glasslineIDs)).sorted())), '
        # Build explicit balanced ending; old anchor has 2 closes after sorted().
        b=a.replace('sorted())),','sorted()) ||\n                    (archive.scope == .qualifiedAsterionObservedGlasslineX && archive.scope.extraEnabled && archive.tileIDs==CityExpandedScopeSeal.observedGlassline149.ids && CityExpandedScopeSeal.observedGlassline149.ids==(CityExpandedScopeSeal.observedWestOrchid147.ids+Array(CityExpandedScopeSeal.glasslineIDs)).sorted())),')
        s=exact(s,a,b)
    elif name=='CityHeliosProductBindingX44.swift':
        s=exact(s,','+OLD_DOMAIN+'\n',','+OLD_DOMAIN+','+DOMAIN+'\n')
        s=exact(s,'case .'+OLD_DOMAIN+':return .'+OLD+'}', 'case .'+OLD_DOMAIN+':return .'+OLD+';case .'+DOMAIN+':return .'+SCOPE+'}')
        s=exact(s,',.'+OLD_DOMAIN+':return scope.extraEnabled',',.'+OLD_DOMAIN+',.'+DOMAIN+':return scope.extraEnabled')
        s=exact(s,',.'+OLD_DOMAIN+'].filter',',.'+OLD_DOMAIN+',.'+DOMAIN+'].filter')
    elif name=='CityVehicleSupport.swift':
        old='        broadNamedTravel=observed134Travel || observed136Travel || observedNorthReef137Travel || observedNorthCorridor144Travel || observedWestOrchid147Travel'
        new='''        #if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_X_GLASSLINE_149_PHYSICAL_QUALIFICATION
        let prior147=CityExpandedScopeSeal.observedWestOrchid147.ids,exact149=CityExpandedScopeSeal.observedGlassline149.ids
        let observedGlassline149Travel=archive.scope == .qualifiedAsterionObservedGlasslineX && archive.scope.extraEnabled && archive.scope.requiresMatchedCollision && exact136Inherited && archive.tileIDs==exact149 && exact137==(exact136+[117]).sorted() && exact144==(exact137+Array(CityExpandedScopeSeal.northCorridorNewIDs)).sorted() && prior147==(exact144+Array(CityExpandedScopeSeal.orchidWestIDs)).sorted() && exact149==(prior147+Array(CityExpandedScopeSeal.glasslineIDs)).sorted()
        #else
        let observedGlassline149Travel=false
        #endif
'''+old+' || observedGlassline149Travel'
        s=exact(s,old,new)
    else: raise ValueError(name)
    return s

def prepare(base,out):
    before=roster(base);require(len(before)==451 and H(C(before))==BASE and all(before[n]==v for n,v in PINS.items()),'exact pinned Build66 graph')
    out.mkdir()
    for n in before: shutil.copyfile(base/n,out/n)
    for n in PINS:
        p=out/n;p.write_text(apply_text(n,p.read_text()))
    after=roster(out);require(set(after)==set(before) and {n for n in before if before[n]!=after[n]}==set(PINS) and roster(base)==before,'City-only source overlay')
    receipt={'base':BASE,'candidate':H(C(after)),'count':451,'leaves':{n:{'before':before[n],'after':after[n]} for n in sorted(PINS)},'hostOnlyFlag':FLAG,'productActivation':False,'physicalIPhone':False}
    print(json.dumps(receipt,sort_keys=True),flush=True);return receipt

def run(*a,**kw): return subprocess.run(list(map(str,a)),check=True,**kw)

TAILS={297:(19520,19791,'38de8baf3cfc5badb3734ddc3fd2c3fb138cdbb1b06f443e73a03d982be9880d'),350:(20720,21008,'c4eaf22cf0c6c5064c2cafe41b739ce6f6c9a80a69bdda56e31abb3c4c6e3f87')}
def tower_corpus(tapes,tails,out):
    out.mkdir();base=json.loads(pinned(tapes/'glassline-149.json',TAPES['glassline-149']))
    for id,(prefix,last,pin) in TAILS.items():
        a=json.loads(pinned(tails/f'glassline-tower{id}.json',pin));require(a['sourceRevision']==base['sourceRevision'] and a['sourceTree']==base['sourceTree'] and a['sourceNoTravel'] and a['baseTapeSHA']==TAPES['glassline-149'] and a['archiveSHA']==ARCHIVES[149][1] and a['target']==id and a['prefixTicks']==prefix and a['lastTick']==last and len(a['rows'])==last-prefix and a['pressureRows'][0]['tick']==last,'tower provenance')
        rows=base['rows'][:prefix]+a['rows'];owners=[189]
        for r in rows:
            if owners[-1]!=r['state']['owner']:owners.append(r['state']['owner'])
        recovery=a['recovery'];result={k:base[k] for k in ('sourceRevision','sourceTree','sourceNoTravel','first147')};result.update(label=f'glassline-tower{id}',ticks=last,owners=owners,rows=rows,contact=None,tower=id,first149=None,recovery=recovery,recoveryOwner=a['owner'],recoveryHalo=[],recoveryDelta=0)
        raw=C(result);(out/f'glassline-tower{id}.json').write_bytes(raw);print('CITY149_TOWER_COMBINED',id,H(raw),flush=True)

def host_harness():
    s=pinned(SOLO/'city-west-orchid147-product/ProductHostChecks.swift','dbea780fd370edcdacf4635e2fadb831b8bab967e29014e896296a8102381583').decode()
    s=exact(s,'        let owners:[Int],recovery:Point,recoveryOwner:Int,recoveryHalo:[Int],recoveryDelta:Double,contact:Contact?', '''        struct Boundary:Decodable{let tick:Int;let missing,footprint:[Int]}
        let owners:[Int],recovery:Point,recoveryOwner:Int,recoveryHalo:[Int],recoveryDelta:Double,contact:Contact?
        let first147,first149:Boundary?
        let tower:Int?''')
    start=s.index('        let pRoot=');end=s.index('        func digest(',start)
    s=s[:start]+'''        let pRoot=root.appendingPathComponent(CityHeliosPhysicalResourcesX44.directoryName,isDirectory:true),height=root.appendingPathComponent(CityHeliosPhysicalResourcesX44.heightDirectoryName,isDirectory:true)
        let old=CityExpandedWorldDomain.observedWestOrchid147,new=CityExpandedWorldDomain.observedGlassline149
        try require(old.available&&new.available&&CityExpandedWorldDomain.product==old&&CityTileGrid.asterionSceneIDs==old.tileIDs&&new.tileIDs==(old.tileIDs+[123,141]).sorted()&&new.tileIDs.count==149,"exact independent host-only 149 scope, product147 unchanged")
        let oldPhysical=try CityHeliosPhysicalResourcesX44.load(root:pRoot,domain:old,heightRoot:height)
        let newPhysical=try CityHeliosPhysicalResourcesX44.load(root:pRoot,domain:new,heightRoot:height)
        let oldReceipt=try need(oldPhysical.matchedCollisionReceipt,"old matched sibling"),newReceipt=try need(newPhysical.matchedCollisionReceipt,"new matched sibling")
        let a147=try CityTileArchive(data:oldPhysical.terrain,scope:oldPhysical.scope,heightRoot:oldPhysical.heightRoot,matchedCollision:oldReceipt),a149=try CityTileArchive(data:newPhysical.terrain,scope:newPhysical.scope,heightRoot:newPhysical.heightRoot,matchedCollision:newReceipt)
        try require(a147.tileIDs.count==147&&a147.staticCount==492&&a147.streetCount==4758&&a149.tileIDs.count==149&&a149.staticCount==500&&a149.streetCount==4838,"exact prior and new typed archives")
        try reject("no silent old bytes under new identity"){_=try CityTileArchive(data:oldPhysical.terrain,scope:newPhysical.scope,heightRoot:newPhysical.heightRoot,matchedCollision:newReceipt)}
        try reject("no silent new bytes under old identity"){_=try CityTileArchive(data:newPhysical.terrain,scope:oldPhysical.scope,heightRoot:oldPhysical.heightRoot,matchedCollision:oldReceipt)}
        for (domain,archive) in [(old,a147),(new,a149)]{
            let cache=try CityTileCache(archive:archive,capacity:4),lease=cache.begin(),w=try need(try cache.admit([110,111],lease:lease),"matched old inherited contact window")
            let metrics=cache.metrics,reads=archive.seekReads,collisionReads=cache.collisionSeekReads
            for id in (domain==old ? [123,141,43,122,140] : [43,122,140]){
                try reject("unadmitted original owner"){_=try cache.admit([id],lease:lease)}
                try require(cache.accepts(w)&&cache.metrics==metrics&&archive.seekReads==reads&&cache.collisionSeekReads==collisionReads,"atomic unadmitted owner, no query I/O")
            }
            for id in [110,111]{let raw=try w.readOnlyCollisionTile(id);try require(raw.staticRecords.allSatisfy{archive.staticCollider($0.serial)?.orchidStem == $0.orchidStem},"exact inherited orchid")}
            let pearl=try need(try cache.admit([45],lease:lease),"inherited Pearl")
            let rails=try pearl.readOnlyCollisionTile(45).staticRecords.filter{$0.mouthRail != nil}
            try require(!rails.isEmpty&&rails.allSatisfy{archive.staticCollider($0.serial).map{archive.scope.extraSeal?.retainsUnqualifiedPearlRail($0)==true}==true},"no inherited Pearl rail authority loss")
            if domain==new{
                let q=try need(try cache.admit([123,141],lease:lease),"exact new paired owners")
                for (id,serials) in [(123,[294,295,296,297]),(141,[347,348,349,350])]{
                    let raw=try q.readOnlyCollisionTile(id)
                    try require(raw.staticRecords.map(\\.serial)==serials&&raw.ramps.isEmpty&&raw.pool==nil,"new exact original tower geometry")
                    for serial in serials{let box=try need(archive.staticCollider(serial),"exact tower");try require(archive.scope.extraSeal?.observedLocalStatic(box,owner:id)==true&&archive.scope.extraSeal?.qualifiedGroundedFace(box,owner:id)==false,"read-only tower, no wall/roof grant")}
                }
            }
            let stale=lease;_=cache.begin();try require(try cache.admit([112],lease:stale)==nil,"stale physical lease")
        }
'''+s[end:]
    start=s.index('        let selected=');end=s.index('            let session=',start)
    s=s[:start]+'''        let selected=try CityHeliosProductSession.openSelectedDrawablePreviewHost(legacy.stageAssets,physical:oldPhysical,domain:old,streamDigest:stream,digest:digest)
        try require(selected.activeRun == nil && !selected.presentationAvailable,"existing selected147 factory no presentation lease")
        try selected.retire()
        try reject("new149 must not receive product drawable permit"){
            _=try CityHeliosProductSession.openSelectedDrawablePreviewHost(legacy.stageAssets,physical:newPhysical,domain:new,streamDigest:stream,digest:digest)
        }
        try require(args.count==7,"three exact original tapes and two negative tower tapes")
        let routes:[(CityExpandedWorldDomain,String,String,Int,Int?)]=[
            (old,args[2],"glassline-149",21233,nil),(new,args[2],"glassline-149",21233,nil),
            (new,args[3],"glassline-other-lane",20122,nil),(new,args[4],"abyss43-wet-negative",14071,nil),
            (new,args[5],"glassline-tower297",19791,297),(new,args[6],"glassline-tower350",21008,350)]
        for (domain,file,label,ticks,tower) in routes{
            let physical=domain==old ? oldPhysical:newPhysical
            let tape=URL(fileURLWithPath:file),bytes=try Data(contentsOf:tape),w=try JSONDecoder().decode(Witness.self,from:bytes)
            let bound=domain==old ? w.first147:w.first149
            let stop=tower==nil ? bound.map{$0.tick+1}:ticks
            try require(w.label==label&&w.sourceRevision==CityTileGrid.sourceRevision&&w.sourceTree==CityTileGrid.sourceTree&&w.sourceNoTravel&&w.rows.count==w.ticks&&w.ticks==ticks&&w.contact==nil&&w.tower==tower,"exact source identity")
'''+s[end:]
    s=exact(s,'var maxResidual=0.0,owners=[189],peak=4,matched=0,strikes=0,refusedNegative=false','var maxResidual=0.0,owners=[189],peak=4,matched=0,refusedNegative=false')
    s=exact(s,'let prior=session.readout.snapshot,r=row.command','let prior=session.readout.snapshot,priorWindow=session.readout.physicsTileIDs,r=row.command')
    start=s.index('                    if negative{');end=s.index('                    throw Failure.check("unexpected actual137 refusal")',start)
    s=s[:start]+'''                    let fault=try need(session.routeStopEvidence,"actual source refusal"),fp=try need(fault.footprint,"physical footprint")
                    try require(stop==i+1&&fault.committedTick==i&&step.due==1&&step.discarded==1&&fault.committed==0&&fault.discarded==1&&step.readout.physicsTileIDs==priorWindow&&fp.resident==priorWindow&&fp.representable&&session.advance(at:2000,run:run)==nil && !session.presentationAvailable,"atomic exact route refusal")
                    if let id=tower{
                        try require(fault.stage == .physics&&fault.cause.contains("unsupportedCollider")&&fault.cause.contains(String(id))&&fp.missing.isEmpty,"new ordinary tower contact still refused")
                    }else{
                        let expected=try need(bound,"expected source boundary")
                        try require(fault.stage == .admission&&fault.cause=="CityHeliosAdmissionError.unsupportedFootprint"&&fp.required==expected.footprint&&fp.missing==expected.missing,"exact missing owner rejection")
                    }
                    print("CITY149_ATOMIC_REFUSAL scope=\\(domain.tileIDs.count) route=\\(label) callback=\\(i+1) committed=\\(matched) cause=\\(fault.cause) missing=\\(fp.missing) resident=\\(fp.resident)")
                    audit.unchanged(session);refusedNegative=true;break
'''+s[end:]
    # Swift disallows lexically unreachable statements? remove the now unconditional throw after break.
    s=exact(s,'                    throw Failure.check("unexpected actual137 refusal")\n','')
    s=exact(s,'[110,111,112].contains(id)','[123,141].contains(id)')
    start=s.index('                if let strike=s.wallStrike{');end=s.index('                let map=',start)
    s=s[:start]+'                try require(s.wallStrike==nil,"no admitted wall strike in source corpus prefix")\n'+s[end:]
    s=exact(s,'try require(halo==row.sourceFootprint&&Set(halo).isSubset(of:Set(domain.tileIDs)),"exact source halo")','''try require(halo==row.sourceFootprint,"exact post source halo")
                if let b=bound,tower==nil,i+1==b.tick{try require(Set(halo).subtracting(domain.tileIDs)==Set(b.missing),"exact terminal boundary halo")}
                else{try require(Set(halo).isSubset(of:Set(domain.tileIDs)),"ordinary source halo admitted")}
                let pre=i==0 ? CityTileGrid.scopeIDs:w.rows[i-1].sourceFootprint
                try require(Set(pre).isSubset(of:Set(window)),"successful step includes pre-step physical footprint")''')
    start=s.index('            if negative{');end=s.index('            let before=session.readout.snapshot',start)
    s=s[:start]+'''            if let stop {
                try require(refusedNegative&&matched==stop-1,"exact atomic refusal count")
                audit.finish(session);try session.retire();try require(session.readout.phase == .retired&&session.readout.physicsHeightBytes==0 && !session.presentationAvailable,"actual complete Stage retirement");audit.retired(session)
                continue
            }
            try require(matched==w.ticks&&owners==w.owners&&domain==new&&w.recoveryOwner==141,"positive full route and original traversal")
'''+s[end:]
    s=exact(s,'map.sealed.count==147','map.sealed.count==149')
    s=exact(s,'old144 mask rejects actual new owner','old147 mask rejects actual new owner')
    s=exact(s,'sealed:CityExpandedWorldDomain.observedNorthCorridor144.tileIDs','sealed:old.tileIDs')
    s=exact(s,'WEST147_REAL_STAGE_PASS route=','CITY149_REAL_STAGE_PASS route=')
    s=exact(s,'strikes=\\(strikes) ','')
    return s

def host_compile(graph,resources,tapes,towers,out):
    for n,h in TAPES.items(): pinned(tapes/(n+'.json'),h)
    paths=resources/'CityHeliosPhysicalAssetsX44'
    for leaf,h in ARCHIVES.values():pinned(paths/leaf,h)
    names=json.loads((SOLO/'city-west-orchid147/HOST-ROSTER.json').read_bytes()); flags=json.loads((SOLO/'city-west-orchid147/HOST-FLAGS.json').read_bytes());require(len(names)==len(set(names))==258 and len(flags)==len(set(flags))==56,'baseline host roster')
    names.append('NativeRideChaseProfile.swift'); flags+=['HIGHWAY_CITY_EXPANDED_WEST_ORCHID_147_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_WEST_ORCHID_147_RENDER_QUALIFIED','HIGHWAY_CITY_COMMON_CHASE_FRAMING_CANDIDATE',FLAG]
    out.mkdir(); ext=(SOLO/'city-observed137/frozen-source/StageHostExtension.swift.txt').read_bytes();(out/'CityPracticeStage.swift').write_bytes((graph/'CityPracticeStage.swift').read_bytes()+b'\n'+ext)
    x41=subprocess.check_output(['git','-C',str(ROOT),'show','c2400efa5cdf94075fe21b2c36635b503bda8bf2:native/ios/city-lab/frame/helios-product-visual-admission-x41/CityHeliosProductVisualAdmission.swift']);require(H(x41)=='335c87b6cca9da8fbf7683bfcf85bb9f86666d855e79d284261635144efeff51','X41 witness pin');(out/'CityHeliosProductVisualAdmission.swift').write_bytes(x41)
    fixture=pinned(ROOT/'native/ios/appearance/tests/ZxcSelectionHostChecks.swift','b03ebc34c70043294cb47b4e255e03658f176a8ddf7131f23a3e6da4911b8f86');s=(graph/'ZxcX34KitFrame.swift').read_text();i=s.index('    static func supports(');j=s.index('    init(accepted:',i)
    (out/'SelectionFixture.swift').write_text(fixture.decode().split('@main @MainActor enum ZxcSelectionHostChecks')[0]+'\n@MainActor enum ZxcX34KitFrame {\n'+s[i:j]+'}\n')
    h=out/'GlasslineChecks.swift';h.write_text(host_harness());src=[out/n if (out/n).exists() else graph/n for n in names];require(all(p.is_file() for p in src),'exact host paths')
    cmd=[os.environ.get('SWIFTC','swiftc'),'-Onone','-whole-module-optimization','-parse-as-library','-swift-version','5','-module-cache-path',out/'cache'];
    if sys.platform.startswith('linux'):cmd+=['-use-ld=lld']
    run(*cmd,*[x for f in flags for x in ('-D',f)],*src,out/'SelectionFixture.swift',out/'CityHeliosProductVisualAdmission.swift',h,'-o',out/'stage')
    merged=out/'towers';tower_corpus(tapes,towers,merged)
    args=[tapes/(n+'.json') for n in TAPES]+[merged/f'glassline-tower{i}.json' for i in TAILS]
    with (out/'STAGE-RESULTS.txt').open('w') as log:
        result=subprocess.run([out/'stage',resources,*args],stdout=log,stderr=subprocess.STDOUT)
    receipt=(out/'STAGE-RESULTS.txt').read_text();print(receipt,flush=True);require(result.returncode==0,'native stage execution failed')
    for scope,label,tick in [(147,'glassline-149',19349),(149,'glassline-other-lane',18238),(149,'abyss43-wet-negative',13325),(149,'glassline-tower297',19791),(149,'glassline-tower350',21008)]:require(f'CITY149_ATOMIC_REFUSAL scope={scope} route={label} callback={tick} committed={tick-1}' in receipt,'negative route absent')
    require('CITY149_REAL_STAGE_PASS route=glassline-149 committed=21233' in receipt,'native positive absent')

if __name__=='__main__':
    action=sys.argv[1];paths=list(map(Path,sys.argv[2:]))
    if action=='prepare':prepare(*paths)
    elif action=='host':host_compile(*paths)
    elif action=='self-test': print('HARNESS_STATIC_PASS',len(host_harness()))
    else: raise ValueError(action)
