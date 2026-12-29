"""Generate an explicit no-activation session guard for X36 source checks only."""
from pathlib import Path
import hashlib,sys
HERE=Path(__file__).resolve().parent
OLD=HERE.parents[1]/'world/vehicle-session/CityVehicleSession.swift'
PIN='f9cb13d8fb6c6caba40ce915168805e35d7586f8466c398ee8cf0d7f33dfab35'
raw=OLD.read_bytes()
if hashlib.sha256(raw).hexdigest()!=PIN:raise ValueError('existing session drift')
s=raw.decode()
anchor='        // New developer starts exist only under the fixed six-tile archive'
if s.count(anchor)!=1:raise ValueError('session owner seam drift')
s=s.replace(anchor,'''        // A data-only schema3 archive is not a playable session. Explicit
        // typed NPC elevation and checkpoint candidates do not grant any
        // new player activation until all actual world/renderer gates pass.
        guard archive.scope != .qualifiedHeliosX36 else {throw CityTileError.unsupportedSource}
'''+anchor,1)
if len(sys.argv)!=2:raise ValueError('fresh disposable Swift output required')
p=Path(sys.argv[1])
if p.exists() or p.resolve()==OLD.resolve():raise ValueError('no overwrite')
p.write_text(s)
print('X36 nonactivation session overlay',hashlib.sha256(p.read_bytes()).hexdigest())
