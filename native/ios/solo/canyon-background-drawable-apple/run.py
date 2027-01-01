#!/usr/bin/env python3
"""Exact selected48 Apple SDK typecheck + actual Mac MetalKit primitive. No app build, signing, IPA, CI, or activation."""
from pathlib import Path
import argparse,hashlib,json,os,platform,subprocess,sys
HERE=Path(__file__).resolve().parent
BASE48='2fc1c1868c215a4375690bea7032a847db086ef2f3b4550b2ff9affab6f15698'
BASE_OWNERS={
 'NativeRenderer.swift':'b31025a5b107fa98d4723c50728c8ddbfd13d9b68fead0a6591b15536d37b843',
 'CanyonModeStageController.swift':'a8d88e4aa2dcc8023c56f9e52ad778955abf8fa1b40b5d05138221b7e6d204ab'
}
OVERLAY={
 'NativeRenderer.swift':'a3de8a858a4c31d10b3ee4c56896bfa62e5914d9a2c3abfb58bdb235fa9846ac',
 'CanyonModeStageController.swift':'6634d865a1d5fcf7dd2a782f3b1765136f2d7a890359a1b5c4f0b1c2de1f2c65'
}
EXPECTED_FLAGS=['HIGHWAY_CITY_CHASE_VIEW','HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK','HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE','HIGHWAY_CITY_ADVANCED_PLAYER_DRAW_X33','HIGHWAY_CITY_STAGE_METAL','HIGHWAY_CITY_STAGE_ADVANCED_X33_CANDIDATE','HIGHWAY_CITY_STAGE_ADVANCED_X33_PREVIEW','HIGHWAY_X34_SHARED_FACADE','HIGHWAY_NATIVE_UNIFIED_X34','HIGHWAY_RESTRICTED_PRACTICE']
EXTRA_FLAGS=['HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW','HIGHWAY_CITY_EXPANDED_RELICS','HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE','HIGHWAY_TIDAL_LIVE_CANDIDATE','HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_48_SCOPE_QUALIFICATION']
MANIFEST='native/ios/city-lab/app/helios-product-appearance-x44/ExpectedCombinedGraph.v1.json'
MANIFEST_RAW='8bae71138b08edbc71d622aff894661007008f455418498df7a9392b59dee5c1'
MANIFEST_CANON='6ac9be53388984e113130708e1f1633350245c92c011eba43b79ec4feef9ef55'
def sha(b):return hashlib.sha256(b).hexdigest()
def canonical(x):return (json.dumps(x,sort_keys=True,separators=(',',':'))+'\n').encode()
def graph_digest(files):return sha(canonical({n:sha(b) for n,b in files.items()}))
def pinned(p,h):
 assert p.is_file() and not p.is_symlink(),p
 b=p.read_bytes()
 assert sha(b)==h,p
 return b
def once(s,a,b):
 assert s.count(a)==1,(a[:120],s.count(a));return s.replace(a,b)
def run(*a,**kw):
 print('RUN',*map(str,a[:12]),'...' if len(a)>12 else '',flush=True)
 subprocess.run(list(map(str,a)),check=True,**kw)
def make_primitive(s):
 a=s.index('private struct NativeRenderDrainCounts:')
 b=s.index('private struct NativeRecordedScene',a)
 counter=s[a:b]
 assert counter.count('func complete(_ command: MTLCommandBuffer')==1
 assert 'Logger(subsystem:' in counter and 'guard retired' in counter and 'func idleForDrawableRelease()' in counter
 a=s.index('    func requestBackgroundDrawableRelease(')
 b=s.index('    /// Permanent synchronous admission retirement;',a)
 release=s[a:b]
 assert release.count('view.releaseDrawables()')==1 and 'completion.idleForDrawableRelease()' in release
 # Instrument around the single actual Apple API call. No changes to
 # predicate, idle census, same-view/paused checks, callback or signal.
 release=once(release,'    private func releaseBackgroundDrawables(_ id:UUID,stillBackground:@MainActor ()->Bool){\n','''    private func releaseBackgroundDrawables(_ id:UUID,stillBackground:@MainActor ()->Bool){
        idleCallbacks+=1
''')
 release=once(release,'        view.releaseDrawables()\n','''        let before=device.currentAllocatedSize,weakBefore=lastAttachments?.weakFacts ?? [:]
        view.releaseDrawables()
        actualReleaseCalls+=1
        releaseFacts.append(["serial":nextSerial,"beforeDeviceAllocated":before,
            "afterDeviceAllocated":device.currentAllocatedSize,"weakBeforeRelease":weakBefore,
            "weakImmediatelyAfterRelease":lastAttachments?.weakFacts ?? [:],
            "actualReleaseCall":actualReleaseCalls])
''')
 template=(HERE/'ApplePrimitive.swift.txt').read_text()
 template=once(template,'@@ACTUAL_COUNTER@@',counter)
 template=once(template,'@@ACTUAL_RELEASE_METHODS@@',release)
 return template,sha(counter.encode()),sha(s[a:b].encode())
