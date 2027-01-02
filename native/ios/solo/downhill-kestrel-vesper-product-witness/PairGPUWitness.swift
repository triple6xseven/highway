import Foundation
@main @MainActor enum PairGPUWitness {
    static func main()throws{let a=CommandLine.arguments,o=URL(fileURLWithPath:a[1]),s=URL(fileURLWithPath:a[2]);try FileManager.default.createDirectory(at:o,withIntermediateDirectories:false);try KestrelGPUWitness.run(out:o.appendingPathComponent("kestrel"),source:s.appendingPathComponent("route9"));try VesperGPUWitness.run(out:o.appendingPathComponent("vesper"),source:s.appendingPathComponent("route10"))}
}
