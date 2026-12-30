import Foundation
private enum Failure:Error {case bad(String)}
private func need(_ ok:Bool,_ what:String)throws{if !ok{throw Failure.bad(what)}}
private struct Row:Decodable{
    let clip,model:[Double],order:[String],eye,view,projection:[Double],points:[UInt16]
}
@main @MainActor enum HostChecks {
    static func main()throws{
        let rows=try JSONDecoder().decode([Row].self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1])))
        let pack=try CityBuildingGlowPack.load(root:URL(fileURLWithPath:CommandLine.arguments[2]))
        let center=try CityBuildingGlowOrder.center(pack),selector=CityBuildingGlowSelector(pack:pack)
        func columns(_ a:[Double])->[SIMD4<Double>] {stride(from:0,to:a.count,by:4).map{.init(a[$0],a[$0+1],a[$0+2],a[$0+3])}}
        var orders=[[String]:Int](),points=0,opens=0,closes=0,mutants=[0,0]
        for r in rows{
            let layer=try CityBuildingGlowOrder.project(clip:columns(r.clip),model:columns(r.model),building:center)
            try need(layer.map(\.rawValue)==r.order,"source order")
            orders[r.order,default:0]+=1
            let legacy:CityX33TransparentOrder=layer.first == .optics ? .opticsThenGlow:.glowThenOptics
            let s=try selector.select(eye:SIMD3(r.eye[0],r.eye[1],r.eye[2]),reach:305.76)
            try need(s.ids==r.points,"original trim")
            var calls=[CityBuildingGlowLayer]()
            let counts=try CityX34SharedPassTransaction.encode(current:{true},preflight:{},transparentOrder:legacy,open:{opens+=1;return 7},close:{_ in closes+=1},opaque:{l,_ in l == .playerOpaque ? 5 : l == .sky ? 1:0},streetGlow:{_ in calls.append(.street);return 1},playerOptics:{_ in calls.append(.optics);return 1},building:(layer,s.ids.count),buildingGlow:{_ in calls.append(.building);return s.ids.count})
            try need(calls==layer && counts.glowOrder==layer && counts.buildingPoints==s.ids.count && counts.streetGlow==1 && counts.playerOptics==1,"actual transaction identity")
            points+=s.ids.count
            let fixedLast=layer.filter{$0 != .building}+[.building]
            if fixedLast != layer{mutants[0]+=1}
            let streetFirst=layer.filter{$0 != .street}; if [.street]+streetFirst != layer{mutants[1]+=1}
        }
        try need(rows.count==1202 && orders.count==3 && orders.values.sorted()==[11,544,647] && opens==1202 && closes==opens && mutants==[544,647],"all actual sort cases")
        let old=try CityX34SharedPassTransaction.encode(current:{true},preflight:{},transparentOrder:.glowThenOptics,open:{0},close:{_ in},opaque:{l,_ in l == .playerOpaque ? 5:l == .sky ? 1:0},streetGlow:{_ in 4},playerOptics:{_ in 1},buildingGlow:{_ in throw Failure.bad("legacy must not draw building")})
        try need(old.buildingPoints==0 && old.glowOrder==[.street,.optics],"old path")
        var refusals=0
        for (i,arr) in [[CityBuildingGlowLayer.street,.street,.optics],[.building,.optics,.street],[.street,.building,.optics],[.street,.building,.optics],[.street,.building,.optics]].enumerated(){
            var open=0,close=0,active=true
            do{
                _=try CityX34SharedPassTransaction.encode(current:{active},preflight:{},transparentOrder:.glowThenOptics,open:{open+=1;return 0},close:{_ in close+=1},opaque:{l,_ in l == .playerOpaque ? 5:l == .sky ? 1:0},streetGlow:{_ in if i==4{active=false};return 1},playerOptics:{_ in 1},building:(arr,i==2 ? -1:2),buildingGlow:{_ in 1})
            }catch{
                try need(i<3 ? open==0 && close==0:open==1 && close==1,"preflight or exactly once cleanup")
                refusals+=1
            }
        }
        do{_=try CityBuildingGlowOrder.project(clip:Array(repeating:SIMD4<Double>(0,0,0,0),count:4),model:columns(rows[0].model),building:center)}catch{refusals+=1}
        try need(refusals==6,"negative cases")
        print("ASHLEY_CITY_GLOW_SHARED_PASS views=1202 orders=647,11,544 points=\(points) opens=\(opens) closes=\(closes) mutantLast=544 mutantStreetFirst=647 refusals=\(refusals) oldPath=true GPU=false")
    }
}
