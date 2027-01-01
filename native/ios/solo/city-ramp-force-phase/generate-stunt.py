from pathlib import Path
import sys,hashlib
graph,out=map(Path,sys.argv[1:]);out.mkdir(parents=True,exist_ok=True)
def source(name,pin):
    a=graph/name; b=a.read_bytes()
    assert hashlib.sha256(b).hexdigest()==pin,name
    return b.decode()
def change(s,a,b):
    assert s.count(a)==1,a
    return s.replace(a,b)
s=source('TidalAirControls.swift','ec2e8ed3c81bd5db4bb2743a327f0ce65f92346b629731980396dd472e55626b')
for a,b in [
 ('struct TidalAirControls {','struct CityStuntRampControls {'),
 ('guard r.free,r.citySport,!r.practice','guard r.free,!r.citySport,!r.practice,!r.reverse'),
 ('o.airborne,!b.recovering,(!r.reverse || !c.nitro)','!b.recovering,!c.nitro '),
 ('let street = !r.reverse,steer=c.steer','let street = r.citySport && !r.reverse,steer=c.steer'),
 ('let rackStep=rack.steeringRate*dt*(1+0.19*rescue)*1.46','let rackStep=rack.steeringRate*dt*(1+0.19*rescue)'),
 ('gain(36,0x3fd0966f2c7907f6)','gain(22,0x3fc570f2964d96b0)'),
 ('let sprint=1.72+0.21*clamp((abs(b.longitudinal)-18)/27,0,1)','let sprint=1.15+0.14*clamp((abs(b.longitudinal)-18)/26,0,1)'),
]:
 s=change(s,a,b)
a=s.index('        // citySport stays true even in reverse:');b=s.index('        a.wheelAngle+=',a)
s=s[:a]+'        // Source stunt approach citySport=false: nonstreet rack response and step.\n'+s[b:]
(out/'CityStuntRampControls.generated.swift').write_text('// Isolated source-stunt qualification derivative. No active Tidal/City modification.\n'+s)
s=source('TidalFlightTyres.swift','987cc7265d266004606b9a2ee70f1b6a06afb08c3072ab5b4f945662c6f02b2c')
for a,b in [
 ('struct TidalFlightTyres {','struct CityStuntRampTyres {'),
 ('guard r.free,r.citySport,!r.practice','guard r.free,!r.citySport,!r.practice,!r.reverse'),
 ('street = !input.road.reverse','street = input.road.citySport && !input.road.reverse'),
]:s=change(s,a,b)
(out/'CityStuntRampTyres.generated.swift').write_text('// Isolated source-stunt qualification derivative. No active Tidal/City modification.\n'+s)
