import Foundation

enum LegacyFleetError:Error {case incompatible,atlas,device}

struct LegacyFleetMatrix:Equatable {
    let c0,c1,c2,c3:SIMD4<Float>
    static let identity=Self(c0:SIMD4(1,0,0,0),c1:SIMD4(0,1,0,0),c2:SIMD4(0,0,1,0),c3:SIMD4(0,0,0,1))
    init(c0:SIMD4<Float>,c1:SIMD4<Float>,c2:SIMD4<Float>,c3:SIMD4<Float>){self.c0=c0;self.c1=c1;self.c2=c2;self.c3=c3}
    init(_ a:[Float])throws{
        guard a.count==16,a.allSatisfy(\.isFinite) else{throw LegacyFleetError.incompatible}
        self.init(c0:SIMD4(a[0],a[1],a[2],a[3]),c1:SIMD4(a[4],a[5],a[6],a[7]),
                  c2:SIMD4(a[8],a[9],a[10],a[11]),c3:SIMD4(a[12],a[13],a[14],a[15]))
    }
    func bounded(_ b:Float)->Bool{
        func valid(_ v:SIMD4<Float>)->Bool{(-b...b).contains(v.x) && (-b...b).contains(v.y) && (-b...b).contains(v.z) && (-b...b).contains(v.w)}
        return valid(c0) && valid(c1) && valid(c2) && valid(c3)
    }
    private func dot(_ a:SIMD4<Float>,_ b:SIMD4<Float>)->Float{a.x*b.x+a.y*b.y+a.z*b.z}
    var determinant3:Float{
        c0.x*(c1.y*c2.z-c2.y*c1.z)-c1.x*(c0.y*c2.z-c2.y*c0.z)+c2.x*(c0.y*c1.z-c1.y*c0.z)
    }
    func validPose(scale:Float,signedDet:Float,bound:Float)->Bool{
        bounded(bound) && c0.w==0 && c1.w==0 && c2.w==0 && c3.w==1 &&
        abs(dot(c0,c0)-scale*scale)<0.0002 && abs(dot(c1,c1)-1)<0.0002 && abs(dot(c2,c2)-1)<0.0002 &&
        abs(dot(c0,c1))<0.0002 && abs(dot(c0,c2))<0.0002 && abs(dot(c1,c2))<0.0002 &&
        abs(determinant3-signedDet)<0.0002
    }
}

struct LegacyFleetPlate:Equatable {
    static let alphabet=" ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ-+.#@!$%&*=/<>_?♥★✦"
    struct GlyphUniforms:Equatable {let s0,s1,info:SIMD4<Float>}
    let normalized:String
    let glyphs:GlyphUniforms
    init(_ input:String){
        // Original JS: first 32 UTF-16 units, upper-case, printable alphabet,
        // up to eight symbols, no leading/trailing whitespace. Store blank as
        // blank; it displays HIGHWAY. No user glyphs enter the mesh.
        let prefix=String(decoding:input.utf16.prefix(32),as:UTF16.self).uppercased()
        let allowed=Array(Self.alphabet.unicodeScalars)
        var selected=[Unicode.Scalar]()
        for ch in prefix.unicodeScalars where allowed.contains(ch){
            if ch==" " && selected.isEmpty{continue}
            selected.append(ch);if selected.count==8{break}
        }
        while selected.last==" "{selected.removeLast()}
        self.normalized=String(String.UnicodeScalarView(selected))
        let shown=selected.isEmpty ? Array("HIGHWAY".unicodeScalars):selected
        var slots=[Float](repeating:0,count:8)
        for (i,c) in shown.enumerated(){slots[i]=Float(allowed.firstIndex(of:c)!)}
        self.glyphs=GlyphUniforms(s0:SIMD4(slots[0],slots[1],slots[2],slots[3]),s1:SIMD4(slots[4],slots[5],slots[6],slots[7]),info:SIMD4(Float(shown.count),0,0,0))
    }
    init(slots:[Float],length:Int)throws{
        guard slots.count==8,(1...8).contains(length),slots.enumerated().allSatisfy({i,v in
            v.isFinite && v.rounded()==v && (0...Float(Self.alphabet.unicodeScalars.count-1)).contains(v) && (i<length||v==0)
        }) else{throw LegacyFleetError.incompatible}
        let a=Array(Self.alphabet.unicodeScalars)
        normalized=String(String.UnicodeScalarView(slots.prefix(length).map{a[Int($0)]}))
        glyphs=GlyphUniforms(s0:SIMD4(slots[0],slots[1],slots[2],slots[3]),s1:SIMD4(slots[4],slots[5],slots[6],slots[7]),info:SIMD4(Float(length),0,0,0))
    }
}

