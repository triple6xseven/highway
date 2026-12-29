import Foundation

/// Portable strict old-X40 predicate oracle, verbatim conditions. It knows
/// no diagnostics report or new gate enum. Differential tests below ensure
/// replacing the old main cannot accidentally admit a formerly failing frame.
private func oldX40(_ f:X42RasterReference,_ A:X42RasterImage,_ B:X42RasterImage,_ again:X42RasterImage)->Bool {
    guard A.color==again.color,A.depth==again.depth,A.depth==B.depth,A.calls==B.calls,A.triangles==B.triangles else{return false}
    let N=f.width*f.height
    guard A.color.count==N*8,B.color.count==N*8,A.depth.count==N*4 else{return false}
    let ac=X42RasterDiagnostics.words16(A.color),bc=X42RasterDiagnostics.words16(B.color),dep=X42RasterDiagnostics.words32(A.depth).map{Float(bitPattern:$0)}
    var cover=0,changes=0,nonmonotonic=0
    for i in 0..<N{
        let j=4*i
        guard ac[j+3]==bc[j+3],dep[i].isFinite,dep[i]>=0,dep[i]<=1 else{return false}
        if ac[j+3]==0{guard dep[i]==1 else{return false};continue}
        guard ac[j+3]==0x3c00,dep[i]<1 else{return false}
        cover+=1;var change=false
        for k in 0..<3{
            let x=rasterHalfValue(ac[j+k]),y=rasterHalfValue(bc[j+k]);guard x.isFinite,y.isFinite,x>=0,y>=0 else{return false}
            if x+0.000001<y{nonmonotonic+=1};if ac[j+k] != bc[j+k]{change=true}
        };if change{changes+=1}
    }
    guard nonmonotonic==0 else{return false}
    if f.active{guard changes>1000 else{return false}}
    else{guard changes==0,A.color==B.color else{return false}}
    var failures=0
    if abs(cover-f.covered)>N/200{failures+=1};if abs(changes-f.changed)>N/100{failures+=1}
    for p in f.probes{
        let i=p.y*f.width+p.x,j=i*4
        if ac[j+3] != 0x3c00 || bc[j+3] != 0x3c00{failures+=1;continue}
        let de=abs(dep[i]-p.depth);if de>0.00002{failures+=1}
        for k in 0..<3{
            let x=rasterHalfValue(ac[j+k]),y=rasterHalfValue(bc[j+k]),ex=p.a[k],ey=p.b[k]
            let ea=abs(x-ex),eb=abs(y-ey),d=abs((x-y)-(ex-ey))
            if ea>0.006+0.025*abs(ex) || eb>0.006+0.025*abs(ey){failures+=1}
            if d>0.003+0.05*abs(ex-ey){failures+=1}
        }
    }
    return failures==0
}

