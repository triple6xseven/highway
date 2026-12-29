import Foundation

struct X43Stages:Decodable {
    struct Probe:Decodable {let x,y:Int;let mesa,swiftshader:[[Float]];let analytic:[Double];let analyticDepth:Double;let triangle:[Int];let reported:Bool}
    struct Frame:Decodable {let frame:Int;let probes:[Probe]}
    let schema:Int,x40SHA,worldProofSHA:String,stages:[String],frames:[Frame]
    static func load(_ file:URL)throws->Self {
        let d=try Data(contentsOf:file);guard d.count==7_721_306,X40RasterFixture.digest(d)=="5aab96e009118d51c03eb70d9c8c7a4f36987dbe43f268e91bd3749cd5450a6e" else{throw X40RasterError.source}
        let p=try JSONDecoder().decode(Self.self,from:d)
        guard p.schema==1,p.x40SHA==X40RasterFixture.sourceSHA,p.worldProofSHA=="47f4f8a44134fc6eacc85e0e54684ff1e72e7f742753a507dfddf14b78d3fd4d",p.frames.map(\.frame)==[792,801,827,831],p.stages.count==18,p.frames.reduce(0,{$0+$1.probes.count})==3488 else{throw X40RasterError.source}
        for f in p.frames{for s in f.probes{guard (0..<896).contains(s.x),(0..<414).contains(s.y),s.mesa.count==18,s.swiftshader.count==18,(s.mesa+s.swiftshader).allSatisfy({$0.count==4&&$0.allSatisfy(\.isFinite)}),s.analytic.count==3,s.analytic.allSatisfy(\.isFinite),s.analyticDepth.isFinite,s.analyticDepth>0,s.analyticDepth<1,s.triangle.count==3 else{throw X40RasterError.source}}}
        return p
    }
}
