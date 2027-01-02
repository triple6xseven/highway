#!/usr/bin/env python3
"""Exact prior HUD geometry witness on current actual leaves; not UIKit or iPhone."""
from pathlib import Path
import hashlib,json,subprocess,sys,os
assert __debug__
here=Path(__file__).resolve().parent;base,union,fixture,out=map(lambda p:Path(p).resolve(),sys.argv[1:]);assert not out.exists()
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode();r={p.name:H(p.read_bytes())for p in base.glob('*.swift')};u={p.name:H(p.read_bytes())for p in union.glob('*.swift')};g=json.loads((here/'GRAPH.json').read_bytes());assert len(r)==len(u)==474 and H(C(r))==g['eightRouteGraph'] and H(C(u))==g['candidate'] and H(fixture.read_bytes())=='dafd1942f6e37ad277b9d921f5cf5c2a7a8477fd4c7d73f952c4de8d9cd1b4c6'
out.mkdir();old=(base/'NativeOriginalStageHUDGeometry.swift').read_text();i=old.index('/// Original tool row for the existing six-pad Tidal owner.');(out/'BaselineGeometry.swift').write_text(old[:i].replace('NativeOriginalStageHUDGeometry','NativeOriginalStageHUDGeometryBaseline'))
names=['ArrowSurfaceLayout.swift','LandscapeArrowInput.swift','LandscapeArrowData.generated.swift','NativeOriginalThumbInput.swift','NativeSoloSettings.swift','NativeSoloCameraCatalogue.generated.swift'];assert all(r[n]==u[n]for n in names)
cmd=[os.environ.get('SWIFTC','swiftc'),'-Onone','-parse-as-library','-swift-version','5','-module-cache-path',str(out/'cache')]
if sys.platform.startswith('linux'):cmd+=['-use-ld=lld']
subprocess.run(cmd+list(map(str,[union/n for n in names]))+[str(out/'BaselineGeometry.swift'),str(union/'NativeOriginalStageHUDGeometry.swift'),str(fixture),'-o',str(out/'check')],check=True)
result=subprocess.check_output([str(out/'check')],text=True);assert result.strip()=='CITY_CAMERA_HUD_GEOMETRY_PASS checks=8512 oldExact=1000 phoneCamera=250 fallback=10 rejected=4 actualUIKit=false physicalIPhone=false';print(result,flush=True)
(out/'HUD-GEOMETRY-RECEIPT.json').write_bytes(C({'sourceGraph':g['candidate'],'actualPriorGeometryContractChecks':8512,'oldExact':1000,'phoneCamera':250,'fallback':10,'rejected':4,'actualUIKit':False,'physicalIPhone':False,'productActivation':False,'actualSourcePins':{n:u[n]for n in names+['NativeOriginalStageHUDGeometry.swift']},'baselineHUDGeometrySHA256':r['NativeOriginalStageHUDGeometry.swift'],'fixtureSHA256':H(fixture.read_bytes())}))
