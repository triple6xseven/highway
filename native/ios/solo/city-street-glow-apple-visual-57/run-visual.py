#!/usr/bin/env python3
"""Private exact Build57 selected48 Apple Metal original vs glow-only raw visual parity (one semantic source, ABBA four actual commands).
Usage [--check-plan] REPO OWNER GRAPH REGISTRY FACADES DAMAGE38 HEIGHT_ROOT NORTH39 COMBINED41 WAVE48 SOUTH206 FROZEN_GLOW_OVERLAY OUTPUT
Actual offscreen Mac commands; exact one-owner candidate, no CI, IPA, display or device/FPS claim.
"""
from pathlib import Path
import hashlib,json,os,platform,subprocess,sys
HERE=Path(__file__).resolve().parent
GRAPH='04ddd5b32ca79beaa309b0fb327e221bfef7207e3199ed1708734bdaafa87e1f'
BASE={'CityX44StreetPlacements.swift':'5026ce0558adbe3c34217fcfa60767bd7ac17665e14593226b0757c4ee387a94'}
CANDIDATE={'CityX44StreetPlacements.swift':'3114892532f8baa1bf63cc25bbffba591de24a56a14ba4b3bfa701ce2f9e1052'}
WAVE='1fee7976ca794087dd37ac4913ae39984ca410973ba303aef78b29e769436949';COMBINED='3fcb90ebae7b30608e46f9af285dd9fd289a6ba16ec5f4d1a541f7042578df69';NORTH='df9d4d2e7894138ba13c7d98ada567db93daaca1ff841ea3b0e8796988697c22';TAPE='c93c842239266192224a382aa7ee224960aeeb6e08d7d72a3f81e0c2e828c0c1'
MANIFEST='native/ios/city-lab/app/helios-product-appearance-x44/ExpectedCombinedGraph.v1.json'
DEF=['HIGHWAY_CITY_CHASE_VIEW','HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK','HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE','HIGHWAY_CITY_ADVANCED_PLAYER_DRAW_X33','HIGHWAY_CITY_STAGE_METAL','HIGHWAY_CITY_STAGE_ADVANCED_X33_CANDIDATE','HIGHWAY_CITY_STAGE_ADVANCED_X33_PREVIEW','HIGHWAY_X34_SHARED_FACADE','HIGHWAY_NATIVE_UNIFIED_X34','HIGHWAY_RESTRICTED_PRACTICE']
EXTRA=['HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW','HIGHWAY_CITY_EXPANDED_RELICS','HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_48_PRODUCT_CANDIDATE','HIGHWAY_CITY_LIGHT_PROP_SOURCE_QUALIFICATION','HIGHWAY_TIDAL_LIVE_CANDIDATE']
def sha(b):return hashlib.sha256(b).hexdigest()
def canon(x):return (json.dumps(x,sort_keys=True,separators=(',',':'))+'\n').encode()
def pinned(p,h):
 b=p.read_bytes();assert sha(b)==h,p;return b
def edit(s,a,b,n=1):
 assert s.count(a)==n,(a[:120],s.count(a),n);return s.replace(a,b)
