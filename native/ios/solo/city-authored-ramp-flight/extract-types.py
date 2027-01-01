from pathlib import Path
import sys
a=Path(sys.argv[1])/'CityVehicleMotion.swift';s=a.read_text()
def declaration(name):
    i=s.index(name);j=s.index('\n}',i)+2
    return s[i:j]
Path(sys.argv[2]).write_text('import Foundation\n'+declaration('enum CityMotionError:')+'\n'+declaration('struct CityFreeMotion:')+'\n')
