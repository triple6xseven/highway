#!/usr/bin/env python3
"""Qualify skyrail through the unaltered X41 current-stage/camera host gate.
Only modify disposable host source copies; no app/receipt/blocker change.
"""
from pathlib import Path
from hashlib import sha256
from tempfile import TemporaryDirectory
import gzip, os, shlex, sys
HERE=Path(__file__).resolve().parent
OLD=HERE.parent/'helios-product-visual-admission-x41'
PINS={'verify.py':'20d066ecaaa8db436522dc647e228d45203fdf2592be49b9f2f961c8e30162df',
      'CityHeliosProductVisualAdmission.swift':'335c87b6cca9da8fbf7683bfcf85bb9f86666d855e79d284261635144efeff51',
      'HostVisualChecks.swift':'e0af686dc1731b9c608eda81a750e798040ee290d702f60e39308f9624ea1f5b'}
def exact(name):
    raw=(OLD/name).read_bytes();assert sha256(raw).hexdigest()==PINS[name],name+' source drift';return raw.decode()
def change(s,a,b):
    assert s.count(a)==1,a
    return s.replace(a,b)
with TemporaryDirectory(prefix='x42-skyrail-gate-') as name:
    d=Path(name)
    source=gzip.decompress((HERE/'SourceInstances.v1.json.gz').read_bytes())
    assert sha256(source).hexdigest()=='403b4ca1dd58f8cfd98d7737e473201c95d5abbadf9962380169e87722109e45'
    witness=d/'source.json';witness.write_bytes(source)
    asset=HERE/'AssetPack.v1.json';assert sha256(asset.read_bytes()).hexdigest()=='8bf8d5d95443f509e657b69e3e29808e7b5a78bd062ba394a8ab8c9a96e01de3'
    os.environ['X42_RAIL_WITNESS']=str(witness);os.environ['X42_RAIL_ASSET']=str(asset)
    visual=d/'CityHeliosProductVisualAdmission.swift'
    anchor='            let view=actual.view,input=actual.terrainInput,pose=actual.pose.pose,want=expected.camera'
    visual.write_text(change(exact(visual.name),anchor,anchor+'\n            try X42ActualSkyRailAudit.observe(actual,snapshot:s,trace:expected.trace,tick:expected.tick)'))
    checks=d/'HostVisualChecks.swift'
    checks.write_text(change(exact(checks.name),'    func finish()throws {','    func finish()throws {\n        try X42ActualSkyRailAudit.finish()'))
    s=exact('verify.py')
    # Existing caller already checks X38's 49 hashes and all real X41
    # source comparisons. Substitute only the authenticated test copies.
    a='"$x41/CityHeliosProductVisualAdmission.swift" "$x41/HostVisualChecks.swift"'
    b=' '.join(map(shlex.quote,[str(visual),str(checks),str(HERE/'CityHeliosRailRelic.swift'),str(HERE/'SkyRailSourceChecks.swift'),str(HERE/'ActualSkyRailChecks.swift')]))
    s=change(s,a,b)
    exec(compile(s,str(OLD/'verify.py'),'exec'),{'__file__':str(OLD/'verify.py'),'__name__':'__main__'})
