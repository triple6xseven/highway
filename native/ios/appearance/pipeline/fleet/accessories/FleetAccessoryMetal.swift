#if canImport(Metal) && canImport(CryptoKit)
import Foundation
import Metal

/// Actual compact source buffers; use the existing fleet stock layout 1.
/// Returns immutable resource snapshots, no per-frame encoder or new app.
final class FleetAccessoryMetal {
    let catalog:FleetAccessoryCatalog
    private let device:MTLDevice,root:URL,owner:FleetAccessorySelection<MTLBuffer>
    init(directory:URL,stock:FleetStockCatalog,device:MTLDevice)throws {
        let data=try FleetStockFiles.read(url:directory.appendingPathComponent("accessories.json"),limit:512*1024)
        let catalog=try FleetAccessoryCatalog.checked(data,stock:stock,sha256:FleetStockFiles.sha256)
        self.catalog=catalog;self.device=device;root=directory.appendingPathComponent("meshes",isDirectory:true)
        owner=FleetAccessorySelection(catalog:catalog,sha256:FleetStockFiles.sha256)
    }
    func prepare(vehicleID:Int,kit:NativeBodyKitCode,stockBody:String)throws->FleetAccessoryPrepared<MTLBuffer> {
        try owner.select(vehicleID:vehicleID,kit:kit,stockBody:stockBody,read:{hash,length in
            try FleetStockFiles.read(url:self.root.appendingPathComponent(hash+".bin"),limit:length)
        },upload:{data,_ in
            try data.withUnsafeBytes{ (b:UnsafeRawBufferPointer) in
                guard let p=b.baseAddress,let buffer=self.device.makeBuffer(bytes:p,length:b.count,options:.storageModeShared)
                else{throw FleetStockError.upload}
                return buffer
            }
        })
    }
    func retire(){owner.retire()}
}
#endif
