import Foundation
import CoreFoundation

/// An intentionally narrow, source-pinned legacy open City guest lobby.
/// This validates the selected host's *claim*, not friendship, a compatible
/// physical world, a driving permit, leaderboard authority or driver identity.
enum NativeOnlineLobbyWire {
    static let drive="drive2-3.1.1.1.2.1.2-air2-zxc2-tune2-drive3-end2-support2-sport2-contact2-body2-crest2-pivot2-taxi2-rejoin2-catch3"
    static let city="cg4-a41"
    static let compatibility="1/"+drive+"/2/"+city
    struct Driver:Equatable {
        let nick:String
        let hero,variant,paint,rim:Int
        let stripe:Bool
        init?(nick:String,hero:Int,variant:Int,paint:Int,rim:Int,stripe:Bool){
            guard (1...14).contains(nick.unicodeScalars.count),nick==nick.trimmingCharacters(in:.whitespacesAndNewlines),
                  nick.unicodeScalars.allSatisfy({let v=$0.value;return !(v<32||(127...159).contains(v)||(0x202a...0x202e).contains(v)||(0x2066...0x2069).contains(v))}),
                  (0...2).contains(hero),(0...32).contains(variant),(0...6).contains(paint),(0...3).contains(rim)else{return nil}
            self.nick=nick;self.hero=hero;self.variant=variant;self.paint=paint;self.rim=rim;self.stripe=stripe
        }
        fileprivate var json:[String:Any]{["nick":nick,"hero":hero,"variant":variant,"paint":paint,"rim":rim,"stripe":stripe]}
    }
    struct Preview:Equatable {
        let rideID:UInt32
        let driver:Driver
    }
    struct Profile:Equatable {
        let driver:Driver
        /// Claimed identifier, not verified account or friend identity.
        let claimedDriverID:String
    }
    enum Packet:Equatable {
        case preview(Preview),allow,profile(Profile),rules(revision:Int64)
        case refused,driving,ignored
    }
    private static func integer(_ value:Any?,_ lo:Int64,_ hi:Int64)->Int64?{
        guard let n=value as? NSNumber,CFGetTypeID(n) != CFBooleanGetTypeID()else{return nil}
        let d=n.doubleValue
        guard d.isFinite,d.rounded(.towardZero)==d,d>=Double(lo),d<=Double(hi) else{return nil}
        return Int64(d)
    }
    private static func bool(_ value:Any?)->Bool?{
        guard let n=value as? NSNumber,CFGetTypeID(n)==CFBooleanGetTypeID()else{return nil};return n.boolValue
    }
    private static func profile(_ value:Any?)->Driver?{
        guard let d=value as? [String:Any],let nick=d["nick"] as? String,
              let hero=integer(d["hero"],0,2),let variant=integer(d["variant"],0,32),
              let paint=integer(d["paint"],0,6),let rim=integer(d["rim"],0,3),
              let stripe=bool(d["stripe"])else{return nil}
        return .init(nick:nick,hero:Int(hero),variant:Int(variant),paint:Int(paint),rim:Int(rim),stripe:stripe)
    }
    /// Current exact normalized City/Sport/clear subset. Deliberately refuse
    /// unknown worlds, weather, extra seats, handling, rule changes and challenge.
    private static func rules(_ value:Any?)->Bool{
        guard let d=value as? [String:Any],integer(d["length"],-5,-5)==(-5),integer(d["lives"],1,1)==1,
              bool(d["traffic"])==false,bool(d["abyss"])==false,bool(d["collisions"])==true,
              d["physics"] as? String=="sport",
              d["weather"]==nil || d["weather"] as? String=="clear",
              d["challenge"]==nil || bool(d["challenge"])==false else{return false}
        let keys:Set<String>=["length","lives","traffic","abyss","collisions","physics","weather","challenge"]
        return Set(d.keys).isSubset(of:keys)
    }
    private static func uint(_ value:Any?)->UInt32?{
        integer(value,0,Int64(UInt32.max)).map(UInt32.init)
    }
    static func decode(_ raw:String)->Packet?{
        guard raw.utf16.count<=8_192,raw.utf8.count<=32_768,DuplicateFreeJSON(raw).valid,
              let d=(try? JSONSerialization.jsonObject(with:Data(raw.utf8))) as? [String:Any],let type=d["type"] as? String else{return nil}
        switch type {
        case "preview":
            guard let x=d["data"] as? [String:Any],
                  integer(x["openRide"],1,1)==1,let ride=uint(x["rideId"]),
                  x["compat"] as? String==compatibility,
                  integer(x["size"],1,1)==1,integer(x["max"],2,2)==2,
                  rules(x["rules"]),let who=profile(x["driver"]) else{return nil}
            return .preview(.init(rideID:ride,driver:who))
        case "allow":
            guard integer(d["seat"],1,1)==1,integer(d["party"],1,1)==1,Set(d.keys)==["type","seat","party"] else{return nil}
            return .allow
        case "deny","busy":return .refused
        case "rules":
            guard rules(d["data"]),let rev=integer(d["revision"],0,9_007_199_254_740_991)else{return nil}
            return .rules(revision:rev)
        case "profile":
            guard integer(d["pause"],1,1)==1,integer(d["sky"],2,2)==2,
                  d["city"] as? String==city,d["drive"] as? String==drive,
                  integer(d["fleet"],33,33)==33,bool(d["arcade"])==true,
                  let id=d["driverId"] as? String,id.utf8.count==32,
                  id.utf8.allSatisfy({(48...57).contains($0)||(97...102).contains($0)}),
                  let who=profile(d["data"]) else{return nil}
            return .profile(.init(driver:who,claimedDriverID:id))
        case "live","cityPose","cityHit","cityMove","cityMeet","cityDuel","citySky","start","prepare","state","away":
            return .driving
        default:return .ignored
        }
    }
    /// Exact existing LanLink.knock public open-ride shape, no invented profile
    /// capability message, invitation, or fake world compatibility reply.
    static func knock(ride:UInt32,driver:Driver)->String?{
        let d:[String:Any]=["type":"knock","party":1,"openRide":1,"rideId":Int64(ride),"data":driver.json]
        guard let b=try? JSONSerialization.data(withJSONObject:d,options:[.sortedKeys,.withoutEscapingSlashes])else{return nil}
        return String(data:b,encoding:.utf8)
    }
}

