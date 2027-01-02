#if canImport(Metal)
import Foundation
import CryptoKit
import Metal
@main enum HighwayWideRoadAppleChecks {
    enum Fault:Error{case refused(String)}
    struct Native:Decodable{struct Frame:Decodable{let id,roadPath:String;let width,height,tick,district:Int;let uniforms:[Float]};let schema:Int,sourceRevision,qualifiedParent:String;let frames:[Frame]}
    struct Original:Decodable{struct Frame:Decodable{let id,path,sha256:String;let bytes,coverage:Int};let schema:Int,sourceRevision,sourceInputSHA256:String;let frames:[Frame]}
    static func require(_ yes:@autoclosure ()throws->Bool,_ context:String)throws{if try !yes(){throw Fault.refused(context)}}
    static func sha(_ b:Data)->String{SHA256.hash(data:b).map{String(format:"%02x",$0)}.joined()}
    static func checked(_ p:URL,_ digest:String)throws->Data{let d=try Data(contentsOf:p);try require(sha(d)==digest,"source asset \(p.lastPathComponent)");return d}
    static func main()throws {
        let a=CommandLine.arguments;try require(a.count==7,"native inputs, source EGL receipt/readbacks, receipt SHA, original noise, actual metallib, output")
        let nativeURL=URL(fileURLWithPath:a[1]),sourceURL=URL(fileURLWithPath:a[2]),noiseURL=URL(fileURLWithPath:a[4]),libURL=URL(fileURLWithPath:a[5]),out=URL(fileURLWithPath:a[6]);try FileManager.default.createDirectory(at:out,withIntermediateDirectories:false)
        let d=JSONDecoder(),native=try d.decode(Native.self,from:Data(contentsOf:nativeURL.appendingPathComponent("NATIVE-GPU-ROAD-INPUTS.json"))),original=try d.decode(Original.self,from:checked(sourceURL.appendingPathComponent("SOURCE-GPU-RECEIPT.json"),a[3]))
        try require(native.schema==1 && native.sourceRevision==original.sourceRevision && native.qualifiedParent=="cf9a879c31fdaec40827a9629613a1f6c2b15277" && original.sourceInputSHA256=="679d9cf7369722b947ee077d88a9702410ee2d17ebaf9959e2d78971c368588b" && Set(native.frames.map(\.id))==Set(original.frames.map(\.id)) && native.frames.count==15,"pinned source/native host witness")
        guard let device=MTLCreateSystemDefaultDevice(),let queue=device.makeCommandQueue() else{throw Fault.refused("actual Apple Metal device required")}
        let lib=try device.makeLibrary(URL:libURL),p=MTLRenderPipelineDescriptor();p.vertexFunction=lib.makeFunction(name:"highwayWideRoadV");p.fragmentFunction=lib.makeFunction(name:"highwayWideRoadF");p.colorAttachments[0].pixelFormat = .rgba8Unorm;p.colorAttachments[0].isBlendingEnabled=false;p.depthAttachmentPixelFormat = .depth32Float
        try require(p.vertexFunction != nil && p.fragmentFunction != nil,"actual selected Metal source functions")
        let pipeline=try device.makeRenderPipelineState(descriptor:p),z=MTLDepthStencilDescriptor();z.depthCompareFunction = .lessEqual;z.isDepthWriteEnabled=true
        guard let depthState=device.makeDepthStencilState(descriptor:z) else{throw Fault.refused("depth state")}
        func buffer(_ b:Data)throws->MTLBuffer {guard let x=b.withUnsafeBytes({q -> MTLBuffer? in guard let pointer=q.baseAddress,q.count>0 else{return nil};return device.makeBuffer(bytes:pointer,length:q.count,options:.storageModeShared)}) else{throw Fault.refused("Metal actual bytes")};return x}
        let noise=try checked(noiseURL,"23940103852036df4b3c0099387fe7ec05746a5d7fe527518bd8ff1b40dba0d3"),ix=try Data(contentsOf:nativeURL.appendingPathComponent("indices.u16")),st=try Data(contentsOf:nativeURL.appendingPathComponent("stations.f32"));try require(noise.count==1048576 && ix.count==240*13*6*2 && st.count==3374*4,"actual original road resource bounds")
        let indices=try buffer(ix),stations=try buffer(st),stagedNoise=try buffer(noise),desc=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba8Unorm,width:512,height:512,mipmapped:true);desc.storageMode = .private;desc.usage = [.shaderRead]
        guard let rough=device.makeTexture(descriptor:desc),let upload=queue.makeCommandBuffer(),let blit=upload.makeBlitCommandEncoder() else{throw Fault.refused("original asphalt upload")}
        blit.copy(from:stagedNoise,sourceOffset:0,sourceBytesPerRow:2048,sourceBytesPerImage:1048576,sourceSize:.init(width:512,height:512,depth:1),to:rough,destinationSlice:0,destinationLevel:0,destinationOrigin:.init(x:0,y:0,z:0));blit.generateMipmaps(for:rough);blit.endEncoding();upload.commit();upload.waitUntilCompleted();try require(upload.status == .completed,"original asphalt upload completed")
        func render(_ f:Native.Frame,uniforms:[Float]?=nil)throws->Data {
            let raw=try Data(contentsOf:nativeURL.appendingPathComponent(f.roadPath)),u=uniforms ?? f.uniforms;try require(raw.count==67480 && u.count==76 && u.allSatisfy(\.isFinite),f.id+" exact native scoped road/uniform shape")
            let road=try buffer(raw),row=(f.width*4+255)&(~255),colorDesc=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba8Unorm,width:f.width,height:f.height,mipmapped:false),depthDesc=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.depth32Float,width:f.width,height:f.height,mipmapped:false);colorDesc.storageMode = .private;colorDesc.usage = [.renderTarget];depthDesc.storageMode = .private;depthDesc.usage = [.renderTarget]
            guard let color=device.makeTexture(descriptor:colorDesc),let depth=device.makeTexture(descriptor:depthDesc),let result=device.makeBuffer(length:row*f.height,options:.storageModeShared),let command=queue.makeCommandBuffer() else{throw Fault.refused("actual Metal render target")}
            let pass=MTLRenderPassDescriptor();pass.colorAttachments[0].texture=color;pass.colorAttachments[0].loadAction = .clear;pass.colorAttachments[0].clearColor = .init(red:0,green:0,blue:0,alpha:0);pass.colorAttachments[0].storeAction = .store;pass.depthAttachment.texture=depth;pass.depthAttachment.loadAction = .clear;pass.depthAttachment.clearDepth=1;pass.depthAttachment.storeAction = .dontCare
            guard let r=command.makeRenderCommandEncoder(descriptor:pass) else{throw Fault.refused("actual Metal render encoder")};r.setRenderPipelineState(pipeline);r.setDepthStencilState(depthState);r.setCullMode(.none);r.setVertexBuffer(road,offset:0,index:0);r.setVertexBuffer(stations,offset:0,index:2);u.withUnsafeBytes{b in r.setVertexBytes(b.baseAddress!,length:b.count,index:1);r.setFragmentBytes(b.baseAddress!,length:b.count,index:1)};r.setFragmentTexture(rough,index:0);r.drawIndexedPrimitives(type:.triangle,indexCount:ix.count/2,indexType:.uint16,indexBuffer:indices,indexBufferOffset:0);r.endEncoding()
            guard let copy=command.makeBlitCommandEncoder() else{throw Fault.refused("actual Metal readback")};copy.copy(from:color,sourceSlice:0,sourceLevel:0,sourceOrigin:.init(x:0,y:0,z:0),sourceSize:.init(width:f.width,height:f.height,depth:1),to:result,destinationOffset:0,destinationBytesPerRow:row,destinationBytesPerImage:row*f.height);copy.endEncoding();command.commit();command.waitUntilCompleted();try require(command.status == .completed,"\(f.id) render/readback \(String(describing:command.error))")
            var bytes=Data();bytes.reserveCapacity(f.width*f.height*4);for y in 0..<f.height{bytes.append(Data(bytes:result.contents().advanced(by:y*row),count:f.width*4))};return bytes
        }
        // Predeclared cross-GPU bound: only actual co-covered, 3x3 interior
        // pixels compare RGB. Coverage itself is independent and strict.
        // Driver texture/filter/derivative differences admitted only within
        // declared 8-bit linear absolute thresholds; no resampling.
        var receipt=[[String:Any]]();let lookup=Dictionary(uniqueKeysWithValues:original.frames.map{($0.id,$0)})
        for f in native.frames {let e=lookup[f.id]!,expected=try checked(sourceURL.appendingPathComponent(e.path),e.sha256),actual=try render(f),again=try render(f);try require(actual==again && actual.count==expected.count && actual.count==e.bytes,f.id+" deterministic actual Metal readback")
            let x=[UInt8](actual),y=[UInt8](expected),w=f.width,h=f.height;var sourceCoverage=0,actualCoverage=0,both=0,union=0,errors=[Int]()
            for i in 0..<w*h{let a=x[4*i+3]>0,b=y[4*i+3]>0;if a{actualCoverage+=1};if b{sourceCoverage+=1};if a&&b{both+=1};if a||b{union+=1}}
            func interior(_ row:Int,_ col:Int)->Bool{for dy in -1...1{for dx in -1...1{let i=4*((row+dy)*w+col+dx)+3;if x[i]==0||y[i]==0{return false}}};return true}
            for row in 1..<(h-1){for col in 1..<(w-1) where interior(row,col){let i=4*(row*w+col);errors.append((0..<3).map{abs(Int(x[i+$0])-Int(y[i+$0]))}.max()!)}}
            errors.sort();func percentile(_ p:Double)->Int{errors[min(errors.count-1,Int(Double(errors.count-1)*p))]}
            try require(sourceCoverage==e.coverage && actualCoverage>2000 && errors.count>2000 && union>0,f.id+" original and Metal coverage")
            let iou=Double(both)/Double(union),p50=percentile(0.5),p95=percentile(0.95),p99=percentile(0.99)
            print("FREE_RIDE_ACTUAL_APPLE_WIDE_ROAD",f.id,"coverage",actualCoverage,"source",sourceCoverage,"IoU",iou,"interior",errors.count,"linear max RGB P50/P95/P99",p50,p95,p99)
            try require(iou>=0.98 && p50<=3 && p95<=16 && p99<=45,f.id+" predeclared cross-GPU bound")
            let name=f.id+".rgba8";try actual.write(to:out.appendingPathComponent(name));receipt.append(["id":f.id,"sha256":sha(actual),"iou":iou,"coverage":actualCoverage,"sourceCoverage":sourceCoverage,"interior":errors.count,"p50":p50,"p95":p95,"p99":p99])
        }
        // Source plaza branch is exercised by a native GPU counterexample,
        // not an arbitrary draw changed by application-side colors.
        let start=native.frames.first{$0.id=="t0-district0"}!,normal=try render(start);var noPlaza=start.uniforms;noPlaza[16+4*4+2]=0;let other=try render(start,uniforms:noPlaza);try require(normal != other,"actual GPU plaza toggle counterexample")
        let info:[String:Any]=["scope":"actual Metal standalone road only, no Stage/CAMetalLayer/stock/scenery rendering or product activation","device":device.name,"sourceRevision":native.sourceRevision,"qualifiedParent":native.qualifiedParent,"frames":receipt];try JSONSerialization.data(withJSONObject:info,options:[.prettyPrinted,.sortedKeys]).write(to:out.appendingPathComponent("APPLE-ROAD-RECEIPT.json"));print("FREE_RIDE_ACTUAL_APPLE_GPU_WIDE_ROAD_PASS",receipt.count,"actualStage=false productActivation=false")
    }
}
#endif
