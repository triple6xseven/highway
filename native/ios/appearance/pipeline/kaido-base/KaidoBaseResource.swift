import Foundation
#if canImport(CryptoKit)
import CryptoKit
#elseif KAIDO_HOST_PROOF && os(Linux)
// Linux verification only. The Apple product always uses CryptoKit, never a
// caller-supplied digest or child process. Do not define this flag in an app.
#else
#error("Kaido requires a qualified SHA-256 implementation")
#endif

/// Separate source material profile: Kaido uses opaque cabin parallax (tag 5)
/// and non-PERIOD_COAT trim. ZXC's specialized period/transparent passes must
/// not admit this data. No claim that a Kaido Metal shader is implemented here.
enum KaidoBaseResource {
    enum Failure: Error, Equatable { case incompatible }
    static let sourceRevision = "2bb35b1ea71b80acae63d5effbf8e616adc08274"
    static let vehicleID = 1
    static let materialProfile = "legacy.dry.opaque-cabin"
    static let assetID = "vehicle.kaido"
    static let baseSHA256 = "ca53b234a52c78634b066b80653694552f524f0f34f1300954436f298a01bff0"
    static let bodySHA256 = "f40f9a902725a34155cb9cf8aceb41aec9a5fd0faa2b0176eaa4e0369620aeb4"
    static let wheelSHA256 = "62cca08b5ccc27cc1b5c8f71a817c07122b3e612683a87bd5c2093144bc5df10"
    static let manifestSHA256 = "8bec6591a8c105c8edce76abcba42e8088fce682bfc1e5a8ae2daad354416780"
    static let winglessSHA256 = "a27817c07b94ebb2c48b72889704ab635112ceeab3463f0913f85203ce93df7d"
    static let stockPaint = SIMD3<Float>(0.010329823026364548,0.9473065367320066,0.8387990117372213)
    static let stockRims = SIMD3<Float>(1,0.514917665367466,0.10702310296918527)
    static let layoutID: UInt32 = 0x4b414901
    static let wingCuts = [11916..<12138,23976..<24198]

    // The usual three SIMD4 vertex ABI, with explicit semantic distinction.
    // Share this byte layout with an eventual common renderer, not its material
    // implementation. The wheel's local normal is transformed on instance draw.
    struct Vertex {
        let position: SIMD4<Float>
        let normal: SIMD4<Float>
        let finish: SIMD4<Float>
    }

    struct Mesh {
        let vertices: [Vertex]
        let indices: [UInt16]
        fileprivate init(vertices: [Vertex], indices: [UInt16]) {
            self.vertices = vertices; self.indices = indices
        }
    }

    struct Plan: Equatable {
        let kit: NativeBodyKitCode
        let accessoryIDs: [String]
        let usesWinglessIndices: Bool
        let stance: Double
        fileprivate init(kit:NativeBodyKitCode,accessoryIDs:[String],usesWinglessIndices:Bool,stance:Double) {
            self.kit=kit;self.accessoryIDs=accessoryIDs;self.usesWinglessIndices=usesWinglessIndices;self.stance=stance
        }
    }

    struct WheelMatrix {
        // Column-major source transform: actual canonical local wheel -> car.
        // Includes authored left reflection and front/back X scales.
        let right, up, back, translation: SIMD4<Float>
        let mirrored: Bool
    }

    struct WheelPose {
        let frontLeft,frontRight,rearLeft,rearRight:WheelMatrix
    }

    final class Verified {
        let body, wheel: Mesh
        let winglessIndices, mirroredWheelIndices: [UInt16]
        // Body tag-5 triangles remain in this opaque mesh. No separate optical
        // buffer, no fake translucent material.
        let opaqueCabinTriangleCount = 132
        fileprivate init(body: Mesh,wheel: Mesh,winglessIndices: [UInt16],mirroredWheelIndices: [UInt16]) {
            self.body=body;self.wheel=wheel;self.winglessIndices=winglessIndices;self.mirroredWheelIndices=mirroredWheelIndices
        }

        // Stable source slots and original kit code; only a plan, no partial
        // geometry selection, GPU allocations or persistence. The integrator
        // still authenticates/adopts all accessory LODs as one transaction.
        func plan(vehicleID: Int, kit: NativeBodyKitCode) throws -> Plan {
            guard vehicleID == KaidoBaseResource.vehicleID else {throw Failure.incompatible}
            let slots = ["front","skirts","arches","rear","wing"]
            let ids = NativeBodySlot.allCases.compactMap { slot -> String? in
                let choice=kit.part(at:slot)
                guard choice != 0 && !(slot == .wing && choice == 1) else {return nil}
                return "vehicle.kaido.\(slots[slot.rawValue]).part-\(choice)"
            }
            return .init(kit:kit,accessoryIDs:ids,usesWinglessIndices:kit.part(at:.wing) != 0,
                         stance:[0.0,0.028,0.067,0.073,0.067][kit.part(at:.arches)])
        }

