#!/usr/bin/env python3
"""Single authenticated source leaf, private 719 response qualification.
Existing implementation owns the event, impulse and transaction; no general
scope expansion or product flag is introduced."""
from pathlib import Path
import json,sys,shutil,subprocess,os
sys.path.insert(0,str(Path(__file__).resolve().parent.parent/'city-x-abyss150-street719'))
import qualify as red
a=red.a;n=red.n
require=n.require;exact=n.exact
FLAG='HIGHWAY_CITY_X_ABYSS_150_URN719_RESPONSE_QUALIFICATION'
LEAF='CityStreetResponse.swift'
PIN='ae9ccc138834ca8638d0543982f19e37df2300a44657ff6c315ac059796d19e6'
CANDIDATE_PIN='492f7422c31bc371c72570503a636476566f2204ba04c417702b678efcd59356'
COAST='709455f25801e20c008e4edd6d37a336e844741d2e07b8ac228fba3f73473ada'
NEGATIVES={'urn723':(723,14071,16069,'034c6ed6d4599d4d5be3941c6e8f8ce524e6a2ed9598b71d510dba363aaaf21a'),'lamp5574':(5574,13380,13854,'bc4c9099d76de70a36a8f13057b749a726a8686ebf9cc4fda7addd3bfc45950a'),'railing8515':(8515,13380,13913,'5669775df5f84517df721eadd1c60698a45566c07ba0497b681f690c56162d48')}
OLD='''guard (archive.scope == .qualifiedAsterionCombinedX47 || archive.scope.supportsWave48PhysicalCapabilities),
                      o.sibling==nil, CityLightPropContactSeal.accepts(id:o.id,kind:o.kind) else{throw CityStreetResponseError.unsupportedSite(o.id)}'''
NEW='''#if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_X_GLASSLINE_149_PHYSICAL_QUALIFICATION && HIGHWAY_CITY_X_ABYSS_150_PHYSICAL_QUALIFICATION && HIGHWAY_CITY_X_ABYSS_150_URN719_RESPONSE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
                // The exact matched schema 17 authenticates the original site,
                // including its dimensions and its position in original contact bins.
                var qualified719=false
                if o.id == 719 && o.kind == "urn" && archive.scope == .qualifiedAsterionObservedAbyssX &&
                    window.collisionTileIDs.contains(43) &&
                    archive.scope.extraEnabled && archive.matchedCollisionReceipt != nil &&
                    archive.tileIDs == CityExpandedScopeSeal.observedAbyss150.ids &&
                    CityExpandedWorldDomain.product == .observedWestOrchid147 &&
                    o.id == 719 && o.kind == "urn" && o.sibling == nil &&
                    o.x == -144.83564405911602 && o.y == 2.650767868567267 && o.z == -734.0294365667925 &&
                    o.mass == 28 && o.w == 0.56 && o.d == 0.56 && o.h == 1.86 && o.radius == 0.56 {
                    let center=try CityTileGrid.owner(x,z),siteOwner=try CityTileGrid.owner(o.x,o.z)
                    qualified719=center==43 && siteOwner==43
                }
                #else
                let qualified719=false
                #endif
                guard (archive.scope == .qualifiedAsterionCombinedX47 || archive.scope.supportsWave48PhysicalCapabilities),
                      o.sibling==nil, CityLightPropContactSeal.accepts(id:o.id,kind:o.kind) || qualified719 else{throw CityStreetResponseError.unsupportedSite(o.id)}'''
def prepare(graph,receipt,out):
    base=n.roster(graph);r=json.loads(receipt.read_bytes())
    require(len(base)==451 and n.H(n.C(base))==red.GRAPH==r['candidate'] and base[LEAF]==PIN and r['productActivation'] is False,'exact physically qualified graph')
    out.mkdir()
    for f in base:shutil.copyfile(graph/f,out/f)
    p=out/LEAF;before=p.read_text();after=exact(before,OLD,NEW);require(exact(after,NEW,OLD)==before,'only one reversible permission guard')
    require(n.H(after.encode())==CANDIDATE_PIN,"exact private response leaf")
    p.write_text(after)
    selected=n.roster(out);require({f for f in base if base[f]!=selected[f]}=={LEAF} and n.roster(graph)==base,'only exact source contact leaf')
    print(json.dumps({'base':red.GRAPH,'candidate':n.H(n.C(selected)),'count':451,'changedLeaf':LEAF,'before':PIN,'after':selected[LEAF],'hostOnlyFlag':FLAG,'productActivation':False},sort_keys=True),flush=True)
