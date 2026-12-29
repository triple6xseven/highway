#if canImport(Metal) && canImport(CryptoKit)
import Foundation
import Metal

// Same UInt16 index type and envelope as the existing pipeline. This layer
// owns buffers, not a render pipeline, game view, command queue or physics.
// Uploads happen off the frame path. Expose both byte offsets on each part.
final class FleetStockMetal {
    let catalog:FleetStockCatalog
    private let root:URL,device:MTLDevice,owner:FleetStockSelection<MTLBuffer>
    init(directory:URL,device:MTLDevice)throws{
        let data=try FleetStockFiles.read(url:directory.appendingPathComponent("fleet.json"),limit:196608)
        let catalog=try FleetStockCatalog.checked(data,sha256:FleetStockFiles.sha256)
        self.catalog=catalog;self.root=directory.appendingPathComponent("meshes",isDirectory:true);self.device=device
        self.owner=FleetStockSelection(catalog:catalog,sha256:FleetStockFiles.sha256)
    }
    func prepare(vehicleID:Int,closeWheels:Bool=false)throws->FleetStockPrepared<MTLBuffer>{
        try owner.select(vehicleID:vehicleID,closeWheels:closeWheels,read:{hash,length in
            try FleetStockFiles.read(url:self.root.appendingPathComponent(hash+".bin"),limit:length)
        },upload:{data,_ in
            try data.withUnsafeBytes{ (b:UnsafeRawBufferPointer) in
                guard let p=b.baseAddress, let buffer=self.device.makeBuffer(bytes:p,length:b.count,options:.storageModeShared) else{throw FleetStockError.upload}
                return buffer
            }
        })
    }
    func retire(){owner.retire()}

    // Attribute 0 is vehicle-local position. 1/2/3 are per-layout, not always
    // normal/colour: e.g. ZXC's "color" carries surface coordinates and gain.
    // These are fetch descriptors for a caller-supplied shader, not a claim
    // that the legacy profile can render PERIOD_COAT, plates or glazing.
    static func vertices(layout:Int)throws->MTLVertexDescriptor{
        let v=MTLVertexDescriptor()
        func attr(_ n:Int,_ fmt:MTLVertexFormat,_ off:Int){
            v.attributes[n].format=fmt;v.attributes[n].offset=off;v.attributes[n].bufferIndex=0
        }
        attr(0,.float3,0)
        switch layout{
        case 1:attr(1,.short3Normalized,12);attr(2,.half4,20);v.layouts[0].stride=28
        case 2:attr(1,.float3,12);v.layouts[0].stride=24
        case 3:attr(1,.short3Normalized,12);attr(2,.float3,20);attr(3,.uchar,18);v.layouts[0].stride=32
        default:throw FleetStockError.layout
        }
        return v
    }
}
#endif