def run(*a,**kw):subprocess.run(list(map(str,a)),check=True,**kw)
def main():
 args=sys.argv[1:];check='--check-plan'in args;args=[p for p in args if p!='--check-plan'];assert len(args)==13,len(args)
 repo,owner,graph,registry,facades,damage,height,north,combined,wave,tape,overlay,out=map(lambda p:Path(p).resolve(),args)
 assert check or platform.system()=='Darwin','actual Apple SDK/Metal host only'
 assert not out.exists() and out.parent.is_dir() and all(p not in out.parents for p in (graph,repo,owner,overlay)),'fresh isolated output'
 files={p.name:sha(p.read_bytes()) for p in graph.iterdir()};assert len(files)==344 and sha(canon(files))==GRAPH
 assert all(files[n]==h for n,h in BASE.items())
 for n,h in CANDIDATE.items():pinned(overlay/n,h)
 merged={**files,**CANDIDATE};candidate=sha(canon(merged));assert len(merged)==344 and candidate=='412f0ab07b6d1dba794daba22e16ade355dee72f45cd693ed027352f433a3c0f'
 m=json.loads(pinned(owner/MANIFEST,'8bae71138b08edbc71d622aff894661007008f455418498df7a9392b59dee5c1'));assert sha(canon(m))=='6ac9be53388984e113130708e1f1633350245c92c011eba43b79ec4feef9ef55' and m['default_flags']==DEF
 flags=DEF+EXTRA;assert len(set(flags))==18
 hb=pinned(height/'height.bin','0b86e390819762845c5cfd38571ff7f766a767436902c86aeb9055bf2874419a');hj=pinned(height/'height.json','2ac62fddc0a7c0b1209890f62996390b18e726e431fcde569d14cec66726bf42')
 nb=pinned(north,NORTH);cb=pinned(combined,COMBINED);wb=pinned(wave,WAVE);pinned(tape,TAPE)
 out.mkdir()
 import runpy
 proof=runpy.run_path(str(HERE/'proof-owner.py'))['make'](overlay/'CityX44StreetPlacements.swift');proofPath=out/'ProofCityX44StreetPlacements.swift';proofPath.write_text(proof);assert sha(proof.encode())=='a8b40982a08a8f3c8eb1a171138a21b40ac48dc5eb2dff2b2411eecb8c546de8'
 os.environ['RUNNER_TEMP']=str(owner.parent);os.environ['PYTHONDONTWRITEBYTECODE']='1';sys.dont_write_bytecode=True
 scope=repo/'native/ios/solo/city-product-57/apple';prefix=pinned(scope/'AppleScope48.swift','a857b1554e4d466ec078456dfa628999ab16797b7e3809c923b3ffb8e5c8322f').decode()
 prefix=prefix[:prefix.index('        try autoreleasepool {')]
 prefix=edit(prefix,'import Metal\n','import Metal\nimport QuartzCore\nimport CryptoKit\n');prefix=edit(prefix,'a.count==12','a.count==9')
 prefix=edit(prefix,'@main @MainActor enum AppleProductSmoke {',"""@@HELPERS@@
@main @MainActor enum AppleProductSmoke {""")
 prefix=edit(prefix,'    static func main()throws {',"""    static func main()async {
        do{try await diagnosticMain()}catch{
            FileHandle.standardError.write(Data(("STREET_GLOW_VISUAL_CONTROLLED_FAILURE "+String(describing:error)+"\\n").utf8))
            exit(EXIT_FAILURE)
        }
    }
    static func diagnosticMain()async throws {""")
 prefix=edit(prefix,'        upload.commit();upload.waitUntilCompleted()',"""        emit("STREET_GLOW_IMMUTABLE_UPLOAD_BEGIN",["actualImmutableUpload":true,"status":statusName(upload.status)])
        upload.commit();upload.waitUntilCompleted()
        emit("STREET_GLOW_IMMUTABLE_UPLOAD_END",["actualImmutableUpload":true,"status":statusName(upload.status)])""")
 source=prefix.replace('@@HELPERS@@',(HERE/'Diagnostic.swift.txt').read_text()+'\n'+(HERE/'Fingerprint.swift.txt').read_text())+(HERE/'Tail.swift.txt').read_text()
 assert source.count('addCompletedHandler')==2 and '.addPresentedHandler' not in source and 'proof.presented(' not in source and 'CityStageDrawablePresentation(' not in source
 ext=pinned(scope/'AppleScope48Extension.swift.txt','1bcd11213b95a6abf08b7b9d238de588a3b8e6b2716659576aa3d6b0117f9cd4').decode()+'\n'+(HERE/'StageExtension.swift.txt').read_text()
 probe=out/'AppleStreetGlowVisual.swift';probe.write_text(source)
 (out/'StageExtension.swift.txt').write_text(ext)
 plan={'schema':'exact-build57-street-glow-visual-proof-v1','baseGraph':GRAPH,'candidateGraph':candidate,'sourceCount':344,'candidate':CANDIDATE,'routeSHA':TAPE,'waveSHA':WAVE,'probeSHA':sha(source.encode()),'stageTestExtensionSHA':sha(ext.encode()),'testOnlyStreetOwnerSHA':sha(proof.encode()),'actualSemanticPackets':1,'actualSceneCommandsPlanned':4,'flags':flags,'macProofExtraFlags':['HIGHWAY_STREET_DAMAGE_HOST_ONLY'],'actualDrawable':False,'physicalDevice':False,'productActivation':False}
 (out/'PLAN.json').write_text(json.dumps(plan,sort_keys=True,indent=2)+'\n');print('APPLE_STREET_GLOW_VISUAL_PLAN',json.dumps(plan,sort_keys=True),flush=True)
 sdkfiles=[(overlay if n in CANDIDATE else graph)/n for n in sorted(merged)]
 defs=[x for f in flags for x in ('-D',f)]
 if check:
  swiftc=os.environ.get('SWIFTC','swiftc');run(swiftc,'-frontend','-parse','-swift-version','5',*defs,*sdkfiles);run(swiftc,'-frontend','-parse','-swift-version','5',probe,out/'StageExtension.swift.txt',proofPath)
 else:
  # Separate parent combined Build59 actual SDK/link gate owns shipping changes.
  print('APPLE_STREET_GLOW_VISUAL_SEPARATE_FROM_PRODUCT_SDK_LINK noIPA=true',flush=True)
 # Reuse the exact previously qualified Build57 asset/shader assembly with
 # one glow-only owner and narrowed visual probe. No rebuild
 # of unrelated route suites or changed graph/resource/renderer selectors.
 P=repo/'native/ios/solo/city-stage-latency/apple-profile.py';script=pinned(P,'2caabeb6424bcd6f5aad5aded22e4f7b25cd326ac27c1c1be6f3c90f1b83bc29').decode()
 def change(a,b):
  nonlocal script
  script=edit(script,a,b)
 change('GRAPH = "0a1a22504d926a5ffe98c531b7b0c8265bdf9230fbd99789f47e6a75327e43ed"',f'GRAPH = "{GRAPH}"')
 change('assert len(files)==314 and overlay.digest(files)==GRAPH','assert len(files)==344 and overlay.digest(files)==GRAPH')
 change('read(route,"1f466df4008b4131e5f71ebde649732d426a16fdc31c7b94e92b76a136761293")',f'read(route,"{TAPE}")')
 change('"HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE"]','"HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE","HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE","HIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE","HIGHWAY_CITY_EXPANDED_48_PRODUCT_CANDIDATE","HIGHWAY_CITY_LIGHT_PROP_SOURCE_QUALIFICATION","HIGHWAY_STREET_DAMAGE_HOST_ONLY"]')
 change('        physical.mkdir()','        physical.mkdir()\n        hp=d/"CityFullHeightStoreV1";hp.mkdir()\n        (hp/"height.bin").write_bytes(HEIGHT_BIN);(hp/"height.json").write_bytes(HEIGHT_JSON)\n        (physical/"terrain-asterion-39.json").write_bytes(NORTH_BYTES)\n        (physical/"terrain-asterion-41.json").write_bytes(COMBINED_BYTES)\n        (physical/"terrain-asterion-48.json").write_bytes(WAVE_BYTES)')
 change('        include=(names-build.gpu.EXCLUDED)|additional','        include=(names-build.gpu.EXCLUDED)|additional|{"CityFullHeightStore.swift","CityFullGroundSampler.swift","CityRouteStopEvidence.swift","NativeCityMap.swift","NativeCityMapSource.generated.swift"}')
 change('ext=read(ADMISSION/"AppleQualificationExtension.swift.txt","45d933b686b83620fa638071ff508f2098c0a6da20995837222ca65e774303ab").decode()','ext=MAILBOX_EXTENSION')
 change('            selected.append(p)','            if n=="CityX44StreetPlacements.swift":p=PROOF_OWNER_FILE\n            selected.append(p)')
 change('probe.write_text(probe_source())','probe.write_text(MAILBOX_PROBE)')
 change('"-O","-module-cache-path"','"-Onone","-whole-module-optimization","-module-cache-path"')
 change('''        for i in (1,2):
            print(f"ASHLEY_APPLE_STAGE_SAMPLE_BEGIN run={i} graphSHA={GRAPH}",flush=True)
            run(d/"probe",d/"GeneratedPreviewAssets",physical,prior,facades,owner,maclibs,route)
        print("ASHLEY_APPLE_STAGE_REPEAT_PASS runs=2 noIPA=true qualityUnchanged=true physicalDevice=false",flush=True)''','''        run(d/"probe",d/"GeneratedPreviewAssets",physical,prior,facades,owner,maclibs,route,MAILBOX_OUTPUT)''')
 change('ASHLEY_APPLE_STAGE_PLAN_PASS graphSHA={GRAPH} resources={len(full)} shaders={len(shader_paths)} macSwift={len(selected)} noMetal=true noIPA=true','APPLE_STREET_GLOW_RESOURCE_PLAN_PASS graphSHA={GRAPH} resources={len(full)} shaders={len(shader_paths)} macSwift={len(selected)} noMetal=true noIPA=true')
 sys.argv=[str(P),*(['--check-plan'] if check else []),*map(str,[owner,graph,registry,facades,damage,tape])]
 env={'__file__':str(P),'__name__':'__main__','HEIGHT_BIN':hb,'HEIGHT_JSON':hj,'NORTH_BYTES':nb,'COMBINED_BYTES':cb,'WAVE_BYTES':wb,'MAILBOX_EXTENSION':ext,'MAILBOX_PROBE':source,'MAILBOX_OUTPUT':out,'MAILBOX_OVERLAY':overlay,'PROOF_OWNER_FILE':proofPath}
 exec(compile(script,str(P),'exec'),env)
 if check:print('APPLE_STREET_GLOW_VISUAL_PLAN_PASS exactGraph=True actualSDK=false actualGPU=false noActivation=true',flush=True)
 else:
  run(sys.executable,'-B',HERE/'verify-readbacks.py',out)
  print('APPLE_STREET_GLOW_ACTUAL_EVIDENCE_SHA',sha((out/'ACTUAL-GLOW-PIXEL-RESULT.json').read_bytes()),'actualSceneCommands=4 physicalDevice=false noFPS=true',flush=True)
if __name__=='__main__':main()
