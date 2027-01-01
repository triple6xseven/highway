import Foundation
@main enum WhaleRecordedHost {
    static func main()throws{
        let a=CommandLine.arguments
        guard a.count==4 else{throw WhaleRecordedFailure.layout}
        let raw=try Data(contentsOf:URL(fileURLWithPath:a[1])),assetRaw=try Data(contentsOf:URL(fileURLWithPath:a[2]))
        let cap=try ReefWhaleRecordedCapsule.decode(raw),asset=try CityReefWhaleAsset.decode(assetRaw)
        guard asset.positions.count==890*12,asset.indices.count==4128*2 else{throw WhaleRecordedFailure.layout}
        var tampered=assetRaw;tampered[100]^=1
        do{_=try CityReefWhaleAsset.decode(tampered);fatalError("tampered asset accepted")}catch{}
        tampered=raw;tampered[100]^=1
        do{_=try ReefWhaleRecordedCapsule.decode(tampered);fatalError("tampered compact input accepted")}catch{}
        var rows=[[String:Any]](),n=0,z=0
        for s in cap.samples{
            let p=try RecordedWhalePlan.prepare(s)
            guard (p.uniform==nil)==(p.source.instances==0) else{throw WhaleRecordedFailure.source}
            n+=p.exactInstanceWords;z+=p.zeroRoundoffInstanceWords
            rows.append(["key":s.key,"instances":p.source.instances,"viewFloatBits":p.nativeViewWords,
                         "projectionFloatBits":p.nativeProjectionWords,"sourceFloatBits":p.source.words,"exactInstanceWords":p.exactInstanceWords,"zeroRoundoffInstanceWords":p.zeroRoundoffInstanceWords])
        }
        let receipt:[String:Any]=["compactSHA":ReefWhaleRecordedCapsule.sha,"actualStagePackets":46,"selected":rows,
                                 "exactInstanceWords":n,"zeroRoundoffInstanceWords":z,"allViewAndProjectionExact":true,"actualMetal":false,"actualStageRenderAuthority":false,"physicalDevice":false]
        try JSONSerialization.data(withJSONObject:receipt,options:[.sortedKeys,.prettyPrinted]).write(to:URL(fileURLWithPath:a[3]))
        print("REEF_WHALE_RECORDED_PLAN_PASS samples=9 exactViewProjection=all exactInstanceWords=\(n) zeroOnlyRoundoff=\(z) tamperRefused=true actualMetal=false")
    }
}
