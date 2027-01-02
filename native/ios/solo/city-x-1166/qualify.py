#!/usr/bin/env python3
"""Independent City147 contact candidate; materialize only scratch graphs, never product flags."""
from pathlib import Path
import hashlib, json, os, shutil, subprocess, sys

ROOT = Path(__file__).resolve().parents[4]
LANE = Path(__file__).resolve().parent
SOLO = ROOT / 'native/ios/solo'
BASE = '93fdc7529d72c942fdd3abca3ec6173c7e9df73b44dcdd6f7196f659762b1e1d'
LEAF = 'CityGroundedWallResponse.swift'
LEAF_PIN = '4a0da87ee35eb13909809ba2a9404ad70e12c642f20fb965bf181b06a8de308f'
OPT_IN = 'HIGHWAY_CITY_X_ORCHID_1166_CONTACT_QUALIFICATION'
OLD = '                guard id==1167,tile==111 else{throw CityWallError.unsupportedCollider(id)}'
NEW = '                guard CityXOrchid1166Admission.permits(serial:id,owner:tile) else{throw CityWallError.unsupportedCollider(id)}'
HELPER = '''
// City X qualification-only admission. The enclosing existing typed geometry,
// exact archive seal, multiple-contact rejection and projection guards remain.
enum CityXOrchid1166Admission {
    static func permits(serial:Int,owner:Int)->Bool {
        guard owner==111 else{return false}
        #if HIGHWAY_CITY_X_ORCHID_1166_CONTACT_QUALIFICATION
        return serial==1166 || serial==1167
        #else
        return serial==1167
        #endif
    }
}
'''
TAPES = {
    'west-three-orchid-final': 'a999382640f0c2c6d02eeb1f7dcbb12e718698364f256c3da21fff401cc4d7ca',
    'west-stem-contact': '7aa4be4ed5ca1b03ad5853441a765837263a2e472a98076702adee2a2c2df926',
    'west-other-stem-contact': 'f2f46e40f17c6d63b31276d18fa3aae3200db88f9185b9246d3d85e4df89984f',
}
TAIL_PIN = '6e562fcfc919673d30c116ee3be62a14ed17b629a1b89021f58c9f61738b0e23'
COMBINED_PIN = 'e196ff26d004d5d3801090a0074e95c5529183766cfa72990b9959ed0d43cbc0'
HOST_PIN = 'dbea780fd370edcdacf4635e2fadb831b8bab967e29014e896296a8102381583'

