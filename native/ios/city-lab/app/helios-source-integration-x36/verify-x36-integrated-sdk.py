"""X36 source-only actual iPhoneOS SDK check, never a playable activation."""
import hashlib,sys
from pathlib import Path
HERE=Path(__file__).resolve().parent
OLD=HERE.parent/'frame-pacing-x35/verify-pacing-sdk.py'
if sys.argv[1:] not in ([],['--graph-only']):raise ValueError('X36 source-only gate, no build or app release')
raw=OLD.read_bytes()
if hashlib.sha256(raw).hexdigest()!='491b0ea769911de66e1b4938163cf655650148a77d5faf3d8170bacd7bdd0fad':raise ValueError('exact X35 SDK graph drift')
text=raw.decode()
anchor="exec(compile(source,str(OLD),'exec'),{'__file__':str(OLD),'__name__':'__main__'})"
insertion='''x36anchor="        files.append(pacing/'CityX35FramePacing.swift')"
x36scope=x36anchor+"""
        world=LAB/'world'
        contract=APP/'helios-source-integration-x36'
        x36=work/'helios-x36';x36.mkdir()
        replacements={
            'CityTileArchive.swift':world/'helios-archive-loader-x36/make-helios-archive-overlay.py',
            'CityVehicleSession.swift':contract/'make-nonactivation-session.py',
            'CityCheckpoint.swift':APP/'helios-session-contract-x36/make-checkpoint-overlay.py',
            'CityTrafficResponse.swift':world/'helios-traffic-expansion-x36/make-response-probe.py'}
        for name,producer in replacements.items():
            if sum(p.name==name for p in files)!=1:raise ValueError('ambiguous X36 source owner '+name)
            run(sys.executable,producer,x36/name)
        files=[x36/p.name if p.name in replacements else p for p in files]
        files+=[world/'traffic-only-terrain-x36/CityTrafficOnlyTerrain.swift',world/'helios-admission-x36/CityHeliosAdmission.swift',LAB/'frame/helios-facade-loader-x36/CityHeliosFacadeSupplement.swift',LAB/'frame/helios-facade-loader-x36/CityHeliosFacadeHostPlan.swift']
        if len(set(files))!=len(files) or len({p.name for p in files})!=len(files):raise ValueError('ambiguous X36 source graph')
        print('X36 data-only archive, typed traffic-only ground, qualified checkpoint, bounded planner, facade structural source and explicit no-playable-session guard',flush=True)
"""
if source.count(x36anchor)!=1:raise ValueError('exact X35 pacing source seam drift')
source=source.replace(x36anchor,x36scope,1)
'''+anchor
if text.count(anchor)!=1:raise ValueError('exact X35 execution seam drift')
text=text.replace(anchor,insertion,1)
exec(compile(text,str(OLD),'exec'),{'__file__':str(OLD),'__name__':'__main__'})
