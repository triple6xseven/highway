import Foundation
@MainActor enum BasslineQuietGPUDrive {
    enum Fault:Error{case refused(String)}
    struct Expected:Decodable{let ground:GroundedPassState,history:GroundedRideHistory}
    struct World:Decodable{let x,y,z:Double}
    struct Trial:Decodable{struct Step:Decodable{let rawCommand,command:PassAssistCommand,expected:Expected,world:World};struct Summary:Decodable{let ticks,hits,score,bestChain,penalizedTicks:Int};let steps:[Step],summary:Summary}
    static func require(_ yes:@autoclosure ()throws->Bool,_ message:String)throws{if try !yes(){throw Fault.refused(message)}}
    static func run(_ root:URL,observe:(ZxcSportTouchBinding,Int)throws->Void)throws {
        let d=try JSONDecoder().decode(Trial.self,from:Data(contentsOf:root.appendingPathComponent("route16-attack-drift.json"))),route=try NativeDownhillPracticeRoute(index:16,layout:2,direction:1),b=try ZxcSportTouchBinding(practiceRoute:route,objective:.attack)
        // Independent source visual component only. No fake product ghost
        // rendering capability, no public menu/Stage, no audio input.
        try require(!b.ghostRenderingAvailable,"no product ghost GPU authority")
        let heading=CGRect(x:56,y:8,width:214,height:46),viewport=CGRect(x:0,y:0,width:896,height:414),safe=CGRect(x:56,y:8,width:784,height:377),chrome=[heading,CGRect(x:656,y:8,width:184,height:28),CGRect(x:56,y:353,width:180,height:32),CGRect(x:656,y:341,width:184,height:44)],pad=NativeInputPoint(x:120,y:120)
        guard let h=b.attachForHostTest()else{throw Fault.refused("binding attach")};b.foregrounded();b.focusGained();try require(b.certifyLayoutForHostTest(viewport:viewport,safe:safe,occupied:chrome,heading:heading),"certified original digital layout");try observe(b,0);try require(b.resume(),"actual Resume");guard let e=b.frameLease else{throw Fault.refused("lease")};_=b.frame(at:0,lease:e);h.newPrimary(e);guard let gas=h.begin(.gas,pad,e),let brake=h.begin(.brake,pad,e),let hand=h.begin(.handbrake,pad,e)else{throw Fault.refused("digital receipts")}
        var steer:NativeTouchReceipt?,last=0.0,raw=Data()
        for (i,s) in d.steps.enumerated(){let q=s.rawCommand,t=i+1;try require([Double(-1),0,1].contains(q.steer)&&[Double(0),1].contains(q.throttle)&&[Double(0),1].contains(q.brake)&&[Double(0),1].contains(q.handbrake) && !q.nitro,"original digital command")
            if q.steer != last{if let r=steer{h.end(r,.ended,nil,e)};steer=q.steer<0 ? h.begin(.left,pad,e):q.steer>0 ? h.begin(.right,pad,e):nil};h.move(gas,.init(x:120,y:60+60*q.throttle),nil,e);h.move(brake,.init(x:120,y:60+60*q.brake),nil,e);h.move(hand,.init(x:120,y:60+60*q.handbrake),nil,e);last=q.steer
            let a=b.frame(at:Double(t)/120,lease:e),p=a.state.pose;try require(a.committedTicks==1&&p.practiceRoute==route && !p.airborne&&abs(p.s-s.expected.ground.motion.s)<1e-6&&abs(p.lateral-s.expected.ground.motion.x)<1e-6&&abs(p.x-s.world.x)<1e-6&&abs(p.y-s.world.y)<1e-6&&abs(p.z-s.world.z)<1e-6,"actual original committed digital pose \(t)");raw.append(contentsOf:try NativeDownhillTrialRun.packed(q));try observe(b,t)
        }
        guard let trial=b.trial,let result=trial.result else{throw Fault.refused("actual terminal")};let x=d.summary;try require(result.valid&&result.ticks==x.ticks&&result.hits==x.hits&&result.score==x.score&&result.bestChain==x.bestChain&&result.correctedTicks==x.penalizedTicks&&b.frameLease==nil,"actual terminal receipt");let tape=try trial.attackTape(),wire=try JSONSerialization.jsonObject(with:tape.originalJSON) as! [String:Any],original=try JSONSerialization.jsonObject(with:Data(contentsOf:root.appendingPathComponent("route16-attack-drift.attack.json"))) as! NSDictionary;try require(Data(base64Encoded:wire["inputs"] as! String)==raw && (wire as NSDictionary)==original,"exact original raw held input wire");b.leave();print("BASSLINE_QUIET_VISUAL_COMPONENT_REAL_DIGITAL_PASS",result.ticks,result.score,result.correctedTicks)
    }
}
