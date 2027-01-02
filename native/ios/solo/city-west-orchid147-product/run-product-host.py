#!/usr/bin/env python3
"""Actual host-only current West147 Stage, no fake drawable, no product grant."""
from pathlib import Path
import hashlib,json,subprocess,sys,os
assert __debug__
here=Path(__file__).resolve().parent;repo,graph,resources,tapes,out=map(lambda p:Path(p).resolve(),sys.argv[1:]);assert not out.exists()
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
plan=json.loads((here/'SOURCE-PLAN.json').read_bytes());roster={p.name:H(p.read_bytes())for p in graph.glob('*.swift')};assert len(roster)==443 and H(C(roster))==plan['candidateProductGraph'] and plan['requiresActualWestAppleScene'];prior=here.parent/'city-west-orchid147'
names=json.loads((prior/'HOST-ROSTER.json').read_bytes());flags=json.loads((prior/'HOST-FLAGS.json').read_bytes());assert len(names)==len(set(names))==258 and len(flags)==len(set(flags))==56;flags+=['HIGHWAY_CITY_EXPANDED_WEST_ORCHID_147_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_WEST_ORCHID_147_RENDER_QUALIFIED','HIGHWAY_CITY_COMMON_CHASE_FRAMING_CANDIDATE'];names.append('NativeRideChaseProfile.swift')
assert 'HIGHWAY_CITY_STAGE_HOST_ONLY'in flags and 'HIGHWAY_CITY_EXPANDED_WEST_ORCHID_147_SCOPE_QUALIFICATION'in flags and 'HIGHWAY_CITY_EXPANDED_WEST_ORCHID_147_SHAPED_CONTACT_QUALIFICATION'in flags and 'HIGHWAY_NATIVE_ORIGINAL_GARAGE_PLATE'not in flags
out.mkdir();extension=(repo/'native/ios/solo/city-observed137/frozen-source/StageHostExtension.swift.txt').read_bytes();(out/'CityPracticeStage.swift').write_bytes((graph/'CityPracticeStage.swift').read_bytes()+b'\n'+extension)
x41=subprocess.check_output(['git','-C',str(repo),'show','c2400efa5cdf94075fe21b2c36635b503bda8bf2:native/ios/city-lab/frame/helios-product-visual-admission-x41/CityHeliosProductVisualAdmission.swift']);assert H(x41)=='335c87b6cca9da8fbf7683bfcf85bb9f86666d855e79d284261635144efeff51';(out/'CityHeliosProductVisualAdmission.swift').write_bytes(x41)
fixture=(repo/'native/ios/appearance/tests/ZxcSelectionHostChecks.swift').read_bytes();assert H(fixture)=='b03ebc34c70043294cb47b4e255e03658f176a8ddf7131f23a3e6da4911b8f86'
s=(graph/'ZxcX34KitFrame.swift').read_text();i=s.index('    static func supports(');j=s.index('    init(accepted:',i)
(out/'SelectionFixture.swift').write_text(fixture.decode().split('@main @MainActor enum ZxcSelectionHostChecks')[0]+'\n@MainActor enum ZxcX34KitFrame {\n'+s[i:j]+'}\n')
paths=[out/n if (out/n).exists()else graph/n for n in names];assert all(p.is_file()for p in paths)
# WMO uses one actual Swift compiler frontend, unlike per-primary typecheck.
cmd=[os.environ.get('SWIFTC','swiftc'),'-Onone','-whole-module-optimization','-parse-as-library','-swift-version','5','-module-cache-path',str(out/'cache')]
if sys.platform.startswith('linux'):cmd+=['-use-ld=lld']
cmd += [x for f in flags for x in ('-D',f)]+list(map(str,paths))+[str(out/'SelectionFixture.swift'),str(out/'CityHeliosProductVisualAdmission.swift'),str(here/'ProductHostChecks.swift'),'-o',str(out/'stage')]
subprocess.run(cmd,check=True)
paths=[]
for n,h in [('west-three-orchid-final','a999382640f0c2c6d02eeb1f7dcbb12e718698364f256c3da21fff401cc4d7ca'),('west-stem-contact','7aa4be4ed5ca1b03ad5853441a765837263a2e472a98076702adee2a2c2df926'),('west-other-stem-contact','f2f46e40f17c6d63b31276d18fa3aae3200db88f9185b9246d3d85e4df89984f')]:
 p=tapes/(n+'.json');assert H(p.read_bytes())==h;paths.append(p)
with (out/'STAGE-RESULTS.txt').open('w')as log:subprocess.run([str(out/'stage'),str(resources),*map(str,paths)],stdout=log,stderr=subprocess.STDOUT,check=True)
print((out/'STAGE-RESULTS.txt').read_text(),flush=True)
