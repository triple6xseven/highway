import Foundation

enum CityVehicleDrawError:Error,Equatable {case invalidView,invalidResource,invalidPass,staleAfterScene,nestedPass,gpu}
enum CityVehicleDrawReference:String,Decodable,CaseIterable {case sectorOverhead,detailWitness
    #if HIGHWAY_CITY_CHASE_VIEW
    case qualifiedChase
    #endif
}

/// The exact existing stock dry native ZXC material asset, not a second
/// geometry generation or a caller-provided identity. Apple loader must
/// compare these receipts to its own pinned decoder before allocation.
struct CityVehicleDrawResource:Equatable {
    let sourceRevision,baseSHA256,sidecarSHA256:String
    let vehicleID,opaqueVertices,opaqueIndices,opticVertices,opticIndices:Int
    static let stock=Self(sourceRevision:CityVehiclePoseAsset.sourceRevision,
                          baseSHA256:"3f818304af4fea4e524cf86d69e5c8757aaf7b44bcffe33037891f7c2cc46dca",
                          sidecarSHA256:"26f39f7fe56b844365c1a4d0de5b8350d04a5f13063c8467d8dfa4d7e7eb2cfd",
                          vehicleID:31,opaqueVertices:23484,opaqueIndices:56796,opticVertices:903,opticIndices:4392)
    static let vertexStride=48,indexStride=4,uniformStride=176
    var bufferBytes:Int {(opaqueVertices+opticVertices)*Self.vertexStride+(opaqueIndices+opticIndices)*Self.indexStride}
}

/// Bounded fixed acceptance framing only. Sector matches the already
/// published CityCompositeAdmission fixed 240m view exactly. Detail is an
/// independently witnessed Three orthographic close-up, not a stock Chase
/// rig, adaptive camera, wall boom, aspect extension or gameplay view.
struct CityVehicleDrawView:Equatable {
    let reference:CityVehicleDrawReference
    let width,height:Int
    let eye:SIMD3<Float>
    let projection:[SIMD4<Float>]
    let chaseViewID:UUID?
    fileprivate static func make(_ frame:CityVehiclePoseFrame,reference:CityVehicleDrawReference,width:Int,height:Int)throws->Self {
        guard (128...1024).contains(width),height==width else{throw CityVehicleDrawError.invalidView}
        let p=frame.snapshot.pose.body
        let eye:SIMD3<Float>,projection:[SIMD4<Float>]
        switch reference {
        case .sectorOverhead:
            let x=Float(p.x+CityTileGrid.wrap(-p.x)),z=Float(p.z+CityTileGrid.wrap(120-p.z))
            guard x.isFinite,z.isFinite,abs(x)<=1_000_000,abs(z)<=1_000_000 else{throw CityVehicleDrawError.invalidView}
            eye=SIMD3(x,52,z)
            projection=[SIMD4(Float(1)/120,0,0,0),SIMD4(0,0,-0.01,0),SIMD4(0,-Float(1)/120,0,0),SIMD4(-x/120,z/120,0.5,1)]
        #if HIGHWAY_CITY_CHASE_VIEW
        case .qualifiedChase:throw CityVehicleDrawError.invalidView
        #endif
        case .detailWitness:
            let e=SIMD3(p.x+6,p.altitude+3.5,p.z+7),target=SIMD3(p.x,p.altitude+0.65,p.z)
            guard abs(e.x)<=1_000_000,abs(e.z)<=1_000_000 else{throw CityVehicleDrawError.invalidView}
            func dot(_ a:SIMD3<Double>,_ b:SIMD3<Double>)->Double{a.x*b.x+a.y*b.y+a.z*b.z}
            func cross(_ a:SIMD3<Double>,_ b:SIMD3<Double>)->SIMD3<Double>{SIMD3(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x)}
            func unit(_ v:SIMD3<Double>)->SIMD3<Double>{v/sqrt(dot(v,v))}
            let back=unit(e-target),right=unit(cross(SIMD3(0,1,0),back)),up=cross(back,right)
            // Three.OrthographicCamera(-4,4,4,-4,.23,40), lookAt target;
            // GL z[-1,1] -> Metal z[0,1]. Float32 only at uniform boundary.
            let near=0.23,far=40.0,scale=1/(near-far)
            func f(_ a:Double,_ b:Double,_ c:Double,_ d:Double)->SIMD4<Float>{SIMD4(Float(a),Float(b),Float(c),Float(d))}
            eye=SIMD3(Float(e.x),Float(e.y),Float(e.z))
            projection=[f(right.x/4,up.x/4,back.x*scale,0),f(right.y/4,up.y/4,back.y*scale,0),f(right.z/4,up.z/4,back.z*scale,0),
                        f(-dot(right,e)/4,-dot(up,e)/4,(-dot(back,e)+near)*scale,1)]
        }
        guard [eye.x,eye.y,eye.z].allSatisfy(\.isFinite),projection.allSatisfy({[$0.x,$0.y,$0.z,$0.w].allSatisfy(\.isFinite)}) else{throw CityVehicleDrawError.invalidView}
        return .init(reference:reference,width:width,height:height,eye:eye,projection:projection,chaseViewID:nil)
    }
    #if HIGHWAY_CITY_CHASE_VIEW
    fileprivate static func makeChase(_ accepted:CitySharedChaseView)->Self {
        .init(reference:.qualifiedChase,width:accepted.width,height:accepted.height,eye:accepted.eye,projection:accepted.metalClip,chaseViewID:accepted.id)
    }
    #endif
}

