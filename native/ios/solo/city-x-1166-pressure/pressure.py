#!/usr/bin/env python3
"""Independent repeat-pressure regression on the already qualified 1166 graph."""
from pathlib import Path
import sys,json,hashlib,os,subprocess
sys.path.insert(0,str(Path(__file__).resolve().parent.parent/'city-x-1166'))
import qualify as q
TAIL='1df78dddb3307e86aff3e30829e0820549aa687baf6d9ce9b56b2ab2b7b079a8';COMBINED='7774026f47cbebd347e64dd01258510892c106f849084081f50a23376c718152';TICKS=[11564,11587,11589,11590,11591,11592,11593,11594,11595,11596]
def harness():
    s=q.host_harness();s=q.exact(s,'        let owners:[Int],recovery:Point,recoveryOwner:Int,recoveryHalo:[Int],recoveryDelta:Double,contact:Contact?','        let owners:[Int],recovery:Point,recoveryOwner:Int,recoveryHalo:[Int],recoveryDelta:Double,contact:Contact?\n        let pressureRows:[Contact]?')
    s=q.exact(s,q.COMBINED_PIN,COMBINED);s=q.exact(s,'(hit ? 11608:11804)','(hit ? 11608:11596)')
    s=q.exact(s,'let witness=try need(w.contact,"actual original typed pressure receipt")','let expected=try need(w.pressureRows,"exact repeated original pressure rows")\n                    let witness=try need(expected.first(where:{$0.tick==i+1}),"exact pressure tick")')
    s=q.exact(s,'strike.serial==(negative ? 1166:1167)&&strike.countedHit','strike.serial==1166&&strike.countedHit==(i+1==11564)')
    s=q.exact(s,'nonRollable=true originalCandidateOrder=','nonRollable=true originalCandidateOrder=') if False else s
    s=q.exact(s,'                if let strike=s.wallStrike{','                let expectedPressure = w.pressureRows?.contains(where:{$0.tick==i+1})==true\n                try require((s.wallStrike != nil)==expectedPressure,"no missing or additional pressure event")\n                if let strike=s.wallStrike{')
    s=q.exact(s,'strikes==(clean ? 0:1)','strikes==10&&safelyOneHit(session)')
    s=q.exact(s,'    static func main()throws{','    static func safelyOneHit(_ session:CityHeliosProductSession)->Bool{session.readout.snapshot.wallHistory.gameHits==1}\n    static func main()throws{')
    return s

def combined(tapes,tail,out):
    base=json.loads(q.pinned(tapes/'west-other-stem-contact.json',q.TAPES['west-other-stem-contact']));t=json.loads(q.pinned(tail,TAIL))
    q.require(t['sourceRevision']==base['sourceRevision'] and t['sourceTree']==base['sourceTree'] and t['baselineTapeSHA256']==q.TAPES['west-other-stem-contact'] and t['sourceNoTravel'] and t['firstTick']==11565 and t['lastTick']==11596 and t['additionalContacts']==9 and len(t['rows'])==32 and [a['tick'] for a in t['pressureRows']]==TICKS and t['recovery']==base['recovery'],'exact source repeated continuation')
    base['ticks']=11596;base['rows']+=t['rows'];base['pressureRows']=t['pressureRows'];raw=q.canonical(base);q.require(q.sha(raw)==COMBINED,'combined pin');out.write_bytes(raw)

def host(graph,resources,tapes,tail,out):
    q.require(q.graph_sha(graph)=='ac03996dc175a81bc1792d9b3d2c17e1b636115b4be33895792ef2d924b6feac','qualified 1166 source graph only')
    names=json.loads((q.SOLO/'city-west-orchid147/HOST-ROSTER.json').read_bytes()); flags=json.loads((q.SOLO/'city-west-orchid147/HOST-FLAGS.json').read_bytes());q.require(len(names)==len(set(names))==258 and len(flags)==len(set(flags))==56,'baseline host roster')
    names.append('NativeRideChaseProfile.swift'); flags+=['HIGHWAY_CITY_EXPANDED_WEST_ORCHID_147_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_WEST_ORCHID_147_RENDER_QUALIFIED','HIGHWAY_CITY_COMMON_CHASE_FRAMING_CANDIDATE',q.OPT_IN]
    out.mkdir();ext=(q.SOLO/'city-observed137/frozen-source/StageHostExtension.swift.txt').read_bytes();(out/'CityPracticeStage.swift').write_bytes((graph/'CityPracticeStage.swift').read_bytes()+b'\n'+ext)
    x41=subprocess.check_output(['git','-C',str(q.ROOT),'show','c2400efa5cdf94075fe21b2c36635b503bda8bf2:native/ios/city-lab/frame/helios-product-visual-admission-x41/CityHeliosProductVisualAdmission.swift']);q.require(q.sha(x41)=='335c87b6cca9da8fbf7683bfcf85bb9f86666d855e79d284261635144efeff51','X41 witness pin');(out/'CityHeliosProductVisualAdmission.swift').write_bytes(x41)
    fixture=q.pinned(q.ROOT/'native/ios/appearance/tests/ZxcSelectionHostChecks.swift','b03ebc34c70043294cb47b4e255e03658f176a8ddf7131f23a3e6da4911b8f86');s=(graph/'ZxcX34KitFrame.swift').read_text();i=s.index('    static func supports(');j=s.index('    init(accepted:',i)
    (out/'SelectionFixture.swift').write_text(fixture.decode().split('@main @MainActor enum ZxcSelectionHostChecks')[0]+'\n@MainActor enum ZxcX34KitFrame {\n'+s[i:j]+'}\n')
    h=out/'PressureChecks.swift';h.write_text(harness());paths=[out/n if (out/n).exists() else graph/n for n in names];q.require(all(p.is_file() for p in paths),'host paths')
    cmd=[os.environ.get('SWIFTC','swiftc'),'-Onone','-whole-module-optimization','-parse-as-library','-swift-version','5','-module-cache-path',out/'cache'];
    if sys.platform.startswith('linux'):cmd+=['-use-ld=lld']
    q.run(*cmd,*[x for f in flags for x in ('-D',f)],*paths,out/'SelectionFixture.swift',out/'CityHeliosProductVisualAdmission.swift',h,'-o',out/'stage')
    merged=out/'1166-throttle.json';combined(tapes,tail,merged)
    with (out/'STAGE-RESULTS.txt').open('w') as log:result=subprocess.run([out/'stage',resources,merged],stdout=log,stderr=subprocess.STDOUT)
    r=(out/'STAGE-RESULTS.txt').read_text();print(r,flush=True);q.require(result.returncode==0 and 'WEST147_REAL_STAGE_PASS route=west-other-stem-contact committed=11596' in r and r.count('147_REAL_SHAPED_STRIKE route=west-other-stem-contact')==10,'actual contact regression')
if __name__=='__main__':
    if sys.argv[1]=='self-test': print('PRESSURE_HARNESS_TRANSFORMS_PASS',len(harness()))
    else:host(*map(Path,sys.argv[2:]))