def tape(tapes,coast,out):
    base=json.loads(n.pinned(tapes/'abyss43-wet-negative.json',red.TAPE));c=json.loads(n.pinned(coast,COAST))
    require(c['sourceRevision']==base['sourceRevision'] and c['sourceTree']==base['sourceTree'] and c['sourceNoTravel'] and c['sourceTapeSHA']==red.TAPE and c['strikeReceiptSHA']==red.TAIL and c['prefixTicks']==13380 and c['ticks']==14004 and c['contactTick']==13764 and c['coastTicks']==240 and len(c['rows'])==624 and c['contact']['serial']==719 and c['recoveryOwner']==44 and c['recoveryHalo']==[43,44,61,62] and c['sourceRecoverPreservesClockMileage'] and c['sourceRecoverPreservesStreetOwner'] and c['sourceRecoverRetainsSingleContact'],'exact source coast and Recover')
    rows=base['rows'][:13380]+c['rows'];owners=[189]
    for r in rows:
        if owners[-1]!=r['state']['owner']:owners.append(r['state']['owner'])
    require(all(r['state']['streetTotal']==0 for r in rows[:13763]) and all(r['state']['streetTotal']==1 and r['state']['streetActive']==[719] for r in rows[13763:]),'exact first contact and no repeats')
    r={k:base[k] for k in ('sourceRevision','sourceTree','sourceNoTravel','first147')};r.update(label=c['label'],ticks=c['ticks'],owners=owners,rows=rows,contact=None,tower=None,first149=None,recovery=c['recovery'],recoveryOwner=44,recoveryHalo=c['recoveryHalo'],recoveryDelta=45.88528289905182)
    raw=n.C(r);require(n.H(raw)=='2cb2da784ddddfbef4af6fe3483226689fd60fe0d569664d09217222171dffbf','exact combined coast tape');out.write_bytes(raw);print('ABYSS150_URN719_COAST_COMBINED',n.H(out.read_bytes()),flush=True)
def negative_tapes(tapes,tail_dir,out):
    base=json.loads(n.pinned(tapes/'abyss43-wet-negative.json',red.TAPE))
    for label,(id,prefix,last,pin) in NEGATIVES.items():
        t=json.loads(n.pinned(tail_dir/(label+'.json'),pin));require(t['sourceRevision']==base['sourceRevision'] and t['sourceTree']==base['sourceTree'] and t['sourceTapeSHA']==red.TAPE and t['sourceNoTravel'] and t['prefixTicks']==prefix and t['ticks']==last and len(t['rows'])==last-prefix and t['contact']['serial']==id and t['contact']['geometry']['touch'] and t['preStep']['footprint']==[43] and t['preStep']['streetTotal']==0 and t['postStep']['streetActive']==[id],'exact independently reproduced unsupported contact')
        rows=base['rows'][:prefix]+t['rows'];owners=[189]
        for r in rows:
            if owners[-1]!=r['state']['owner']:owners.append(r['state']['owner'])
        require(all(r['state']['streetTotal']==0 for r in rows[:-1]) and rows[-1]['state']['streetTotal']==1,'first unsupported original contact')
        result={k:base[k] for k in ('sourceRevision','sourceTree','sourceNoTravel','first147')};result.update(label=t['label'],ticks=last,owners=owners,rows=rows,contact=None,tower=id,first149=None,recovery=base['recovery'],recoveryOwner=43,recoveryHalo=base['recoveryHalo'],recoveryDelta=0)
        raw=n.C(result);require(n.H(raw)=={'urn723':'7f66f1e2d393c21937d7589533e023d319a8a74203989adda9257a92b85f484d','lamp5574':'494f03630d9e2e1e3fc0f5c44d485a9074fc03c9384fbc2230ac8dc8ca969db3','railing8515':'599b3b8b86d2400e9e69f5ee48262274ad7544fc1b773ce2279be2fb6ef33dd0'}[label],'exact combined foreign tape');(out/(label+'.json')).write_bytes(raw);print('ABYSS150_UNSUPPORTED_COMBINED',label,n.H(raw),flush=True)
