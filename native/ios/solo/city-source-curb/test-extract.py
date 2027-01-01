from pathlib import Path
import sys,re,json
graph=Path(sys.argv[1]);here=Path(__file__).parent
owner=(graph/'CityVehicleSupport.swift').read_text()
manifest=json.loads((here/'manifest.json').read_text())
a=owner.index('    private func curbHeight(x:Double,z:Double,window:')
b=owner.index('    /// Original WheelContact.update',a)
f=owner[a:b]
# Extract EXACT old candidate arithmetic. Replace only the surrounding private
# signature/window proof with the reference old41 owner membership; the rest
# is copied byte-for-byte, including old hardcoded parameters and Orbital mouth.
f=f.replace('    private func curbHeight(x:Double,z:Double,window:CityTileWindow)throws->Double{','    static func curbHeight(x:Double,z:Double)throws->Double{').replace('_=try window.tile(id)','guard oldIDs.contains(id) else {throw CityTileError.unavailableTile}').replace('    private func tyresNearCurb(','    static func tyresNearCurb(')
num=re.search(r'static let wheelbase=.*$',owner,re.M).group(0)
s='import Foundation\nenum CityVehicleSupportReference{'+num+'}\nenum Old41 {\nstatic let oldIDs=Set('+str(manifest['oldIDs'])+')\n'+f+'}\n'
(here/'Old41.swift.txt').write_text(s)
