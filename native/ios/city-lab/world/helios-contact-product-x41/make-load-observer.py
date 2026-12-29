"""Disposable native failure observer. Never changes support arithmetic."""
from hashlib import sha256
from pathlib import Path
import sys
source = Path(__file__).resolve().parent.parent/'vehicle-support/CityVehicleSupport.swift'
raw = source.read_bytes()
assert sha256(raw).hexdigest() == '0fefb33220df124031cbfdff42241a116e7227d5f4b2e4263d01d555ca00aa81'
s = raw.decode()
old = '        let forward=try w.baseHeight(x:p.x+dx,z:p.z+dz),back=try w.baseHeight(x:p.x-dx,z:p.z-dz)'
new = '''        let forward:Double,back:Double
        do{forward=try w.baseHeight(x:p.x+dx,z:p.z+dz)}
        catch CityTileError.unavailableTile{
            CityX41SupportObservation.miss = .init(cx:p.x,cz:p.z,x:p.x+dx,z:p.z+dz,span:span,forward:true)
            throw CityTileError.unavailableTile
        }
        do{back=try w.baseHeight(x:p.x-dx,z:p.z-dz)}
        catch CityTileError.unavailableTile{
            CityX41SupportObservation.miss = .init(cx:p.x,cz:p.z,x:p.x-dx,z:p.z-dz,span:span,forward:false)
            throw CityTileError.unavailableTile
        }'''
assert s.count(old)==1
Path(sys.argv[1]).write_text(s.replace(old,new,1))
