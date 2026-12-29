import Foundation
@main struct StageFixtureHostChecks {
    static func main()throws {
        let a=CommandLine.arguments;guard a.count==2 else{throw X40RasterError.layout}
        let url=URL(fileURLWithPath:a[1]),good=try X43Stages.load(url)
        guard good.frames.count==4,good.stages.count==18,good.frames.reduce(0,{$0+$1.probes.count})==3488,good.frames.reduce(0,{$0+$1.probes.filter(\.reported).count})==4 else{throw X40RasterError.source}
        let d=try Data(contentsOf:url),dir=url.deletingLastPathComponent(),bad=dir.appendingPathComponent("altered-stage.json");var changed=d;changed[100] ^= 1
        try changed.write(to:bad)
        do{_=try X43Stages.load(bad);throw X40RasterError.parity}catch X40RasterError.source{}
        try d.dropLast().write(to:bad)
        do{_=try X43Stages.load(bad);throw X40RasterError.parity}catch X40RasterError.source{}
        print("X43_STAGE_FIXTURE_HOST_PASS actual 4 frames/3488 probes/18 stages, altered and truncated rejected")
    }
}