def main():
 ap=argparse.ArgumentParser(description=__doc__)
 ap.add_argument('--check-plan',action='store_true',help='Linux safe, no SDK or Metal, exact pins and lexical parse only')
 ap.add_argument('graph',type=Path);ap.add_argument('overlay',type=Path);ap.add_argument('owner',type=Path);ap.add_argument('output',type=Path)
 opt=ap.parse_args()
 graph,overlay,owner,out=map(lambda p:p.resolve(),(opt.graph,opt.overlay,opt.owner,opt.output))
 assert not out.exists() and not opt.output.is_symlink() and out.parent.is_dir(),'fresh isolated output'
 assert graph not in out.parents and overlay not in out.parents and owner not in out.parents,'output outside inputs'
 files={p.name:p.read_bytes() for p in graph.iterdir() if p.is_file() and not p.is_symlink()}
 assert len(files)==344 and len(list(graph.iterdir()))==344 and all(n.endswith('.swift') for n in files)
 assert graph_digest(files)==BASE48,'exact selected48 graph'
 for n,h in BASE_OWNERS.items():assert sha(files[n])==h,n
 for n,h in OVERLAY.items():files[n]=pinned(overlay/n,h)
 result=graph_digest(files)
 assert len(files)==344
 m=json.loads(pinned(owner/MANIFEST,MANIFEST_RAW));assert sha(canonical(m))==MANIFEST_CANON
 assert m['default_flags']==EXPECTED_FLAGS
 flags=m['default_flags']+EXTRA_FLAGS
 assert len(set(flags))==len(flags)
 # Use existing qualification flag, NOT invent new or activate scope48.
 assert 'HIGHWAY_CITY_EXPANDED_48_PRODUCT_CANDIDATE' not in flags
 s=files['NativeRenderer.swift'].decode()
 primitive,counterSHA,releaseSHA=make_primitive(s)
 out.mkdir()
 # Use only two replacement source paths; avoid copying/rebuilding the
 # already authenticated full graph. No input checkout modified.
 sourceFiles=[(overlay if n in OVERLAY else graph)/n for n in sorted(files)]
 probe=out/'AppleDrawablePrimitive.swift';probe.write_text(primitive)
 plan={"schema":"native-background-apple-test-plan-v1","baseGraph":BASE48,"candidateGraph":result,
       "sources":344,"manifestRawSHA":MANIFEST_RAW,"manifestCanonicalSHA":MANIFEST_CANON,
       "flags":flags,"overlay":OVERLAY,"probeSHA":sha(probe.read_bytes()),"exactCounterSHA":counterSHA,"exactReleaseMethodsBeforeInstrumentationSHA":releaseSHA,
       "productDefault":"extended41 under explicit selected48 qualification flag",
       "target":"arm64-apple-ios16.0","appLinked":False,"ipa":False,"physicalDevice":False,"actualUIKit":False}
 (out/'PLAN.json').write_text(json.dumps(plan,sort_keys=True,indent=2)+'\n')
 print('APPLE_BACKGROUND_PLAN',json.dumps(plan,sort_keys=True),flush=True)
 defs=[x for f in flags for x in ('-D',f)]
 if opt.check_plan:
  swiftc=os.environ.get('SWIFTC','swiftc')
  run(swiftc,'-frontend','-parse','-swift-version','5',*defs,*sourceFiles)
  run(swiftc,'-frontend','-parse','-swift-version','5',probe)
  print('APPLE_BACKGROUND_PLAN_PASS selected48=true actualSDK=false actualGPU=false noIPA=true',flush=True)
  return
 assert platform.system()=='Darwin','actual Apple SDK/MetalKit host required; no host substitute'
 run('xcodebuild','-version')
 run('xcrun','--sdk','iphoneos','swiftc','--version')
 sdk=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip()
 # Actual full active iPhoneOS SDK typecheck of the same selected48 source
 # + exact two candidate overlays; actual Build56/default41 still preserved.
 run('xcrun','--sdk','iphoneos','swiftc','-target','arm64-apple-ios16.0','-sdk',sdk,
     '-module-name','HighwayNative','-swift-version','5','-parse-as-library',
     '-module-cache-path',out/'sdk-cache',*defs,'-typecheck',*sourceFiles)
 print('APPLE_BACKGROUND_IPHONEOS_PASS inputs=344 target=arm64-apple-ios16.0 actualUIKitSDK=true noLink=true physicalDevice=false',flush=True)
 macsdk=subprocess.check_output(['xcrun','--sdk','macosx','--show-sdk-path'],text=True).strip()
 arch=platform.machine(); assert arch in ('x86_64','arm64')
 exe=out/'drawable-primitive'
 # The real container must support an actual Apple view/drawable/device.
 # No offscreen texture substitute for headless failure.
 run('xcrun','--sdk','macosx','swiftc','-target',f'{arch}-apple-macosx13.0','-sdk',macsdk,
     '-swift-version','5','-parse-as-library','-O','-module-cache-path',out/'mac-cache',probe,
     '-framework','AppKit','-framework','Metal','-framework','MetalKit','-framework','QuartzCore','-o',exe)
 print('APPLE_BACKGROUND_MAC_BINARY_SHA',sha(exe.read_bytes()),flush=True)
 # Suggested job wall timeout external > SDK; actual primitive bounded.
 try:run(exe,out/'APPLE-METALKIT-EVIDENCE.json',timeout=120)
 except (subprocess.CalledProcessError,subprocess.TimeoutExpired):
  print('APPLE_BACKGROUND_METALKIT_UNAVAILABLE_OR_FAILED noPrimitivePassOrAllocationClaim=true',flush=True)
  raise
 evidence=json.loads((out/'APPLE-METALKIT-EVIDENCE.json').read_text())
 assert evidence['actualDevice'] and evidence['actualMTKView'] and evidence['policyPass'] and evidence['actualRealTerminalCommands']==9
 assert evidence['backgroundReleaseCalls']==3 and evidence['retirementReleaseCalls']==1 and evidence['actualIdleCallbacks']==7 and evidence['physicalIPhone']==False
 print('APPLE_BACKGROUND_COMBINED_TEST_PASS actualSDK=true actualMacPrimitive=true noUIKitExecution=true physicalIPhone=false noIPA=true')
if __name__=='__main__':main()
