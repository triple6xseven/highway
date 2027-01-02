#!/usr/bin/env python3
"""Narrow receipt-bound private urn723 response. No new map, no general urn grant."""
from pathlib import Path
import json,sys,subprocess,os
SOLO=Path(__file__).resolve().parent.parent
sys.path.insert(0,str(SOLO/'city-x-abyss150-product-candidate'))
import product150 as p
c=p.combined;n=c.n;require=n.require;exact=n.exact
FLAG='HIGHWAY_CITY_X_ABYSS_150_URN723_RESPONSE_QUALIFICATION'
BASE='68a000bd0a92bfda8ce46626db4b7e8e54486dde5c9d5967d111b3315baa50bd'
LEAF='CityStreetResponse.swift'
PIN='00ce325a2031c077eb72f9f51f2de5463721c2dbd41c81b19b8a21ea3956f8f6'
POST='570c62e7018404bf377b74417cc2bee2571e15f9d2f983bd47e78c20dbbbd0b3'
RECEIPTS={'recover490':('96c8061e775a9f934f1a5c953d49ff93c92b12b67f3c3936753a5a24ea4cda83',16559,128),'press60':('cb6c14d42a7138fac3675031285d3f4ed6b38456237069a58de22ed9059c2ac7',16129,61),'boundary80':('49cf76a9af9fba3f8e4857305a6e841efed9521ae86b32dcc1ab2e21a81a3180',16149,69)}
OLD='''                #else
                let qualified719=false
                #endif
                guard (archive.scope == .qualifiedAsterionCombinedX47 || archive.scope.supportsWave48PhysicalCapabilities),
                      o.sibling==nil, CityLightPropContactSeal.accepts(id:o.id,kind:o.kind) || qualified719 else{throw CityStreetResponseError.unsupportedSite(o.id)}'''
NEW='''                #if HIGHWAY_CITY_X_ABYSS_150_URN723_RESPONSE_QUALIFICATION
                // Only this authenticated original flat-ground urn. Keep the
                // existing response, active latch, owner lease and admission.
                var qualified723=false
                if o.id == 723 && o.kind == "urn" && archive.scope == .qualifiedAsterionObservedAbyssX &&
                    window.collisionTileIDs.contains(43) &&
                    archive.scope.extraEnabled && archive.matchedCollisionReceipt != nil &&
                    archive.tileIDs == CityExpandedScopeSeal.observedAbyss150.ids &&
                    qualifiedSelection && o.sibling == nil &&
                    o.x == -217.79866530466825 && o.y == 0 && o.z == -827.0493177657202 &&
                    o.yaw == Double.pi && o.sn == 1.2246467991473532e-16 && o.cs == -1 &&
                    o.mass == 28 && o.w == 0.56 && o.d == 0.56 && o.h == 1.86 && o.radius == 0.56 &&
                    o.gx == 0 && o.gz == 0 && o.queryRange == 5 && o.sound == "stone" &&
                    o.zone == 1 && o.seed == 48149 {
                    let center=try CityTileGrid.owner(x,z),siteOwner=try CityTileGrid.owner(o.x,o.z)
                    qualified723=center==43 && siteOwner==43
                }
                #else
                let qualified723=false
                #endif
                #else
                let qualified719=false,qualified723=false
                #endif
                guard (archive.scope == .qualifiedAsterionCombinedX47 || archive.scope.supportsWave48PhysicalCapabilities),
                      o.sibling==nil, CityLightPropContactSeal.accepts(id:o.id,kind:o.kind) || qualified719 || qualified723 else{throw CityStreetResponseError.unsupportedSite(o.id)}'''
def transform(raw):
    require(n.H(raw)==PIN,'exact selected candidate leaf')
    before=raw.decode();after=exact(before,OLD,NEW)
    require(exact(after,NEW,OLD)==before,'one reversible permission change')
    require(n.H(after.encode())==POST,'exact postimage')
    return after.encode()
