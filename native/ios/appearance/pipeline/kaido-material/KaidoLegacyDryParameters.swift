import Foundation

// Fixed-size Swift/Metal shared ABI. No heap-backed matrices or mutation
// of source finish rows in the draw loop.
struct KaidoDryMatrix:Equatable {
    let c0,c1,c2,c3:SIMD4<Float>
    static let identity=Self(c0:SIMD4(1,0,0,0),c1:SIMD4(0,1,0,0),c2:SIMD4(0,0,1,0),c3:SIMD4(0,0,0,1))
    init(c0:SIMD4<Float>,c1:SIMD4<Float>,c2:SIMD4<Float>,c3:SIMD4<Float>){self.c0=c0;self.c1=c1;self.c2=c2;self.c3=c3}
    init(_ values:[Float])throws {
        guard values.count==16 else{throw KaidoDryUniforms.Failure.incompatible}
        self.init(c0:SIMD4(values[0],values[1],values[2],values[3]),c1:SIMD4(values[4],values[5],values[6],values[7]),
                  c2:SIMD4(values[8],values[9],values[10],values[11]),c3:SIMD4(values[12],values[13],values[14],values[15]))
    }
    private func limits(_ v:SIMD4<Float>,_ bound:Float)->Bool {
        v.x.isFinite && v.y.isFinite && v.z.isFinite && v.w.isFinite &&
        abs(v.x)<=bound && abs(v.y)<=bound && abs(v.z)<=bound && abs(v.w)<=bound
    }
    func bounded(_ bound:Float)->Bool {limits(c0,bound)&&limits(c1,bound)&&limits(c2,bound)&&limits(c3,bound)}
    static func dot3(_ a:SIMD4<Float>,_ b:SIMD4<Float>)->Float {a.x*b.x+a.y*b.y+a.z*b.z}
    var isRigidModel:Bool {
        guard bounded(10_000),c0.w==0,c1.w==0,c2.w==0,c3.w==1 else{return false}
        let dot=Self.dot3
        let det=c0.x*(c1.y*c2.z-c1.z*c2.y)-c1.x*(c0.y*c2.z-c0.z*c2.y)+c2.x*(c0.y*c1.z-c0.z*c1.y)
        return abs(dot(c0,c0)-1)<1e-4 && abs(dot(c1,c1)-1)<1e-4 && abs(dot(c2,c2)-1)<1e-4 &&
               abs(dot(c0,c1))<1e-4 && abs(dot(c0,c2))<1e-4 && abs(dot(c1,c2))<1e-4 && abs(det-1)<1e-4
    }
}

struct KaidoDryUniforms {
    enum Failure:Error,Equatable {case incompatible}
    enum Profile:String {case kaido="legacy.dry.opaque-cabin"}
    let viewProjection,model:KaidoDryMatrix
    let eyeBrake,paint,rim:SIMD4<Float>

    init(profile:String,viewProjection:KaidoDryMatrix,model:KaidoDryMatrix,eye:SIMD3<Float>,
         braking:Float,paint:SIMD3<Float>,rim:SIMD3<Float>)throws {
        func color(_ v:SIMD3<Float>)->Bool {
            (0...1).contains(v.x)&&(0...1).contains(v.y)&&(0...1).contains(v.z)
        }
        guard profile==Profile.kaido.rawValue,
            viewProjection.bounded(100_000),viewProjection != KaidoDryMatrix(c0:.zero,c1:.zero,c2:.zero,c3:.zero),
            model.isRigidModel,
            abs(eye.x)<=10_000,abs(eye.y)<=10_000,abs(eye.z)<=10_000,(0...1).contains(braking),
            color(paint),color(rim) else{throw Failure.incompatible}
        self.viewProjection=viewProjection;self.model=model;self.eyeBrake=SIMD4(eye.x,eye.y,eye.z,braking)
        self.paint=SIMD4(paint.x,paint.y,paint.z,0);self.rim=SIMD4(rim.x,rim.y,rim.z,0)
    }

    static var abiValid:Bool {
        MemoryLayout<KaidoDryMatrix>.stride==64 && MemoryLayout<KaidoDryUniforms>.stride==176 &&
        MemoryLayout<KaidoDryUniforms>.offset(of:\.viewProjection)==0 &&
        MemoryLayout<KaidoDryUniforms>.offset(of:\.model)==64 &&
        MemoryLayout<KaidoDryUniforms>.offset(of:\.eyeBrake)==128 &&
        MemoryLayout<KaidoDryUniforms>.offset(of:\.paint)==144 &&
        MemoryLayout<KaidoDryUniforms>.offset(of:\.rim)==160
    }
}

struct KaidoDryWheelMatrices {
    let frontLeft,frontRight,rearLeft,rearRight:KaidoDryMatrix

