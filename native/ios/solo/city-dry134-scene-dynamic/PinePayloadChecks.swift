import Foundation
@main enum PinePayloadChecks {
    enum Failure:Error {case data}
    static func main()throws {
        let root=URL(fileURLWithPath:CommandLine.arguments[1]);func read(_ n:String)throws->Data{try Data(contentsOf:root.appendingPathComponent(n))}
        let source=try CityDry134PineSource.load(catalogue:read("CityOriginalPinePlacements.generated.json"),geometry:read("DrySouthOriginalPine.native-source.bin")),gpu=try CityDry134PineMetalPayload.pack(source),old=source.originalGeometry
        for i in 0..<120 {
            let a=12*i,b=1920+12*i,n=28*i
            guard old[a..<a+12].elementsEqual(gpu.vertices[n..<n+12]),old[b..<b+12].elementsEqual(gpu.vertices[n+12..<n+24]),gpu.vertices[n+24..<n+28].elementsEqual([0,0,128,63])else{throw Failure.data}
        }
        guard old[3360..<3720].elementsEqual(gpu.indices)else{throw Failure.data}
        print("DRY134_PINE_FLOAT32_GPU_INPUT_PASS vertices=120 components=720 alpha=120 indices=180 exactPayload=3720 noQuantization=true noGPU=true")
    }
}