@main struct DiagnosticsHostChecks {
    static func main(){
        let N=1600,w=40,i=7*w+5,offset=i*4,alpha=offset+3
        func bytes<T:FixedWidthInteger>(_ a:[T])->Data {var b=Data();b.reserveCapacity(a.count*MemoryLayout<T>.size);for word in a{var n=word.littleEndian;withUnsafeBytes(of:&n){b.append(contentsOf:$0)}};return b}
        let ac:[UInt16]=(0..<N).flatMap{_ -> [UInt16] in [0x3c00,0x3c00,0x3c00,0x3c00]},bc:[UInt16]=(0..<N).flatMap{_ -> [UInt16] in [0x3800,0x3800,0x3800,0x3c00]},dep=[UInt32](repeating:Float(0.5).bitPattern,count:N)
        func image(_ c:[UInt16],_ d:[UInt32],calls:Int=3,triangles:Int=42)->X42RasterImage{.init(color:bytes(c),depth:bytes(d),calls:calls,triangles:triangles)}
        let A=image(ac,dep),B=image(bc,dep),p=X42RasterProbe(x:5,y:7,depth:0.5,a:[1,1,1,1],b:[0.5,0.5,0.5,1])
        func reference(active:Bool=true,cover:Int=N,changed:Int=N,probes:[X42RasterProbe]?=nil)->X42RasterReference{.init(frame:792,width:w,height:w,active:active,covered:cover,changed:changed,probes:probes ?? [p])}
        let ref=reference()
        var all=0,neg=0,counts=Set<X42RasterGate>()
        func verify(_ name:String,_ f:X42RasterReference,_ a:X42RasterImage,_ b:X42RasterImage,_ c:X42RasterImage,want:X42RasterGate?=nil,location:String?=nil){
            let r=X42RasterDiagnostics.check(f,A:a,B:b,again:c)
            precondition(!r.failed==oldX40(f,a,b,c),"diagnostic changed old X40 decision: \(name) \(r.issues)")
            if let want{
                guard let issue=r.issues[want],issue.count>0 else{fatalError("wrong gate: \(name), expected \(want), actual \(r.issues)")}
                if let location{precondition(issue.first.contains(location),"wrong first witness \(issue.first)")}
                counts.insert(want);neg+=1
            }else{precondition(!r.failed,"positive fixture refused: \(name)")}
            all+=1
        }
        verify("valid active",ref,A,B,A)
        verify("valid inactive",reference(active:false,changed:0,probes:[.init(x:5,y:7,depth:0.5,a:[1,1,1,1],b:[1,1,1,1])]),A,A,A)
        verify("layout",ref,.init(color:A.color.dropLast(),depth:A.depth,calls:3,triangles:42),B,A,want:.readbackLayout)
        var c=ac;c[offset+1]=0x3c01;verify("A/A color",ref,A,B,image(c,dep),want:.aaColor,location:"x=5 y=7 pixel=285 lane=1 word=1141 expected=0x3c00 actual=0x3c01")
        var d=dep;d[i] ^= 1;verify("A/A depth",ref,A,B,image(ac,d),want:.aaDepth,location:"x=5 y=7 pixel=285 expected=0x3f000000 actual=0x3f000001")
        verify("A/B depth",ref,A,image(bc,d),A,want:.abDepth,location:"x=5 y=7")
        verify("A/B calls",ref,A,image(bc,dep,calls:4),A,want:.abCalls)
        verify("A/B triangles",ref,A,image(bc,dep,triangles:43),A,want:.abTriangles)
        var b=bc;b[alpha]=0;verify("alpha mismatch",ref,A,image(b,dep),A,want:.abAlpha,location:"x=5 y=7")
        d=dep;d[i]=0x7fc00000;verify("depth domain",ref,image(ac,d),image(bc,d),image(ac,d),want:.depthDomain,location:"depth=0x7fc00000")
        c=ac;b=bc;c[alpha]=0;b[alpha]=0;verify("clear depth",ref,image(c,dep),image(b,dep),image(c,dep),want:.clearDepth,location:"alpha=0x0000 depth=0x3f000000")
        c=ac;b=bc;c[alpha]=0x3800;b[alpha]=0x3800;verify("opaque alpha",ref,image(c,dep),image(b,dep),image(c,dep),want:.opaqueAlphaDepth)
        d=dep;d[i]=Float(1).bitPattern;verify("opaque depth",ref,image(ac,d),image(bc,d),image(ac,d),want:.opaqueAlphaDepth)
        c=ac;c[offset]=0x7e01;verify("nonfinite color",ref,image(c,dep),B,image(c,dep),want:.rgbDomain,location:"A=0x7e01")
        b=bc;b[offset]=0x4000;verify("negative branch contribution",ref,A,image(b,dep),A,want:.monotonic,location:"B=0x4000")
        verify("absent active branch",ref,A,A,A,want:.activeContribution)
        verify("inactive branch changed",reference(active:false),A,B,A,want:.inactiveContribution)
        // Inactive raw color can differ even on clear pixels; original
        // condition includes full equality independently of covered count.
        c=ac;b=ac;d=dep;c[alpha]=0;b[alpha]=0;d[i]=Float(1).bitPattern;b[offset]=0x8000;c[offset]=0
        verify("inactive clear signed-zero difference",reference(active:false,cover:N-1,changed:0,probes:[]),image(c,d),image(b,d),image(c,d),want:.inactiveContribution,location:"expected=0x0000 actual=0x8000")
        verify("source coverage",reference(cover:N-9),A,B,A,want:.sourceCoverage)
        verify("source changed",reference(changed:N-17),A,B,A,want:.sourceChanged)
        c=ac;b=bc;d=dep;c[alpha]=0;b[alpha]=0;d[i]=Float(1).bitPattern;verify("probe alpha",ref,image(c,d),image(b,d),image(c,d),want:.sourceProbeAlpha)
        verify("probe depth",reference(probes:[.init(x:5,y:7,depth:0.50003,a:p.a,b:p.b)]),A,B,A,want:.sourceProbeDepth)
        verify("probe color",reference(probes:[.init(x:5,y:7,depth:0.5,a:[0.8,1,1,1],b:[0.3,0.5,0.5,1])]),A,B,A,want:.sourceProbeColor)
        verify("probe delta",reference(probes:[.init(x:5,y:7,depth:0.5,a:[0.972,1,1,1],b:[0.517,0.5,0.5,1])]),A,B,A,want:.sourceProbeDelta)
        precondition(counts==Set(X42RasterGate.allCases),"all diagnostics categories exercised")
        // Deterministic raw-word mutations across every channel/depth and
        // A/B/A lane. Compare independent previous decision, not just label.
        var seed:UInt64=0x9e3779b97f4a7c15
        func next()->UInt64{seed=seed&*6364136223846793005&+1442695040888963407;return seed}
        for n in 0..<256{
            let p=Int(next()%UInt64(N)),lane=Int(next()%4),word=p*4+lane,bit=UInt16(1)<<UInt16(next()%16)
            var a=ac,b=bc,c=ac,da=dep,db=dep,dc=dep
            switch n%6{case 0:c[word] ^= bit;case 1:b[word] ^= bit;case 2:a[word] ^= bit;c[word]=a[word];case 3:dc[p] ^= UInt32(1)<<UInt32(next()%32);case 4:db[p] ^= UInt32(1)<<UInt32(next()%32);default:da[p] ^= UInt32(1)<<UInt32(next()%32);db[p]=da[p];dc[p]=da[p]}
            let images=(image(a,da),image(b,db),image(c,dc)),r=X42RasterDiagnostics.check(ref,A:images.0,B:images.1,again:images.2)
            precondition(!r.failed==oldX40(ref,images.0,images.1,images.2),"random comparator changed predecessor n=\(n)");all+=1
        }
        // A live stderr diagnostic checks synchronous log and concrete word
        // hashes through the same emit API used by the Apple runner.
        c=ac;c[offset+1]=0x3c01;let C=image(c,dep),r=X42RasterDiagnostics.check(ref,A:A,B:B,again:C)
        X42RasterDiagnostics.emit(r,A:A,B:B,again:C,digest:CityArchiveDigest.hex)
        print("X42_HOST_PASS cases=\(all) directNegatives=\(neg) gateCategories=\(counts.count) differentialRandom=256 originalDecisionExact")
    }
}
