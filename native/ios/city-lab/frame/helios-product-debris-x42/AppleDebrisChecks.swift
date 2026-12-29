import Foundation
import Metal

/// Actual Mac Metal leaf qualification. Not an application/combined-scene
/// approval. Reads original source-controlled WebGL reference pixels.
@MainActor final class CityX42DebrisAppleChecks {
    private struct Failure:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
    private struct Manifest:Decodable {
        struct Identity:Decodable{let id,fragment:Int}
        struct Case:Decodable{
            let tick:Int,eco,quiet:Bool,ids:[Identity],covered:Int,sha256:String
        }
        let width,height:Int,orientation,rawSHA256:String,cases:[Case]
    }
    private let manifest:Manifest,reference:Data,device:MTLDevice,queue:MTLCommandQueue,gpu:CityTrafficDebrisMetalX42
    private var seen=Set<Int>(),different=0,large=0,covered=0
    init(archive:CityTrafficDebrisArchiveX42,library:URL,manifest:URL,raw:URL)throws{
        guard let device=MTLCreateSystemDefaultDevice(),let queue=device.makeCommandQueue()else{throw Failure("actual Apple Metal device required")}
        self.device=device;self.queue=queue
        self.manifest=try JSONDecoder().decode(Manifest.self,from:Data(contentsOf:manifest));reference=try Data(contentsOf:raw)
        guard self.manifest.width==512,self.manifest.height==512,self.manifest.orientation=="RGBA8_sRGB_lowerLeft",
              self.manifest.cases.count==8,reference.count==512*512*4*8,
              self.manifest.rawSHA256=="d3bd4dd4a9c6b900fdae55a0e75f95db0bd137634c6c136e49910b030f9408fd",
              CityArchiveDigest.hex(reference)==self.manifest.rawSHA256 else{throw Failure("original debris raster seal")}
        gpu=try .init(device:device,library:device.makeLibrary(URL:library),archive:archive)
    }
    func check(tick:Int,authority:CityTrafficDebrisAuthorityX42,run:CityTrafficDebrisAuthorityX42.Run,
               frame:CityTrafficDebrisAuthorityX42.Frame,clip:[SIMD4<Double>],projection:[SIMD4<Double>],view:[SIMD4<Double>])throws{
        guard let index=manifest.cases.firstIndex(where:{$0.tick==tick && $0.eco==frame.query.eco && $0.quiet==frame.query.quiet})else{return}
        guard seen.insert(index).inserted else{throw Failure("duplicate actual debris raster")}
        let source=manifest.cases[index],w=manifest.width,h=manifest.height,pitch=(w*4+255)/256*256
        let plan=try gpu.prepare(authority:authority,run:run,query:frame.query,frame:frame,glClip:clip,projection:projection,view:view,width:w,height:h)
        func texture(_ format:MTLPixelFormat)throws->MTLTexture{
            let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:format,width:w,height:h,mipmapped:false)
            d.usage=[.renderTarget];d.storageMode = .private
            guard let t=device.makeTexture(descriptor:d)else{throw Failure("actual Apple texture allocation")}
            return t
        }
        let color=try texture(.bgra8Unorm_srgb),depth=try texture(.depth32Float)
        guard let read=device.makeBuffer(length:pitch*h,options:.storageModeShared)else{throw Failure("actual Apple readback allocation")}
        let pass=MTLRenderPassDescriptor()
        pass.colorAttachments[0].texture=color;pass.colorAttachments[0].loadAction = .clear
        pass.colorAttachments[0].storeAction = .store;pass.colorAttachments[0].clearColor=MTLClearColor(red:0,green:0,blue:0,alpha:1)
        pass.depthAttachment.texture=depth;pass.depthAttachment.loadAction = .clear;pass.depthAttachment.storeAction = .dontCare;pass.depthAttachment.clearDepth=1
        func render()throws->Data{
            guard let cmd=queue.makeCommandBuffer()else{throw Failure("actual Apple command")}
            try gpu.validate(command:cmd,descriptor:pass,plan:plan)
            guard let e=cmd.makeRenderCommandEncoder(descriptor:pass)else{throw Failure("actual Apple encoder")}
            e.setViewport(MTLViewport(originX:0,originY:0,width:Double(w),height:Double(h),znear:0,zfar:1))
            let r=try gpu.encode(e,descriptor:pass,plan:plan),n=source.ids.count
            guard r.rows.map(\.id)==source.ids.map(\.id),r.rows.map(\.fragment)==source.ids.map(\.fragment),
                  r.drawCalls==(n+47)/48,r.vertexCount==n*60,r.constantBytes==n*80 else{throw Failure("actual source debris draw order/count")}
            e.endEncoding()
            guard let blit=cmd.makeBlitCommandEncoder()else{throw Failure("actual Apple blit")}
            blit.copy(from:color,sourceSlice:0,sourceLevel:0,sourceOrigin:MTLOrigin(x:0,y:0,z:0),
                 sourceSize:MTLSize(width:w,height:h,depth:1),to:read,destinationOffset:0,destinationBytesPerRow:pitch,destinationBytesPerImage:pitch*h)
            blit.endEncoding();cmd.commit();cmd.waitUntilCompleted()
            guard cmd.status == .completed,cmd.error==nil else{throw Failure("actual Metal command not completed")}
            let p=read.contents().assumingMemoryBound(to:UInt8.self)
            var out=[UInt8](repeating:0,count:w*h*4)
            for y in 0..<h{for x in 0..<w{
                let a=(h-1-y)*pitch+4*x,b=(y*w+x)*4
                out[b]=p[a+2];out[b+1]=p[a+1];out[b+2]=p[a];out[b+3]=p[a+3]
            }}
            return Data(out)
        }
        let actual=try render(),again=try render(),n=w*h*4,expected=reference.subdata(in:index*n..<index*n+n)
        guard actual==again,CityArchiveDigest.hex(expected)==source.sha256 else{throw Failure("original or native A/A repeat")}
        let a=[UInt8](actual),b=[UInt8](expected)
        var coverage=0,sourceCoverage=0,delta=0,over=0,alphaMismatch=0,maskMismatch=0,intersection=0
        var first=[String]()
        var nativeBox=[w,h,-1,-1],sourceBox=[w,h,-1,-1]
        var nativeColors=[UInt32:Int](),sourceColors=[UInt32:Int]()
        func rgb(_ a:[UInt8],_ i:Int)->UInt32{UInt32(a[i])<<16|UInt32(a[i+1])<<8|UInt32(a[i+2])}
        func extend(_ box:inout [Int],_ x:Int,_ y:Int){box[0]=min(box[0],x);box[1]=min(box[1],y);box[2]=max(box[2],x);box[3]=max(box[3],y)}
        for i in stride(from:0,to:n,by:4){
            let ac=rgb(a,i),bc=rgb(b,i),hit=ac != 0,original=bc != 0,x=(i/4)%w,y=(i/4)/w
            if hit{coverage+=1;extend(&nativeBox,x,y);nativeColors[ac,default:0]+=1}
            if original{sourceCoverage+=1;extend(&sourceBox,x,y);sourceColors[bc,default:0]+=1}
            if hit && original{intersection+=1}
            if hit != original{maskMismatch+=1}
            if a[i+3] != 255 || b[i+3] != 255{alphaMismatch+=1}
            if hit != original || a[i+3] != 255 || b[i+3] != 255{
                if first.count<16{first.append("(\(x),\(y)) native=\(String(ac,radix:16))/\(a[i+3]) source=\(String(bc,radix:16))/\(b[i+3])")}
            }
            let e=max(abs(Int(a[i])-Int(b[i])),abs(Int(a[i+1])-Int(b[i+1])),abs(Int(a[i+2])-Int(b[i+2])))
            if e>0{delta+=1};if e>1{over+=1}
        }
        if maskMismatch != 0 || alphaMismatch != 0 || coverage != source.covered || over != 0 {
            // Diagnose the actual readback (lower-left RGBA), not a new
            // accepted orientation or pixel tolerance. Compare transforms
            // only as evidence; the qualification below remains unchanged.
            let nativeHits=(0..<(w*h)).filter{rgb(a,$0*4) != 0},sourceHits=Set((0..<(w*h)).filter{rgb(b,$0*4) != 0})
            func count(_ op:(Int,Int)->(Int,Int))->Int {
                nativeHits.reduce(0){n,i in
                    let (x,y)=op(i%w,i/w)
                    return n+((0..<w).contains(x) && (0..<h).contains(y) && sourceHits.contains(y*w+x) ? 1:0)
                }
            }
            var shifts=[String]()
            for dy in -2...2{for dx in -2...2{
                shifts.append("\(dx),\(dy):\(count{(x,y) in (x+dx,y+dy)})")
            }}
            func colors(_ c:[UInt32:Int])->String{c.sorted{$0.key<$1.key}.map{"\(String($0.key,radix:16)):\($0.value)"}.joined(separator:",")}
            print("X42_DEBRIS_RASTER_DIAGNOSTIC tick=\(tick) eco=\(source.eco) quiet=\(source.quiet) native=\(coverage) source=\(sourceCoverage) manifest=\(source.covered) intersection=\(intersection) missing=\(sourceCoverage-intersection) extra=\(coverage-intersection) alphaMismatch=\(alphaMismatch) changed=\(delta) over1=\(over) nativeBBox=\(nativeBox) sourceBBox=\(sourceBox)")
            print("X42_DEBRIS_RASTER_DIAGNOSTIC orientationHit identity=\(intersection) flipX=\(count{(x,y) in (w-1-x,y)}) flipY=\(count{(x,y) in (x,h-1-y)}) flipXY=\(count{(x,y) in (w-1-x,h-1-y)}) transpose=\(count{(x,y) in (y,x)}) shifted=\(shifts.joined(separator:" "))")
            print("X42_DEBRIS_RASTER_DIAGNOSTIC palette native=\(colors(nativeColors)) source=\(colors(sourceColors)) first=\(first.joined(separator:"; ")) nativeSHA=\(CityArchiveDigest.hex(actual)) expectedSHA=\(source.sha256)")
        }
        guard maskMismatch==0,alphaMismatch==0 else{throw Failure("tick \(tick) source debris raster coverage mismatch")}
        // Original unlit source color should be exact or <=1 U8, including
        // real empty and subpixel images. Never widen to hide a mismatch.
        guard coverage==source.covered,over==0 else{throw Failure("tick \(tick) source debris raster colors")}
        covered+=coverage;different+=delta;large+=over
        print("X42_DEBRIS_APPLE_GPU \(tick) eco=\(source.eco) quiet=\(source.quiet) covered=\(coverage) changed=\(delta) >1=\(over)")
    }
    func finish()throws{
        guard seen.count==manifest.cases.count,covered==295,large==0 else{throw Failure("missing actual GPU source frames")}
        print("X42_DEBRIS_APPLE_COMBINED \(seen.count)/8 real \(device.name) raster cases; \(covered) covered, \(different) changed, \(large) >1; no iPhone FPS")
    }
}
