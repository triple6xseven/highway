import Foundation
@main @MainActor enum HostCameraPackets {
    static func main()throws{
        let dir=URL(fileURLWithPath:CommandLine.arguments[1],isDirectory:true)
        try FileManager.default.createDirectory(at:dir,withIntermediateDirectories:false)
        let encoder=JSONEncoder();encoder.outputFormatting=[.sortedKeys,.prettyPrinted]
        var rows:[CameraAcceptanceDrive.Capture]=[],summaries:[CameraAcceptanceDrive.Summary]=[]
        for scenario in CameraAcceptanceDrive.Scenario.stocks {
            let summary=try CameraAcceptanceDrive.run(scenario,makeObserver:{_,_ in
                .init(observe:{o in for label in o.labels{rows.append(o.capture(label))}},finish:{})
            })
            summaries.append(summary)
        }
        try CameraAcceptanceDrive.require(rows.count==24 && Set(rows.map(\.key)).count==rows.count,"exact genuine selected frames")
        try CameraAcceptanceDrive.require(rows.filter{$0.saffron != nil}.count==16 && rows.filter{$0.foxfire != nil}.count==4 && rows.filter{$0.saffron==nil && $0.foxfire==nil}.count==4,"actual typed render packet identity")
        try encoder.encode(rows).write(to:dir.appendingPathComponent("HOST-CAMERA-FRAMES.json"))
        try encoder.encode(summaries).write(to:dir.appendingPathComponent("HOST-CAMERA-DRIVES.json"))
        print("ACTUAL_HOST_CAMERA_PACKET_SELECTION_PASS frames",rows.count,"sourceChecks",CameraAcceptanceDrive.checks,"entryChecks",RealCameraEntry.checks,"actualApple=false actualMetal=false")
    }
}
