#if HIGHWAY_X34_STREET_PAIR
import Foundation

/// Paired exact source plan measurement. Original plan source remains
/// compiled alongside the disposable isolated candidate; both receive the
/// SAME actual immutable state array and uniforms, alternating order.
struct X34StreetPair {
    struct Fault:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
    private var baseline=[Double](),candidate=[Double]()
    private var exactWords=0,exactKeys=0,negatives=0,reversed=0
    private var proof=Data()
    static func sameWords(_ a:[SIMD4<Float>],_ b:[SIMD4<Float>])->Bool {
        a.count==b.count && zip(a,b).allSatisfy{ x,y in (0..<4).allSatisfy{x[$0].bitPattern==y[$0].bitPattern} }
    }
    private func equivalent(_ a:CityStreetDrawPlan,_ b:CityStreetDrawPlanCachedProbe)throws {
        guard a.batches.count==b.batches.count,a.glowKeys==b.glowKeys,Self.sameWords(a.glows,b.glows),
              Self.sameWords(a.uniforms.words,b.uniforms.words) else{throw Fault("street ordered batch/glow/uniform identity")}
        for (x,y) in zip(a.batches,b.batches) {
            guard x.model==y.model,x.keys==y.keys,Self.sameWords(x.words,y.words)else{throw Fault("street exact ordered mesh/key/Float32 words")}
        }
    }
    mutating func plan(mesh:CityStreetMeshPack,catalogue:CityStreetVisualCatalogue,states:[CityStreetVisualState],uniforms:CityStreetDrawUniforms)throws->CityStreetDrawPlan {
        func now()->UInt64 {DispatchTime.now().uptimeNanoseconds}
        let a:CityStreetDrawPlan,b:CityStreetDrawPlanCachedProbe
        if baseline.count.isMultiple(of:2) {
            let t=now();a=try CityStreetDrawPlan(mesh:mesh,catalogue:catalogue,states:states,uniforms:uniforms);baseline.append(Double(now()-t)/1000)
            let u=now();b=try CityStreetDrawPlanCachedProbe(mesh:mesh,catalogue:catalogue,states:states,uniforms:uniforms);candidate.append(Double(now()-u)/1000)
        }else{
            let t=now();b=try CityStreetDrawPlanCachedProbe(mesh:mesh,catalogue:catalogue,states:states,uniforms:uniforms);candidate.append(Double(now()-t)/1000)
            let u=now();a=try CityStreetDrawPlan(mesh:mesh,catalogue:catalogue,states:states,uniforms:uniforms);baseline.append(Double(now()-u)/1000)
        }
        try equivalent(a,b)
        func word(_ x:UInt32) {withUnsafeBytes(of:x.littleEndian){proof.append(contentsOf:$0)}}
        func key(_ x:CityStreetVisualKey){word(UInt32(x.id));word(UInt32(x.ownerTile));word(UInt32(x.kind.utf8.count));proof.append(contentsOf:x.kind.utf8)}
        func words(_ x:[SIMD4<Float>]){word(UInt32(x.count));for v in x {for i in 0..<4 {word(v[i].bitPattern);exactWords+=1}}}
        word(UInt32(a.batches.count))
        for batch in a.batches {
            word(UInt32(batch.model.kind.utf8.count));proof.append(contentsOf:batch.model.kind.utf8)
            word(UInt32(batch.keys.count));for k in batch.keys {key(k);exactKeys+=1}
            words(batch.words)
        }
        word(UInt32(a.glowKeys.count));for k in a.glowKeys {key(k);exactKeys+=1};words(a.glows)
        // Keep input order fully arbitrary; deterministic catalogue order
        // does not change original output from reordered legal state rows.
        if baseline.count.isMultiple(of:64) || baseline.count==1 {
            let rev=Array(states.reversed())
            let c=try CityStreetDrawPlanCachedProbe(mesh:mesh,catalogue:catalogue,states:rev,uniforms:uniforms)
            try equivalent(a,c);reversed+=1
        }
        if baseline.count==1 {
            let s=states[0]
            var foreign=states
            foreign[0] = .init(key:x34ForeignStreetKey(s.key),phase:s.phase,hitSequence:s.hitSequence,collisionSuppressed:s.collisionSuppressed,
                               glow:s.glow,row:s.row,sphereRadius:s.sphereRadius)
            let malformed=[Array(states.dropLast())+[states[0]],foreign,Array(states.dropLast())]
            for bad in malformed {
                do{_=try CityStreetDrawPlan(mesh:mesh,catalogue:catalogue,states:bad,uniforms:uniforms);throw Fault("original malformed accepted")}
                catch CityStreetDrawError.invalidRows {}
                do{_=try CityStreetDrawPlanCachedProbe(mesh:mesh,catalogue:catalogue,states:bad,uniforms:uniforms);throw Fault("candidate malformed accepted")}
                catch CityStreetDrawError.invalidRows {}
                negatives+=1
            }
        }
        return a
    }
    func report()throws {
        guard baseline.count==candidate.count,!baseline.isEmpty,negatives==3,reversed>0 else{throw Fault("paired coverage")}
        func values(_ x:[Double])->[Double] {let a=x.sorted();return [a[a.count/2],a[min(a.count-1,Int(ceil(Double(a.count)*0.95))-1)]]}
        let a=values(baseline),b=values(candidate)
        print("X34_STREET_PAIRED_PARITY views=\(baseline.count) exactKeys=\(exactKeys) exactFloatWords=\(exactWords) reversedStateOrderChecks=\(reversed) malformedBothDenied=\(negatives) digest=\(CityArchiveDigest.hex(proof))")
        print(String(format:"X34_STREET_PAIRED_CPU original_p50_us=%.3f original_p95_us=%.3f cached_p50_us=%.3f cached_p95_us=%.3f",a[0],a[1],b[0],b[1]))
    }
}
#endif
