import Foundation
@main @MainActor enum StandaloneGPUWitness {
    static func main()throws{let a=CommandLine.arguments,o=URL(fileURLWithPath:a[1]),s=URL(fileURLWithPath:a[2]);try FileManager.default.createDirectory(at:o,withIntermediateDirectories:false);try SunlineGPUWitness.run(out:o.appendingPathComponent("sunline"),source:s.appendingPathComponent("route11"));try LanternRestGPUWitness.run(out:o.appendingPathComponent("lanternRest"),source:s.appendingPathComponent("route12"));try BlackSunGPUWitness.run(out:o.appendingPathComponent("blackSun"),source:s.appendingPathComponent("route13"))}
}
