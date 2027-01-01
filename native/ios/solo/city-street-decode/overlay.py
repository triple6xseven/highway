#!/usr/bin/env python3
"""One-source scratch optimization; exact packed placements stay sealed."""
from pathlib import Path
import hashlib,sys
PIN='5026ce0558adbe3c34217fcfa60767bd7ac17665e14593226b0757c4ee387a94'
def edit(s,a,b):
 assert s.count(a)==1,(a[:120],s.count(a));return s.replace(a,b,1)
def candidate(raw):
 assert hashlib.sha256(raw).hexdigest()==PIN
 s=raw.decode()
 s=edit(s,'    struct Row {let id,kind:Int;let across:Bool;let x,y,z,delay:Double;let c0,c2,palette:SIMD4<Float>}','''    struct Row {let id,kind:Int;let across:Bool;let x,y,z,delay:Double;let c0,c2,palette:SIMD4<Float>}
    fileprivate struct SpatialRow {let id,kind:Int;let x,y,z:Double}''')
 a=s.index('    fileprivate static func row(');b=s.index('    fileprivate static func glow(',a)
 s=s[:a]+'''    // Spatial tests never need immutable rotation, palette or signal delay.
    // Decode only the required fields for rejected source placement rows.
    fileprivate static func spatial(_ r:UnsafeRawBufferPointer,_ i:Int)->SpatialRow {
        let o=rowStart+i*rowStride
        return .init(id:u16(r,o),kind:Int(r[o+2]),x:f64(r,o+8),y:f64(r,o+16),z:f64(r,o+24))
    }
    fileprivate static func row(_ r:UnsafeRawBufferPointer,_ i:Int)->Row {
        render(r,i,spatial(r,i))
    }
    fileprivate static func render(_ r:UnsafeRawBufferPointer,_ i:Int,_ spatial:SpatialRow)->Row {
        let o=rowStart+i*rowStride,cs=f32(r,o+40),sn=f32(r,o+48)
        let c0=SIMD4<Float>(cs,f32(r,o+44),-sn,f32(r,o+52))
        let c2=SIMD4<Float>(sn,f32(r,o+56),cs,f32(r,o+60))
        return Row(id:spatial.id,kind:spatial.kind,across:r[o+3]==1,x:spatial.x,y:spatial.y,z:spatial.z,delay:f64(r,o+32),c0:c0,c2:c2,palette:color(r,o+4))
    }
'''+s[b:]
 s=edit(s,'        var glowIDs=[Int](),glowWords=[SIMD4<Float>]()','''        var glowIDs=[Int](),glowWords=[SIMD4<Float>]()
        // All selected glow indices are emitted even when extinguished;
        // reserve exactly this output count, and never allocate a temporary
        // two-element array per point.
        glowIDs.reserveCapacity(glowIndices.count);glowWords.reserveCapacity(glowIndices.count*2)''')
 s=edit(s,'                    let o=CityX44StreetPlacements.row(raw,index),k=o.kind,h=pack.heights[k]','                    let o=CityX44StreetPlacements.spatial(raw,index),k=o.kind,h=pack.heights[k]')
 s=edit(s,'                    let event:Float=k==17 ? Float(CityGreenStartKernel.signalAt(clock,delay:o.delay,across:o.across).rawValue):Float(hit.map{$0.vx==0 ? 0:$0.vx} ?? 0)','''                    let render=CityX44StreetPlacements.render(raw,index,o)
                    let event:Float=k==17 ? Float(CityGreenStartKernel.signalAt(clock,delay:render.delay,across:render.across).rawValue):Float(hit.map{$0.vx==0 ? 0:$0.vx} ?? 0)''')
 s=edit(s,'                    words[batch].append(o.c0);words[batch].append(SIMD4(0,1,0,Float(Double(o.id)*0.039)))\n                    words[batch].append(o.c2);words[batch].append(SIMD4(Float(wx),Float(o.y),Float(wz),1));words[batch].append(o.palette)','''                    words[batch].append(render.c0);words[batch].append(SIMD4(0,1,0,Float(Double(o.id)*0.039)))
                    words[batch].append(render.c2);words[batch].append(SIMD4(Float(wx),Float(o.y),Float(wz),1));words[batch].append(render.palette)''')
 s=edit(s,'                glowIDs.append(g.id);glowWords += [position,g.tint]','                glowIDs.append(g.id);glowWords.append(position);glowWords.append(g.tint)')
 return s
if __name__=='__main__':
 p,out=map(Path,sys.argv[1:]);s=candidate(p.read_bytes());out.write_text(s);print('BUILD55_STREET_DECODE_CANDIDATE',hashlib.sha256(s.encode()).hexdigest())
