#!/usr/bin/env python3
"""Private exact native City close-chase camera source qualification overlay, no Stage/City owner edits."""
from pathlib import Path
import hashlib,json,sys
base,out=map(lambda p:Path(p).resolve(),sys.argv[1:]);assert not out.exists()
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode();files={p.name:H(p.read_bytes())for p in base.glob('*.swift')};assert len(files)==460 and H(C(files))=='0c8ff2d1d95acb78b86325871607f1e0360c3ee937f948df34adefd641604207'
def precise(s,a,b):assert s.count(a)==1,(a,s.count(a));return s.replace(a,b)
a=(base/'CityChaseCamera.swift').read_text();assert H(a.encode())=='75ce8d9320b2bb1583647487117f6c92faf6dbb773463e7fd8a2c1975a8f9b82'
a=precise(a,'enum CityChaseMode:Equatable {case stockReducedNoOptics,normalMotion,wideFisheye,classicFisheye,rearOrGlance,cockpitOrBonnet,ridgeOrCinematic}', '''enum CityChaseMode:Equatable {
    case stockReducedNoOptics,normalMotion,wideFisheye,classicFisheye,rearOrGlance,cockpitOrBonnet,ridgeOrCinematic
    #if HIGHWAY_CITY_CLOSE_CHASE_SOURCE
    case stockReducedCloseNoOptics
    #endif
}''')
s=(base/'CityAdvancedChaseCamera.swift').read_text();assert H(s.encode())=='1251dc8ba98c07337463739084dd10b93bafc571790f5529141d95802e1555d8'
s=precise(s,'        guard mode == .stockReducedNoOptics else{throw CityChaseError.unsupportedMode}', '''        #if HIGHWAY_CITY_CLOSE_CHASE_SOURCE
        guard mode == .stockReducedNoOptics || mode == .stockReducedCloseNoOptics else{throw CityChaseError.unsupportedMode}
        #else
        guard mode == .stockReducedNoOptics else{throw CityChaseError.unsupportedMode}
        #endif''')
s=precise(s,'dt:Double,reset:Bool,priorBoom:Double?,width:Int,height:Int,reach:Double,tick:Int,shelters:CityShelterLedger?=nil)throws->Result {\n        try validate(dt:dt,width:width,height:height,reach:reach,mode:.stockReducedNoOptics)', '''dt:Double,reset:Bool,priorBoom:Double?,width:Int,height:Int,reach:Double,tick:Int,shelters:CityShelterLedger?=nil,mode:CityChaseMode = .stockReducedNoOptics)throws->Result {
        try validate(dt:dt,width:width,height:height,reach:reach,mode:mode)
        #if HIGHWAY_CITY_CLOSE_CHASE_SOURCE
        let close=mode == .stockReducedCloseNoOptics
        #else
        let close=false
        #endif''')
s=precise(s,'let aspect=Double(width)/Double(height),portrait=aspect<1,want=portrait ? 7.53:framing.boom,eyeHeight=portrait ? 2.78:framing.eyeHeight','let aspect=Double(width)/Double(height),portrait=aspect<1,want=close ? (portrait ? 7.53:6.14)*0.84 : (portrait ? 7.53:framing.boom),eyeHeight=close ? (portrait ? 2.78:2.32) : (portrait ? 2.78:framing.eyeHeight)')
s=precise(s,'let aspect=Double(width)/Double(height),portrait=aspect<1,want=portrait ? 7.53:6.14,eyeHeight=portrait ? 2.78:2.32','let aspect=Double(width)/Double(height),portrait=aspect<1,want=(portrait ? 7.53:6.14)*(close ? 0.84:1),eyeHeight=portrait ? 2.78:2.32')
s=precise(s,'ahead=portrait ? 5-3.85*squeezed:sharedAhead\n        var target=SIMD3(x+ahead*sn,base+(portrait ? 0.91:framing.aimHeight)+ahead*grade,z-ahead*cs)','ahead=(close || portrait) ? 5-3.85*squeezed:sharedAhead\n        var target=SIMD3(x+ahead*sn,base+((close || portrait) ? 0.91:framing.aimHeight)+ahead*grade,z-ahead*cs)')
s=precise(s,'fov:portrait ? 64:framing.verticalFOV,aspect:aspect','fov:portrait ? 64:(close ? 53:framing.verticalFOV),aspect:aspect')
# Typed live owner must take a real accepted pose reset on mount change. Do not retain old boom across a different effective mount.
s=precise(s,'    private var current:CityAdvancedChaseFrame?,previous:CityAdvancedChaseFrame?,priorBoom:Double?','    private var current:CityAdvancedChaseFrame?,previous:CityAdvancedChaseFrame?,priorBoom:Double?\n    private var lastDrivingMode:CityChaseMode?')
s=precise(s,'        if let garageYaw {guard garageYaw.isFinite,abs(garageYaw)<=Double.pi,dt==0 else{throw CityChaseError.invalidView}}\n        guard !needsReset || resetView','''        if let garageYaw {guard garageYaw.isFinite,abs(garageYaw)<=Double.pi,dt==0,mode == .stockReducedNoOptics else{throw CityChaseError.invalidView}}
        if garageYaw==nil,let lastDrivingMode,lastDrivingMode != mode {guard resetView else{throw CityChaseError.resetRequired}}
        guard !needsReset || resetView''')
s=precise(s,'shelters:qualifiedShelters ? actual.snapshot.streetHistory.shelters:nil)','shelters:qualifiedShelters ? actual.snapshot.streetHistory.shelters:nil,mode:mode)')
s=precise(s,'if garageYaw==nil{priorBoom=next.boom};needsReset=false','if garageYaw==nil{priorBoom=next.boom;lastDrivingMode=mode};needsReset=false')
s=precise(s,'retired=true;current=nil;previous=nil;priorBoom=nil;binding=nil','retired=true;current=nil;previous=nil;priorBoom=nil;lastDrivingMode=nil;binding=nil')
out.mkdir();(out/'CityChaseCamera.swift').write_text(a);(out/'CityAdvancedChaseCamera.swift').write_text(s);assert {p.name:H(p.read_bytes())for p in base.glob('*.swift')}==files
print(json.dumps({'base':H(C(files)),'privateLeaves':{'CityChaseCamera.swift':H(a.encode()),'CityAdvancedChaseCamera.swift':H(s.encode())},'productActivation':False},sort_keys=True))
