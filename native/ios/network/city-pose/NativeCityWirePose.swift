import Foundation
import CoreFoundation

/// Exact cg4-a41 ordinary City pose codec. Ridge/prototype payloads require
/// their real world/route admission and are refused by this narrow owner.
struct NativeCityWirePose:Codable,Equatable {
    var x=0.0,z=0.0,altitude=0.0,azimuth=0.0,mx=0.0,mz=0.0,slip=0.0,steer=0.0
    var pitch=0.0,roll=0.0,airPitch=0.0,airY=0.0,strut=0.0,airV=0.0
    var brake=0.0,nitro=0.0,impact=0.0,afterglow=0.0,tumbleRoll=0.0,tumblePitch=0.0
    var adrenaline=false
    static let version="cg4-a41"
    static let maximumInputBytes=32_768
    static let bounds:[ClosedRange<Double>]=[
        -1080...1080,-1080...1080,-15...205,-3.15...3.15,-145...145,-145...145,-3.15...3.15,-1...1,
        -0.8...0.8,-0.8...0.8,-1...1,0...140,-0.14...0.09,-110...110,0...1,0...1,0...1,0...1]
    var fields:[Double]{[x,z,altitude,azimuth,mx,mz,slip,steer,pitch,roll,airPitch,airY,strut,airV,brake,nitro,impact,afterglow]}
    static func decode(_ words:[Int64])->Self?{
        guard let flag=words.first,(0...7).contains(flag) else{return nil}
        let rolling=flag&2 != 0,pitching=flag&4 != 0
        guard words.count==19+(rolling ? 1:0)+(pitching ? 1:0)else{return nil}
        var v=[Double]();v.reserveCapacity(18)
        for (i,bound) in bounds.enumerated(){
            let w=words[i+1];let d=Double(w)/1000
            guard abs(d)<1e9,bound.contains(d)else{return nil};v.append(d)
        }
        let r=rolling ? words[19]:0,p=pitching ? words[19+(rolling ? 1:0)]:0
        guard (-3142...3142).contains(r),(-3142...3142).contains(p)else{return nil}
        return .init(x:v[0],z:v[1],altitude:v[2],azimuth:v[3],mx:v[4],mz:v[5],slip:v[6],steer:v[7],pitch:v[8],roll:v[9],airPitch:v[10],airY:v[11],strut:v[12],airV:v[13],brake:v[14],nitro:v[15],impact:v[16],afterglow:v[17],tumbleRoll:Self.clamp(Double(r)/1000,-Double.pi,Double.pi),tumblePitch:Self.clamp(Double(p)/1000,-Double.pi,Double.pi),adrenaline:flag&1 != 0)
    }
    static func clamp(_ x:Double,_ lo:Double,_ hi:Double)->Double{min(hi,max(lo,x))}
    static func wrap(_ x:Double)->Double{x-2160*floor((x+1080)/2160)}
    static func angle(_ x:Double)->Double{atan2(sin(x),cos(x))}
    // JS Math.round ties toward +infinity, not away from zero. Never
    // manufacture integer values for invalid/unrepresentable local state.
    func encode(parked:Bool=false)->[Int64]? {
        let v=fields
        guard zip(v,Self.bounds).allSatisfy({$0.0.isFinite && $0.1.contains($0.0)}),
              tumbleRoll.isFinite,tumblePitch.isFinite else{return nil}
        func round(_ x:Double)->Int64{let n=x*1000,f=floor(n);return Int64(f+(n-f>=0.5 ? 1:0))}
        let r=round(Self.clamp(tumbleRoll,-Double.pi,Double.pi)),p=round(Self.clamp(tumblePitch,-Double.pi,Double.pi))
        let flag=(adrenaline ? 1:0)|(r != 0 ? 2:0)|(p != 0 ? 4:0)
        var words=[Int64(flag)];words.reserveCapacity(21)
        for (i,d) in v.enumerated(){words.append(parked && [4,5,13,15,17].contains(i) ? 0:round(d))}
        if r != 0{words.append(r)};if p != 0{words.append(p)}
        return words
    }
}
enum NativeCityPoseFailure:Error {case malformed,foreign,unsupported,stale}
struct NativeCityPosePacket {
    let rideID:UInt32
    let seat:Int
    let seq,warp:Int64
    let pose:NativeCityWirePose
    let words:[Int64]
    let halo,tread,clock:Int64?
    fileprivate init(rideID:UInt32,seat:Int,seq:Int64,warp:Int64,pose:NativeCityWirePose,words:[Int64],halo:Int64?,tread:Int64?,clock:Int64?){
        self.rideID=rideID;self.seat=seat;self.seq=seq;self.warp=warp;self.pose=pose;self.words=words
        self.halo=halo;self.tread=tread;self.clock=clock
    }
    static func integer(_ value:Any?)->Int64? {
        guard let n=value as? NSNumber,CFGetTypeID(n) != CFBooleanGetTypeID()else{return nil}
        let d=n.doubleValue
        guard d.isFinite,d==d.rounded(.towardZero),abs(d)<=9_007_199_254_740_991 else{return nil}
        return Int64(d)
    }
    private static func boundedJSON(_ text:String)->Bool {
        var depth=0,quoted=false,escaped=false
        for b in text.utf8 {
            if quoted {
                if escaped{escaped=false}else if b==92{escaped=true}else if b==34{quoted=false}
            }else if b==34{quoted=true}
            else if b==91 || b==123 {depth+=1;if depth>8{return false}}
            else if b==93 || b==125 {depth-=1;if depth<0{return false}}
        }
        return !quoted && depth==0
    }
    /// Transport supplies an already admitted seat. Payload via never
    /// overrides a host's inbound seat; a guest accepts only its host hop
    /// and a forwarded seat from that already admitted game's roster.
    static func decode(_ text:String,rideID:UInt32,host:Bool,from:Int,roster:Set<Int>)throws->Self {
        guard text.utf8.count<=NativeCityWirePose.maximumInputBytes,text.utf16.count<=8192,boundedJSON(text),
              let o=(try? JSONSerialization.jsonObject(with:Data(text.utf8))) as? [String:Any],
              o["type"] as? String=="cityPose",o["version"] as? String==NativeCityWirePose.version,
              integer(o["id"])==Int64(rideID)else{throw NativeCityPoseFailure.foreign}
        let seat:Int
        if host{guard (1...3).contains(from)else{throw NativeCityPoseFailure.foreign};seat=from}
        else {
            guard from==0 else{throw NativeCityPoseFailure.foreign}
            if let raw=o["via"],!(raw is NSNull) {
                guard let p=integer(raw),(0...3).contains(p) else{throw NativeCityPoseFailure.foreign};seat=Int(p)
            }else{seat=0}
        }
        guard roster.contains(seat),let seq=integer(o["seq"]),seq>0,let warp=integer(o["warp"]),(0...100_000_000).contains(warp),
              let array=o["car"] as? [Any],(19...24).contains(array.count)else{throw NativeCityPoseFailure.malformed}
        let words=array.compactMap{integer($0)}
        guard words.count==array.count,let pose=NativeCityWirePose.decode(words)else{throw NativeCityPoseFailure.unsupported}
        // Host clocks are inspection only; not a new local simulation or
        // physical timing authority. Invalid cosmetic extensions ignored.
        let clock=(!host && seat==0) ? integer(o["clock"]).flatMap{(0...10_000_000_000).contains($0) ? $0:nil}:nil
        return .init(rideID:rideID,seat:seat,seq:seq,warp:warp,pose:pose,words:words,halo:integer(o["halo"]),tread:integer(o["tread"]),clock:clock)
    }
}
