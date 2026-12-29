"""One exact call-site proposal; platform and all other math paths untouched."""
from pathlib import Path
from hashlib import sha256
import sys
q=Path(__file__).resolve().parent
raw=(q/'../../world/vehicle-tyres/CityVehicleTyres.swift').read_bytes()
assert sha256(raw).hexdigest()=='e3da55992e9857dded030996afea46e9adefd6041dd2437d5306e1aa02d35e27'
s=raw.decode()
a='            let k=1-exp(-dt*max(11,abs(u))/length),stored=m.flex'
b='''            let exponent = -dt*max(11,abs(u))/length
            let relaxation = trig == .node24LinuxX64 ? Node24RelaxationExp.evaluate(exponent) : exp(exponent)
            let k=1-relaxation,stored=m.flex'''
assert s.count(a)==1
with Path(sys.argv[1]).open('x') as out:out.write(s.replace(a,b,1))
