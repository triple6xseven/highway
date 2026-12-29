import Foundation
#if canImport(Metal)
import Metal
#endif
@MainActor final class X43Audit {
    var frames=0,words=0,exact=0,terrain=0,facades=0,skyline=0,palms=0,negative=0
    var cameraMax=0.0,poseMax=0.0
    func compare(_ got:CityHeliosRenderReceiptX43,_ want:X41DynamicWitness.Row,consumer:CityHeliosProductBindingX42)throws{
        try require(consumer.x43CurrentRenderSource(got) && got.tick==want.tick && !got.productionAvailable &&
                    got.blockers.contains(.expandedTypedMaterial),"current real Stage source receipt")
        let camera=got.camera,v=camera.view,p=camera.pose.pose
        func cmp(_ a:[Double],_ b:[Double],_ peak:inout Double)throws{
            try require(a.count==b.count,"X43 source dimensions")
            for (x,y) in zip(a,b){let d=abs(x-y);peak=max(peak,d);try require(x.isFinite && y.isFinite && d<2e-8,"X43 exact source camera/pose")}
        }
        func flat(_ a:[SIMD4<Double>])->[Double]{a.flatMap{[$0.x,$0.y,$0.z,$0.w]}}
        try cmp([v.eye.x,v.eye.y,v.eye.z,v.target.x,v.target.y,v.target.z,camera.boom,camera.terrainHeight],want.camera.eye+want.camera.target+[want.camera.boom,want.camera.terrainHeight],&cameraMax)
        try cmp(flat(v.view),want.camera.view,&cameraMax);try cmp(flat(v.projection),want.camera.glProjection,&cameraMax)
        try cmp(flat(v.clip),want.camera.glClip,&cameraMax)
        for (a,b) in zip(v.planes,want.camera.planes){try cmp(a,b,&cameraMax)}
        for (model,expected) in zip([p.chassis,p.sprung,p.frontLeft,p.frontRight,p.rearLeft,p.rearRight],want.pose.matrices){try cmp(model.columns,expected,&poseMax)}
        try cmp([p.direction,p.sceneBearing,p.verticalBase,p.frontSpin,p.rearSpin,p.braking],[want.pose.direction,want.pose.bearing,want.pose.base,want.pose.frontSpin,want.pose.rearSpin,want.pose.braking],&poseMax)
        try require(camera.resetView==want.reset && abs(camera.displaySeconds-want.dt)<2e-8,"actual callback clock")
        for (i,q) in got.materialWords.enumerated(){for j in 0..<4{
            let x=q[j],w=want.material[i][j];words+=1
            if x.bitPattern==w.bitPattern{exact+=1}
            try require(x.isFinite && w.isFinite && abs(x-w)<=max(2e-6,w.ulp*2),"X43 unchanged material tolerance")
        }}
        try require(got.terrain.map{$0.rows.map{[UInt32($0.patch),UInt32($0.owner),$0.worldXWord,$0.worldZWord]}}==want.terrain.bins,"terrain exact")
        terrain+=got.terrain.reduce(0){$0+$1.rows.count}
        let rows=got.facades.rows.map{[Double($0.mesh.id),Double($0.start),Double($0.count),Double($0.omitted),$0.inner ? 1:0,$0.offsetX,$0.offsetZ]}
        try require(rows==want.population.dynamicRanges,"facade exact");facades+=rows.count
        try require(got.skyline.map(\.serial)==want.population.distant,"skyline exact");skyline+=got.skyline.count
        let actualPalm=got.palms.batch,expectedPalm=want.population.instances["tree.palm"]
        try require(actualPalm.siteIDs==(expectedPalm?.ids ?? []),"Palm IDs")
        if let expectedPalm{
            var data=Data();for model in actualPalm.models{for word in model.elements{var n=word.bitPattern.littleEndian;withUnsafeBytes(of:&n){data.append(contentsOf:$0)}}}
            try require(CityArchiveDigest.hex(data)==expectedPalm.matrixSHA256,"Palm matrices")
        }
        palms+=actualPalm.count;frames+=1
        // Structural camera/terrain selection is not typed shared material.
        try reject(.typedMaterialUnavailable){try consumer.x43RequireRenderFrame(got)}
        try reject(.stale){try consumer.x43RequireRenderFrame(got)}
    }
    func reject(_ reason:CityHeliosRenderFailureX43,_ body:()throws->Void)throws {
        do{try body();throw Fail("X43 unexpectedly accepted \(reason)")}
        catch let e as CityHeliosRenderFailureX43{try require(e==reason,"X43 rejection \(e) expected \(reason)");negative+=1}
    }
    /// Exact preflight used by X35 Stage target owner and actual shared-pass
    /// transaction. Linux has no CAMetalDrawable/Metal driver. Apple host
    /// branch additionally opens real uncommitted command/encoder.
    func abortControls(_ receipt:CityHeliosRenderReceiptX43,consumer:CityHeliosProductBindingX42)throws{
        let current={consumer.x43CurrentRenderSource(receipt)}
        var acquired=0,closed=0,drew=0
        try reject(.drawableUnavailable){
            let _:Int=try CityHeliosTargetAttemptX43.acquire(current:current,next:{acquired+=1;return nil})
        }
        try require(acquired==1,"nil drawable attempts")
        do{
            _=try CityX34SharedPassTransaction.encode(current:current,preflight:{},transparentOrder:.glowThenOptics,open:{throw CityHeliosRenderFailureX43.encoderUnavailable as Error} as ()throws->Int,close:{_ in closed+=1},opaque:{_,_ in drew+=1;return 0},streetGlow:{_ in 0},playerOptics:{_ in 1})
            throw Fail("nil encoder accepted")
        }catch CityHeliosRenderFailureX43.encoderUnavailable{negative+=1}
        try require(closed==0 && drew==0,"failed encoder drew or closed")
        do{
            _=try CityX34SharedPassTransaction.encode(current:current,preflight:{},transparentOrder:.glowThenOptics,open:{1},close:{_ in closed+=1},opaque:{_,_ in drew+=1;throw CityHeliosRenderFailureX43.encoderUnavailable},streetGlow:{_ in 0},playerOptics:{_ in 1})
            throw Fail("failed shared pass accepted")
        }catch CityHeliosRenderFailureX43.encoderUnavailable{negative+=1}
        try require(closed==1 && drew==1,"failed shared encoder closure")
        #if canImport(Metal)
        guard let device=MTLCreateSystemDefaultDevice(),let queue=device.makeCommandQueue(),let command=queue.makeCommandBuffer()else{throw Fail("Apple Metal unavailable")}
        let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.bgra8Unorm_srgb,width:32,height:32,mipmapped:false);d.usage = [.renderTarget];d.storageMode = .private
        guard let target=device.makeTexture(descriptor:d)else{throw Fail("Apple Metal target unavailable")}
        let pass=MTLRenderPassDescriptor();pass.colorAttachments[0].texture=target;pass.colorAttachments[0].loadAction = .clear;pass.colorAttachments[0].storeAction = .store
        do{
            _=try CityX34SharedPassTransaction.encode(current:current,preflight:{},transparentOrder:.glowThenOptics,open:{
                guard let e=command.makeRenderCommandEncoder(descriptor:pass)else{throw Fail("actual Metal encoder unavailable")};return e
            },close:{$0.endEncoding()},opaque:{_,_ in throw CityHeliosRenderFailureX43.encoderUnavailable},streetGlow:{_ in 0},playerOptics:{_ in 1})
            throw Fail("actual Metal abort returned render receipt")
        }catch CityHeliosRenderFailureX43.encoderUnavailable{negative+=1}
        try require(command.status == .notEnqueued,"actual Metal abandoned command committed")
        print("X43_APPLE_METAL_ABORT_PASS actual encoder ended, command notEnqueued, no presentation")
        #endif
    }
    func stale(_ receipt:CityHeliosRenderReceiptX43,consumer:CityHeliosProductBindingX42)throws{
        try require(!consumer.x43CurrentRenderSource(receipt),"stale receipt retained")
        try reject(.stale){try consumer.x43RequireRenderFrame(receipt)}
        var opened=0
        try reject(.stale){let _:Int=try CityHeliosTargetAttemptX43.acquire(current:{consumer.x43CurrentRenderSource(receipt)},next:{opened+=1;return 1})}
        try require(opened==0,"stale acquired target")
    }
    func finish()throws{
        try require(frames==1202 && words==76928 && terrain==45553 && facades==13542 && skyline==79163 && palms==2353,"complete X43 visual source census")
        print("X43_RENDER_BRIDGE_PASS frames=\(frames) material=\(exact)/\(words) terrain=\(terrain) facade=\(facades) skyline=\(skyline) palm=\(palms) cameraMax=\(cameraMax) poseMax=\(poseMax) negatives=\(negative)")
    }
}