    // Only the authenticated base owner can produce a valid WheelPose. Its
    // four transforms already enforce stance/rack/phase constraints.
    init(_ pose:KaidoBaseResource.WheelPose)throws {
        func m(_ w:KaidoBaseResource.WheelMatrix)->KaidoDryMatrix {
            .init(c0:w.right,c1:w.up,c2:w.back,c3:w.translation)
        }
        let a=m(pose.frontLeft),b=m(pose.frontRight),c=m(pose.rearLeft),d=m(pose.rearRight)
        func valid(_ m:KaidoDryMatrix,_ front:Bool,_ sign:Float)->Bool{
            let dot=KaidoDryMatrix.dot3,scale:Float=front ? 0.922:1.068
            let det=m.c0.x*(m.c1.y*m.c2.z-m.c1.z*m.c2.y)-m.c1.x*(m.c0.y*m.c2.z-m.c0.z*m.c2.y)+m.c2.x*(m.c0.y*m.c1.z-m.c0.z*m.c1.y)
            let x:Float=front ? 0.849:0.87
            return m.bounded(5) && m.c0.w==0 && m.c1.w==0 && m.c2.w==0 && m.c3.w==1 &&
                abs(dot(m.c0,m.c0)-scale*scale)<1e-4 && abs(dot(m.c1,m.c1)-1)<1e-4 && abs(dot(m.c2,m.c2)-1)<1e-4 &&
                abs(dot(m.c0,m.c1))<1e-4 && abs(dot(m.c0,m.c2))<1e-4 && abs(dot(m.c1,m.c2))<1e-4 &&
                abs(det-sign*scale)<1e-4 &&
                [0.0,0.028,0.067,0.073].contains(where:{abs(m.c3.x-sign*(x+Float($0)))<1e-5}) &&
                abs(m.c3.y-0.339)<1e-5 && abs(m.c3.z-(front ? -1.38:1.38))<1e-5
        }
        guard pose.frontLeft.mirrored,!pose.frontRight.mirrored,pose.rearLeft.mirrored,!pose.rearRight.mirrored,
              valid(a,true,-1),valid(b,true,1),valid(c,false,-1),valid(d,false,1),
              MemoryLayout<Self>.stride==256,
              abs(a.c3.x+b.c3.x)<1e-5,abs(c.c3.x+d.c3.x)<1e-5,
              abs((abs(a.c3.x)-0.849)-(abs(c.c3.x)-0.87))<1e-5
        else{throw KaidoDryUniforms.Failure.incompatible}
        frontLeft=a;frontRight=b;rearLeft=c;rearRight=d
    }
}

struct KaidoDryProbeInput {
    let vertex:KaidoBaseResource.Vertex
    let model,instance:KaidoDryMatrix
    let eyeBrake,paint,rim:SIMD4<Float>
    let mode:SIMD4<UInt32>
    static var abiValid:Bool {
        MemoryLayout<Self>.stride==240 &&
        MemoryLayout<Self>.offset(of:\.model)==48 &&
        MemoryLayout<Self>.offset(of:\.instance)==112 &&
        MemoryLayout<Self>.offset(of:\.eyeBrake)==176 &&
        MemoryLayout<Self>.offset(of:\.paint)==192 &&
        MemoryLayout<Self>.offset(of:\.rim)==208 &&
        MemoryLayout<Self>.offset(of:\.mode)==224
    }
}

struct KaidoDryProbeOutput {
    let coat,panel,color:SIMD4<Float>
}

struct KaidoDryOracleFile:Decodable {
    let schema:Int,renderer:String,gles:String,sourceVertexSHA256:String,sourceFragmentSHA256:String
    let cases:[Case]
    struct Case:Decodable {
        let name:String,mode:Int,vertex:[Float],model:[Float],instance:[Float],eyeBrake:[Float],paint:[Float],rim:[Float]
        let color,coat,panel:[Float]
        func input()throws->KaidoDryProbeInput {
            guard (0...1).contains(mode),vertex.count==10,eyeBrake.count==4,paint.count==3,rim.count==3,
                  (vertex+eyeBrake+paint+rim+color+coat+panel).allSatisfy(\.isFinite),
                  color.count==4,coat.count==4,panel.count==4,vertex.prefix(3).allSatisfy({abs($0)<20}),
                  vertex[6...8].allSatisfy({(0...2).contains($0)}) else{throw KaidoDryUniforms.Failure.incompatible}
            let tag=vertex[9]
            guard mode==0 ? ((-2...3).contains(tag)||tag==5||tag==6) : ((0...1).contains(tag)||(tag>2&&tag<=3))
            else{throw KaidoDryUniforms.Failure.incompatible}
            let m=try KaidoDryMatrix(model),i=try KaidoDryMatrix(instance)
            guard i.bounded(5),mode==1 || i==KaidoDryMatrix.identity else{throw KaidoDryUniforms.Failure.incompatible}
            let u=try KaidoDryUniforms(profile:KaidoDryUniforms.Profile.kaido.rawValue,viewProjection:.identity,model:m,
                eye:SIMD3(eyeBrake[0],eyeBrake[1],eyeBrake[2]),braking:eyeBrake[3],
                paint:SIMD3(paint[0],paint[1],paint[2]),rim:SIMD3(rim[0],rim[1],rim[2]))
            return .init(vertex:.init(position:SIMD4(vertex[0],vertex[1],vertex[2],1),
                normal:SIMD4(vertex[3],vertex[4],vertex[5],0),finish:SIMD4(vertex[6],vertex[7],vertex[8],vertex[9])),
                model:m,instance:i,eyeBrake:u.eyeBrake,paint:u.paint,rim:u.rim,mode:SIMD4(UInt32(mode),0,0,0))
        }
    }
    static func read(_ url:URL)throws->Self {
        guard url.isFileURL,let count=try url.resourceValues(forKeys:[.fileSizeKey]).fileSize,count<=256*1024
        else{throw KaidoDryUniforms.Failure.incompatible}
        let value=try JSONDecoder().decode(Self.self,from:Data(contentsOf:url))
        guard value.schema==1,value.cases.count==103,Set(value.cases.map(\.name)).count==103,
              value.sourceVertexSHA256=="8dc2251c2441fffe33fbce60c5acadc781e9781ea4683ecc896762b16bf6a933",
              value.sourceFragmentSHA256=="71aa28623f545418fbcd5225339d2ac7813330a6e353dbea90b58c4bdb47b31a",
              value.gles.contains("OpenGL ES 3"),!value.renderer.isEmpty else{throw KaidoDryUniforms.Failure.incompatible}
        return value
    }
}
