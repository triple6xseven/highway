import Foundation
@main @MainActor enum HostOnly {static func main()throws {
    let rev="f1aa3487425a3bc888fb782f05aaa6e17c4d981a",build=NativeEditionBuild(version:"0.1.31",build:"62",canyonSource:rev,citySource:rev)!
    let result=try VioletBundleDrive.run(build:build,resourceReady:true,prepare:{_ in},capture:{label,b in print(label,b.snapshot.ride.history.ticks,b.snapshot.pose.s)},retire:{})
    print("VIOLET_REAL_TOUCH_HOST_PASS",result.ticks,result.station,result.maxSpeed,"actualGPU=false actualUIKit=false")
}}