def prepare(candidate,base,receipt,flags,out):
    old=p.check_candidate(candidate,base,receipt,flags);graph=candidate/'selected'
    require(len(old)==453 and n.H(n.C(old))==BASE and old[LEAF]==PIN,'exact City150 selected68')
    out.mkdir()
    for k,h in old.items():
        b=n.pinned(graph/k,h);(out/k).write_bytes(transform(b) if k==LEAF else b)
    after=n.roster(out)
    require({k for k in old if old[k]!=after[k]}=={LEAF} and n.roster(graph)==old,'one leaf only')
    print(json.dumps({'base':BASE,'candidate':n.H(n.C(after)),'count':453,'changedLeaf':LEAF,'before':PIN,'after':after[LEAF],'privateFlag':FLAG,'publicActivation':False},sort_keys=True),flush=True)
def tape(tapes,source_dir,out):
    base=json.loads(n.pinned(tapes/'abyss43-wet-negative.json',c.r.red.TAPE))
    for mode,(pin,ticks,attempts) in RECEIPTS.items():
        r=json.loads(n.pinned(source_dir/(mode+'.json'),pin))
        require(r['sourceRevision']==base['sourceRevision'] and r['sourceTree']==base['sourceTree'] and r['sourceTapeSHA']==c.r.red.TAPE and r['sourceNoTravel'] and r['ticks']==ticks and r['prefixTicks']==14071 and r['contactTick']==16069 and r['tailTicks']==ticks-14071 and len(r['rows'])==ticks-14071 and len(r['attempts'])==attempts and [v['tick'] for v in r['attempts'] if v['accepted']]==[16069] and r['terminal']['streetTotal']==1 and r['terminal']['streetActive']==[723],'exact original urn723 receipt')
        if mode=='recover490':require(r['recoveryMissing']==[] and r['recoveryHalo']==[43,61] and r['recovered']['streetActive']==[723] and r['recovered']['s']==r['terminal']['s'] and r['recovered']['time']==r['terminal']['time'] and r['recovered']['v']==0,'safe original recovery')
        else:require(r['recoveryMissing']==[25] and r['recovered'] is None,'unqualified recovery')
        rows=base['rows'][:14071]+r['rows'];owners=[189]
        for x in rows:
            if owners[-1]!=x['state']['owner']:owners.append(x['state']['owner'])
        require(all(x['state']['streetTotal']==0 for x in rows[:16068]) and all(x['state']['streetTotal']==1 and x['state']['streetActive']==[723] for x in rows[16068:]),'one event and live latch')
        boundary=None
        if mode=='boundary80':
            f=r['firstMissing'];require(f=={'tick':16148,'missing':[25],'footprint':[25,43],'owner':43},'exact new footprint boundary')
            boundary={k:f[k] for k in ('tick','missing','footprint')}
        else:require(r['firstMissing'] is None,'no unsupported travel')
        result={k:base[k] for k in ('sourceRevision','sourceTree','sourceNoTravel','first147')};result.update(label=r['label'],ticks=ticks,owners=owners,rows=rows,contact=None,tower=None,first149=boundary,recovery=r['recovery'],recoveryOwner=43,recoveryHalo=r['recoveryHalo'],recoveryDelta=0)
        raw=n.C(result);(out/(mode+'.json')).write_bytes(raw);print('URN723_EXACT_COMBINED',mode,n.H(raw),flush=True)
