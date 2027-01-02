#!/usr/bin/env python3
"""Actual host-only current West147 Stage, no fake drawable, no product grant."""
from pathlib import Path
import hashlib,json,subprocess,sys,os
assert __debug__
here=Path(__file__).resolve().parent;repo,graph,resources,tapes,palette,out=map(lambda p:Path(p).resolve(),sys.argv[1:]);assert not out.exists()
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
plan=json.loads((here/'SOURCE-GRAPH.json').read_bytes());roster={p.name:H(p.read_bytes())for p in graph.glob('*.swift')};assert len(roster)==442 and H(C(roster))==plan['candidate'] and not plan['productActivation']
prior=here.parent/'city-west-orchid147';names=json.loads((prior/'HOST-ROSTER.json').read_bytes());flags=json.loads((prior/'HOST-FLAGS.json').read_bytes());assert len(names)==len(set(names))==258 and len(flags)==len(set(flags))==56;flags += ['HIGHWAY_CITY_WEST_ORCHID_147_VISUAL_SOURCE_QUALIFICATION','HIGHWAY_CITY_COMMON_CHASE_FRAMING_CANDIDATE'];names.append('NativeRideChaseProfile.swift')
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
cmd += [x for f in flags for x in ('-D',f)]+list(map(str,paths))+[str(out/'SelectionFixture.swift'),str(out/'CityHeliosProductVisualAdmission.swift'),str(here/'WestVisualChecks.swift'),'-o',str(out/'stage')]
subprocess.run(cmd,check=True)
tape=tapes/'west-three-orchid-final.json';assert H(tape.read_bytes())=='a999382640f0c2c6d02eeb1f7dcbb12e718698364f256c3da21fff401cc4d7ca';assert H(palette.read_bytes())=='bb7fa3a7c8ba6e127482c9b479d6e7a25dce5efe838c6a633a6db29ddc540d5b'
with (out/'VISUAL-RESULTS.txt').open('w')as log:subprocess.run([str(out/'stage'),str(resources),str(tape),str(palette),str(out/'FRAMES.json')],stdout=log,stderr=subprocess.STDOUT,check=True)
print((out/'VISUAL-RESULTS.txt').read_text(),flush=True)
