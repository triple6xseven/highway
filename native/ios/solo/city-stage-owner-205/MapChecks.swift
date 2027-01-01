import Foundation
@main enum MapChecks {
    struct Witness:Decodable {
        struct Row:Decodable {
            struct State:Decodable {let x,z,a:Double,owner:Int,district:String,zone:Int}
            let state:State
        }
        let rows:[Row]
    }
    static func main()throws{
        let w=try JSONDecoder().decode(Witness.self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1])))
        let atlas=try NativeCityMapAtlas.load()
        let old=[126,127,128,129,130,131,132,133,134,135,136,144,145,146,147,148,149,150,151,154,162,163,164,165,167,168,169,170,171,180,182,183,185,186,187,188,189,190]
        let candidate=(old+[205]).sorted()
        let point=NativeCityMapPoint(840,1320),edgeEnd=NativeCityMapPoint(960,1320)
        var new205=0,oldReject=0
        for (i,r) in w.rows.enumerated(){
            let q=r.state
            // Independently verify display mapping on exact source poses;
            // [q.owner] is a pure-map fixture, not a live residency receipt.
            let m=try NativeCityMapSnapshot(x:q.x,z:q.z,azimuth:q.a,tick:i+1,sealed:candidate,resident:[q.owner],atlas:atlas)
            precondition(m.tile==q.owner && m.district==q.district && atlas.zone(q.x,q.z)==q.zone)
            precondition(m.point==NativeCityMapPoint(q.x+1080,q.z+1080))
            if q.owner==205{
                new205+=1
                do{
                    _=try NativeCityMapSnapshot(x:q.x,z:q.z,azimuth:q.a,tick:i+1,sealed:old,resident:[q.owner],atlas:atlas)
                    fatalError("unsealed owner displayed as resident")
                }catch NativeCityMapError.invalidScope{oldReject+=1}
            }
        }
        let a=try NativeCityMapSnapshot(x:0,z:127,azimuth:0,tick:0,sealed:old,resident:[189],atlas:atlas)
        let b=try NativeCityMapSnapshot(x:0,z:127,azimuth:0,tick:0,sealed:candidate,resident:[189],atlas:atlas)
        precondition(a.scopeEdges.contains{$0.0==point && $0.1==edgeEnd})
        precondition(!b.scopeEdges.contains{$0.0==point && $0.1==edgeEnd} && b.scopeEdges.count==a.scopeEdges.count+2)
        precondition(b.scopeEdges.contains{$0.0==NativeCityMapPoint(840,1440) && $0.1==NativeCityMapPoint(960,1440)})
        precondition(w.rows.count==2067 && new205==299 && oldReject==299)
        print("SW205_MAP_SOURCE_PASS rows=\(w.rows.count) new205=\(new205) oldRefused=\(oldReject) exactLabels=true exactProjectedPoints=true oldEdges=\(a.scopeEdges.count) newEdges=\(b.scopeEdges.count) sharedSeamRemoved=true noFakeMarker=true stageResidency=false")
    }
}