def harness():
    s=p.host_harness()
    s=exact(s,'args.count==12,"ten real positive and negative original routes"','args.count==8,"six exact stock routes"')
    start=s.index('        let routes:[');end=s.index('        for (domain,file,label,ticks,tower)',start)
    s=s[:start]+'''        let routes:[(CityExpandedWorldDomain,String,String,Int,Int?)]=[
            (abyss,args[2],"abyss43-urn719-coast",14004,nil),(abyss,args[3],"abyss43-urn723-recover490",16559,nil),
            (abyss,args[4],"abyss43-urn723-press60",16129,nil),(abyss,args[5],"abyss43-urn723-boundary80",16149,nil),
            (abyss,args[6],"abyss43-lamp5574",13854,5574),(abyss,args[7],"abyss43-railing8515",13913,8515)]
'''+s[end:]
    s=exact(s,'is719=label=="abyss43-urn719-coast"','is719=label=="abyss43-urn719-coast",is723=label.hasPrefix("abyss43-urn723-")')
    s=exact(s,'[723,5574,8515].contains(id)','[5574,8515].contains(id)')
    s=exact(s,'}else{try require(s.streetHistory.total==0&&s.streetHistory.revision==0&&s.streetHistory.active.isEmpty,"no early street event")}','''}else if is723 && i+1>=16069 {
                    let h=try need(s.streetHistory.active.first,"actual original 723 event")
                    try require(s.streetHistory.total==1&&s.streetHistory.revision==1&&s.streetHistory.active.count==1&&h.id==723&&h.seq==1&&h.sound=="stone"&&abs(h.at-133.90833333337588)<1e-10&&h.vx==0&&h.vz == -8&&s.streetHistory.queue.map({$0.id})==[723]&&s.streetHistory.audio?.id==723,"exact single 723 contact and live latch")
                }else{try require(s.streetHistory.total==0&&s.streetHistory.revision==0&&s.streetHistory.active.isEmpty,"no early street event")}''')
    anchor='            let before=session.readout.snapshot,oldOwner=session.physicalOwnerForHost,rec=try session.recover(run:run),p=rec.snapshot.pose.body'
    s=exact(s,anchor,'''            if label=="abyss43-urn723-press60"{
                let before=session.readout.snapshot,priorIDs=session.readout.physicsTileIDs
                try reject("original recovery requires unadmitted owner25"){_=try session.recover(run:run)}
                try require(session.readout.snapshot==before&&session.readout.physicsTileIDs==priorIDs&&session.activeRun==run&&handlers.currentLease()==run&&before.streetHistory.total==1,"failed recovery preserves state, lease and event")
                audit.unchanged(session);audit.finish(session);try session.retire();audit.retired(session)
                print("CITY150_723_RECOVERY25_REFUSAL committed=16129 streetTotal=1")
                continue
            }
            let priorRecoveryIDs=session.readout.physicsTileIDs
'''+anchor)
    anchor='            if is719 {try require(rec.physicsTileIDs==[43,44,61,62]&&abs(p.altitude-1.943910754861165)<1e-10&&rec.snapshot.streetHistory.total==1,"original Recover44 in warm exact halo")}'
    s=exact(s,anchor,anchor+r'''
            if is723 {
                let halo=try Set([-9.0,9.0].flatMap{dx in try [-9.0,9.0].map{dz in try CityTileGrid.owner(p.x+dx,p.z+dz)}}).sorted()
                try require(halo==[43,61],"original Recover43 exact source halo")
                try require(Set(halo).isSubset(of:Set(rec.physicsTileIDs))&&rec.physicsTileIDs==priorRecoveryIDs&&rec.physicsTileIDs.count<=4&&Set(rec.physicsTileIDs).isSubset(of:Set(abyss.tileIDs)),"Recover43 retained matched resident window \(rec.physicsTileIDs), prior \(priorRecoveryIDs)")
                try require(abs(p.altitude-0.3165979610997565)<1e-10,"exact recovered altitude actual=\(p.altitude) expected=0.3165979610997565")
                try require(rec.snapshot.streetHistory.total==1&&rec.snapshot.streetHistory.active.map(\.id)==[723],"original Recover43 retains live event")
                print("CITY150_723_RECOVER43_EXACT halo=\(halo) resident=\(rec.physicsTileIDs) altitude=\(p.altitude)")
            }
''')
    # Boundary refusal must likewise retain the event (snapshot exact in shared assertion).
    s=exact(s,'try require(fault.stage == .admission&&fault.cause=="CityHeliosAdmissionError.unsupportedFootprint"&&fp.required==expected.footprint&&fp.missing==expected.missing,"exact missing owner rejection")','''try require(fault.stage == .admission&&fault.cause=="CityHeliosAdmissionError.unsupportedFootprint"&&fp.required==expected.footprint&&fp.missing==expected.missing&&prior.streetHistory.total==1&&prior.streetHistory.active.map(\\.id)==[723],"exact missing owner rejection preserves 723")''')
    return s
