import Foundation
@main enum ReceiverCompatibility {
    static func main()throws {
        let baseline:[String:Any]=["schema":"highway-native-city-preview-diagnostics-v1","sourceRevision":String(repeating:"a",count:40),"build":"66"]
        var e=CityRenderFailureEvidence()
        let plain=try e.attaching(to:baseline)
        precondition(plain["cityRenderFailure"]==nil)
        e.failed(phase:.encode,reason:.trafficIncompatible,tick:0,width:986,height:455,firstFrame:true)
        let nested=try e.attaching(to:baseline)
        let failure=nested["cityRenderFailure"] as! [String:Any]
        precondition(failure["phase"] as? String=="encode" && failure["reason"] as? String=="trafficIncompatible")
        let all:[String:Any]=["plain":["mode":"cityExpanded","ticks":0,"diagnostics":plain],
            "correct":["mode":"cityExpanded","ticks":0,"diagnostics":nested],
            "incorrectTopLevel":["mode":"cityExpanded","ticks":0,"diagnostics":plain,"cityRenderFailure":failure]]
        let raw=try JSONSerialization.data(withJSONObject:all,options:[.sortedKeys])
        try raw.write(to:URL(fileURLWithPath:CommandLine.arguments[1]))
    }
}