enum CityVehicleDrawPart:String,CaseIterable {case body,frontLeft,frontRight,rearLeft,rearRight,optics}
struct CityVehicleDrawPlan {
    struct Entry {
        let part:CityVehicleDrawPart
        let indices:Range<Int>
        let model:CityVehicleModel
        var offsetBytes:Int {indices.lowerBound*CityVehicleDrawResource.indexStride}
    }
    let resource:CityVehicleDrawResource
    let view:CityVehicleDrawView
    let snapshot:CitySessionSnapshot
    let eyeBrake:SIMD4<Float>
    let opaque:[Entry],optical:Entry
    var uniformBytes:Int {(opaque.count+1)*CityVehicleDrawResource.uniformStride}
    fileprivate init(frame:CityVehiclePoseFrame,view:CityVehicleDrawView)throws {
        resource = .stock;self.view=view;snapshot=frame.snapshot
        guard (0...1).contains(frame.braking) else{throw CityVehicleDrawError.invalidResource}
        eyeBrake=SIMD4(view.eye.x,view.eye.y,view.eye.z,Float(frame.braking))
        opaque=[.init(part:.body,indices:CityVehiclePoseAsset.bodyIndices,model:frame.sprung),
                .init(part:.frontLeft,indices:CityVehiclePoseAsset.frontLeft,model:frame.frontLeft),
                .init(part:.frontRight,indices:CityVehiclePoseAsset.frontRight,model:frame.frontRight),
                .init(part:.rearLeft,indices:CityVehiclePoseAsset.rearLeft,model:frame.rearLeft),
                .init(part:.rearRight,indices:CityVehiclePoseAsset.rearRight,model:frame.rearRight)]
        optical = .init(part:.optics,indices:CityVehiclePoseAsset.opticalIndices,model:frame.optics)
        guard opaque.map(\.part)==Array(CityVehicleDrawPart.allCases.dropLast()),opaque.first?.indices.lowerBound==0,
              zip(opaque,opaque.dropFirst()).allSatisfy({pair in pair.0.indices.upperBound==pair.1.indices.lowerBound}),
              opaque.last?.indices.upperBound==resource.opaqueIndices,optical.indices==0..<resource.opticIndices,
              opaque.dropFirst().allSatisfy({$0.indices.count==ZxcNativeWheelRack.indicesPerWheel}),optical.model==opaque[0].model,
              opaque.allSatisfy({$0.model.columns.allSatisfy(\.isFinite)}) else{throw CityVehicleDrawError.invalidResource}
    }
}

/// Only an actual accepted current pose can produce a draw plan. No render
/// time, mesh decoding, stage or physics state changes occur here.
@MainActor enum CityVehicleDrawAdmission {
    static func withAccepted<T>(binding:CityVehiclePoseBinding,frame:CityVehiclePoseFrame,reference:CityVehicleDrawReference,
                                width:Int,height:Int,_ body:(CityVehicleDrawPlan)throws->T)throws->T? {
        try binding.withAccepted(frame){actual in
            let view=try CityVehicleDrawView.make(actual,reference:reference,width:width,height:height)
            return try body(CityVehicleDrawPlan(frame:actual,view:view))
        }
    }
    #if HIGHWAY_CITY_CHASE_VIEW
    static func withAcceptedChase<T>(binding:CityVehiclePoseBinding,shared:CitySharedChaseViewOwner,view:CitySharedChaseView,
                                     width:Int,height:Int,_ body:(CityVehicleDrawPlan)throws->T)throws->T? {
        try shared.withAccepted(view,vehicle:binding,width:width,height:height){accepted in
            try body(CityVehicleDrawPlan(frame:accepted.cameraFrame.pose,view:CityVehicleDrawView.makeChase(accepted)))
        }
    }
    #endif
}
