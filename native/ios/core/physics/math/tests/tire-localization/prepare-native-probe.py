#!/usr/bin/env python3
"""Generate a temporary observational copy of the exact native tire component.

The tracked source remains untouched. The test compiles it independently
and checks the traced native-mode output bit-for-bit against that actual
unmodified component on every source-seeded row. Other variants substitute
only one explicitly selected angle primitive inside this temporary copy.
"""
from pathlib import Path
import hashlib
import sys

if len(sys.argv)!=3: raise SystemExit('usage: prepare-native-probe.py PassTires.swift out.swift')
source_path,out_path=map(Path,sys.argv[1:]);data=source_path.read_bytes()
assert hashlib.sha256(data).hexdigest()=='5c865447d25354a36ed5e2014bca250d2c73f65e4fa5959e65b9eb6e7229cdf2','unqualified native tire component changed'
source=data.decode();source=source[source.index('struct PassTires {'):]
# Reuse actual shared structs/mode/error/profile from unmodified source.
source=source.replace('struct PassTires {','struct TireLocalizationPass {').replace('tireClamp','localizationClamp').replace('tireRange','localizationRange')
def change(old,new):
    global source
    assert source.count(old)==1, 'exact Swift seam: '+old
    source=source.replace(old,new)
def before(marker,code):change(marker,code+'\n'+marker)
def after(marker,code):change(marker,marker+'\n'+code)
before('        let front = tire(&next.front, input, front: true, u: u * c + side * s, v: side * c - u * s, dt: dt)',
       '        TireLocalizationTrace.recordFrame([("a",a),("b",b),("c",c),("s",s),("side",side)])')
after('                      front: Bool, u: Double, v: Double, dt: Double) -> PassAxleForces {',
      '        TireLocalizationTrace.begin(front: front,u: u,v: v)')
change('let scale = sqrt(u * u + 12)','let scale = TireLocalizationTrace.squareRoot(u * u + 12)')
change('let alpha = lateralWork ? atan2(v, scale) : v','let alpha = lateralWork ? TireLocalizationTrace.slipAngle(v, scale) : v')
after('        let alpha = lateralWork ? TireLocalizationTrace.slipAngle(v, scale) : v',
      '        TireLocalizationTrace.mark("slip",[("load",load),("rest",rest),("skew",skew),("loadFactor",loadFactor),("scale",scale),("spinning",spinning),("alpha",alpha)])')
change('let k = 1 - exp(-dt * max(11, abs(u)) / length)','let k = 1 - TireLocalizationTrace.exponential(-dt * max(11, abs(u)) / length)')
before('        let baseContact = load * setup.grip * recovery * localizationClamp(p.grip, 0, 2) * balance',
       '        TireLocalizationTrace.mark("flex",[("response",response),("recovery",recovery),("flex",memory.flex),("slide",memory.slide)])')
change('let side = lateralWork ? -sin(1.43 * atan(stiffness * response)) : -response',
       'let side = lateralWork ? -TireLocalizationTrace.sine(1.43 * TireLocalizationTrace.shapeAngle(stiffness * response)) : -response')
after('        let side = lateralWork ? -TireLocalizationTrace.sine(1.43 * TireLocalizationTrace.shapeAngle(stiffness * response)) : -response',
      '        TireLocalizationTrace.mark("lateral",[("contact",contact),("limit",limit),("corner",corner),("stiffness",stiffness),("shape",1.43),("side",side)])')
change('let share = combined > limit * limit ? limit / sqrt(combined) : 1',
       'let share = combined > limit * limit ? limit / TireLocalizationTrace.squareRoot(combined) : 1')
before('        memory.wheel = next','        TireLocalizationTrace.mark("force",[("torque",torque),("hydraulic",hydraulic),("service",service),("brake",brake),("mass",mass),("spring",spring),("free",free),("stopping",stopping),("braked",braked),("demand",demand),("lateral",lateral),("sideDemand",sideDemand),("combined",combined),("share",share),("fx",fx),("fy",fy),("next",next)])\n        TireLocalizationTrace.end()')
out_path.write_text('import Foundation\n// TEMPORARY SOURCE-HASH-VERIFIED TEST COPY ONLY.\n'+source)