def harness():
    s=red.harness()
    s=exact(s,'(abyss,args[2],"abyss43-urn719",13764,719)','(abyss,args[2],"abyss43-urn719-coast",14004,nil),(abyss,args[3],"abyss43-urn723",16069,723),(abyss,args[4],"abyss43-lamp5574",13854,5574),(abyss,args[5],"abyss43-railing8515",13913,8515)')
    s=exact(s,'args.count==3,"one exact wet source tape"','args.count==6,"one positive and three genuine unsupported controls"')
    s=exact(s,'id==719&&fault.stage == .physics&&(fault.cause.contains("unsupportedStreetContact(719)")||fault.cause.contains("unsupportedSite(719)"))&&fp.missing.isEmpty&&fp.required==[43]&&fp.resident==[43,44,61,62]&&prior.streetHistory.total==0&&prior.streetHistory.active.isEmpty&&prior.trafficHistory?.destroyed==3,"exact original street contact 719 still atomic"','[723,5574,8515].contains(id)&&fault.stage == .physics&&(fault.cause.contains("unsupportedStreetContact(\\(id))")||fault.cause.contains("unsupportedSite(\\(id))"))&&fp.missing.isEmpty&&fp.required==[43]&&fp.resident==priorWindow&&prior.streetHistory.total==0&&prior.streetHistory.active.isEmpty&&prior.trafficHistory?.destroyed==3,"exact original adjacent street contact still atomic"')
    s=exact(s,'CITY150_URN719_ATOMIC_REFUSAL','CITY150_719_FOREIGN_ATOMIC_REFUSAL')
    s=exact(s,'try numbers([p.x,p.z,p.altitude,p.azimuth,p.mx,p.mz,s.pose.yawRate,s.pose.s]','''if tower==nil && i+1>=13764 {
                    let h=try need(s.streetHistory.active.first,"actual original 719 event")
                    try require(s.streetHistory.total==1&&s.streetHistory.revision==1&&s.streetHistory.active.count==1&&h.id==719&&h.seq==1&&h.sound=="stone"&&abs(h.at-114.70000000003735)<1e-10&&h.vx == -8&&h.vz == -1&&s.streetHistory.queue.map({$0.id})==[719]&&s.streetHistory.audio?.id==719,"exact original single street event, velocity, sequence and queue")
                }else{try require(s.streetHistory.total==0&&s.streetHistory.revision==0&&s.streetHistory.active.isEmpty,"no early street event")}
                try numbers([p.x,p.z,p.altitude,p.azimuth,p.mx,p.mz,s.pose.yawRate,s.pose.s]''')
    s=exact(s,'w.recoveryOwner==(label=="abyss43-wet-negative" ? 43:141)','w.recoveryOwner==44')
    s=exact(s,'p.v==0,"original Recover same actual owner time/mileage"','p.v==0&&rec.snapshot.streetHistory.active==before.streetHistory.active&&rec.snapshot.streetHistory.total==1&&rec.snapshot.streetHistory.revision==1&&rec.snapshot.streetHistory.queue==before.streetHistory.queue,"original Recover same physical session owner, time/mileage and the original street event"')
    s=exact(s,'try reject("old147 mask rejects actual new owner"){_=try NativeCityMapSnapshot(x:p.x,z:p.z,azimuth:p.azimuth,tick:rec.snapshot.ticks,sealed:(label=="abyss43-wet-negative" ? new.tileIDs:old.tileIDs),resident:rec.physicsTileIDs,atlas:atlas)}','''try require(rec.physicsTileIDs==[43,44,61,62]&&abs(p.altitude-1.943910754861165)<1e-10,"original Recover44 in warm exact halo")
            // Owner44 is already in the previous map. Recover must not
            // manufacture a new City150 admission or discard the street event.
            try require(old.tileIDs.contains(44)&&new.tileIDs.contains(44),"prior owner44 remains available")''')
    s=exact(s,'CITY150_REAL_STAGE_PASS','CITY150_URN719_RESPONSE_PASS')
    return s
