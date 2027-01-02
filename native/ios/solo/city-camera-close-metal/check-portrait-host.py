#!/usr/bin/env python3
"""Actual selected Stage source isolation, no GPU or displayed receipts."""
from pathlib import Path
import hashlib,json,subprocess,sys,os
assert __debug__
here=Path(__file__).resolve().parent;repo,base,resources,out=map(lambda p:Path(p).resolve(),sys.argv[1:]);assert not out.exists()
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode();r={p.name:H(p.read_bytes())for p in base.glob('*.swift')};g=json.loads((here/'GRAPH.json').read_bytes());assert len(r)==len(list(base.iterdir()))==460 and H(C(r))==g['candidate'] and r['CityPracticeStage.swift']==g['overlays']['CityPracticeStage.swift']
prior=repo/'native/ios/solo/city-west-orchid147';names=json.loads((prior/'HOST-ROSTER.json').read_bytes());flags=json.loads((prior/'HOST-FLAGS.json').read_bytes());assert len(names)==len(set(names))==258 and len(flags)==len(set(flags))==56
flags+=['HIGHWAY_CITY_WEST_ORCHID_147_VISUAL_SOURCE_QUALIFICATION','HIGHWAY_CITY_COMMON_CHASE_FRAMING_CANDIDATE','HIGHWAY_CITY_CLOSE_CHASE_SOURCE','HIGHWAY_CITY_X_ORCHID_1166_CONTACT_QUALIFICATION','HIGHWAY_CITY_EXPANDED_WEST_ORCHID_147_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_WEST_ORCHID_147_RENDER_QUALIFIED'];names+=['NativeRideChaseProfile.swift','NativeSoloLaunchCatalog.swift','NativeSoloLaunchSource.generated.swift']
assert len(names)==len(set(names))==261 and len(flags)==len(set(flags))==62 and 'HIGHWAY_CITY_STAGE_HOST_ONLY'in flags and 'HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW'in flags
out.mkdir()
x41=subprocess.check_output(['git','-C',str(repo),'show','c2400efa5cdf94075fe21b2c36635b503bda8bf2:native/ios/city-lab/frame/helios-product-visual-admission-x41/CityHeliosProductVisualAdmission.swift']);assert H(x41)=='335c87b6cca9da8fbf7683bfcf85bb9f86666d855e79d284261635144efeff51';(out/'CityHeliosProductVisualAdmission.swift').write_bytes(x41)
fixture=(repo/'native/ios/appearance/tests/ZxcSelectionHostChecks.swift').read_bytes();assert H(fixture)=='b03ebc34c70043294cb47b4e255e03658f176a8ddf7131f23a3e6da4911b8f86'
s=(base/'ZxcX34KitFrame.swift').read_text();i=s.index('    static func supports(');j=s.index('    init(accepted:',i)
(out/'SelectionFixture.swift').write_text(fixture.decode().split('@main @MainActor enum ZxcSelectionHostChecks')[0]+'\n@MainActor enum ZxcX34KitFrame {\n'+s[i:j]+'}\n')
paths=[base/n for n in names];assert all(p.is_file()for p in paths) and base/'CityPracticeStage.swift' in paths
cmd=[os.environ.get('SWIFTC','swiftc'),'-Onone','-whole-module-optimization','-parse-as-library','-swift-version','5','-module-cache-path',str(out/'cache')]
if sys.platform.startswith('linux'):cmd+=['-use-ld=lld']
cmd += [x for f in flags for x in ('-D',f)]+list(map(str,paths))+[str(out/'SelectionFixture.swift'),str(out/'CityHeliosProductVisualAdmission.swift'),str(here/'PortraitIsolationChecks.swift'),'-o',str(out/'stage')]
subprocess.run(cmd,check=True)
result=subprocess.check_output([str(out/'stage'),str(resources)],text=True)
assert result.strip()=="CITY_CLOSE_ACTUAL_STAGE_PORTRAIT_ISOLATION_PASS freshOwners=2 legalLandscapeSources=2 portraitFacadeRefusals=2 sameOwnerBrokenRefusals=2 actualGPU=false actualDrawable=false inputLease=false physicsTicks=0 physicalIPhone=false"
rev=subprocess.check_output(['git','-C',str(repo),'rev-parse','HEAD'],text=True).strip();assert len(rev)==40
(out/'PORTRAIT-RECEIPT.json').write_bytes(C({'sourceRevision':rev,'sourceGraph':g['candidate'],'actualStageHost':True,'selectedPhysicalDomain':147,'actualStageSourcePins':{n:r[n]for n in names},'flags':flags,'fixtureSHA256':H((here/'PortraitIsolationChecks.swift').read_bytes()),'freshOwners':2,'legalLandscapeSources':2,'portraitFacadeRefusals':2,'sameOwnerBrokenRefusals':2,'portraitEcoExtentRejected':True,'actualGPU':False,'actualDrawable':False,'physicalIPhone':False,'inputLease':False,'physicsTicks':0,'productActivation':False}))
print(result.strip(),flush=True)
