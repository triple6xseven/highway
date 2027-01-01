import Foundation
@main struct SourceChecks {
    enum TestFailure:Error {case mismatch(String),missingCompetitive}
    struct Query:Decodable{let x,z,y:Double,ramp,structure:Bool,street:Double?,solid,blocked:Bool?}
    struct Probe:Decodable{let label:String,p:CityRecoverySourceKernel.Point,last:CityRecoverySourceKernel.Last?,expected:CityRecoverySourceKernel.Point?,queries:[Query]}
    struct RampProbe:Decodable{let x,z,y:Double,blocked:Bool}
    struct Golden:Decodable{let sourceRevision,sourceTree:String,ramps:[CityRecoverySourceKernel.Ramp],bendWords:[UInt32],cases:[Probe],rampRows:[RampProbe]}
    static func require(_ b:Bool,_ what:String)throws{if !b{throw TestFailure.mismatch(what)}}
    static func main()throws {
        let g=try JSONDecoder().decode(Golden.self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1])))
        try require(g.sourceRevision=="9c9b6057e748332cb172de3b7a96a4158debb9c6"&&g.sourceTree=="b6ee798ba74c022ec92094864d083bbe56fb7cd1","source pin")
        try require(g.ramps==CityRecoverySourceKernel.ramps,"real post-source-elevation ground ramps")
        let trig=PassReferenceTrig.node24LinuxX64
        var queries=0,stages=0,strictInvalid=0,maxCoordinate=0.0,maxHeading=0.0,maxQueryCoordinate=0.0,blocked=0
        for i in 0..<720{
            let z=Double(i)*3-1080,actual=RecoveryHairpinProjection.hairpin(z),source=Double(Float(bitPattern:g.bendWords[i]))
            // Source hairpin evaluated at exact lattice, including signed
            // zero semantics as returned by the source interpolator.
            try require(actual.bitPattern==source.bitPattern || (actual==0&&source==0),"hairpin lattice \(i)")
        }
        for (i,p) in g.rampRows.enumerated(){
            let r=try CityRecoverySourceKernel.rampBlocksStop(p.x,p.z,p.y)
            try require(r==p.blocked,"strict ramp skirt mismatch \(i): \(p)")
            if r{blocked+=1}
        }
        for p in g.cases{
            var ix=0
            let result=try CityRecoverySourceKernel.select(p.p,last:p.last,referenceTrig:trig,hairpin:RecoveryHairpinProjection.hairpin,safe:{x,z in
                try require(ix<p.queries.count,"extra safety read \(p.label) \(ix)")
                let q=p.queries[ix];ix+=1
                let e=max(abs(x-q.x),abs(z-q.z));maxQueryCoordinate=max(maxQueryCoordinate,e)
                try require(e<=1e-10,"ordered/lazy query mismatch \(p.label) \(ix) native \(x),\(z) source \(q.x),\(q.z)")
                var stage=0
                let safe=try CityRecoverySourceKernel.eligible(x,z,floor:{a,b in
                    try require(stage==0&&a==x&&b==z,"floor ordering");stage+=1
                    return .init(y:q.y,ramp:q.ramp,structure:q.structure)
                },street:{a,b in
                    try require(stage==1&&a==x&&b==z&&q.street != nil,"street ordering");stage+=1
                    return q.street!
                },insideSolid:{a,y,b in
                    try require(stage==2&&a==x&&b==z&&y==q.y+0.7&&q.solid != nil,"solid original height and ordering");stage+=1
                    return q.solid!
                })
                let expected = !(q.ramp || q.structure || (q.street ?? 0)>8 || q.solid==true || q.blocked==true)
                try require(safe==expected,"source actual floor/street/solid/skirt eligibility \(p.label) \(ix)")
                let expectedStages=q.ramp||q.structure ? 1:((q.street ?? 0)>8 ? 2:3)
                try require(stage==expectedStages,"short circuit eligibility \(p.label)");stages+=stage
                if let blocked=q.blocked {
                    try require(try CityRecoverySourceKernel.rampBlocksStop(x,z,q.y)==blocked,"source recorded skirt result")
                }
                return safe
            })
            try require(ix==p.queries.count,"skipped source competitive read \(p.label)");queries+=ix
            if let r=result,let s=p.expected {
                try require(r.checked==ix&&r.point.s==s.s,"source odometer/checked")
                let e=max(abs(r.point.x-s.x),abs(r.point.z-s.z)),a=abs(r.point.azimuth-s.azimuth)
                try require(e<=1e-10&&a<=1e-12,"source final recovery point \(p.label): \(r.point) / \(s)")
                maxCoordinate=max(maxCoordinate,e);maxHeading=max(maxHeading,a)
            }else{try require(result==nil&&p.expected==nil,"source optional result \(p.label)")}
            // Every genuinely competitive first/last source query must
            // throw the precise error, never choose an alternative safe
            // candidate or silently mask a missing physical owner.
            if !p.queries.isEmpty{
                for stop in Set([0,p.queries.count-1]){
                    var received=0
                    do{
                        _=try CityRecoverySourceKernel.select(p.p,last:p.last,referenceTrig:trig,hairpin:RecoveryHairpinProjection.hairpin,safe:{_,_ in
                            if received==stop{throw TestFailure.missingCompetitive}
                            defer{received+=1};let q=p.queries[received]
                            return !(q.ramp||q.structure||(q.street ?? 0)>8||q.solid==true||q.blocked==true)
                        })
                        throw TestFailure.mismatch("masked missing sample \(p.label)")
                    }catch TestFailure.missingCompetitive{try require(received==stop,"missing query order");strictInvalid+=1}
                }
            }
        }
        for invalid in [Double.nan,Double.infinity,-Double.infinity]{
            do{_=try CityRecoverySourceKernel.rampBlocksStop(invalid,0,0);throw TestFailure.mismatch("invalid accepted")}
            catch CityRecoverySourceKernel.Failure.invalidInput{strictInvalid+=1}
        }
        try require(g.cases.count==3338&&queries==5307&&g.rampRows.count==6468&&blocked==772,"exact full 324 original corpus size")
        print("CITY_RECOVERY_SOURCE_KERNEL_PASS cases=\(g.cases.count) owners=324 safeQueries=\(queries) safetyStages=\(stages) maxQueryXY=\(maxQueryCoordinate) maxPointXY=\(maxCoordinate) maxHeading=\(maxHeading) rampProbes=\(g.rampRows.count) blocked=\(blocked) missingAndInvalidRefused=\(strictInvalid) noFloorPort=true noTravel=true")
    }
}
