import Foundation
import Metal
import CryptoKit
import simd

// Acceptance-only code. This is not a renderer/stage owner or app target.
private struct Rejected:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
private func need(_ ok:Bool,_ why:String)throws {if !ok{throw Rejected(why)}}
private func unwrap<T>(_ value:T?,_ why:String)throws->T{guard let value else{throw Rejected(why)};return value}
private func v2(_ a:[Float])->SIMD2<Float>{.init(a[0],a[1])}
private func v3(_ a:[Float])->SIMD3<Float>{.init(a[0],a[1],a[2])}
private func v4(_ a:[Float])->SIMD4<Float>{.init(a[0],a[1],a[2],a[3])}
private func four(_ v:SIMD3<Float>,_ w:Float)->SIMD4<Float>{.init(v.x,v.y,v.z,w)}
private func delta(_ a:SIMD4<Float>,_ b:SIMD4<Float>)->Float{let d=a-b;return max(max(abs(d.x),abs(d.y)),max(abs(d.z),abs(d.w)))}
private func delta2(_ a:SIMD2<Float>,_ b:SIMD2<Float>)->Float{let d=a-b;return max(abs(d.x),abs(d.y))}
private func delta3(_ a:SIMD3<Float>,_ b:SIMD3<Float>)->Float{let d=a-b;return max(abs(d.x),max(abs(d.y),abs(d.z)))}
private func xy(_ v:SIMD4<Float>)->SIMD2<Float>{.init(v.x,v.y)}
private func zw(_ v:SIMD4<Float>)->SIMD2<Float>{.init(v.z,v.w)}
private func xyz(_ v:SIMD4<Float>)->SIMD3<Float>{.init(v.x,v.y,v.z)}
private func digest(_ d:Data)->String{SHA256.hash(data:d).map{String(format:"%02x",$0)}.joined()}
private func readExact(_ url:URL,_ size:Int,_ hash:String)throws->Data{
    let info=try url.resourceValues(forKeys:[.isRegularFileKey,.isSymbolicLinkKey,.fileSizeKey])
    try need(info.isRegularFile==true && info.isSymbolicLink != true && info.fileSize==size,"bounded original source file \(url.lastPathComponent)")
    let bytes=try Data(contentsOf:url);try need(bytes.count==size && digest(bytes)==hash,"actual source digest \(url.lastPathComponent)");return bytes
}
private struct Witness:Decodable{
    struct Env:Decodable{let clock,reach,horizonRange,abyss:Float;let storm,squall,zenith,haze,accent:[Float]}
    struct Row:Decodable{let serial,ordinal,kind:Int;let pixel:[Int];let position,normal,tile,wall,wallAA,inkAA,paint,camera,textureRGBA,textureUV,expected:[Float];let distance,rim:Float}
    let sourceShader:String;let uniforms:Env;let rows:[Row]
}
private struct Manifest:Decodable{struct Tower:Decodable{let serial,vertexOffset,indexOffset,vertexCount,indexCount:Int};let towers:[Tower]}
private struct Uniforms{
    var model=matrix_identity_float4x4,clipFromWorldGL=matrix_identity_float4x4
    var camera,zenithClock,hazeReach,accent:SIMD4<Float>
    var weather=SIMD4<Float>(repeating:0),probe=SIMD4<Float>(repeating:0)
    init(_ r:Witness.Row,_ u:Witness.Env){camera=four(v3(r.camera),0);zenithClock=four(v3(u.zenith),u.clock);hazeReach=four(v3(u.haze),u.reach);accent=four(v3(u.accent),0)}
}
private struct ResultLane{let color,address,sampled:SIMD4<Float>}
private struct Triangle{
    let serial,ordinal:Int,vertices:Data,points:[SIMD3<Float>],vertexOffset,indexOffset:Int,rows:[Witness.Row]
    var area:Float{simd_length(simd_cross(points[1]-points[0],points[2]-points[0]))}
}
private func sourceInput(_ r:Witness.Row,_ u:Witness.Env)->CityTowerStockMaterialInput{
    .init(kind:r.kind,position:v3(r.position),normal:v3(r.normal),paint:v3(r.paint),camera:v3(r.camera),tile:v2(r.tile),wall:v2(r.wall),wallAA:v2(r.wallAA),inkAA:v2(r.inkAA),distance:r.distance,rim:r.rim,zenith:v3(u.zenith),haze:v3(u.haze),accent:v3(u.accent),clock:u.clock,reach:u.reach,abyss:0,rain:0,mist:0,squall:0)
}
private func slot(_ binding:CityTowerMaterialAddress?)->Int{switch binding?.texture{case .rough:return 0;case .adverts:return 1;case .stores:return 2;case nil:return -1}}
private func checkTexture(_ pack:CityTowerMaterialTextureSet,_ binding:CityTowerMaterialAddress?,_ address:SIMD4<Float>,_ tex:SIMD4<Float>)throws {
    try need(address.z==Float(slot(binding)),"real texture slot/source kind")
    if let b=binding{
        try need(delta2(xy(address),b.uv)<=0.000002,"actual source texture address")
        let ideal=try pack.sampleLOD0(b.texture,uv:xy(address),purpose:.sourceWitness)
        // Independent ideal bilinear vs Apple RGBA8 hardware: one raw
        // channel level, not a generic color/image tolerance.
        try need(delta(ideal,tex)<=1/255+0.000002,"actual Metal canonical LOD0 texture sample")
    }else{try need(tex == .zero && xy(address) == .zero,"unexpected texture sample for source kind")}
}
private final class MetalWitness{
    let device:MTLDevice,queue:MTLCommandQueue,library:MTLLibrary,textures:[MTLTexture]
    let depthState:MTLDepthStencilState,vertexBuffer:MTLBuffer,indexBuffer:MTLBuffer
    let size=64
    init(_ metallib:URL,_ source:[Data],_ vertices:Data,_ indices:Data)throws{
        let gpu=try unwrap(MTLCreateSystemDefaultDevice(),"actual Metal device required")
        device=gpu;queue=try unwrap(gpu.makeCommandQueue(),"actual Metal queue")
        library=try gpu.makeLibrary(URL:metallib)
        let ds=MTLDepthStencilDescriptor();ds.depthCompareFunction = .less;ds.isDepthWriteEnabled=true
        depthState=try unwrap(gpu.makeDepthStencilState(descriptor:ds),"actual opaque depth state")
        func buffer(_ data:Data)throws->MTLBuffer{try unwrap(data.withUnsafeBytes{gpu.makeBuffer(bytes:$0.baseAddress!,length:data.count,options:.storageModeShared)},"actual resource buffer")}
        vertexBuffer=try buffer(vertices);indexBuffer=try buffer(indices)
        var result=[MTLTexture]()
        for (i,d) in source.enumerated(){
            let width=i==2 ? 1024:512,height=i==0 ? 512:1024
            let desc=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba8Unorm,width:width,height:height,mipmapped:false)
            desc.usage = .shaderRead;desc.storageMode = .shared
            let t=try unwrap(gpu.makeTexture(descriptor:desc),"actual canonical texture")
            d.withUnsafeBytes{t.replace(region:MTLRegionMake2D(0,0,width,height),mipmapLevel:0,withBytes:$0.baseAddress!,bytesPerRow:width*4)}
            result.append(t)
        }
        textures=result
    }
    func buffer(_ data:Data)throws->MTLBuffer{try unwrap(data.withUnsafeBytes{device.makeBuffer(bytes:$0.baseAddress!,length:data.count,options:.storageModeShared)},"actual input buffer")}
    func compute(_ function:String,_ data:Data,count:Int,hardwareTextures:Bool)throws->[ResultLane]{
        let f=try unwrap(library.makeFunction(name:function),"actual source compute entry \(function)"),pipeline=try device.makeComputePipelineState(function:f)
        let input=try buffer(data),out=try unwrap(device.makeBuffer(length:count*MemoryLayout<ResultLane>.stride,options:.storageModeShared),"actual compute readback")
        let cb=try unwrap(queue.makeCommandBuffer(),"actual compute command"),enc=try unwrap(cb.makeComputeCommandEncoder(),"actual compute encoder")
        enc.setComputePipelineState(pipeline);enc.setBuffer(input,offset:0,index:0);enc.setBuffer(out,offset:0,index:1)
        var n=UInt32(count);enc.setBytes(&n,length:4,index:2)
        if hardwareTextures{for (i,t) in textures.enumerated(){enc.setTexture(t,index:i)}}
        enc.dispatchThreads(MTLSize(width:count,height:1,depth:1),threadsPerThreadgroup:MTLSize(width:pipeline.threadExecutionWidth,height:1,depth:1))
        enc.endEncoding();cb.commit();cb.waitUntilCompleted();try need(cb.status == .completed,"actual compute GPU failed \(String(describing:cb.error))")
        return Array(UnsafeBufferPointer(start:out.contents().bindMemory(to:ResultLane.self,capacity:count),count:count))
    }
    struct Draw {let triangle:Triangle;var uniforms:Uniforms;let indexed:Bool}
    struct Pixels{
        let colors:[Data],depth:Data,colorBytes:Int
        func linear(_ attachment:Int,_ x:Int,_ glY:Int)->SIMD4<Float>{colors[attachment].withUnsafeBytes{$0.loadUnaligned(fromByteOffset:((63-glY)*64+x)*16,as:SIMD4<Float>.self)}}
        func rgba8(_ x:Int,_ glY:Int)->[UInt8]{let a=((63-glY)*64+x)*4;return Array(colors[0][a..<(a+4)])}
        func z(_ x:Int,_ glY:Int)->Float{depth.withUnsafeBytes{$0.loadUnaligned(fromByteOffset:((63-glY)*64+x)*4,as:Float.self)}}
    }
    func render(_ draws:[Draw],pair:Bool,srgb:Bool=false)throws->Pixels{
        try need(!draws.isEmpty && draws.allSatisfy{$0.indexed==draws[0].indexed} && !(pair && srgb),"narrow diagnostic render mode")
        let pixelFormat:MTLPixelFormat=srgb ? .rgba8Unorm_srgb:.rgba32Float
        let p=MTLRenderPipelineDescriptor();p.vertexFunction=try unwrap(library.makeFunction(name:draws[0].indexed ? "towerFacadeVertex":"towerFacadeProbeVertex"),"actual vertex shader")
        p.fragmentFunction=try unwrap(library.makeFunction(name:pair ? "towerFacadeProbeFragment":"towerFacadeFragment"),"actual stock fragment shader")
        let colorCount=pair ? 2:1,bytesPerPixel=srgb ? 4:16,row=size*bytesPerPixel
        for i in 0..<colorCount{p.colorAttachments[i].pixelFormat=pixelFormat;p.colorAttachments[i].isBlendingEnabled=false}
        p.depthAttachmentPixelFormat = .depth32Float;p.rasterSampleCount=1
        let pipeline=try device.makeRenderPipelineState(descriptor:p)
        func texture(_ format:MTLPixelFormat)throws->MTLTexture{let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:format,width:size,height:size,mipmapped:false);d.storageMode = .private;d.usage = .renderTarget;return try unwrap(device.makeTexture(descriptor:d),"actual render attachment")}
        var colors=[MTLTexture]();let pass=MTLRenderPassDescriptor()
        for i in 0..<colorCount{let t=try texture(pixelFormat);colors.append(t);pass.colorAttachments[i].texture=t;pass.colorAttachments[i].loadAction = .clear;pass.colorAttachments[i].storeAction = .store;pass.colorAttachments[i].clearColor=MTLClearColor(red:0,green:0,blue:0,alpha:0)}
        let z=try texture(.depth32Float);pass.depthAttachment.texture=z;pass.depthAttachment.loadAction = .clear;pass.depthAttachment.storeAction = .store;pass.depthAttachment.clearDepth=1
        let cb=try unwrap(queue.makeCommandBuffer(),"actual raster command"),enc=try unwrap(cb.makeRenderCommandEncoder(descriptor:pass),"actual raster encoder")
        enc.setRenderPipelineState(pipeline);enc.setDepthStencilState(depthState);enc.setCullMode(.none);enc.setFrontFacing(.counterClockwise)
        enc.setViewport(MTLViewport(originX:0,originY:0,width:Double(size),height:Double(size),znear:0,zfar:1))
        for (i,t) in textures.enumerated(){enc.setFragmentTexture(t,index:i)}
        var owned=[MTLBuffer]() // keep deindexed diagnostic source bytes alive
        for d in draws{
            var u=d.uniforms;enc.setVertexBytes(&u,length:MemoryLayout<Uniforms>.stride,index:1);enc.setFragmentBytes(&u,length:MemoryLayout<Uniforms>.stride,index:1)
            if d.indexed{
                enc.setVertexBuffer(vertexBuffer,offset:d.triangle.vertexOffset,index:0)
                enc.drawIndexedPrimitives(type:.triangle,indexCount:3,indexType:.uint16,indexBuffer:indexBuffer,indexBufferOffset:d.triangle.indexOffset)
            }else{
                let vb=try buffer(d.triangle.vertices);owned.append(vb);enc.setVertexBuffer(vb,offset:0,index:0);enc.drawPrimitives(type:.triangle,vertexStart:0,vertexCount:3)
            }
        }
        enc.endEncoding();let blit=try unwrap(cb.makeBlitCommandEncoder(),"actual raster readback blit")
        var rb=[MTLBuffer]();let origin=MTLOrigin(x:0,y:0,z:0),extent=MTLSize(width:size,height:size,depth:1)
        for color in colors{let b=try unwrap(device.makeBuffer(length:row*size,options:.storageModeShared),"actual color readback");rb.append(b);blit.copy(from:color,sourceSlice:0,sourceLevel:0,sourceOrigin:origin,sourceSize:extent,to:b,destinationOffset:0,destinationBytesPerRow:row,destinationBytesPerImage:row*size)}
        let zrow=size*4,zrb=try unwrap(device.makeBuffer(length:zrow*size,options:.storageModeShared),"actual depth readback")
        blit.copy(from:z,sourceSlice:0,sourceLevel:0,sourceOrigin:origin,sourceSize:extent,to:zrb,destinationOffset:0,destinationBytesPerRow:zrow,destinationBytesPerImage:zrow*size)
        blit.endEncoding();cb.commit();cb.waitUntilCompleted();try need(cb.status == .completed,"actual raster GPU failed \(String(describing:cb.error))");_ = owned
        return .init(colors:rb.map{Data(bytes:$0.contents(),count:row*size)},depth:Data(bytes:zrb.contents(),count:zrow*size),colorBytes:bytesPerPixel)
    }
}

