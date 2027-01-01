from pathlib import Path
import sys,hashlib
g,o=map(Path,sys.argv[1:]);o.mkdir(parents=True,exist_ok=True)
def source(n,pin=None):
 a=(g/n).read_bytes()
 if pin: assert hashlib.sha256(a).hexdigest()==pin,n
 return a.decode()
for n,start,pin in [('CityVehicleControls.swift','    init(prepared:CityMotionPrepared','f83da0cbed0bb36f0b16f26288a31c69f03f674d77690f277a2733e14f2179cd'),('CityVehicleTyres.swift','    init(prepared:CityMotionPrepared','39baa34de462226bd70930e6c158cc42b23d09c28219efc42c49315f9438ab66')]:
 s=source(n,pin)
 x=s.index(start);y=s.index('\n    }',x)+6
 (o/n).write_text(s[:x]+s[y:])
def decl(s,n):
 i=s.index(n);j=s.index('\n}',i)+2
 return s[i:j]
s=source('CityVehicleSupport.swift')
decls=decl(s,'enum CityVehicleSupportScope:')+'\n'+decl(s,'enum CityVehicleSupportReference {')
s=source('GroundedPassSession.swift');decls+='\n'+decl(s,'struct PassSessionProfile {')
s=source('CityVehicleMotion.swift');decls+='\n'+decl(s,'enum CityMotionError:')+'\n'+decl(s,'struct CityFreeMotion:')
(o/'ActualForceTypes.swift').write_text('import Foundation\n'+decls+'\n')
