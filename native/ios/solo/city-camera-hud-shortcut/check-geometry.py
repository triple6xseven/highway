#!/usr/bin/env python3
from pathlib import Path
import hashlib,json,subprocess,sys,os
assert __debug__
here=Path(__file__).resolve().parent;base,overlay,out=map(lambda p:Path(p).resolve(),sys.argv[1:]);assert not out.exists()
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode();r={p.name:H(p.read_bytes())for p in base.glob('*.swift')};o={p.name:H(p.read_bytes())for p in overlay.glob('*.swift')};g=json.loads((here/'GRAPH.json').read_bytes());assert len(r)==460 and H(C(r))==g['base'] and o==g['overlayLeaves'] and H(C(r|o))==g['candidate']
out.mkdir();old=(base/'NativeOriginalStageHUDGeometry.swift').read_text();i=old.index('/// Original tool row for the existing six-pad Tidal owner.');(out/'BaselineGeometry.swift').write_text(old[:i].replace('NativeOriginalStageHUDGeometry','NativeOriginalStageHUDGeometryBaseline'))
names=['ArrowSurfaceLayout.swift','LandscapeArrowInput.swift','LandscapeArrowData.generated.swift','NativeOriginalThumbInput.swift','NativeSoloSettings.swift','NativeSoloCameraCatalogue.generated.swift']
cmd=[os.environ.get('SWIFTC','swiftc'),'-Onone','-parse-as-library','-swift-version','5','-module-cache-path',str(out/'cache')]
if sys.platform.startswith('linux'):cmd+=['-use-ld=lld']
subprocess.run(cmd+list(map(str,[base/n for n in names]))+[str(out/'BaselineGeometry.swift'),str(overlay/'NativeOriginalStageHUDGeometry.swift'),str(here/'ShortcutGeometryChecks.swift'),'-o',str(out/'check')],check=True)
subprocess.run([str(out/'check')],check=True)
