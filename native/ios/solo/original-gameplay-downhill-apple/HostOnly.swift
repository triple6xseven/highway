import Foundation
@MainActor final class NoGPU:DownhillAcceptanceRenderer {
    let binding:ZxcSportTouchBinding,replay:Bool
    init(_ b:ZxcSportTouchBinding,_ r:Bool){binding=b;replay=r}
    func capture(_ label:String)throws{let e=JSONEncoder();e.outputFormatting=[.sortedKeys];print("HOST_FRAME "+String(data:try e.encode(CombinedRouteDrive.FrameWitness(binding:binding,replay:replay,label:label)),encoding:.utf8)!)}
    func retireAfterActualLeave()throws{}
}
@main @MainActor enum HostOnly {static func main()throws {
    let rev="dc9a18871a5c1e309b51377f7bb41771dbfd0f8b",build=NativeEditionBuild(version:"0.1.29",build:"60",canyonSource:rev,citySource:rev)!
    let encoder=JSONEncoder();encoder.outputFormatting=[.sortedKeys]
    try CombinedRouteDrive.run(build:build,saffronReady:true,foxfireReady:true,baselineOnly:false,makeRenderer:{b,_,r in NoGPU(b,r)},record:{print(String(data:try encoder.encode($0),encoding:.utf8)!)})
    print("DOWNHILL_HOST_DRIVER_PASS actualApple=false actualMetal=false actualUIKit=false")
}}
