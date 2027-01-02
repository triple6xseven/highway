import Foundation

/// The exact original Highway source-reference GLES asphalt mip chain.
/// Source base is unchanged; native upload must not allow per-driver mip
/// rounding to alter the high-gain water/cloud shader. This deliberately
/// reproduces the authenticated original reference, not a claim about all
/// WebGL implementations or an arbitrary filter for other textures.
struct OriginalHighwayAsphaltMipChain {
    enum Fault:Error{case identity(Int),shape(Int),upload(Int),readback(Int)}
    struct Level{let width:Int,bytes:Data}
    static let sourcePins=[
        "23940103852036df4b3c0099387fe7ec05746a5d7fe527518bd8ff1b40dba0d3",
        "1078efc607a879d575e7d06fae4e1ca3c0705aeb3f5ee10980f97a45cffe8d1a",
        "c785a7d724cae8a8a30efb2bb62d733d5d97b278773a6424f54142d7e52e8136",
        "c96742bf37707df8107c19289a28dfbba3f2634cf9f591e2248be7719b0625ec",
        "44eb596e5edaa4280ce4869d45bc78d7981efb4e533a31667bfacc7dfd7f5a03",
        "f26a8844216b442283db28528d6e6429f9f5f071a7762a9909faadbf23b27804",
        "8c356d377ea49584ce969e46428f59f054ffa4d2b90b7b8d004e9333679e9a7e",
        "0d2a06d05175b5473df91c3f08cfa79f2fd9cc5721b09b7107cd4782cbf2ce30",
        "f8aa8fcd95196243051b38b5dd1796e1960afbf001cd46ae0bde4cfe18bff620",
        "e804cb28c5f33bc1adfac4587c645654f4e119c45d1849e54d78a1b225a36f8e"]
    static func make(base:Data,sha256:(Data)->String)throws->[Level] {
        guard base.count==512*512*4 else{throw Fault.shape(0)}
        guard sha256(base)==sourcePins[0]else{throw Fault.identity(0)}
        var width=512,previous=[UInt8](base),levels=[Level(width:width,bytes:base)]
        // Actual original source GLES readbacks independently identify the
        // order: horizontal unsigned rounded-up pair average, then vertical
        // rounded-up pair average; a single 4-way round is not equivalent.
        for level in 1..<sourcePins.count{
            let nextWidth=width/2;var next=[UInt8](repeating:0,count:nextWidth*nextWidth*4)
            for y in 0..<nextWidth{for x in 0..<nextWidth{let top=(2*y*width+2*x)*4,bottom=top+width*4,d=(y*nextWidth+x)*4
                for c in 0..<4{let a=(UInt16(previous[top+c])+UInt16(previous[top+4+c])+1)/2,b=(UInt16(previous[bottom+c])+UInt16(previous[bottom+4+c])+1)/2;next[d+c]=UInt8((a+b+1)/2)}
            }}
            let raw=Data(next);guard sha256(raw)==sourcePins[level]else{throw Fault.identity(level)};levels.append(.init(width:nextWidth,bytes:raw));width=nextWidth;previous=next
        };guard width==1 else{throw Fault.shape(levels.count)};return levels
    }
}
#if canImport(Metal) && canImport(CryptoKit)
import Metal
import CryptoKit
extension OriginalHighwayAsphaltMipChain {
    struct UploadedLevel{let level,width,row:Int;let expected:Data;let staging,readback:MTLBuffer}
    private static func digest(_ d:Data)->String{SHA256.hash(data:d).map{String(format:"%02x",$0)}.joined()}
    /// A caller-owned texture and existing upload encoder. No command queue,
    /// shader, frame clock or renderer ownership; explicitly upload all mips.
    static func encode(base:Data,device:MTLDevice,texture:MTLTexture,encoder:MTLBlitCommandEncoder)throws->[UploadedLevel] {
        let source=try make(base:base,sha256:digest);guard texture.width==512,texture.height==512,texture.pixelFormat == .rgba8Unorm,texture.mipmapLevelCount==source.count else{throw Fault.shape(0)}
        var readbacks=[UploadedLevel]();for (level,s) in source.enumerated(){let w=s.width,row=(w*4+255)&(~255);var staged=Data(count:row*w)
            for y in 0..<w{staged.replaceSubrange((y*row)..<(y*row+w*4),with:s.bytes[(y*w*4)..<((y+1)*w*4)])}
            guard let input=staged.withUnsafeBytes({q -> MTLBuffer? in guard let p=q.baseAddress else{return nil};return device.makeBuffer(bytes:p,length:q.count,options:.storageModeShared)}),let actual=device.makeBuffer(length:row*w,options:.storageModeShared)else{throw Fault.upload(level)}
            let size=MTLSize(width:w,height:w,depth:1),origin=MTLOrigin(x:0,y:0,z:0);encoder.copy(from:input,sourceOffset:0,sourceBytesPerRow:row,sourceBytesPerImage:row*w,sourceSize:size,to:texture,destinationSlice:0,destinationLevel:level,destinationOrigin:origin)
            encoder.copy(from:texture,sourceSlice:0,sourceLevel:level,sourceOrigin:origin,sourceSize:size,to:actual,destinationOffset:0,destinationBytesPerRow:row,destinationBytesPerImage:row*w);readbacks.append(.init(level:level,width:w,row:row,expected:s.bytes,staging:input,readback:actual))
        };return readbacks
    }
    /// Call only after the actual upload command completed. Independently
    /// prove GPU texture level content, not successful command submission.
    static func verify(_ readbacks:[UploadedLevel])throws {
        guard readbacks.count==sourcePins.count else{throw Fault.shape(readbacks.count)}
        for (i,s) in readbacks.enumerated(){guard s.level==i,s.width==max(1,512>>i)else{throw Fault.shape(i)};var actual=Data();for y in 0..<s.width{actual.append(Data(bytes:s.readback.contents().advanced(by:y*s.row),count:s.width*4))};guard actual==s.expected,digest(actual)==sourcePins[i]else{throw Fault.readback(i)}}
        print("FREE_RIDE_ACTUAL_ORIGINAL_SOURCE_ASPHALT_MIP_CHAIN_METAL_VERIFIED",readbacks.count,"all GPU readback bytes match authentic source")
    }
}
#endif