        // Exactly the authored visual Ackermann denominator at the *new*
        // cosmetic wheel X; front and rear spin stay independent. The matrices
        // transform the one shared local wheel mesh, never mutate contact/rack.
        func wheelMatrices(plan: Plan,rack: Double,frontSpin: Double,rearSpin: Double) throws -> WheelPose {
            guard rack.isFinite,abs(rack)<=0.8552113334772214+1e-12,
                  frontSpin.isFinite,rearSpin.isFinite,abs(frontSpin)<=2*Double.pi,abs(rearSpin)<=2*Double.pi
            else {throw Failure.incompatible}
            let turn=tan(rack)
            func wheel(front:Bool,sign:Double)->WheelMatrix {
                let x=sign*((front ? 0.849:0.87)+plan.stance)
                let yaw=front ? -atan2(turn,1-turn*x/2.76):0,spin = -(front ? frontSpin:rearSpin)
                let c=cos(yaw),s=sin(yaw),cp=cos(spin),sp=sin(spin),scale=sign*(front ? 0.922:1.068)
                return .init(right:SIMD4(Float(c*scale),0,Float(-s*scale),0),
                             up:SIMD4(Float(s*sp),Float(cp),Float(c*sp),0),
                             back:SIMD4(Float(s*cp),Float(-sp),Float(c*cp),0),
                             translation:SIMD4(Float(x),Float(0.339),Float(front ? -1.38:1.38),1),
                             mirrored:sign<0)
            }
            return .init(frontLeft:wheel(front:true,sign:-1),frontRight:wheel(front:true,sign:1),
                         rearLeft:wheel(front:false,sign:-1),rearRight:wheel(front:false,sign:1))
        }
    }

    // Hash the same bytes actually decoded, independent of file metadata or a
    // catalogue's earlier verification. No authority to load another vehicle.
    static func load(base: URL,manifest: URL,body: URL,wheel: URL,revision: String,
                     vehicleID: Int,materialProfile: String) throws -> Verified {
        guard revision == sourceRevision,vehicleID == Self.vehicleID,materialProfile == Self.materialProfile
        else {throw Failure.incompatible}
        return try decode(base:read(base,count:1_731_222),manifest:read(manifest,count:14385), // exact manifest size
                          body:read(body,count:429_176),wheel:read(wheel,count:47_420))
    }

    private static func read(_ url: URL,count: Int)throws->Data {
        guard url.isFileURL, try url.resourceValues(forKeys:[.fileSizeKey]).fileSize==count else {throw Failure.incompatible}
        let f=try FileHandle(forReadingFrom:url);defer{try? f.close()}
        var all=Data();all.reserveCapacity(count)
        while all.count<count {
            let bytes=try f.read(upToCount:min(65_536,count-all.count)) ?? Data()
            guard !bytes.isEmpty else {throw Failure.incompatible}
            all.append(bytes)
        }
        guard (try f.read(upToCount:1) ?? Data()).isEmpty else{throw Failure.incompatible}
        return all
    }

    private static func hash(_ bytes:Data)throws->String {
        #if canImport(CryptoKit)
        return SHA256.hash(data:bytes).map{String(format:"%02x",$0)}.joined()
        #elseif KAIDO_HOST_PROOF && os(Linux)
        let p=Process(),inPipe=Pipe(),outPipe=Pipe()
        p.executableURL=URL(fileURLWithPath:"/usr/bin/sha256sum");p.standardInput=inPipe;p.standardOutput=outPipe
        try p.run()
        try inPipe.fileHandleForWriting.write(contentsOf:bytes);try inPipe.fileHandleForWriting.close()
        let result=try outPipe.fileHandleForReading.readToEnd() ?? Data()
        p.waitUntilExit()
        guard p.terminationStatus==0,let digest=String(data:result,encoding:.utf8)?.split(separator:" ").first
        else {throw Failure.incompatible}
        return String(digest)
        #endif
    }