def host(graph,candidate,base,receipt,flags,resources,tapes,coast,tail_dir,source_dir,out):
    old=p.check_candidate(candidate,base,receipt,flags);expected=dict(old);expected[LEAF]=POST
    before=n.roster(graph);require(len(old)==453 and n.H(n.C(old))==BASE and old[LEAF]==PIN and before==expected,'exact new graph; no unrelated leaf edits')
    names=json.loads((SOLO/'city-west-orchid147/HOST-ROSTER.json').read_bytes());hostflags=json.loads((SOLO/'city-west-orchid147/HOST-FLAGS.json').read_bytes())
    require(len(names)==len(set(names))==258 and len(hostflags)==len(set(hostflags))==56,'baseline roster')
    names+=c.EXTRA_NAMES;hostflags+=c.EXTRA_FLAGS+[p.VIS,p.P,p.R,FLAG];require(len(names)==261 and len(hostflags)==len(set(hostflags))==67,'private 723 host flag')
    for leaf,h in [*n.ARCHIVES.values(),(c.a.WET,c.a.e.PIN150)]:n.pinned(resources/'CityHeliosPhysicalAssetsX44'/leaf,h)
    out.mkdir();c.r.tape(tapes,coast,out/'combined.json');c.r.negative_tapes(tapes,tail_dir,out);tape(tapes,source_dir,out)
    ext=(SOLO/'city-observed137/frozen-source/StageHostExtension.swift.txt').read_bytes();(out/'CityPracticeStage.swift').write_bytes((graph/'CityPracticeStage.swift').read_bytes()+b'\n'+ext)
    x41=subprocess.check_output(['git','-C',str(n.ROOT),'show','c2400efa5cdf94075fe21b2c36635b503bda8bf2:native/ios/city-lab/frame/helios-product-visual-admission-x41/CityHeliosProductVisualAdmission.swift'])
    require(n.H(x41)=='335c87b6cca9da8fbf7683bfcf85bb9f86666d855e79d284261635144efeff51','X41 witness pin');(out/'CityHeliosProductVisualAdmission.swift').write_bytes(x41)
    fixture=n.pinned(n.ROOT/'native/ios/appearance/tests/ZxcSelectionHostChecks.swift','b03ebc34c70043294cb47b4e255e03658f176a8ddf7131f23a3e6da4911b8f86');s=(graph/'ZxcX34KitFrame.swift').read_text();i=s.index('    static func supports(');j=s.index('    init(accepted:',i)
    (out/'SelectionFixture.swift').write_text(fixture.decode().split('@main @MainActor enum ZxcSelectionHostChecks')[0]+'\n@MainActor enum ZxcX34KitFrame {\n'+s[i:j]+'}\n')
    h=out/'Urn723Checks.swift';h.write_text(harness());src=[out/name if (out/name).exists() else graph/name for name in names]
    require(all(x.is_file() for x in src),'exact host paths')
    cmd=[os.environ.get('SWIFTC','swiftc'),'-Onone','-whole-module-optimization','-parse-as-library','-swift-version','5','-module-cache-path',out/'cache']
    if sys.platform.startswith('linux'):cmd+=['-use-ld=lld']
    n.run(*cmd,*[x for f in hostflags for x in ('-D',f)],*src,out/'SelectionFixture.swift',out/'CityHeliosProductVisualAdmission.swift',h,'-o',out/'stage')
    with (out/'STAGE-RESULTS.txt').open('w') as log:
        cmd=(['stdbuf','-oL','-eL'] if sys.platform.startswith('linux') else [])+[out/'stage',resources,*[out/(x+'.json') for x in ('combined','recover490','press60','boundary80','lamp5574','railing8515')]]
        proc=subprocess.run(cmd,stdout=log,stderr=subprocess.STDOUT)
    log=(out/'STAGE-RESULTS.txt').read_text();print(log,flush=True)
    require(proc.returncode==0 and log.count('COMBINED150_STAGE_PASS')==2 and log.count('COMBINED150_ATOMIC_REFUSAL')==3 and log.count('CITY150_723_RECOVERY25_REFUSAL')==1,'six actual positive/negative routes')
    require(n.roster(graph)==before,'graph unchanged')
if __name__=='__main__':
    cmd=sys.argv[1]
    if cmd=='self-test':
        raw=Path(sys.argv[2]).read_bytes();print('URN723_TRANSFORMS_PASS',n.H(transform(raw)),len(harness()))
    elif cmd in ('prepare','host','tape'):globals()[cmd](*map(Path,sys.argv[2:]))
    else:raise ValueError(cmd)
