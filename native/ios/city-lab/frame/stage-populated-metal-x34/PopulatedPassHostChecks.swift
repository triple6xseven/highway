import Foundation
private enum Failure:Error {case unexpected,cut}
@main struct PopulatedPassHostChecks {
    @MainActor static func main()throws {
        let expected:[CityX34OpaqueLayer]=[.playerOpaque,.parked,.buildingsNear,.palms,.streetOpaque,.movingTraffic,.terrainInner,.buildingsFade,.terrainOuter,.skyline,.sky]
        for order in [CityX33TransparentOrder.glowThenOptics,.opticsThenGlow] {
            for fail in -1..<13 {
                var log:[String]=[],current=true,opened=0,closed=0,calls=0
                let token=UUID()
                func entry(_ name:String,_ encoder:UUID,_ count:Int)throws->Int {
                    guard encoder==token else{throw Failure.unexpected}
                    log.append(name);let n=calls;calls+=1
                    if n==fail {current=false}
                    return count
                }
                do {
                    let result=try CityX34SharedPassTransaction.encode(current:{current},preflight:{log.append("preflight")},transparentOrder:order,
                        open:{opened+=1;return token},close:{e in precondition(e==token);closed+=1},
                        opaque:{layer,e in try entry(String(describing:layer),e,layer == .playerOpaque ? 5:(layer == .sky ? 1:0))},
                        streetGlow:{try entry("streetGlow",$0,1)},playerOptics:{try entry("playerOptics",$0,1)})
                    guard fail == -1,opened==1,closed==1,result.opaque.count==11,result.opaque.first==5,result.opaque.last==1,
                          result.streetGlow==1,result.playerOptics==1 else{throw Failure.unexpected}
                    let alpha=order == .glowThenOptics ? ["streetGlow","playerOptics"]:["playerOptics","streetGlow"]
                    guard log==["preflight"]+expected.map{String(describing:$0)}+alpha else{throw Failure.unexpected}
                } catch CityX33SharedPassFailure.stale {
                    guard fail>=0,calls==fail+1,opened==1,closed==1 else{throw Failure.unexpected}
                }
            }
        }
        var open=0
        do {
            _=try CityX34SharedPassTransaction.encode(current:{true},preflight:{throw Failure.cut},transparentOrder:.glowThenOptics,
                open:{open+=1;return 0},close:{_ in},opaque:{_,_ in 0},streetGlow:{_ in 0},playerOptics:{_ in 0})
            throw Failure.unexpected
        } catch Failure.cut {guard open==0 else{throw Failure.unexpected}}
        var close=0
        do {
            _=try CityX34SharedPassTransaction.encode(current:{true},preflight:{},transparentOrder:.glowThenOptics,
                open:{return 0},close:{_ in close+=1},opaque:{_,_ in 4},streetGlow:{_ in 0},playerOptics:{_ in 0})
            throw Failure.unexpected
        } catch CityX33SharedPassFailure.invalidCount {guard close==1 else{throw Failure.unexpected}}
        print("X34_POPULATED_PASS_HOST_GREEN both transparent orders, 26 layer cuts, preflight refusal, fixed player count")
    }
}
