import Foundation
@main enum Bench {
    struct Sample:Decodable{let palmIDs:[Int],palmMatrixBits:[[UInt32]],palmMetalClipBits:[UInt32]}
    struct Witness:Decodable{let samples:[Sample]}
    static func columns(_ words:[UInt32])->[SIMD4<Float>]{(0..<4).map{i in .init(Float(bitPattern:words[4*i]),Float(bitPattern:words[4*i+1]),Float(bitPattern:words[4*i+2]),Float(bitPattern:words[4*i+3]))}}
    static func main()throws {
        let w=try JSONDecoder().decode(Witness.self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1])))
        let b=CityPalmClipCertificate.Bounds(lo:SIMD3(-2.40049243,0,-3.76610255),hi:SIMD3(5.02239132,9.59566498,3.81543541))!
        let a=w.samples.map{s in (s.palmMatrixBits.map(columns),columns(s.palmMetalClipBits))}
        var times=[Double]();let n=4000
        for _ in 0..<7 {
            var sum=0;let start=DispatchTime.now().uptimeNanoseconds
            for _ in 0..<n{for (models,clip) in a{for m in models{if let r=CityPalmClipCertificate.reject(bounds:b,model:m,clip:clip){sum+=r.plane.rawValue+1}}}}
            let end=DispatchTime.now().uptimeNanoseconds
            let ms=Double(end-start)/Double(n*a.count)/1e3;times.append(ms);print("PALM_CULL_ONLY_BENCH usPerActualPacket=\(ms) checksum=\(sum) actualDevice=false")
        }
        print("PALM_CULL_ONLY_MEDIAN_US \(times.sorted()[times.count/2])")
    }
}
