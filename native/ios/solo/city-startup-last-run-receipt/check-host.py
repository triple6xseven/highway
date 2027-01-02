#!/usr/bin/env python3
"""Actual selected product Stage on host, explicitly synthetic receipt events."""
from pathlib import Path
import hashlib,json,subprocess,sys,os
assert __debug__
here=Path(__file__).resolve().parent;repo,base,overlay,resources,out=map(lambda p:Path(p).resolve(),sys.argv[1:]);assert not out.exists()
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode();r={p.name:H(p.read_bytes())for p in base.glob('*.swift')};o={p.name:H(p.read_bytes())for p in overlay.glob('*.swift')};g=json.loads((here/'GRAPH.json').read_bytes());assert len(r)==460 and H(C(r))==g['base'] and o==g['overlayLeaves'] and H(C(r|o))==g['candidate'] and r['CityFirstPresentationGate.swift']==g['unchangedGate'] and r['CityPracticeStage.swift']==g['unchangedStage']
prior=repo/'native/ios/solo/city-west-orchid147';names=json.loads((prior/'HOST-ROSTER.json').read_bytes());flags=json.loads((prior/'HOST-FLAGS.json').read_bytes());assert len(names)==len(set(names))==258 and len(flags)==len(set(flags))==56
flags+=['HIGHWAY_CITY_WEST_ORCHID_147_VISUAL_SOURCE_QUALIFICATION','HIGHWAY_CITY_COMMON_CHASE_FRAMING_CANDIDATE','HIGHWAY_CITY_CLOSE_CHASE_SOURCE','HIGHWAY_CITY_X_ORCHID_1166_CONTACT_QUALIFICATION','HIGHWAY_CITY_EXPANDED_WEST_ORCHID_147_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_WEST_ORCHID_147_RENDER_QUALIFIED'];names+=['NativeRideChaseProfile.swift','NativeSoloLaunchCatalog.swift','NativeSoloLaunchSource.generated.swift']
assert len(names)==len(set(names))==261 and len(flags)==len(set(flags))==62 and 'HIGHWAY_CITY_STAGE_HOST_ONLY'in flags and 'HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW'in flags
out.mkdir()
x41=subprocess.check_output(['git','-C',str(repo),'show','c2400efa5cdf94075fe21b2c36635b503bda8bf2:native/ios/city-lab/frame/helios-product-visual-admission-x41/CityHeliosProductVisualAdmission.swift']);assert H(x41)=='335c87b6cca9da8fbf7683bfcf85bb9f86666d855e79d284261635144efeff51';(out/'CityHeliosProductVisualAdmission.swift').write_bytes(x41)
fixture=(repo/'native/ios/appearance/tests/ZxcSelectionHostChecks.swift').read_bytes();assert H(fixture)=='b03ebc34c70043294cb47b4e255e03658f176a8ddf7131f23a3e6da4911b8f86'
s=(base/'ZxcX34KitFrame.swift').read_text();i=s.index('    static func supports(');j=s.index('    init(accepted:',i)
(out/'SelectionFixture.swift').write_text(fixture.decode().split('@main @MainActor enum ZxcSelectionHostChecks')[0]+'\n@MainActor enum ZxcX34KitFrame {\n'+s[i:j]+'}\n')
paths=[overlay/n if n in o else base/n for n in names];assert all(p.is_file()for p in paths) and base/'CityPracticeStage.swift' in paths
cmd=[os.environ.get('SWIFTC','swiftc'),'-Onone','-whole-module-optimization','-parse-as-library','-swift-version','5','-module-cache-path',str(out/'cache')]
if sys.platform.startswith('linux'):cmd+=['-use-ld=lld']
cmd += [x for f in flags for x in ('-D',f)]+list(map(str,paths))+[str(out/'SelectionFixture.swift'),str(out/'CityHeliosProductVisualAdmission.swift'),str(here/'StartupReceiptChecks.swift'),'-o',str(out/'stage')]
subprocess.run(cmd,check=True)
subprocess.run([str(out/'stage'),str(resources),str(out/'SYNTHETIC-WIRE.json')],check=True)
