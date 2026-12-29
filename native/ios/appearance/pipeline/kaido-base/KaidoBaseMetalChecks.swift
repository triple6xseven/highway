import Foundation
import Metal
import CryptoKit

/// Qualification only: transfer each authenticated ABI stream through
/// Metal storageModePrivate and back via a real submitted blit. No drawing,
/// material, simulator or handset performance claim.
@main struct KaidoBaseMetalChecks {
    struct Flight {
        let label:String
        let expected:Data
        let staging,resident,receipt:MTLBuffer
    }
    static func main() throws {
        precondition(CommandLine.arguments.count==3)
        let base=URL(fileURLWithPath:CommandLine.arguments[1]),out=URL(fileURLWithPath:CommandLine.arguments[2],isDirectory:true)
        let verified=try KaidoBaseResource.load(base:base,manifest:out.appendingPathComponent("Kaido.base.manifest.json"),
            body:out.appendingPathComponent("Kaido.body.native.bin"),wheel:out.appendingPathComponent("Kaido.wheel.native.bin"),
            revision:KaidoBaseResource.sourceRevision,vehicleID:1,materialProfile:KaidoBaseResource.materialProfile)
        guard let device=MTLCreateSystemDefaultDevice(),let queue=device.makeCommandQueue(),let command=queue.makeCommandBuffer(),
              let blit=command.makeBlitCommandEncoder()else{fatalError("real Metal device/queue required")}
        func data<T>(_ values:[T])->Data {values.withUnsafeBytes{Data($0)}}
        let streams=[
            ("body.vertices",data(verified.body.vertices)),
            ("body.stock.indices",data(verified.body.indices)),
            ("body.wingless.indices",data(verified.winglessIndices)),
            ("shared.wheel.vertices",data(verified.wheel.vertices)),
            ("shared.wheel.standard.indices",data(verified.wheel.indices)),
            ("shared.wheel.mirrored.indices",data(verified.mirroredWheelIndices))]
        let flights=streams.map { label,expected -> Flight in
            guard let staging=expected.withUnsafeBytes({ ptr in device.makeBuffer(bytes:ptr.baseAddress!,length:expected.count,options:.storageModeShared) }),
                  let resident=device.makeBuffer(length:expected.count,options:.storageModePrivate),
                  let receipt=device.makeBuffer(length:expected.count,options:.storageModeShared),
                  resident.storageMode == .private else{fatalError("Metal private buffer allocation failed: "+label)}
            staging.label=label+".upload";resident.label=label+".resident";receipt.label=label+".readback"
            // Seed receipt independently so we cannot compare an unsubmitted
            // staging buffer or mistake its initial contents for GPU transfer.
            receipt.contents().initializeMemory(as:UInt8.self,repeating:0xa5,count:expected.count)
            blit.copy(from:staging,sourceOffset:0,to:resident,destinationOffset:0,size:expected.count)
            blit.copy(from:resident,sourceOffset:0,to:receipt,destinationOffset:0,size:expected.count)
            return .init(label:label,expected:expected,staging:staging,resident:resident,receipt:receipt)
        }
        blit.endEncoding()
        command.commit()
        command.waitUntilCompleted()
        guard command.status == .completed, command.error == nil else {fatalError("actual Metal command failed")}
        var bytes=0
        for f in flights {
            let actual=Data(bytes:f.receipt.contents(),count:f.expected.count)
            precondition(actual==f.expected,"wrong GPU readback: "+f.label)
            let hash=SHA256.hash(data:actual).map{String(format:"%02x",$0)}.joined()
            print("KAIDO_NATIVE_GPU_STREAM label=\(f.label) bytes=\(actual.count) sha256=\(hash)")
            bytes+=actual.count
        }
        precondition(bytes==613680 && flights.count==6)
        print("KAIDO_NATIVE_GPU_UPLOAD_PASS device=\(device.name) privateBuffers=\(flights.count) bytes=\(bytes) exact=true sharedWheelVertices=1 visualRender=false")
        withExtendedLifetime(flights){}
    }
}
