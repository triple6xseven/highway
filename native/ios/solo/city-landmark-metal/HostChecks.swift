import Foundation
private enum Failure:Error {case bad(String)}
private func need(_ v:Bool,_ what:String)throws{if !v{throw Failure.bad(what)}}
private struct Row:Decodable {
    struct Batch:Decodable{let count:Int,matrix:String,matrixSHA256:String,color:String?}
    struct Relics:Decodable{let count:Int,ids:[Int],matrix:String,matrixSHA256:String,found:[Int],left:Int}
    let trace:String,tick:Int,x,z,time,trafficClock,reach:Double,planes:[[Double]],clip:[Double],rail:Batch,relic:Relics
    let center:[Double]?,radius,key:Double?,index:Int?,depths:[Double],order:[Int],originalOrder:[String]
}
@main @MainActor enum HostChecks{
    static func main()throws{
        let a=try CityHeliosRailRelicAssets.load(from:URL(fileURLWithPath:CommandLine.arguments[1])),data=try CityLandmarkDrawData(a)
        let rows=try JSONDecoder().decode([Row].self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[2])))
        let hunt=NativeRelicHunt()
        var sort=try CityLandmarkRailSort(data),trace="",railCount=0,relicCount=0,insertions=[Int:Int](),maxError=0.0,opened=0,closed=0,rare=0
        var testedFound=false
        for r in rows{
            if r.trace != trace{trace=r.trace;sort=try CityLandmarkRailSort(data)}
            let clip=stride(from:0,to:r.clip.count,by:4).map{SIMD4(r.clip[$0],r.clip[$0+1],r.clip[$0+2],r.clip[$0+3])}
            let rail=try CityHeliosSkyRailSelection.sourceRows(assets:a,x:r.x,z:r.z,trafficClock:r.trafficClock,reach:r.reach,planes:r.planes)
            let packed=try CityLandmarkDrawData.railWords(rail)
            try need(rail.count==r.rail.count && CityHeliosSkyRailSelection.matrixBytes(rail)==Data(base64Encoded:r.rail.matrix) && CityHeliosSkyRailSelection.colorBytes(rail)==Data(base64Encoded:r.rail.color!) && packed.count==rail.count*5,"exact original rail words")
            let relic=try CityLandmarkDrawData.relicRows(x:r.x,z:r.z,time:r.time,planes:r.planes,hunt:hunt),rw=try CityLandmarkDrawData.relicWords(relic)
            let b=CityHeliosSkyRailSelection.bytes(rw.flatMap{[$0.x,$0.y,$0.z,$0.w]})
            try need(relic.map(\.id)==r.relic.ids && b==Data(base64Encoded:r.relic.matrix) && r.relic.found.isEmpty && r.relic.left==70,"exact actual empty reference ledger")
            if !relic.isEmpty && !testedFound {
                var visited=NativeRelicHunt(),bits=Array(repeating:"0",count:70);bits[relic[0].id]="1"
                visited.load(original:nil,ledger:bits.joined())
                let other=try CityLandmarkDrawData.relicRows(x:r.x,z:r.z,time:r.time,planes:r.planes,hunt:visited)
                try need(other.map(\.id)==relic.dropFirst().map(\.id) && visited.left==69 && hunt.left==70,"existing found badge omitted, no mutation")
                testedFound=true
            }
            railCount+=rail.count;relicCount+=relic.count
            let key=try sort.key(rows:rail,clip:clip)
            if let key,let expected=r.key,let index=r.index,let c=r.center,let radius=r.radius,let actual=sort.cached{
                let errors=[abs(key-expected),abs(actual.radius-radius),abs(actual.center.x-c[0]),abs(actual.center.y-c[1]),abs(actual.center.z-c[2])]
                maxError=max(maxError,errors.max()!);try need(maxError<1e-9,"original cached Three sphere")
                let keys=CityParkedTrafficSortSource.initial.map{seed in
                    let v=seed.center,z=clip[0].z*v.x+clip[1].z*v.y+clip[2].z*v.z+clip[3].z
                    return CityParkedTrafficSortSource.Key(color:seed.color,z:z)
                }
                try need(zip(keys,r.depths).allSatisfy{abs($0.0.z-$0.1)<1e-10},"exact original parked cache depth")
                let at=try CityLandmarkRailSort.insertion(z:key,parked:keys)
                var order=CityParkedTrafficSortSource.sorted(keys);order.insert(-1,at:at)
                try need(at==index && order==r.order,"source mixed facade order")
                insertions[at,default:0]+=1
                if at==2{rare+=1}
            }else{try need(key==nil && r.key==nil && rail.isEmpty,"hidden rail")}
            if let i=r.originalOrder.firstIndex(of:"landmark.skyrail"){
                try need(!rail.isEmpty && r.originalOrder[i-1]=="player.wheels" && r.originalOrder[i+1].hasPrefix("building.tile."),"actual source opaque rail family")
            }
            if let i=r.originalOrder.firstIndex(of:"landmark.relics"){
                try need(!relic.isEmpty && (r.originalOrder[i-1].hasPrefix("street.") || r.originalOrder[i-1].hasPrefix("traffic.")) && r.originalOrder[i+1].hasPrefix("terrain."),"actual source opaque badge order")
            }
            var actual=[String](),railed=0
            let counts=try CityX34SharedPassTransaction.encode(current:{true},preflight:{},transparentOrder:.glowThenOptics,open:{opened+=1;return 0},close:{_ in closed+=1},opaque:{l,_ in
                actual.append(String(describing:l));if l == .parked{railed=rail.count};return l == .playerOpaque ? 5:l == .sky ? 1:0
            },streetGlow:{_ in 0},playerOptics:{_ in 1},landmarks:(rail.count,relic.count),railReceipt:{railed},relicDraw:{_ in actual.append("relic");return relic.count})
            try need(counts.railInstances==rail.count && counts.relicInstances==relic.count && actual.firstIndex(of:"relic")!+1==actual.firstIndex(of:"terrainInner")!,"existing transaction integration")
        }
        try need(rows.count==1202 && railCount==2360 && relicCount==687 && insertions==[0:273,2:4,4:450] && rare==4 && opened==closed && testedFound,"complete source cohorts")
        var refusal=0
        for n in 0..<4{
            var opens=0,closes=0
            do{
                _=try CityX34SharedPassTransaction.encode(current:{true},preflight:{},transparentOrder:.glowThenOptics,open:{opens+=1;return 0},close:{_ in closes+=1},opaque:{l,_ in l == .playerOpaque ? 5:l == .sky ? 1:0},streetGlow:{_ in 0},playerOptics:{_ in 1},landmarks:(n==0 ? 73:2,n==1 ? 71:1),railReceipt:{n==2 ? 0:2},relicDraw:{_ in 0})
            }catch{try need(n<2 ? opens==0 && closes==0:opens==1 && closes==1,"refusal/cleanup");refusal+=1}
        }
        do{_=try CityLandmarkRailSort.insertion(z:.nan,parked:[])}catch{refusal+=1}
        try need(refusal==5,"negative cases")
        print("ASHLEY_CITY_LANDMARK_HOST_PASS views=1202 railRows=\(railCount) relicRows=\(relicCount) originalVertexBytes=\(data.railVertices.count+data.railIndices.count+data.relicVertices.count) cachedSphereError=\(maxError) mixedInsertions=273,4,450 refusals=\(refusal) foundPreserved=true GPU=false")
    }
}