/// Foundation and browsers may resolve duplicate keys differently. A bounded
/// structural scanner rejects all duplicate object keys before Foundation parse.
/// Only structural/security limits; Foundation still validates actual JSON.
private struct DuplicateFreeJSON {
    let valid:Bool
    init(_ raw:String){var s=Scan(bytes:Array(raw.utf8));valid=s.value(0)&&s.done()}
    private struct Scan {
        let bytes:[UInt8];var i=0,nodes=0
        mutating func space(){while i<bytes.count && [UInt8(32),9,10,13].contains(bytes[i]){i+=1}}
        mutating func done()->Bool{space();return i==bytes.count}
        mutating func take(_ c:UInt8)->Bool{space();guard i<bytes.count,bytes[i]==c else{return false};i+=1;return true}
        mutating func string()->String?{
            space();guard i<bytes.count,bytes[i]==34 else{return nil}
            let start=i;i+=1
            while i<bytes.count{
                let b=bytes[i];i+=1
                if b==92 {guard i<bytes.count else{return nil};i+=1}
                else if b==34{
                    return (try? JSONSerialization.jsonObject(with:Data(bytes[start..<i]),options:[.fragmentsAllowed])) as? String
                }
                else if b<32{return nil}
            }
            return nil
        }
        mutating func value(_ depth:Int)->Bool{
            nodes+=1;guard depth<=8,nodes<=512 else{return false};space();guard i<bytes.count else{return false}
            if bytes[i]==123{
                i+=1;if take(125){return true};var keys=Set<String>()
                repeat{
                    guard let key=string(),keys.insert(key).inserted,take(58),value(depth+1)else{return false}
                    if take(125){return true}
                }while take(44)
                return false
            }
            if bytes[i]==91{
                i+=1;if take(93){return true}
                repeat{guard value(depth+1)else{return false};if take(93){return true}}while take(44)
                return false
            }
            if bytes[i]==34{return string() != nil}
            let start=i
            while i<bytes.count && ![UInt8(32),9,10,13,44,93,125].contains(bytes[i]){i+=1}
            guard i>start else{return false}
            return (try? JSONSerialization.jsonObject(with:Data(bytes[start..<i]),options:[.fragmentsAllowed])) != nil
        }
    }
}
