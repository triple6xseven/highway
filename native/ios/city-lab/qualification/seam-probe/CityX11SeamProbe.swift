import Foundation

private struct DiagnosticError:Error,CustomStringConvertible {let description:String;init(_ t:String){description=t}}
private func require(_ yes:Bool,_ message:String)throws{if !yes{throw DiagnosticError(message)}}
private func bits(_ n:Double)->String{String(format:"%016llx",n.bitPattern)}
private struct Runtime:Decodable{let platform,arch,version,v8:String}
private struct Floor:Decodable{
    let kind:String,id:Int?,y,gx,gz:Double
    var support:CityFloorSupport{
        let k:CitySupportKind
        switch kind{case "terrain":k = .terrain;case "pool":k = .pool(id!);case "solid":k = .solid(id!);case "mouthRail":k = .mouthRail(id!);default:preconditionFailure("bad source floor")}
        return .init(y:y,gx:gx,gz:gz,kind:k)
    }
}
private struct MathReceipt:Decodable{let s,c,u,w:Double}
private struct Row:Decodable{
    let index:Int,world:CityMotionPose,prior:Floor,raw:PassAssistCommand,input:CityControlsInput,math:MathReceipt,words:[String:String]
}
private struct Trace:Decodable{let name:String;let rows:[Row]}
private struct Oracle:Decodable{
    let schema:Int,head,base,generatorBlob,sourceRevision,sourceTree:String,runtime:Runtime,traces:[Trace]
}
/// Capture actual decoded numeric leaf words from the existing typed
/// motion/control structs, rather than parse a second JSON representation.
private func numericLeaves(_ v:Any,path:String,into result:inout [String:Double]){
    if let x=v as? Double {result[path]=x;return}
    if let x=v as? Int {result[path]=Double(x);return}
    let m=Mirror(reflecting:v)
    if m.displayStyle == .optional {if let child=m.children.first{numericLeaves(child.value,path:path,into:&result)};return}
    if m.displayStyle == .struct {for child in m.children{if let k=child.label{numericLeaves(child.value,path:path+"."+k,into:&result)}}}
}
private func wire(_ row:Row)throws->[String:Double]{
    var result=[String:Double]()
    for (p,v) in [("world",row.world as Any),("prior",row.prior as Any),("raw",row.raw as Any),("input",row.input as Any),("math",row.math as Any)]{numericLeaves(v,path:p,into:&result)}
    // The test must not hide a missing numeric leaf behind a count.
    try require(Set(result.keys)==Set(row.words.keys),"source/typed wire fields differ: missing \(Set(row.words.keys).subtracting(result.keys)) extra \(Set(result.keys).subtracting(row.words.keys))")
    return result
}
private func sourceWord(_ row:Row,_ name:String)throws->Double{
    guard let text=row.words[name],text.utf8.count==16,let value=UInt64(text,radix:16)else{throw DiagnosticError("missing/invalid IEEE source word \(name)")}
    let x=Double(bitPattern:value);try require(x.isFinite,"nonfinite source word");return x
}
@inline(never) private func basis(_ a:Double,_ mx:Double,_ mz:Double,_ trig:PassReferenceTrig)->[Double]{
    let c=trig.cos(a),s=trig.sin(a),u=mx*s-mz*c,w=mx*c+mz*s
    return [s,c,u,w,(-mz*c).addingProduct(mx,s),(mz*s).addingProduct(mx,c),(mx*c).addingProduct(mz,s)]
}
private struct Counts {
    var rows=0,parsedDifferent=0,signedZero=0,sourceMathDifferent=0,pinnedTrigDifferent=0,pinnedBasisDifferent=0,platformBasisDifferent=0,actualSeamDifferent=0,refusals=0
    var firstParsed:String?,firstMath:String?,firstPinnedTrig:String?,firstPinnedBasis:String?,firstPlatform:String?,firstSeam:String?,firstRefusal:String?
}
@main private struct CityX11SeamProbe {
    @MainActor static func main(){do{try run()}catch{print("CITY_X11_PROBE_INFRASTRUCTURE_FAILURE \(error)");exit(1)}}
    @MainActor static func run()throws{
        let args=CommandLine.arguments
        try require(args.count>=5,"usage: probe world-fixture exact-head [--require-linux-baseline|--diagnostic] oracle...")
        let archive=try CityTileArchive(data:Data(contentsOf:URL(fileURLWithPath:args[1])))
        try require(args[3]=="--diagnostic" || args[3]=="--require-linux-baseline","unknown diagnostic mode")
        for path in args.dropFirst(4) {
            let o=try JSONDecoder().decode(Oracle.self,from:Data(contentsOf:URL(fileURLWithPath:path)))
            try require(o.schema==1 && o.head==args[2] && o.base=="f0304aa7234b2401560706f7f3327a3cd17d6f70" &&
                        o.generatorBlob=="6b61687aa124261ec15898bae8cf9aa666ecabc3" && o.runtime.version=="v24.24.0" && o.runtime.v8=="13.6.233.17-node.66" &&
                        o.sourceRevision==CityTileGrid.sourceRevision && o.sourceTree==CityTileGrid.sourceTree,"wrong source/host oracle provenance")
            let canonical=o.runtime.platform=="linux" && o.runtime.arch=="x64"
            try require(canonical || (o.runtime.platform=="darwin" && o.runtime.arch=="arm64"),"unqualified Node platform/architecture")
            print("CITY_X11_PROBE_ORACLE source=\(o.head) runtime=\(o.runtime.platform)/\(o.runtime.arch) \(o.runtime.version) V8=\(o.runtime.v8)")
            var counts=Counts(),focusSeen=false
            for trace in o.traces {
                let bridge=try CityVehicleMotionBridge(archive:archive,referenceTrig:.node24LinuxX64)
                let token=bridge.begin();_=try bridge.admit(CityTileGrid.scopeIDs,lease:token)
                for r in trace.rows {
                    let label=trace.name+"/"+String(r.index),focus=label=="curb-and-slope/43"
                    counts.rows+=1
                    let parsed=try wire(r)
                    var firstWireFields=[String]()
                    for key in r.words.keys.sorted(){let got=parsed[key]!,source=try sourceWord(r,key)
                        if got.bitPattern != source.bitPattern{
                            if got==0 && source==0{counts.signedZero+=1}
                            else{counts.parsedDifferent+=1;let f="\(label) \(key) JS=\(bits(source)) parsed=\(bits(got))";if counts.firstParsed==nil{counts.firstParsed=f};firstWireFields.append(f)}
                        }
                    }
                    let a=try sourceWord(r,"world.body.azimuth"),mx=try sourceWord(r,"world.body.mx"),mz=try sourceWord(r,"world.body.mz")
                    let sin=try sourceWord(r,"math.s"),cos=try sourceWord(r,"math.c"),jsU=try sourceWord(r,"input.observation.body.v"),jsW=try sourceWord(r,"input.observation.body.vx")
                    let jsDirectU=try sourceWord(r,"math.u"),jsDirectW=try sourceWord(r,"math.w")
                    if jsDirectU != jsU || jsDirectW != jsW {counts.sourceMathDifferent+=1;if counts.firstMath==nil{counts.firstMath=label}}
                    let pinned=basis(a,mx,mz,.node24LinuxX64),platform=basis(a,mx,mz,.platform)
                    let pp=basis(r.world.body.azimuth,r.world.body.mx,r.world.body.mz,.node24LinuxX64)
                    if pinned[0] != sin || pinned[1] != cos{counts.pinnedTrigDifferent+=1;if counts.firstPinnedTrig==nil{counts.firstPinnedTrig=label}}
                    if pinned[2] != jsU || pinned[3] != jsW{counts.pinnedBasisDifferent+=1;if counts.firstPinnedBasis==nil{counts.firstPinnedBasis=label}}
                    if platform[2] != jsU || platform[3] != jsW{counts.platformBasisDifferent+=1;if counts.firstPlatform==nil{counts.firstPlatform=label}}
                    var prepared:CityControlsInput?,setupError:String?
                    do {
                        let p=try bridge.prepare(r.world,prior:r.prior.support,command:r.raw,lease:token)
                        prepared = .init(prepared:p,axPrevious:r.input.observation.axPrevious,ayPrevious:r.input.observation.ayPrevious,frontLoad:r.input.observation.frontLoad,rearLoad:r.input.observation.rearLoad)
                    }catch{counts.refusals+=1;setupError=String(describing:error);if counts.firstRefusal==nil{counts.firstRefusal=label+" "+setupError!}}
                    let seamMismatch=prepared.map{$0 != r.input} ?? false
                    if seamMismatch{counts.actualSeamDifferent+=1;if counts.firstSeam==nil{counts.firstSeam=label}}
                    if focus || counts.firstSeam==label || counts.firstPinnedBasis==label || counts.firstPinnedTrig==label || counts.firstRefusal?.hasPrefix(label+" ")==true || !firstWireFields.isEmpty && counts.firstParsed?.hasPrefix(label+" ")==true {
                        focusSeen = focusSeen || focus
                        print("CITY_X11_PROBE_ROW \(label) actualSeamMismatch=\(seamMismatch) refusal=\(setupError ?? "none")")
                        for k in ["world.body.azimuth","world.body.mx","world.body.mz","world.longitudinal","world.frontWheel","world.rearWheel","world.slip","world.yawRate","math.s","math.c","math.u","math.w","input.observation.body.v","input.observation.body.vx","input.observation.body.longitudinal","input.observation.body.lateral"]{
                            print("  \(k) JS=\(r.words[k]!) parsed=\(bits(parsed[k]!))")
                        }
                        print("  exact source words pinned  [sin,cos,u,w,fma-u-left,fma-w-left,fma-w-right] \(pinned.map(bits).joined(separator:" "))")
                        print("  exact source words platform [sin,cos,u,w,fma-u-left,fma-w-left,fma-w-right] \(platform.map(bits).joined(separator:" "))")
                        print("  parsed source words pinned  [sin,cos,u,w,fma-u-left,fma-w-left,fma-w-right] \(pp.map(bits).joined(separator:" "))")
                        for f in firstWireFields.prefix(10){print("  PARSE_DIFFERENCE \(f)")}
                        if let p=prepared {
                            var actual=[String:Double]();numericLeaves(p,path:"input",into:&actual)
                            for k in actual.keys.sorted() where actual[k] != parsed[k] {print("  ACTUAL_SEAM_DIFFERENCE \(k) got=\(bits(actual[k]!)) want=\(bits(parsed[k]!))")}
                            if p.road != r.input.road {print("  ACTUAL_ROAD_DIFFERENCE \(p.road) vs \(r.input.road)")}
                            if p.command != r.input.command {print("  ACTUAL_COMMAND_DIFFERENCE \(p.command) vs \(r.input.command)")}
                        }
                    }
                }
                try require(bridge.retire(token),"probe owner retirement")
            }
            try require(counts.rows>1500 && focusSeen && (!canonical || counts.rows==1656),"missing genuine source focus row or canonical coverage")
            print("CITY_X11_PROBE_SUMMARY runtime=\(o.runtime.platform)/\(o.runtime.arch) rows=\(counts.rows) parsedDifferent=\(counts.parsedDifferent) signedZero=\(counts.signedZero) sourceDirectMathDifferent=\(counts.sourceMathDifferent) pinnedTrigDifferent=\(counts.pinnedTrigDifferent) pinnedBasisDifferent=\(counts.pinnedBasisDifferent) platformBasisDifferent=\(counts.platformBasisDifferent) actualSeamDifferent=\(counts.actualSeamDifferent) refusals=\(counts.refusals)")
            print("CITY_X11_PROBE_FIRST parsed=\(counts.firstParsed ?? "none") directMath=\(counts.firstMath ?? "none") pinnedTrig=\(counts.firstPinnedTrig ?? "none") pinnedBasis=\(counts.firstPinnedBasis ?? "none") platform=\(counts.firstPlatform ?? "none") actualSeam=\(counts.firstSeam ?? "none") refusal=\(counts.firstRefusal ?? "none")")
            if args[3]=="--require-linux-baseline"{
                try require(canonical && counts.rows==1656 && counts.parsedDifferent==0 && counts.sourceMathDifferent==0 && counts.pinnedTrigDifferent==0 && counts.pinnedBasisDifferent==0 && counts.actualSeamDifferent==0 && counts.refusals==0,"Linux canonical baseline not exact")
                print("CITY_X11_LINUX_CANONICAL_EXACT")
            }
        }
        // A diagnostic receipt can contain confirmed differences. It is not
        // a CI parity pass or Apple/native source qualification gate.
        print("CITY_X11_SEAM_DIAGNOSTIC_COMPLETE no thresholds changed; no release/runtime parity claim")
    }
}