struct LegacyFleetStockUniforms {
    let viewProjection,model:LegacyFleetMatrix
    let eyeBrake,paint,rim,glyphs0,glyphs1,plate:SIMD4<Float>
    init(vehicleID:Int,viewProjection:LegacyFleetMatrix,model:LegacyFleetMatrix,eye:SIMD3<Float>,brake:Float,
         paint:SIMD3<Float>,rim:SIMD3<Float>,plate:LegacyFleetPlate)throws{
        func colorOK(_ c:SIMD3<Float>)->Bool{(0...1).contains(c.x) && (0...1).contains(c.y) && (0...1).contains(c.z)}
        guard (0..<33).contains(vehicleID),vehicleID != 31,model.validPose(scale:1,signedDet:1,bound:10000),
              viewProjection.bounded(100000),viewProjection != LegacyFleetMatrix(c0:.zero,c1:.zero,c2:.zero,c3:.zero),
              (-10000...10000).contains(eye.x),(-10000...10000).contains(eye.y),(-10000...10000).contains(eye.z),(0...1).contains(brake),
              colorOK(paint),colorOK(rim) else{throw LegacyFleetError.incompatible}
        self.viewProjection=viewProjection;self.model=model;eyeBrake=SIMD4(eye.x,eye.y,eye.z,brake)
        self.paint=SIMD4(paint.x,paint.y,paint.z,0);self.rim=SIMD4(rim.x,rim.y,rim.z,0)
        glyphs0=plate.glyphs.s0;glyphs1=plate.glyphs.s1;self.plate=plate.glyphs.info
    }
    static var abi:Bool{MemoryLayout<Self>.stride==224 && MemoryLayout<Self>.offset(of:\.glyphs0)==176 && MemoryLayout<Self>.offset(of:\.plate)==208}
}

struct LegacyFleetWheels {
    let leftFront,rightFront,leftRear,rightRear:LegacyFleetMatrix
    init(_ matrices:[LegacyFleetMatrix])throws{
        guard matrices.count==4 else{throw LegacyFleetError.incompatible}
        for (i,w) in matrices.enumerated(){
            let scale:Float=i<2 ? 0.922:1.068,sign:Float=i%2==0 ? -1:1
            guard w.validPose(scale:scale,signedDet:scale*sign,bound:5),abs(w.c3.x-sign*(i<2 ? 0.849:0.87))<=0.075,
                  abs(w.c3.y-0.339)<=0.001,abs(w.c3.z-(i<2 ? -1.38:1.38))<=0.001 else{throw LegacyFleetError.incompatible}
        }
        leftFront=matrices[0];rightFront=matrices[1];leftRear=matrices[2];rightRear=matrices[3]
    }
}

struct LegacyFleetAtlasManifest:Decodable {
    let schema,atlasWidth,atlasHeight,atlasAlphaBytes:Int
    let sourceTree,alphaSHA256,sourceVertexSHA256,sourceFragmentSHA256,alphabet:String
    static func checked(manifest:Data,alpha:Data,expectedSHA256:String,sha:(Data)->String)throws->Self{
        guard manifest.count<=4096,alpha.count==196608 else{throw LegacyFleetError.atlas}
        let m=try JSONDecoder().decode(Self.self,from:manifest)
        guard m.schema==1,m.atlasWidth==512,m.atlasHeight==384,m.atlasAlphaBytes==196608,
              m.sourceTree=="bdbde5d7dbbece7035d350a02891de8e59e17daf",m.alphabet==LegacyFleetPlate.alphabet,
              m.sourceVertexSHA256=="8dc2251c2441fffe33fbce60c5acadc781e9781ea4683ecc896762b16bf6a933",
              m.sourceFragmentSHA256=="71aa28623f545418fbcd5225339d2ac7813330a6e353dbea90b58c4bdb47b31a",
              m.alphaSHA256==expectedSHA256,sha(alpha)==expectedSHA256,alpha.contains(0),alpha.contains(255)
              else{throw LegacyFleetError.atlas}
        return m
    }
}
