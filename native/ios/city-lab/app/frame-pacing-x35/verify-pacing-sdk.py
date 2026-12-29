"""Actual X35 iPhoneOS SDK check, using the exact X34 validated source graph.
--graph-only is explicitly lexical; no IPA, install, device, or release.
"""
import hashlib,sys
from pathlib import Path
HERE=Path(__file__).resolve().parent
OLD=HERE.parent/'native-mode-product-x34/verify-unified-sdk.py'
if sys.argv[1:] not in ([],['--graph-only']):raise ValueError('only SDK or graph-only allowed')
raw=OLD.read_bytes()
if hashlib.sha256(raw).hexdigest()!='65d5fc2cce18ce05b8e70169c9a4f762e4cc34bca1651341da3daf8de9b0d8d5':raise ValueError('X34 SDK source drift')
source=raw.decode()
anchor="        files,flags=join.join(work/'unified',files,flags,app)"
replace=anchor+'''
        pacing=APP/'frame-pacing-x35'
        names=['CityX33PreviewDiagnostics.swift','CityModeStageController.swift','CityPracticeStageAdapter.swift']
        selected={n:[p for p in files if p.name==n] for n in names}
        if not all(len(v)==1 for v in selected.values()):raise ValueError('ambiguous X34 pacing source graph')
        derived=work/'pacing'
        run(sys.executable,pacing/'make-frame-pacing-overlays.py',derived,selected[names[1]][0],selected[names[2]][0])
        files=[derived/p.name if p.name in names else p for p in files]
        files.append(pacing/'CityX35FramePacing.swift')
        if len(set(files))!=len(files) or len({p.name for p in files})!=len(files):raise ValueError('ambiguous X35 source graph')
'''
if source.count(anchor)!=1:raise ValueError('X34 join seam drift')
source=source.replace(anchor,replace,1)
# Use original ownership-relative paths; actual old tools and real source
# pins remain in force. The derived text is not committed to these owners.
exec(compile(source,str(OLD),'exec'),{'__file__':str(OLD),'__name__':'__main__'})
