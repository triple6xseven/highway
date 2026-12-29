#if canImport(Metal) && canImport(CoreGraphics) && canImport(CoreText)
import Foundation
import Metal

/// One optional non-instanced printMap binding for the existing car. This object never creates a
/// queue/encoder for drawing, submits a frame, or regards texture upload as proof of display.
@MainActor final class VinylMetalBinding {
    private let device:MTLDevice, vehicleID:Int
    private var session:UUID?, desired:VinylPreview?, published:VinylPreview?
    private(set) var currentTexture:MTLTexture?
    private var pending:Ticket?
    private(set) var uploadCount=0, uploadedBytes=0
    @MainActor final class Ticket {
        fileprivate let stage:VinylPreview, texture:MTLTexture?, staging:MTLBuffer?, buffer:MTLCommandBuffer
        fileprivate init(_ p:VinylPreview,_ t:MTLTexture?,_ s:MTLBuffer?,_ b:MTLCommandBuffer){stage=p;texture=t;staging=s;buffer=b}
    }
    init(vehicleID:Int, device:MTLDevice)throws {
        guard (0..<33).contains(vehicleID) else{throw VinylFault.invalid}
        self.device=device;self.vehicleID=vehicleID
    }
    /// The common car owner creates a new editor lease explicitly. Never infer ownership from a peer ID.
    func begin(_ p:VinylPreview)throws {
        guard p.vehicleID==vehicleID,session == nil,p.layers.count<=NativeVinyl.maxLayers else{throw VinylFault.scope}
        session=p.session;desired=p
    }
    func select(_ p:VinylPreview)throws {
        guard p.vehicleID==vehicleID,session==p.session,let old=desired,p.layers.count<=NativeVinyl.maxLayers,
              p.serial>old.serial || (p.serial==old.serial && p.layers==old.layers) else{throw VinylFault.scope}
        desired=p
    }
    /// Called only on selection changes, never from an unconditional draw loop.
    /// No more than one staging buffer and one unpublished texture are in flight. If busy the
    /// owner retries once its prior command retires; desired stays at newest, no backlog.
    func encodeSelected(into b:MTLCommandBuffer)throws -> Ticket? {
        guard pending == nil,let p=desired,b.status == .notEnqueued,
              ObjectIdentifier(b.commandQueue.device)==ObjectIdentifier(device) else {throw VinylFault.scope}
        if published?.session==p.session && published?.serial==p.serial{return nil}
        var texture:MTLTexture?,staging:MTLBuffer?
        if !p.layers.isEmpty {
            let rgba=try NativeVinylAtlas.pixels(p.layers)
            guard rgba.count==512*512*4,
                  let temp=rgba.withUnsafeBytes({buf in device.makeBuffer(bytes:buf.baseAddress!,length:buf.count,options:.storageModeShared)})
            else{throw VinylFault.io}
            let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba8Unorm_srgb,width:512,height:512,mipmapped:true)
            d.storageMode = .private; d.usage = .shaderRead
            guard let t=device.makeTexture(descriptor:d),let blit=b.makeBlitCommandEncoder() else{throw VinylFault.io}
            t.label="Vehicle vinyl atlas"
            blit.copy(from:temp,sourceOffset:0,sourceBytesPerRow:2048,sourceBytesPerImage:rgba.count,
                      sourceSize:MTLSize(width:512,height:512,depth:1),to:t,destinationSlice:0,destinationLevel:0,
                      destinationOrigin:MTLOrigin(x:0,y:0,z:0))
            blit.generateMipmaps(for:t);blit.endEncoding()
            texture=t;staging=temp;uploadCount+=1;uploadedBytes+=rgba.count
        }
        let ticket=Ticket(p,texture,staging,b);pending=ticket;return ticket
    }
    /// The command's own completion is observed independently of selection generation. No drawable
    /// receipt here: the common stage still decides if a frame actually displayed this texture.
    func complete(_ t:Ticket)throws -> Bool {
        guard pending === t,t.buffer.status == .completed || t.buffer.status == .error else{throw VinylFault.scope}
        pending=nil
        guard t.buffer.status == .completed,session==t.stage.session,desired?.serial==t.stage.serial else{return false}
        currentTexture=t.texture;published=t.stage;return true
    }
    /// For an unsubmitted buffer that the owner abandoned; no active draw binding changes.
    func abandon(_ t:Ticket)throws {
        guard pending === t,t.buffer.status == .notEnqueued else{throw VinylFault.scope}
        pending=nil
    }
    func end(){session=nil;desired=nil;published=nil;currentTexture=nil}
}
#endif