def host(graph,resources,tapes,coast,tail_dir,out):
    roster=n.roster(graph);require(len(roster)==451 and roster[LEAF]==CANDIDATE_PIN,'private 719 candidate')
    paths=resources/'CityHeliosPhysicalAssetsX44'
    for leaf,h in [*n.ARCHIVES.values(),(a.WET,a.e.PIN150)]:n.pinned(paths/leaf,h)
    names=json.loads((n.SOLO/'city-west-orchid147/HOST-ROSTER.json').read_bytes()); flags=json.loads((n.SOLO/'city-west-orchid147/HOST-FLAGS.json').read_bytes());require(len(names)==len(set(names))==258 and len(flags)==len(set(flags))==56,'baseline host roster')
    names.append('NativeRideChaseProfile.swift'); flags+=['HIGHWAY_CITY_EXPANDED_WEST_ORCHID_147_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_WEST_ORCHID_147_RENDER_QUALIFIED','HIGHWAY_CITY_COMMON_CHASE_FRAMING_CANDIDATE',n.FLAG,a.FLAG,FLAG]
    out.mkdir();tape(tapes,coast,out/'combined.json');negative_tapes(tapes,tail_dir,out)
    ext=(n.SOLO/'city-observed137/frozen-source/StageHostExtension.swift.txt').read_bytes();(out/'CityPracticeStage.swift').write_bytes((graph/'CityPracticeStage.swift').read_bytes()+b'\n'+ext)
    x41=subprocess.check_output(['git','-C',str(n.ROOT),'show','c2400efa5cdf94075fe21b2c36635b503bda8bf2:native/ios/city-lab/frame/helios-product-visual-admission-x41/CityHeliosProductVisualAdmission.swift']);require(n.H(x41)=='335c87b6cca9da8fbf7683bfcf85bb9f86666d855e79d284261635144efeff51','X41 witness pin');(out/'CityHeliosProductVisualAdmission.swift').write_bytes(x41)
    fixture=n.pinned(n.ROOT/'native/ios/appearance/tests/ZxcSelectionHostChecks.swift','b03ebc34c70043294cb47b4e255e03658f176a8ddf7131f23a3e6da4911b8f86');s=(graph/'ZxcX34KitFrame.swift').read_text();i=s.index('    static func supports(');j=s.index('    init(accepted:',i)
    (out/'SelectionFixture.swift').write_text(fixture.decode().split('@main @MainActor enum ZxcSelectionHostChecks')[0]+'\n@MainActor enum ZxcX34KitFrame {\n'+s[i:j]+'}\n')
    h=out/'Urn719Response.swift';h.write_text(harness());src=[out/name if (out/name).exists() else graph/name for name in names];require(all(p.is_file() for p in src),'exact host paths')
    cmd=[os.environ.get('SWIFTC','swiftc'),'-Onone','-whole-module-optimization','-parse-as-library','-swift-version','5','-module-cache-path',out/'cache']
    if sys.platform.startswith('linux'):cmd+=['-use-ld=lld']
    n.run(*cmd,*[x for f in flags for x in ('-D',f)],*src,out/'SelectionFixture.swift',out/'CityHeliosProductVisualAdmission.swift',h,'-o',out/'stage')
    with (out/'STAGE-RESULTS.txt').open('w') as log:
        result=subprocess.run([out/'stage',resources,out/'combined.json',*[out/(label+'.json') for label in NEGATIVES]],stdout=log,stderr=subprocess.STDOUT)
    receipt=(out/'STAGE-RESULTS.txt').read_text();print(receipt,flush=True)
    require(result.returncode==0 and 'CITY150_URN719_RESPONSE_PASS route=abyss43-urn719-coast committed=14004' in receipt and 'recoveryOwner=44' in receipt,'actual exact original 719 response and Recover')
    for label,(id,prefix,last,pin) in NEGATIVES.items():
        require(f'CITY150_719_FOREIGN_ATOMIC_REFUSAL scope=150 route=abyss43-{label} callback={last} committed={last-1}' in receipt,'actual exact foreign refusal '+label)
    require(n.roster(graph)==roster,'no source graph mutation')
if __name__=='__main__':
    cmd=sys.argv[1]
    if cmd=='self-test': print('URN719_RESPONSE_HARNESS_TRANSFORMS_PASS',len(harness()));require(exact(NEW,NEW,OLD)==OLD,'reversible guard')
    elif cmd=='prepare':prepare(*map(Path,sys.argv[2:]))
    elif cmd=='tape':tape(*map(Path,sys.argv[2:]))
    elif cmd=='host':host(*map(Path,sys.argv[2:]))
    else:raise ValueError(cmd)