private func triangleSource(_ rows:[Witness.Row],manifest:Manifest,vertices:Data,indices:Data)throws->Triangle{
    let r=rows[0],t=try unwrap(manifest.towers.first{$0.serial==r.serial},"actual source tower identity")
    try need(rows.count==3 && r.ordinal>=0 && r.ordinal%3==0 && r.ordinal+2<t.indexCount,"actual source triangle")
    var data=Data(),points=[SIMD3<Float>]()
    for i in 0..<3{
        let at=t.indexOffset+(r.ordinal+i)*2
        let index=Int(UInt16(littleEndian:indices.withUnsafeBytes{$0.loadUnaligned(fromByteOffset:at,as:UInt16.self)}))
        try need(index<t.vertexCount,"actual indexed local range")
        let offset=t.vertexOffset+index*24
        data.append(vertices[offset..<offset+24])
        let x=(0..<3).map{j in Float(bitPattern:UInt32(littleEndian:vertices.withUnsafeBytes{$0.loadUnaligned(fromByteOffset:offset+j*4,as:UInt32.self)}))}
        points.append(v3(x));try need(Int(vertices[offset+15])==r.kind,"actual flat kind byte")
    }
    return .init(serial:r.serial,ordinal:r.ordinal,vertices:data,points:points,vertexOffset:t.vertexOffset,indexOffset:t.indexOffset+r.ordinal*2,rows:rows)
}
private func projection(_ p:[SIMD3<Float>],z:Float)throws->simd_float4x4{
    // Real orthographic GL affine projection from the actual triangle's
    // two source basis vectors; no synthetic geometry or camera guess.
    func wide(_ v:SIMD3<Float>)->SIMD3<Double>{.init(Double(v.x),Double(v.y),Double(v.z))}
    let a=wide(p[0]),e1=wide(p[1])-a,e2=wide(p[2])-a
    let aa=simd_dot(e1,e1),bb=simd_dot(e1,e2),cc=simd_dot(e2,e2),den=aa*cc-bb*bb
    try need(den>1e-8,"stable actual indexed fixture for projection")
    let x=1.75*(cc*e1-bb*e2)/den,y=1.75*(aa*e2-bb*e1)/den
    return simd_float4x4(columns:(SIMD4(Float(x.x),Float(y.x),0,0),SIMD4(Float(x.y),Float(y.y),0,0),SIMD4(Float(x.z),Float(y.z),0,0),SIMD4(Float(-0.875-simd_dot(x,a)),Float(-0.875-simd_dot(y,a)),z,1)))
}
private func linearToByte(_ value:Float)->Int{
    let c=Double(max(0,min(1,value)));let encoded=c<=0.0031308 ? 12.92*c:1.055*pow(c,1/2.4)-0.055
    return Int((encoded*255).rounded())
}
private func measuredSourceInput(_ p:SIMD4<Float>,_ n:SIMD4<Float>,_ pr:SIMD4<Float>,_ tw:SIMD4<Float>,_ aa:SIMD4<Float>,_ camera:[Float],_ u:Witness.Env)->CityTowerStockMaterialInput{
    .init(kind:Int(p.w),position:xyz(p),normal:xyz(n),paint:xyz(pr),camera:v3(camera),tile:xy(tw),wall:zw(tw),wallAA:xy(aa),inkAA:zw(aa),distance:n.w,rim:pr.w,zenith:v3(u.zenith),haze:v3(u.haze),accent:v3(u.accent),clock:u.clock,reach:u.reach,abyss:0,rain:0,mist:0,squall:0)
}
private func rasterCheck(_ gpu:MetalWitness,_ t:Triangle,_ u:Witness.Env,_ pack:CityTowerMaterialTextureSet)throws->(Float,Float,SIMD4<Float>){
    var outputs=[MetalWitness.Pixels]();var uniforms=Uniforms(t.rows[0],u)
    for pair in 0..<4{uniforms.probe.y=Float(pair);outputs.append(try gpu.render([.init(triangle:t,uniforms:uniforms,indexed:false)],pair:true))}
    var maxFormula:Float=0,maxCrossRaster:Float=0,first=SIMD4<Float>.zero
    let dx=(t.points[1]-t.points[0])/56,dy=(t.points[2]-t.points[0])/56
    for (i,r) in t.rows.enumerated(){
        let x=r.pixel[0],y=r.pixel[1]
        let color=outputs[0].linear(0,x,y),p=outputs[0].linear(1,x,y),n=outputs[1].linear(0,x,y),pr=outputs[1].linear(1,x,y),tw=outputs[2].linear(0,x,y),aa=outputs[2].linear(1,x,y),tex=outputs[3].linear(0,x,y),address=outputs[3].linear(1,x,y)
        if i==0{first=color}
        try need(p.w==Float(r.kind)&&color.w==1,"actual raster flat kind/opaque alpha")
        try need(delta3(xyz(p),v3(r.position))<=0.00015 && delta2(xy(tw),v2(r.tile))<=0.00002 && delta3(xyz(pr),v3(r.paint))<=0.000002,"actual source interpolation, explicit UV and raw paint")
        try need(simd_dot(xyz(n),v3(r.normal))>0.99 && abs(simd_length(xyz(n))-1)<0.001,"actual lower-left source derivative normal")
        let distance=simd_length(v3(r.camera)-xyz(p)),rim=1-abs(simd_dot(xyz(n),v3(r.camera)-xyz(p)))/max(0.001,distance)
        try need(abs(distance-n.w)<=0.0001 && abs(rim-pr.w)<=0.000002,"actual distance and source rim")
        let axis=abs(n.z)>0.5 ? 0:2
        try need(abs(tw.z-xyz(p)[axis])<=0.00002 && abs(tw.w-p.y)<=0.00002,"actual original street-local/y wall coordinates")
        let expectedAA=SIMD2(abs(dx[axis])+abs(dy[axis]),abs(dx.y)+abs(dy.y))
        func rounding(_ axis:Int)->Float{max(0.000002,8*(t.points.map{max(1,abs($0[axis])).ulp}.max() ?? 0))}
        try need(abs(aa.x-expectedAA.x)<=rounding(axis)&&abs(aa.y-expectedAA.y)<=rounding(1),"actual analytic fwidth bound")
        if r.kind==1 && abs(n.y)<0.5{
            let raw=simd_dot(xyz(pr),SIMD3(3.1,7.3,9.7)),style=raw-floor(raw),style5=style*5-floor(style*5)
            let bay=SIMD2(1.7+style*2.15,3.1+style5*1.5),expectedInk=SIMD2<Float>(repeating:0.001)+0.51*xy(aa)/bay
            let uv=zw(tw)/bay+SIMD2<Float>(repeating:style*14)
            let bound=max(0.000002,8*max(abs(uv.x).ulp,abs(uv.y).ulp))
            try need(delta2(zw(aa),expectedInk)<=bound,"actual pre-split source window fwidth")
        }else{try need(zw(aa) == .zero,"unexpected source inkAA")}
        let v=measuredSourceInput(p,n,pr,tw,aa,r.camera,u),b=try CityTowerStockMaterial.address(v,purpose:.sourceWitness)
        try checkTexture(pack,b,address,tex)
        let reference=try CityTowerStockMaterial.evaluate(v,sourceSample:b==nil ? nil:tex,purpose:.sourceWitness),formula=delta(color,reference)
        try need(formula<=0.000002,"actual raster material formula from independently checked measured lanes")
        maxFormula=max(maxFormula,formula);maxCrossRaster=max(maxCrossRaster,delta(color,v4(r.expected)))
        for image in outputs{try need(abs(image.z(x,y)-0.5)<=0.000002&&image.z(1,1)==1,"actual GL z→Metal depth and clear boundary")}
        // Explicit source-linear output -> one hardware sRGB attachment
        // encoding. No texture sRGB interpretation or double output EOTF.
        if i==0{
            let encoded=try gpu.render([.init(triangle:t,uniforms:Uniforms(r,u),indexed:false)],pair:false,srgb:true).rgba8(x,y)
            for k in 0..<3{try need(abs(Int(encoded[k])-linearToByte(color[k]))<=1,"actual source-linear to sRGB attachment byte")}
            try need(encoded[3]==255,"actual opaque sRGB alpha")
        }
    }
    return (maxFormula,maxCrossRaster,first)
}

