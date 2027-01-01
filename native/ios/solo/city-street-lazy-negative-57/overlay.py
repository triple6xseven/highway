#!/usr/bin/env python3
"""One exact Build57 original street selector: defer draw attribute decode until acceptance."""
from pathlib import Path
import hashlib,json,sys
assert len(sys.argv)==3
base,out=map(lambda p:Path(p).resolve(),sys.argv[1:]);assert not out.exists() and out.parent.is_dir() and base not in out.parents
sha=lambda b:hashlib.sha256(b).hexdigest();files={p.name:sha(p.read_bytes()) for p in base.iterdir()};digest=lambda f:sha((json.dumps(f,sort_keys=True,separators=(',',':'))+'\n').encode());graph=digest(files);assert len(files)==344 and graph=='04ddd5b32ca79beaa309b0fb327e221bfef7207e3199ed1708734bdaafa87e1f'
n='CityX44StreetPlacements.swift';raw=(base/n).read_bytes();assert sha(raw)=='5026ce0558adbe3c34217fcfa60767bd7ac17665e14593226b0757c4ee387a94';s=raw.decode()
def replace(a,b):
 global s
 assert s.count(a)==1,(a,s.count(a));s=s.replace(a,b)
replace('''    fileprivate static func glow(_ r:UnsafeRawBufferPointer,_ i:Int)->Glow{''','''    // The sealed full Row above still qualifies every original field once.
    // Per-frame cull reads only the prefix needed to decide visibility. Draw
    // attributes are decoded from that same immutable row only on acceptance.
    fileprivate struct CullRow {let id,kind:Int;let x,y,z:Double}
    fileprivate struct DrawAttributes {let across:Bool;let delay:Double;let c0,c2,palette:SIMD4<Float>}
    fileprivate static func cullRow(_ r:UnsafeRawBufferPointer,_ i:Int)->CullRow {
        let o=rowStart+i*rowStride
        return .init(id:u16(r,o),kind:Int(r[o+2]),x:f64(r,o+8),y:f64(r,o+16),z:f64(r,o+24))
    }
    fileprivate static func drawAttributes(_ r:UnsafeRawBufferPointer,_ i:Int)->DrawAttributes {
        let o=rowStart+i*rowStride,cs=f32(r,o+40),sn=f32(r,o+48)
        let c0=SIMD4<Float>(cs,f32(r,o+44),-sn,f32(r,o+52))
        let c2=SIMD4<Float>(sn,f32(r,o+56),cs,f32(r,o+60))
        return .init(across:r[o+3]==1,delay:f64(r,o+32),c0:c0,c2:c2,palette:color(r,o+4))
    }
    fileprivate static func glow(_ r:UnsafeRawBufferPointer,_ i:Int)->Glow{''')
replace('let o=CityX44StreetPlacements.row(raw,index),k=o.kind,h=pack.heights[k]','let o=CityX44StreetPlacements.cullRow(raw,index),k=o.kind,h=pack.heights[k]')
replace('''                    let event:Float=k==17 ? Float(CityGreenStartKernel.signalAt(clock,delay:o.delay,across:o.across).rawValue):Float(hit.map{$0.vx==0 ? 0:$0.vx} ?? 0)
                    let vz=Float(hit.map{$0.vz==0 ? 0:$0.vz} ?? 0)
                    ids[batch].append(o.id)
                    words[batch].append(o.c0);words[batch].append(SIMD4(0,1,0,Float(Double(o.id)*0.039)))
                    words[batch].append(o.c2);words[batch].append(SIMD4(Float(wx),Float(o.y),Float(wz),1));words[batch].append(o.palette)''','''                    let draw=CityX44StreetPlacements.drawAttributes(raw,index)
                    let event:Float=k==17 ? Float(CityGreenStartKernel.signalAt(clock,delay:draw.delay,across:draw.across).rawValue):Float(hit.map{$0.vx==0 ? 0:$0.vx} ?? 0)
                    let vz=Float(hit.map{$0.vz==0 ? 0:$0.vz} ?? 0)
                    ids[batch].append(o.id)
                    words[batch].append(draw.c0);words[batch].append(SIMD4(0,1,0,Float(Double(o.id)*0.039)))
                    words[batch].append(draw.c2);words[batch].append(SIMD4(Float(wx),Float(o.y),Float(wz),1));words[batch].append(draw.palette)''')
# Entire original full Row decoder and exact sealed pack authentication untouched.
old=raw.decode();start=old.index('    fileprivate static func row(');end=old.index('    fileprivate static func glow(');assert old[start:end] in s
out.mkdir();(out/n).write_text(s);files[n]=sha(s.encode());plan={'baseGraph':graph,'candidateGraph':digest(files),'sourceCount':344,'changedOwner':n,'oldSHA':sha(raw),'newSHA':files[n],'productActivation':False};print('STREET_LAZY_PLAN',json.dumps(plan,sort_keys=True));(out/'PLAN.json').write_text(json.dumps(plan,sort_keys=True,indent=2)+'\n')