def sha(b): return hashlib.sha256(b).hexdigest()
def canonical(o): return (json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
def require(condition, label):
    if not condition: raise ValueError(label)
def pinned(path, digest):
    require(path.is_file() and not path.is_symlink(), str(path))
    raw=path.read_bytes(); require(sha(raw)==digest, 'pin mismatch: '+str(path)); return raw
def exact(s, a, b):
    require(s.count(a)==1, 'source anchor count: '+a[:120]); return s.replace(a,b)
def roster(graph):
    return {p.name:sha(p.read_bytes()) for p in graph.glob('*.swift') if p.is_file() and not p.is_symlink()}
def graph_sha(graph): return sha(canonical(roster(graph)))
def run(*args, **kw): return subprocess.run(list(map(str,args)),check=True,**kw)
def overlay(source):
    require('CityXOrchid1166Admission' not in source, 'already overlaid')
    before='                // Only 1167 in owner111 has an actual continuous source full-world contact witness.\n'+OLD
    return exact(source,before,NEW)+HELPER

def prepare(base, candidate):
    before=roster(base)
    require(len(before)==451 and sha(canonical(before))==BASE and before[LEAF]==LEAF_PIN, 'exact Build66 graph required')
    candidate.mkdir()
    for name in before: shutil.copyfile(base/name,candidate/name)
    p=candidate/LEAF; p.write_text(overlay(p.read_text()),encoding='utf-8')
    after=roster(candidate)
    require(set(before)==set(after) and [n for n in before if before[n]!=after[n]]==[LEAF] and roster(base)==before,'non-City drift')
    result={'base':BASE,'candidate':sha(canonical(after)),'sourceCount':451,'changedLeaf':LEAF,'before':before[LEAF],'after':after[LEAF],'qualificationFlag':OPT_IN,'productActivation':False,'physicalIPhone':False}
    print(json.dumps(result,sort_keys=True),flush=True);return result

def continued_tape(tapes, tail_path, out):
    for name,digest in TAPES.items(): pinned(tapes/(name+'.json'),digest)
    raw=(tapes/'west-other-stem-contact.json').read_bytes(); base=json.loads(raw); tail=json.loads(pinned(tail_path,TAIL_PIN))
    require(tail['schema']=='city147-orchid1166-coast-v1' and tail['baselineTapeSHA256']==TAPES['west-other-stem-contact'] and tail['sourceRevision']==base['sourceRevision'] and tail['sourceTree']==base['sourceTree'] and tail['firstTick']==11565 and tail['lastTick']==11804 and tail['additionalContacts']==0 and len(tail['rows'])==240 and tail['recovery']==base['recovery'] and tail['recoveryOwner']==111 and all(r['sourceFootprint']==[111] for r in tail['rows']), 'coast continuity')
    base['ticks']=11804;base['rows']+=tail['rows'];raw=canonical(base)
    require(sha(raw)==COMBINED_PIN,'continued tape pin');out.write_bytes(raw)

def host_harness():
    s=pinned(SOLO/'city-west-orchid147-product/ProductHostChecks.swift',HOST_PIN).decode()
    s=exact(s,'        let args=CommandLine.arguments,root=URL(fileURLWithPath:args[1],isDirectory:true)', '''        let args=CommandLine.arguments,root=URL(fileURLWithPath:args[1],isDirectory:true)
        // Actual predicate used by the guarded production response, not a parallel imitation.
        for owner in -1...324 {
            for id in 0...2000 {
                try require(CityXOrchid1166Admission.permits(serial:id,owner:owner)==(owner==111 && (id==1166 || id==1167)), "narrow allowlist")
            }
        }''')
    s=exact(s,TAPES['west-other-stem-contact'],COMBINED_PIN)
    s=exact(s,'(hit ? 11608:11564)','(hit ? 11608:11804)')
    # The former negative route becomes a measured positive; no exception is accepted.
    a=s.index('                    if negative{');b=s.index('                    throw Failure.check("unexpected actual137 refusal")',a)
    s=s[:a]+s[b:]
    a=s.index('            if negative{');b=s.index('            try require(matched==w.ticks',a)
    s=s[:a]+s[b:]
    s=exact(s,'strike.serial==1167&&strike.countedHit','strike.serial==(negative ? 1166:1167)&&strike.countedHit')
    s=exact(s,'strikes==(hit ? 1:0)','strikes==(clean ? 0:1)')
    s=exact(s,'matched=0,strikes=0,refusedNegative=false','matched=0,strikes=0')
    # Keep every existing state, pressure, cache, source halo, Recover and stale-run assertion.
    return s

def host_compile(graph, resources, tapes, out, *, candidate=False, tail=None):
    names=json.loads((SOLO/'city-west-orchid147/HOST-ROSTER.json').read_bytes()); flags=json.loads((SOLO/'city-west-orchid147/HOST-FLAGS.json').read_bytes())
    require(len(names)==len(set(names))==258 and len(flags)==len(set(flags))==56,'baseline host roster')
    names.append('NativeRideChaseProfile.swift'); flags+=['HIGHWAY_CITY_EXPANDED_WEST_ORCHID_147_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_WEST_ORCHID_147_RENDER_QUALIFIED','HIGHWAY_CITY_COMMON_CHASE_FRAMING_CANDIDATE']
    out.mkdir()
    ext=(SOLO/'city-observed137/frozen-source/StageHostExtension.swift.txt').read_bytes()
    (out/'CityPracticeStage.swift').write_bytes((graph/'CityPracticeStage.swift').read_bytes()+b'\n'+ext)
    x41=subprocess.check_output(['git','-C',str(ROOT),'show','c2400efa5cdf94075fe21b2c36635b503bda8bf2:native/ios/city-lab/frame/helios-product-visual-admission-x41/CityHeliosProductVisualAdmission.swift'])
    require(sha(x41)=='335c87b6cca9da8fbf7683bfcf85bb9f86666d855e79d284261635144efeff51','X41 witness pin');(out/'CityHeliosProductVisualAdmission.swift').write_bytes(x41)
    fixture=pinned(ROOT/'native/ios/appearance/tests/ZxcSelectionHostChecks.swift','b03ebc34c70043294cb47b4e255e03658f176a8ddf7131f23a3e6da4911b8f86')
    s=(graph/'ZxcX34KitFrame.swift').read_text();i=s.index('    static func supports(');j=s.index('    init(accepted:',i)
    (out/'SelectionFixture.swift').write_text(fixture.decode().split('@main @MainActor enum ZxcSelectionHostChecks')[0]+'\n@MainActor enum ZxcX34KitFrame {\n'+s[i:j]+'}\n')
    h=out/'ContactChecks.swift'; h.write_text(host_harness() if candidate else pinned(SOLO/'city-west-orchid147-product/ProductHostChecks.swift',HOST_PIN).decode())
    paths=[out/n if (out/n).exists() else graph/n for n in names]; require(all(p.is_file() for p in paths),'host paths')
    cmd=[os.environ.get('SWIFTC','swiftc'),'-Onone','-whole-module-optimization','-parse-as-library','-swift-version','5','-module-cache-path',out/'cache']
    if sys.platform.startswith('linux'):cmd+=['-use-ld=lld']
    if candidate: flags.append(OPT_IN)
    run(*cmd,*[x for f in flags for x in ('-D',f)],*paths,out/'SelectionFixture.swift',out/'CityHeliosProductVisualAdmission.swift',h,'-o',out/'stage')
    if candidate:
        merged=out/'1166-continued.json';continued_tape(tapes,tail,merged)
        args=[tapes/(n+'.json') for n in list(TAPES)[:2]]+[merged]
    else: args=[tapes/'west-other-stem-contact.json'];pinned(args[0],TAPES['west-other-stem-contact'])
    with (out/'STAGE-RESULTS.txt').open('w') as log: run(out/'stage',resources,*args,stdout=log,stderr=subprocess.STDOUT)
    receipt=(out/'STAGE-RESULTS.txt').read_text(); print(receipt,flush=True)
    if candidate:
        for name,ticks in [('west-three-orchid-final',11922),('west-stem-contact',11608),('west-other-stem-contact',11804)]:require(f'WEST147_REAL_STAGE_PASS route={name} committed={ticks}' in receipt,'missing positive '+name)
        require('tick=11564 id=1166' in receipt and 'REAL_STAGE_REFUSAL' not in receipt,'1166 failed to commit')
    else:require('OBSERVED147_REAL_OTHER_STEM_REFUSAL_PASS matched=11563' in receipt and 'tick=11564' in receipt,'baseline refusal not independently reproduced')

def sdk(candidate,out):
    require(sys.platform=='darwin' and len(roster(candidate))==451,'Apple SDK is required')
    flags=json.loads((SOLO/'downhill-violet-product/PRODUCT-FLAGS.json').read_bytes());require(len(flags)==len(set(flags))==74 and OPT_IN not in flags,'untouched product flags')
    out.mkdir();sdk_path=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip()
    # Typecheck the exact full product graph using an explicit qualification flag; never build/publish an IPA.
    run('xcrun','--sdk','iphoneos','swiftc','-target','arm64-apple-ios16.0','-sdk',sdk_path,'-module-name','CityXCandidate','-swift-version','5','-parse-as-library','-module-cache-path',out/'cache',*[a for f in flags+[OPT_IN] for a in ('-D',f)],*sorted(candidate.glob('*.swift')),'-typecheck')
    (out/'SDK.json').write_bytes(canonical({'graph':graph_sha(candidate),'sourceCount':451,'qualificationFlag':OPT_IN,'actualIPhoneOSSDKTypecheck':True,'actualLink':False,'physicalIPhone':False,'productActivation':False}))

def gpu_harnesses(graph, scratch):
    """Independently materialize inherited real Mac scene harness with explicit source admission."""
    prior=SOLO/'city-west-orchid147-visual'
    scratch.mkdir()
    plan={'candidate':graph_sha(graph),'productActivation':False}
    (scratch/'SOURCE-GRAPH.json').write_bytes(canonical(plan))
    # The product gate is already 147 in Build66; retain the physical-only test owner and
    # never mint a presentation grant. Only the 1166 route's frozen tail is extended.
    swift=pinned(prior/'AppleWestOffscreen.swift','c91cb42c15200c528684a163f4edca7de7c30d7bc1fdf426b4bef2096f39b442').decode()
    swift=exact(swift,TAPES['west-other-stem-contact'],COMBINED_PIN)
    swift=exact(swift,'ticks:11564,draws:[0,9700,9883,11563],refusal:true','ticks:11804,draws:[0,9700,9883,11563,11564,11804],refusal:false')
    swift=exact(swift,'CityExpandedWorldDomain.product == .observedNorthCorridor144&&CityTileGrid.asterionSceneIDs==CityExpandedScopeSeal.observedNorthCorridor144.ids,"private West147 physical+source, product144"','CityExpandedWorldDomain.product == domain&&CityTileGrid.asterionSceneIDs==domain.tileIDs,"actual selected product147"')
    swift=exact(swift,'        do{_=try CityHeliosProductSession.openSelectedDrawablePreview(legacy.stageAssets,physical:physical,domain:domain);throw GateFailure.message("unqualified selected drawable accepted")}catch CityHeliosProductSession.Failure.invalidStage{}','        let selected=try CityHeliosProductSession.openSelectedDrawablePreview(legacy.stageAssets,physical:physical,domain:domain);try require(selected.activeRun == nil && !selected.presentationAvailable,"selected factory grants no presentation");try selected.retire()')
    swift=exact(swift,'negative==1&&successfulRecover==[111,112]&&commands==26','negative==0&&successfulRecover==[111,112]&&commands==29')
    swift=exact(swift,'"productSelection":144','"productSelection":147')
    swift=exact(swift,'product144=true','product147=true')
    # The original refusal branch still throws on every unexpected refusal, because every route is positive.
    (scratch/'AppleWestOffscreen.swift').write_text(swift)
    extension=pinned(prior/'AppleStageExtension.swift.txt','6765398701e1f877222990d85ce4983404a4d3ef94610990d155a44a539ca015').decode()
    extension=exact(extension,'CityExpandedWorldDomain.product == .observedNorthCorridor144,','CityExpandedWorldDomain.product == domain,')
    extension=exact(extension,'CityTileGrid.asterionSceneIDs==CityExpandedScopeSeal.observedNorthCorridor144.ids','CityTileGrid.asterionSceneIDs==domain.tileIDs')
    (scratch/'AppleStageExtension.swift.txt').write_text(extension)
    py=pinned(prior/'run-apple.py','756e69b7523cbdf4e39ed9312ef6a544fc8c742dbc16c3b0adfcd4d83c5b4efc').decode()
    py=exact(py,'len(roster)==442','len(roster)==451')
    py=exact(py,"'HIGHWAY_CITY_COMMON_CHASE_FRAMING_CANDIDATE']","'HIGHWAY_CITY_COMMON_CHASE_FRAMING_CANDIDATE','HIGHWAY_CITY_EXPANDED_WEST_ORCHID_147_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_WEST_ORCHID_147_RENDER_QUALIFIED','"+OPT_IN+"']")
    py=exact(py,"len(flags)==len(set(flags))==57 and not any('WEST_ORCHID_147_PRODUCT' in f for f in flags)","len(flags)==len(set(flags))==60 and '"+OPT_IN+"' in flags")
    py=exact(py,TAPES['west-other-stem-contact'],COMBINED_PIN)
    py=exact(py,"'physicalProductSelection':144","'physicalProductSelection':147")
    py=exact(py,"r['productSelection']==144 and r['completedGPUCommands']==26","r['productSelection']==147 and r['completedGPUCommands']==29")
    (scratch/'run-apple.py').write_text(py)
    verify=pinned(prior/'verify-apple.py','5b29dd864df6340ce99c0b4a190803fd3c090d0ed45c0c76d344ad29395be903').decode()
    verify=exact(verify,"r['productSelection']==144","r['productSelection']==147")
    verify=exact(verify,"r['completedGPUCommands']==26 and r['negative1166']==1","r['completedGPUCommands']==29 and r['negative1166']==0")
    verify=exact(verify,"len(fs)==26 and len({(f['route'],f['label'])for f in fs})==26 and len({f['actualSource'] for f in fs})==26 and len({f['actualCamera'] for f in fs})==26","len(fs)==29 and len({(f['route'],f['label'])for f in fs})==29 and len({f['actualSource'] for f in fs})==29 and len({f['actualCamera'] for f in fs})==29")
    verify=exact(verify,"'west-other-stem-contact':set(map(str,[0,9700,9883,11563]))","'west-other-stem-contact':set(map(str,[0,9700,9883,11563,11564,11804]))|{'recover'}")
    (scratch/'verify-apple.py').write_text(verify)
    shutil.copyfile(prior/'verify-original-frames.mjs',scratch/'verify-original-frames.mjs')

def gpu(candidate, owner, resources, qualification, tapes, original, tail, out):
    require(sys.platform=='darwin' and len(roster(candidate))==451,'actual Apple host required')
    out.mkdir();scratch=out/'harness';gpu_harnesses(candidate,scratch)
    new_tapes=out/'tapes';new_tapes.mkdir()
    for name in list(TAPES)[:2]:shutil.copyfile(tapes/(name+'.json'),new_tapes/(name+'.json'))
    continued_tape(tapes,tail,new_tapes/'west-other-stem-contact.json')
    run(sys.executable,scratch/'run-apple.py',ROOT,owner,candidate,resources,qualification,new_tapes,original,out/'metal')
    run(sys.executable,scratch/'verify-apple.py',original,resources,new_tapes,out/'metal/actual',out/'verified')
    proof=json.loads((out/'verified/VERIFIED-APPLE.json').read_bytes())
    require(proof['sourceGraph']==graph_sha(candidate) and proof['nativeSharedColorDepthFrames']==29 and proof['actualGPU'] and not proof['physicalIPhone'] and not proof['drawablePresented'] and not proof['productActivation'],'independent GPU witness')

def self_test():
    s='header\n                // Only 1167 in owner111 has an actual continuous source full-world contact witness.\n'+OLD+'\nfooter\n'
    t=overlay(s);require(t.count(NEW)==1 and t.count(HELPER)==1 and 'footer' in t,'bounded edit');require('serial==1167' in t and 'serial==1166 || serial==1167' in t,'opt-in predicate');
    for invalid in [s+s,s.replace(OLD,'different'),t]:
        try:overlay(invalid)
        except ValueError:pass
        else:raise ValueError('bad overlay input accepted')
    h=host_harness();require(COMBINED_PIN in h and '11804' in h and 'actual native source mismatch' in h and 'stale run cannot reopen after Recover' in h and 'refusedNegative' not in h,'host harness guard');
    import tempfile
    with tempfile.TemporaryDirectory() as td:
        gpu_harnesses(Path(td),Path(td)/'harness')
    print('CITY_X_STATIC_TRANSFORM_PASS (not native execution)')

if __name__=='__main__':
    action=sys.argv[1]; paths=[Path(v).resolve() for v in sys.argv[2:]]
    if action=='self-test':self_test()
    elif action=='prepare':prepare(*paths)
    elif action=='host-baseline':host_compile(*paths)
    elif action=='host-candidate':host_compile(*paths[:4],candidate=True,tail=paths[4])
    elif action=='sdk':sdk(*paths)
    elif action=='gpu':gpu(*paths)
    else:raise SystemExit('unknown action')