@main struct TowerFacadeMetalChecks{
    static func main()throws{
        let args=CommandLine.arguments
        try need(args.count==4,"reference bundle, original tower-pack directory, actual metallib")
        try need(MemoryLayout<Uniforms>.stride==224&&MemoryLayout<ResultLane>.stride==48,"actual Swift/MSL buffer layout")
        let folder=URL(fileURLWithPath:args[1],isDirectory:true),packDir=URL(fileURLWithPath:args[2],isDirectory:true)
        let receipt=try readExact(folder.appendingPathComponent("material-receipt.json"),3509,"5ff08e776d79f3b65021bf301b0da20a086e2d1368a8db35dc86fe9a1882cbea")
        let rough=try readExact(folder.appendingPathComponent("rough.rgba"),1048576,CityTowerMaterialTextureSet.textureDigests[.rough]!),ads=try readExact(folder.appendingPathComponent("adverts.rgba"),2097152,CityTowerMaterialTextureSet.textureDigests[.adverts]!),stores=try readExact(folder.appendingPathComponent("stores.rgba"),4194304,CityTowerMaterialTextureSet.textureDigests[.stores]!)
        let material=try CityTowerMaterialTextureSet.decodeForSourceWitness(receipt:receipt,rough:rough,adverts:ads,stores:stores)
        let json=try readExact(folder.appendingPathComponent("gles-probes.json"),2009408,"d1076c3fe032adbd32a11cbf0db1bb94ae57a8c45a61f5eea0c67f3cd28054f3")
        let w=try JSONDecoder().decode(Witness.self,from:json),u=w.uniforms
        let blob=try readExact(folder.appendingPathComponent("probes.bin"),16+3234*192,"c554fe2a7b93adbcb7b6edd19f41819aa894a72eb6eab68eac6cbeeb473d0ebe")
        let verts=try readExact(packDir.appendingPathComponent("TowerVertices.bin"),19008,"f484d61cb2c6d262197d72a3c96739729c5951543a7ff05a2ec308c29860b00b"),indices=try readExact(packDir.appendingPathComponent("TowerIndices.bin"),6468,"3a8cda237c5640d7bad82145fa0b4ae2024ab42b29ab7ed8f95ef65f50aecd54")
        let m=try JSONDecoder().decode(Manifest.self,from:readExact(packDir.appendingPathComponent("TowerManifest.json"),19944,"9e3b1293338d74196cb073b233b5991b65f2373a8268f1c9ccb62b96832b442c"))
        try need(w.rows.count==3234&&w.sourceShader==material.receipt.fragmentShaderSHA256,"actual complete original probe source")
        let gpu=try MetalWitness(URL(fileURLWithPath:args[3]),[rough,ads,stores],verts,indices)
        let computeData=Data(blob.dropFirst(16)),measured=try gpu.compute("towerFacadeSourceProbe",computeData,count:w.rows.count,hardwareTextures:false),sampled=try gpu.compute("towerFacadeTextureProbe",computeData,count:w.rows.count,hardwareTextures:true)
        var scalarMax:Float=0,hardwareMax:Float=0
        for i in w.rows.indices{
            let r=w.rows[i],v=sourceInput(r,u),binding=try CityTowerStockMaterial.address(v,purpose:.sourceWitness),s=measured[i],t=sampled[i]
            let d=delta(s.color,v4(r.expected));try need(d<=0.000002&&s.color.w==1&&delta2(xy(s.address),v2(r.textureUV))<=0.000002&&s.address.z==Float(slot(binding))&&s.sampled==v4(r.textureRGBA),"actual Metal source-probe arithmetic row \(i)");scalarMax=max(scalarMax,d)
            try checkTexture(material,binding,t.address,t.sampled)
            let expected=try CityTowerStockMaterial.evaluate(v,sourceSample:binding==nil ? nil:t.sampled,purpose:.sourceWitness),hd=delta(t.color,expected);try need(hd<=0.000002&&t.color.w==1,"actual Metal texture/material row \(i)");hardwareMax=max(hardwareMax,hd)
        }
        // Representative authored raster per material/tower and all actual
        // sign/store triangles, plus each real door/upper/roof subcategory.
        let groups=Dictionary(grouping:w.rows){"\($0.serial):\($0.ordinal)"}
        let triangles=try groups.values.map{try triangleSource($0,manifest:m,vertices:verts,indices:indices)}.sorted{($0.serial,$0.ordinal)<($1.serial,$1.ordinal)}
        try need(triangles.count==1078,"all actual tower triangles")
        var chosen=[String:Triangle]()
        func add(_ t:Triangle){chosen["\(t.serial):\(t.ordinal)"]=t}
        for kind in [0,1,2,4,15,19,22]{for serial in [428,477]{
            let candidates=triangles.filter{$0.serial==serial&&$0.rows[0].kind==kind}
            if kind>=15{candidates.forEach(add)}else if let t=candidates.max(by:{$0.area<$1.area}){add(t)}
        }}
        for category in 0..<3{let matches=triangles.filter{t in t.rows.contains{r in r.kind==1&&(category==0 ? abs(r.normal[1])>=0.5:category==1 ? abs(r.normal[1])<0.5&&r.position[1]>=0.16&&r.position[1]<4.32:abs(r.normal[1])<0.5&&(r.position[1]<0.16||r.position[1]>=4.32))}};add(try unwrap(matches.max(by:{$0.area<$1.area}),"real source window category"))}
        let selected=chosen.values.sorted{($0.serial,$0.ordinal)<($1.serial,$1.ordinal)}
        try need(Set(selected.map{$0.rows[0].kind})==Set([0,1,2,4,15,19,22]),"each real facade kind rastered")
        var rasterFormula:Float=0,crossRaster:Float=0,rendered=[(Triangle,SIMD4<Float>)]()
        for t in selected{let (f,c,col)=try rasterCheck(gpu,t,u,material);rasterFormula=max(rasterFormula,f);crossRaster=max(crossRaster,c);rendered.append((t,col))}
        // Genuine two real triangles, different finishes, both draw orders:
        // source GL depth -0.5 wins against +0.5 under opaque less/write.
        let near=rendered[0],far=try unwrap(rendered.max(by:{delta($0.1,near.1)<delta($1.1,near.1)}),"real distinct depth challenger")
        try need(delta(near.1,far.1)>0.01,"distinct actual source finishes for depth test")
        var nu=Uniforms(near.0.rows[0],u),fu=Uniforms(far.0.rows[0],u);nu.probe.x = -0.5;fu.probe.x = 0.5
        let nd=MetalWitness.Draw(triangle:near.0,uniforms:nu,indexed:false),fd=MetalWitness.Draw(triangle:far.0,uniforms:fu,indexed:false)
        let px=near.0.rows[0].pixel
        for draws in [[nd,fd],[fd,nd]]{let image=try gpu.render(draws,pair:false);try need(delta(image.linear(0,px[0],px[1]),near.1)<=0.000002&&abs(image.z(px[0],px[1])-0.25)<=0.000002,"actual near wins in both draw orders")}
        // Actual normal vertex entry, original local index buffer and real
        // orthographic GL projection independently computed from real face.
        let broad=try unwrap(triangles.filter{$0.rows[0].kind==2}.max(by:{$0.area<$1.area}),"real broad emissive indexed face")
        var bu=Uniforms(broad.rows[0],u);bu.clipFromWorldGL=try projection(broad.points,z:0)
        let pixel=broad.rows[0].pixel,indexed=try gpu.render([.init(triangle:broad,uniforms:bu,indexed:true)],pair:true)
        try need(delta(indexed.linear(0,pixel[0],pixel[1]),v4(broad.rows[0].expected))<=0.000002 && delta3(xyz(indexed.linear(1,pixel[0],pixel[1])),v3(broad.rows[0].position))<=0.0002&&abs(indexed.z(pixel[0],pixel[1])-0.5)<=0.000002,"actual indexed source vertex/projection/color/depth")
        // Original local street UV survives a tangible torus model shift.
        let masonry=try unwrap(triangles.filter{$0.rows[0].kind==4}.max(by:{$0.area<$1.area}),"actual broad masonry indexed face"),shift=SIMD3<Float>(2160,0,0)
        var mu=Uniforms(masonry.rows[0],u);mu.model.columns.3=four(shift,1);mu.camera+=four(shift,0);mu.clipFromWorldGL=try projection(masonry.points.map{$0+shift},z:0);mu.probe.y=2
        let translated=try gpu.render([.init(triangle:masonry,uniforms:mu,indexed:true)],pair:true),mp=masonry.rows[0].pixel,wall=translated.linear(0,mp[0],mp[1])
        try need(delta2(zw(wall),v2(masonry.rows[0].wall))<=0.002&&delta2(xy(wall),v2(masonry.rows[0].tile))<=0.0002,"actual indexed model translation preserves source-local wall UV")
        mu.probe.y=0;let translatedPose=try gpu.render([.init(triangle:masonry,uniforms:mu,indexed:true)],pair:true)
        try need(delta3(xyz(translatedPose.linear(1,mp[0],mp[1])),v3(masonry.rows[0].position)+shift)<=0.002 && abs(translatedPose.z(mp[0],mp[1])-0.5)<=0.000002,"actual indexed model translation moves world position and preserves source clip depth")
        // Unsupported weather/distance must not accidentally produce a stock
        // looking color or depth; no source mode escalation via this test.
        for mode in 0..<2{var bad=Uniforms(near.0.rows[0],u);if mode==0{bad.weather.x=0.1}else{bad.hazeReach.w=1};let image=try gpu.render([.init(triangle:near.0,uniforms:bad,indexed:false)],pair:false);try need(image.linear(0,px[0],px[1]) == .zero&&image.z(px[0],px[1])==1,"unqualified environment must discard color/depth")}
        print("TOWER_FACADE_ACTUAL_METAL_PASS device=\(gpu.device.name) sourceCompute=3234 textureCompute=3234 realRasterTriangles=\(selected.count) allSevenKinds=1 maxSourceScalar=\(scalarMax) maxHardwareScalar=\(hardwareMax) maxRasterScalar=\(rasterFormula) observedCrossRasterMax=\(crossRaster) sourceVertexIndexed=1 translatedLocalUV=1 sRGB=1 opaqueDepth=1 unsupportedDiscard=2; named host LOD0, not browser/mip/app/iPhone")
    }
}
