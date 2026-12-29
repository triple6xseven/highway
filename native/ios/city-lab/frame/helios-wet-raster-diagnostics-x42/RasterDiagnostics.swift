import Foundation

/// Test-only, portable evaluation of the existing X40 parity predicates.
/// No shader, fixture, limits, app or publication authority. Count every
/// violated predicate and the first exact counterexample without hiding
/// earlier A/A, A/B depth or pixel failures behind cross-device summary.
enum X42RasterGate:String,CaseIterable,Hashable {
    case readbackLayout,aaColor,aaDepth,abDepth,abCalls,abTriangles,abAlpha,depthDomain,clearDepth,opaqueAlphaDepth,rgbDomain,monotonic,activeContribution,inactiveContribution,sourceCoverage,sourceChanged,sourceProbeAlpha,sourceProbeDepth,sourceProbeColor,sourceProbeDelta
    var cross:Bool {switch self{case .sourceCoverage,.sourceChanged,.sourceProbeAlpha,.sourceProbeDepth,.sourceProbeColor,.sourceProbeDelta:return true;default:return false}}
}
struct X42RasterImage {let color,depth:Data;let calls,triangles:Int}
struct X42RasterProbe {let x,y:Int;let depth:Float;let a,b:[Float]}
struct X42RasterReference {let frame,width,height:Int;let active:Bool;let covered,changed:Int;let probes:[X42RasterProbe]}
struct X42RasterIssue {var count:Int;let first:String}
struct X42RasterReport {
    let reference:X42RasterReference
    var issues=[X42RasterGate:X42RasterIssue](),covered=0,changed=0,probes=0,maxDepth:Float=0,maxColor:Float=0,maxDelta:Float=0
    var failed:Bool{!issues.isEmpty}
    var crossFailures:Int{issues.reduce(0){$0+($1.key.cross ? $1.value.count:0)}}
    var sameFailures:Int{issues.reduce(0){$0+(!$1.key.cross ? $1.value.count:0)}}
    mutating func add(_ gate:X42RasterGate,first:@autoclosure ()->String,count:Int=1){
        if issues[gate] != nil{issues[gate]!.count+=count}else{issues[gate] = .init(count:count,first:first())}
    }
}
enum X42RasterDiagnostics {
    /// A single stderr write is immediately visible even if the native
    /// process later aborts; avoid stdout's pipe buffering on Actions.
    static func stderr(_ line:String){FileHandle.standardError.write(Data((line+"\n").utf8))}
    static func words16(_ d:Data)->[UInt16]{d.withUnsafeBytes{Array($0.bindMemory(to:UInt16.self)).map(UInt16.init(littleEndian:))}}
    static func words32(_ d:Data)->[UInt32]{d.withUnsafeBytes{Array($0.bindMemory(to:UInt32.self)).map(UInt32.init(littleEndian:))}}
    static func hex16(_ x:UInt16)->String{String(format:"%04x",x)}
    static func hex32(_ x:UInt32)->String{String(format:"%08x",x)}
    static func loc(_ i:Int,width:Int)->String{"x=\(i%width) y=\(i/width) pixel=\(i)"}
    /// Compare exact raw words, not only hash or decoded float equality
    /// (+0/-0 and different NaN payloads must remain distinguishable).
    static func mismatch16(_ a:[UInt16],_ b:[UInt16],width:Int)->(count:Int,first:String)?{
        guard a.count==b.count else{return(abs(a.count-b.count),"wordCount \(a.count)/\(b.count)")}
        var first:Int?,count=0
        for i in a.indices where a[i] != b[i]{count+=1;if first==nil{first=i}}
        guard let n=first else{return nil};return(count,"\(loc(n/4,width:width)) lane=\(n%4) word=\(n) expected=0x\(hex16(a[n])) actual=0x\(hex16(b[n]))")
    }
    static func mismatch32(_ a:[UInt32],_ b:[UInt32],width:Int)->(count:Int,first:String)?{
        guard a.count==b.count else{return(abs(a.count-b.count),"wordCount \(a.count)/\(b.count)")}
        var first:Int?,count=0
        for i in a.indices where a[i] != b[i]{count+=1;if first==nil{first=i}}
        guard let n=first else{return nil};return(count,"\(loc(n,width:width)) expected=0x\(hex32(a[n])) actual=0x\(hex32(b[n])) expectedFloat=\(Float(bitPattern:a[n])) actualFloat=\(Float(bitPattern:b[n]))")
    }
    static func check(_ ref:X42RasterReference,A:X42RasterImage,B:X42RasterImage,again:X42RasterImage)->X42RasterReport {
        var r=X42RasterReport(reference:ref)
        let w=ref.width,h=ref.height,N=w*h
        guard w>0,h>0,A.color.count==N*8,B.color.count==N*8,again.color.count==N*8,A.depth.count==N*4,B.depth.count==N*4,again.depth.count==N*4 else{
            r.add(.readbackLayout,first:"color bytes \(A.color.count)/\(B.color.count)/\(again.color.count) expected=\(N*8); depth bytes \(A.depth.count)/\(B.depth.count)/\(again.depth.count) expected=\(N*4)");return r
        }
        let ac=words16(A.color),bc=words16(B.color),cc=words16(again.color),ad=words32(A.depth),bd=words32(B.depth),cd=words32(again.depth)
        if let m=mismatch16(ac,cc,width:w){r.add(.aaColor,first:m.first,count:m.count)}
        if let m=mismatch32(ad,cd,width:w){r.add(.aaDepth,first:m.first,count:m.count)}
        if let m=mismatch32(ad,bd,width:w){r.add(.abDepth,first:m.first,count:m.count)}
        if A.calls != B.calls{r.add(.abCalls,first:"A=\(A.calls) B=\(B.calls)")}
        if A.triangles != B.triangles{r.add(.abTriangles,first:"A=\(A.triangles) B=\(B.triangles)")}
        // Evaluate each original X40 full-frame condition with exactly its
        // previous constants. Continue diagnosis of safe independent pixels
        // after failure; no erroneous frame can qualify.
        for i in 0..<N{
            let j=4*i,depth=Float(bitPattern:ad[i]),alpha=ac[j+3]
            if alpha != bc[j+3]{r.add(.abAlpha,first:"\(loc(i,width:w)) A=0x\(hex16(alpha)) B=0x\(hex16(bc[j+3]))")}
            if !depth.isFinite || depth<0 || depth>1{r.add(.depthDomain,first:"\(loc(i,width:w)) depth=0x\(hex32(ad[i])) (\(depth))")}
            if alpha==0{
                if depth != 1{r.add(.clearDepth,first:"\(loc(i,width:w)) alpha=0x0000 depth=0x\(hex32(ad[i])) (\(depth)) expected=0x3f800000")};continue
            }
            if alpha != 0x3c00 || !(depth<1){r.add(.opaqueAlphaDepth,first:"\(loc(i,width:w)) Aalpha=0x\(hex16(alpha)) Balpha=0x\(hex16(bc[j+3])) Adepth=0x\(hex32(ad[i])) Bdepth=0x\(hex32(bd[i])) A2depth=0x\(hex32(cd[i]))");continue}
            r.covered+=1;var change=false
            for k in 0..<3{
                let a=ac[j+k],b=bc[j+k],x=rasterHalfValue(a),y=rasterHalfValue(b)
                if !x.isFinite || !y.isFinite || x<0 || y<0{r.add(.rgbDomain,first:"\(loc(i,width:w)) lane=\(k) A=0x\(hex16(a)) (\(x)) B=0x\(hex16(b)) (\(y))")}
                if x+0.000001<y{r.add(.monotonic,first:"\(loc(i,width:w)) lane=\(k) A=0x\(hex16(a)) (\(x)) B=0x\(hex16(b)) (\(y)) delta=\(x-y)")}
                if a != b{change=true}
            }
            if change{r.changed+=1}
        }
        let covered=r.covered,changed=r.changed
        if ref.active {
            if changed<=1000{r.add(.activeContribution,first:"actual=\(changed) required>1000 original=\(ref.changed)")}
        }else if changed != 0 || A.color != B.color{
            r.add(.inactiveContribution,first:"actualChanged=\(changed) expected=0 rawABFirst=\(mismatch16(ac,bc,width:w)?.first ?? "identical")")
        }
        // The original X40 cross-device thresholds and increment semantics
        // are unchanged; each original failed check increments exactly once.
        if abs(covered-ref.covered)>N/200{r.add(.sourceCoverage,first:"actual=\(covered) original=\(ref.covered) limit=\(N/200)")}
        if abs(changed-ref.changed)>N/100{r.add(.sourceChanged,first:"actual=\(changed) original=\(ref.changed) limit=\(N/100)")}
        for p in ref.probes{
            let i=p.y*w+p.x,j=i*4;r.probes+=1
            guard (0..<w).contains(p.x),(0..<h).contains(p.y),p.a.count==4,p.b.count==4 else{r.add(.readbackLayout,first:"invalid source probe \(p.x),\(p.y)");continue}
            if ac[j+3] != 0x3c00 || bc[j+3] != 0x3c00{r.add(.sourceProbeAlpha,first:"\(loc(i,width:w)) Aalpha=0x\(hex16(ac[j+3])) Balpha=0x\(hex16(bc[j+3])) expected=0x3c00 sourceDepth=\(p.depth)");continue}
            let depth=Float(bitPattern:ad[i]),de=abs(depth-p.depth);r.maxDepth=max(r.maxDepth,de)
            if de>0.00002{r.add(.sourceProbeDepth,first:"\(loc(i,width:w)) native=0x\(hex32(ad[i])) (\(depth)) source=0x\(hex32(p.depth.bitPattern)) (\(p.depth)) error=\(de) limit=0.00002")}
            for k in 0..<3{
                let x=rasterHalfValue(ac[j+k]),y=rasterHalfValue(bc[j+k]),ex=p.a[k],ey=p.b[k]
                let ea=abs(x-ex),eb=abs(y-ey),d=abs((x-y)-(ex-ey))
                r.maxColor=max(r.maxColor,ea,eb);r.maxDelta=max(r.maxDelta,d)
                if ea>0.006+0.025*abs(ex) || eb>0.006+0.025*abs(ey){r.add(.sourceProbeColor,first:"\(loc(i,width:w)) lane=\(k) nativeA=0x\(hex16(ac[j+k])) (\(x)) nativeB=0x\(hex16(bc[j+k])) (\(y)) sourceA=\(ex) sourceB=\(ey) errors=\(ea)/\(eb) limits=\(0.006+0.025*abs(ex))/\(0.006+0.025*abs(ey))")}
                if d>0.003+0.05*abs(ex-ey){r.add(.sourceProbeDelta,first:"\(loc(i,width:w)) lane=\(k) nativeA=0x\(hex16(ac[j+k])) (\(x)) nativeB=0x\(hex16(bc[j+k])) (\(y)) sourceA=\(ex) sourceB=\(ey) nativeDelta=\(x-y) sourceDelta=\(ex-ey) error=\(d) limit=\(0.003+0.05*abs(ex-ey))")}
            }
        }
        return r
    }
    static func emit(_ report:X42RasterReport,A:X42RasterImage,B:X42RasterImage,again:X42RasterImage,digest:(Data)->String){
        let f=report.reference.frame
        stderr("X42_RASTER_HASH frame=\(f) A.color=\(digest(A.color)) B.color=\(digest(B.color)) A2.color=\(digest(again.color)) A.depth=\(digest(A.depth)) B.depth=\(digest(B.depth)) A2.depth=\(digest(again.depth))")
        for gate in X42RasterGate.allCases{if let e=report.issues[gate]{stderr("X42_RASTER_FAIL frame=\(f) gate=\(gate.rawValue) count=\(e.count) first=\(e.first)")}}
        stderr("X42_RASTER_FRAME frame=\(f) active=\(report.reference.active) covered=\(report.covered)/\(report.reference.covered) changed=\(report.changed)/\(report.reference.changed) depthMax=\(report.maxDepth) colorMax=\(report.maxColor) deltaMax=\(report.maxDelta) probes=\(report.probes) sameFailures=\(report.sameFailures) crossFailures=\(report.crossFailures) result=\(report.failed ? "FAIL":"PASS")")
    }
}