    private static func decode(base:Data,manifest:Data,body:Data,wheel:Data)throws->Verified {
        guard try hash(base)==baseSHA256,try hash(manifest)==manifestSHA256,
              try hash(body)==bodySHA256,try hash(wheel)==wheelSHA256 else{throw Failure.incompatible}
        let b=try mesh(body,vc:9510,ic:24324,groups:[.trim:4116,.paint:2824,.cabin:132,.brake:1036])
        let w=try mesh(wheel,vc:1056,ic:2526,groups:[.trim:616,.rim:226])
        var wingless=[UInt16]();wingless.reserveCapacity(23880)
        wingless.append(contentsOf:b.indices[..<11916]);wingless.append(contentsOf:b.indices[12138..<23976])
        wingless.append(contentsOf:b.indices[24198...])
        var data=Data();data.reserveCapacity(wingless.count*2)
        for i in wingless{data.append(UInt8(truncatingIfNeeded:i));data.append(UInt8(truncatingIfNeeded:i>>8))}
        guard wingless.count==23880,try hash(data)==winglessSHA256 else {throw Failure.incompatible}
        var mirror=w.indices
        for i in stride(from:0,to:mirror.count,by:3){mirror.swapAt(i+1,i+2)}
        return .init(body:b,wheel:w,winglessIndices:wingless,mirroredWheelIndices:mirror)
    }

    private enum Kind:Hashable {case paint,trim,brake,rim,cabin,factory}
    private static func kind(_ tag:Float)->Kind? {
        switch tag {
        case -2..<0:return .paint
        case 0...1:return .trim
        case Float(1).nextUp...2:return .brake
        case Float(2).nextUp...3:return .rim
        case 5:return .cabin
        case 6:return .factory
        default:return nil
        }
    }
    private static func u16(_ b:Data,_ i:Int)->UInt16 { UInt16(b[i]) | UInt16(b[i+1])<<8 }
    private static func u32(_ b:Data,_ i:Int)->UInt32 { UInt32(u16(b,i)) | UInt32(u16(b,i+2))<<16 }
    private static func float(_ b:Data,_ i:Int)->Float { Float(bitPattern:u32(b,i)) }

    private static func mesh(_ b:Data,vc:Int,ic:Int,groups:[Kind:Int])throws->Mesh {
        let start=128,indexStart=start+vc*40
        guard b.count==indexStart+ic*2,b.prefix(8)==Data("HWNMESH1".utf8),
              u16(b,8)==1,u16(b,10)==128,u32(b,12)==4,u32(b,16)==vc,u32(b,20)==ic,
              u16(b,24)==40,u16(b,26)==2,u32(b,28)==128,u32(b,32)==indexStart,u32(b,36)==b.count,
              b[64..<96].map({String(format:"%02x",$0)}).joined()==baseSHA256,
              (96..<108).allSatisfy({b[$0]==0}),u32(b,108)==layoutID,(112..<128).allSatisfy({b[$0]==0}),
              MemoryLayout<Vertex>.stride==48,MemoryLayout<Vertex>.offset(of:\.position)==0,
              MemoryLayout<Vertex>.offset(of:\.normal)==16,MemoryLayout<Vertex>.offset(of:\.finish)==32
        else{throw Failure.incompatible}
        var vertices=[Vertex]();vertices.reserveCapacity(vc)
        var minimum=SIMD3<Float>(repeating:.infinity),maximum=SIMD3<Float>(repeating:-.infinity)
        var tags=[Kind]();tags.reserveCapacity(vc)
        for i in 0..<vc {
            let offset=start+i*40
            let row=(0..<10).map{float(b,offset+4*$0)}
            let n2=row[3]*row[3]+row[4]*row[4]+row[5]*row[5]
            guard row.allSatisfy(\.isFinite),row.prefix(3).allSatisfy({abs($0)<20}),
                  (0.998...1.001).contains(n2),row[6...8].allSatisfy({(0...2).contains($0)}),
                  let tag=kind(row[9]),groups[tag] != nil else {throw Failure.incompatible}
            tags.append(tag)
            for k in 0..<3{minimum[k]=min(minimum[k],row[k]);maximum[k]=max(maximum[k],row[k])}
            vertices.append(.init(position:SIMD4(row[0],row[1],row[2],1),
                                  normal:SIMD4(row[3],row[4],row[5],0),
                                  finish:SIMD4(row[6],row[7],row[8],row[9])))
        }
        for k in 0..<3{guard minimum[k]==float(b,40+k*4),maximum[k]==float(b,52+k*4) else{throw Failure.incompatible}}
        let indices=(0..<ic).map{u16(b,indexStart+2*$0)}
        guard indices.allSatisfy({Int($0)<vc})else{throw Failure.incompatible}
        var counts=[Kind:Int](),seen=[Bool](repeating:false,count:vc)
        for i in stride(from:0,to:ic,by:3){
            let a=Int(indices[i]),c=Int(indices[i+1]),d=Int(indices[i+2]),tag=tags[a]
            guard tag==tags[c],tag==tags[d]else{throw Failure.incompatible}
            counts[tag,default:0]+=1;seen[a]=true;seen[c]=true;seen[d]=true
        }
        guard counts==groups,seen.allSatisfy({$0})else{throw Failure.incompatible}
        return .init(vertices:vertices,indices:indices)
    }
}
