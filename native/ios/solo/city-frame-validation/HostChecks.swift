import Foundation
private enum Failure:Error {case assertion(String)}
private func need(_ ok:Bool,_ what:String)throws {if !ok{throw Failure.assertion(what)}}
private func nonnil<T>(_ x:T?,_ what:String)throws->T{guard let x else{throw Failure.assertion(what)};return x}
@main @MainActor enum FrameChecks {
    struct Side {let stage:CityPracticeStage,run:CityStageRun,look:ZxcAppearanceSelectionOwner}
    static func main()throws {
        let root=URL(fileURLWithPath:CommandLine.arguments[1],isDirectory:true)
        let composedURL=root.appendingPathComponent("CityComposedVisualAssetsV1")
        let legacy=try CityPracticeResourceBundle.load(root:composedURL.appendingPathComponent("CityPracticeAssets"))
        let advanced=try CityPracticeAdvancedResourcesV1.load(root:root.appendingPathComponent("CityPracticeAdvancedAssetsV1"))
        let composed=try CityComposedVisualResources.load(root:composedURL)
        let obstacles=try Data(contentsOf:root.appendingPathComponent("CityAdvancedChaseObstacles.json"))
        let physical=CityStageQualifiedRecoveryAssets(world:advanced.terrainWest,trafficRegistry:advanced.trafficRegistry)
        func digest(_ d:Data)throws->String{CityArchiveDigest.hex(d)}
        func stream(_ read:((Data)throws->Void)throws->Void)throws->String{var d=Data();try read{d.append($0)};return try digest(d)}
        let stock=try NativeBodyAppearanceDescriptor(vehicleID:31,equipped:.stock)
        let kit=try NativeBodyAppearanceDescriptor(vehicleID:31,equipped:NativeBodyKitCode.stock.signatureKit())
        let store=ZxcAccessoryKitStore("ffb7e2f0ce846666646cec5eecec50fa1e44b368950b50899912c059e202be81")
        func open()throws->Side {
            let stage=try CityPracticeStage.openQualifiedLocalRecoveryForHost(legacy.stageAssets,recoveryAssets:physical,start:.orbital,streamDigest:stream,digest:digest)
            let appearance=try ZxcAppearanceSelectionOwner(store:store,initial:stock,projectedPixels:512)
            let run=try stage.resume()
            try need(try stage.openAdvancedQualificationForHost(run:run,resources:composed,obstacles:obstacles,appearance:appearance,cache:CityTerrainVisualSelectionCache(composed.terrain.selection)),"open actual stage")
            return .init(stage:stage,run:run,look:appearance)
        }
        let a=try open(),b=try open()
        var old=[Double](),fast=[Double](),rows=0,traffic=0,checks=0
        let repetitions=64,frames=96
        let dt=1.0/60
        func sample(_ side:Side,_ i:Int)throws->CityStageAdvancedQualificationFrame {
            if i>0 {
                let step=try nonnil(side.stage.advance(seconds:dt,run:side.run,sampleInput:{.init(steer:0,throttle:0.45,brake:0,handbrake:0,nitro:false)}),"actual drive step")
                try need(step.committed==2,"two committed 120Hz ticks")
            }
            return try nonnil(side.stage.advancedQualificationFrame(run:side.run,dt:i==0 ? 0:dt,width:896,height:414),"actual composed frame")
        }
        // Alternate ordering per view to reduce clock/thermal timing bias.
        func measure(_ side:Side,_ f:CityStageAdvancedQualificationFrame,reference:Bool)throws->(Double,[[CityTerrainVisualRow]],[Int],[Int],[SIMD4<Float>]) {
            CityAdvancedViewAdmission.referenceForHost=reference
            let (elapsed,accepted)=try nonnil(side.stage.benchmarkAcceptedForHost(f,checks:repetitions),"scope")
            try need(try side.stage.benchmarkAcceptedForHost(f,checks:1)==nil,"replay refused")
            return (elapsed,accepted.frame.terrain.bins.map(\.rows),accepted.frame.traffic.sedanIDs,accepted.frame.traffic.truckIDs,accepted.material.vectors)
        }
        for i in 0..<frames {
            let fa=try sample(a,i),fb=try sample(b,i)
            try need(a.stage.readout==b.stage.readout && fa.camera.view.eye==fb.camera.view.eye && fa.camera.view.glClip==fb.camera.view.glClip,"identical actual drive and camera")
            let x:(Double,[[CityTerrainVisualRow]],[Int],[Int],[SIMD4<Float>]),y:(Double,[[CityTerrainVisualRow]],[Int],[Int],[SIMD4<Float>])
            if i%2==0{x=try measure(a,fa,reference:true);y=try measure(b,fb,reference:false)}
            else{y=try measure(b,fb,reference:false);x=try measure(a,fa,reference:true)}
            try need(x.1==y.1 && x.2==y.2 && x.3==y.3 && x.4==y.4,"same rows, order, traffic, material")
            old.append(x.0);fast.append(y.0);rows+=x.1.reduce(0){$0+$1.count};traffic+=x.2.count+x.3.count;checks+=repetitions
        }
        // Identical same-frame cut behavior even between adjacent draws.
        for (side,reference) in [(a,true),(b,false)] {
            CityAdvancedViewAdmission.referenceForHost=reference
            let f=try sample(side,frames)
            let lost=try side.stage.benchmarkAcceptedForHost(f,checks:2,revoke:{
                let ticket=try side.look.request(kit,store:store)
                let prepared=try nonnil(side.look.prepare(ticket,projectedPixels:512),"actual kit preparation")
                _=try nonnil(side.look.commit(prepared),"actual mid-frame cosmetic change")
            })
            try need(lost==nil,"cut discards entire actual scope")
            try need(!side.stage.x33CanAttemptForHost(f),"old frame cannot retry")
            try need(side.stage.pause(run:side.run),"pause actual owner")
            try need(try side.stage.benchmarkAcceptedForHost(f,checks:1)==nil,"pause refuses old scope")
            try side.stage.retire()
        }
        func stats(_ a:[Double])->(Double,Double){let s=a.sorted();return (s[s.count/2],s[Int(ceil(Double(s.count)*0.95))-1])}
        let o=stats(old),n=stats(fast)
        print("ASHLEY_CITY_FRAME_VALIDATION_HOST_PASS frames=\(frames) checksPerPath=\(checks) terrainRows=\(rows) trafficRows=\(traffic) identicalPhysics=true identicalCamera=true identicalSelection=true midFrameRevoked=2 duplicateRefused=\(frames*2) physicalDevice=false")
        print("ASHLEY_CITY_FRAME_VALIDATION_TIMING referenceMedianMs=\(o.0) optimizedMedianMs=\(n.0) referenceP95Ms=\(o.1) optimizedP95Ms=\(n.1) checksPerFrame=\(repetitions) hostCPUOnly=true")
    }
}
