"""Generate the private HOST PROBE ONLY of the original traffic kernel.
Only one NPC base-elevation lookup is changed. No game/session source edits.
Never publish or accept an arbitrary elevation closure in a live session.
"""
from hashlib import sha256
from pathlib import Path
import sys
source = Path(__file__).resolve().parent.parent/'vehicle-traffic-qualification'/'CityTrafficResponse.swift'
s=source.read_text()
if sha256(source.read_bytes()).hexdigest() != '0ff54cb5dbeb631792587acfcdfae5ab30887bb3b696da9cec59bd0115617c89':
    raise ValueError('traffic source drift')
old_decl='dt:Double=CityTrafficResponseKernel.dt,window:CityTileWindow)throws->CityTrafficReceipt{'
new_decl='dt:Double=CityTrafficResponseKernel.dt,window:CityTileWindow,trafficGround:CityTrafficOnlyTerrain?=nil)throws->CityTrafficReceipt{'
old_read='ground=try window.baseHeight(x:car.x,z:sample.at)'
new_read='ground=try (trafficGround?.baseElevation(x:car.x,z:sample.at) ?? window.baseHeight(x:car.x,z:sample.at))'
for a,b in [(old_decl,new_decl),(old_read,new_read)]:
    if s.count(a)!=1: raise ValueError('expected one sealed traffic seam')
    s=s.replace(a,b)
Path(sys.argv[1]).write_text(s)
