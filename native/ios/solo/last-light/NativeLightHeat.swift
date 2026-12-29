import Foundation

struct LightDriverObservation:Codable {
    let point:LightPoint,azimuth,altitude,groundHeight:Double
    let warp:Int
    let ridge,prototype,away:Bool
}
struct LightHeatRival:Codable,Equatable {
    let id:Int;let x,z,azimuth,v,charge:Double
    let rank,place,pickups,wins:Int
    let out:String
    let pairTarget:Int?
}
struct LightHeatReadout:Codable,Equatable {
    let phase:String,elapsed:Double,alive,revision:Int
    let ringX,ringZ,radius:Double
    let finish:Int?,cells:[Int],cars:[LightHeatRival]
}
/// Exact original offline one-captain heat. Owns only local event/bot values;
/// the real physical City session must provide a valid player observation at
/// each fixed-step. Never teleports or writes player speed, scores or saves.
final class NativeLightHeat {
    private final class Rival {
        let id:Int
        var x,z,azimuth:Double;var v=0.0,charge=9.0,ready=0.0,hit=Double.infinity
        var rank=1,place=0,pickups=0,wins=0
        var out="",born=false,away=false
        var from:LightPoint,pair:Int?,last:Double?,warp:Int?,stamp:Double?,airY:Double?
        var echo:NativeLightEcho?,aim:Int?,think=0.0
        init(id:Int,point:LightPoint,azimuth:Double=0){self.id=id;x=point.x;z=point.z;self.azimuth=azimuth;from=point}
        var point:LightPoint{.init(x:x,z:z)}
    }
    private struct Pair {let id,a,b,target:Int;let until:Double}
    private let course:NativeLightCourse,bots:Bool,random:()->Double
    private var cars=[Rival](),pairs=[Pair](),cells=[Int](),serial=0
    private var center:LightPoint
    private var ring=LightPoint(x:0,z:0),radius=914.0,elapsed=0.0,nextThink=0.0,nextFight=0.0,until=0.0
    private var phase="run",alive:Int,revision=1,finish:Int?
    private var solo:Bool{!bots}
    init(course:NativeLightCourse,bots:Bool,seed:UInt32)throws{
        var state=seed
        let random:()->Double={state=state &* 1664525 &+ 1013904223;return Double(state)/4294967296}
        self.course=course;self.bots=bots;self.random=random;alive=bots ? 10:1
        guard let c=course.nearest(.init(x:(random()-0.5)*480,z:(random()-0.5)*480)) else{throw LightCourseFailure.invalidState}
        center=course.nodes[c].point
        cars=[Rival(id:0,point:.init(x:-3,z:-104))]
        cells=[course.nearest(.init(x:0,z:-240))!]
        if solo{cells += [course.nearest(.init(x:120,z:-360))!,course.nearest(.init(x:-120,z:-240))!]}
        for _ in cells.count..<7 {drop()}
        if bots{
            let first=course.nearest(.init(x:120,z:-120))!
            for id in 4..<13 {
                let index=1+(id-5)%max(1,cells.count-1);let target=id==4 || index>=cells.count ? first : cells[index]
                let node=course.nodes[target]
                let entryID:Int,entry:LightPoint
                if id==4{entry = .init(x:10,z:-122);entryID=course.nearest(entry)!}
                else{entryID=node.links[Int(random()*Double(node.links.count))];entry=course.nodes[entryID].point}
                let p=Rival(id:id,point:entry)
                p.born=true;p.aim=target;p.think=2
                let pace=20.7+random()*5.8
                p.azimuth=atan2(node.x-p.x,p.z-node.z)
                p.echo=NativeLightEcho(id:id,x:p.x,z:p.z,azimuth:p.azimuth,v:0,pace:pace,rank:1,paired:false,next:target,prev:entryID)
                cars.append(p)
            }
            for i in cars.indices{
                let p=cars[i];if p.id<4{continue}
                var j=0,stagger=0
                while j<i {
                    if sq(cars[j].point,p.point)<36{
                        p.x+=sin(p.azimuth)*9;p.z-=cos(p.azimuth)*9;j=0;stagger+=1
                        if stagger>100{throw LightCourseFailure.invalidState}
                    }else{j+=1}
                }
                p.echo?.x=p.x;p.echo?.z=p.z
            }
        }
    }
    private func sq(_ a:LightPoint,_ b:LightPoint)->Double{NativeLightCourse.sq(a,b)}
    private func dist(_ a:LightPoint,_ b:LightPoint)->Double{sqrt(sq(a,b))}
    private func clamp(_ n:Double,_ a:Double,_ b:Double)->Double{min(b,max(a,n))}
    private func rival(_ id:Int)->Rival?{cars.first{$0.id==id}}
    private func target(_ p:Rival)->Int?{finish ?? pairs.first(where:{$0.id==p.pair})?.target}
    private func drop(){
        var choice:Int?,best = -1.0
        for _ in 0..<35{
            let q=course.nodes[Int(random()*Double(course.nodes.count))]
            if sq(q.point,ring)>(radius-28)*(radius-28) || cells.contains(q.id){continue}
            if elapsed==0,abs(q.x)<=120,abs(q.z+180)<=210{continue}
            var spacing=Double.infinity
            for id in cells{spacing=min(spacing,sq(course.nodes[id].point,q.point))}
            for p in cars where p.place==0{spacing=min(spacing,sq(p.point,q.point)*5)}
            if spacing>best{best=spacing;choice=q.id}
        }
        if let choice{cells.append(choice)}
    }
    private func challenger(_ p:Rival)->Rival?{
        guard p.pair==nil,p.place==0,phase=="run",p.ready<=elapsed else{return nil}
        var nearest:Rival?,range=48.0*48
        for q in cars where q !== p && q.place==0 && q.pair==nil && q.ready<=elapsed && q.born{
            let d=sq(p.point,q.point);if d<=range{range=d;nearest=q}
        }
        return nearest
    }
    private func destination(_ contenders:[Rival],final:Bool=false)->Int?{
        let length=final ? 455:275+random()*230
        var best = -Double.infinity,goal:Int?
        for n in course.nodes{
            let r=radius-(final ? 10:min(125,radius*0.24))
            if sq(n.point,ring)>r*r{continue}
            var near=Double.infinity,far=0.0
            for c in contenders{let d=dist(c.point,n.point);near=min(near,d);far=max(far,d)}
            let score = -abs(0.5*(near+far)-length)-1.4*(far-near)-4*max(0,180-near)+random()*82
            if score>best{best=score;goal=n.id}
        }
        return goal
    }
    @discardableResult func challenge(_ id:Int=0,ai:Bool=false)->Bool{
        guard let a=rival(id),let b=challenger(a),a.born,!(ai && b.id<4 && elapsed<10),let goal=destination([a,b])else{return false}
        serial+=1;a.hit = .infinity;b.hit = .infinity;a.pair=serial;b.pair=serial
        pairs.append(.init(id:serial,a:a.id,b:b.id,target:goal,until:elapsed+40));revision+=1
        return true
    }
    private func increase(_ p:Rival){p.rank=min(5,p.rank+1);p.pickups+=1;p.charge=9}
    private func eliminate(_ p:Rival,_ reason:String){
        guard p.place==0 else{return};p.place=alive;alive-=1;p.out=reason;revision+=1
    }
    private func final(){
        phase="dash";finish=destination(cars.filter{$0.place==0},final:true);until=elapsed+53
        for p in cars{p.hit = .infinity;p.charge=9;p.pair=nil}
        pairs.removeAll();cells.removeAll();revision+=1
    }
    private func victory(_ p:Rival){
        for q in cars where q !== p && q.place==0{eliminate(q,"finish")}
        p.place=1;phase="done";revision+=1
    }
    private func collapse(){
        func ease(_ n:Double)->Double{n<=0 ? 0:n>=1 ? 1:n*n*(3-2*n)}
        let a=ease((elapsed-11)/35),b=ease((elapsed-54)/37),c=ease((elapsed-98)/36)
        let progress=0.32*a+0.38*b+0.30*c
        ring = .init(x:center.x*progress,z:center.z*progress);radius=914-259*a-242*b-161*c
    }
    private func think(_ p:Rival){
        guard let echo=p.echo else{return}
        if elapsed<p.think && (p.aim != echo.next || sq(p.point,course.nodes[p.aim!].point)>17*17){return}
        p.think=elapsed+0.78+random()*0.4
        var best=Double.infinity,aim:Int?,r:Rival?
        for q in cars where q !== p && q.place==0 && q.pair==nil{
            let d=sq(p.point,q.point)*(0.91+0.25*random())
            if d<best{best=d;r=q}
        }
        for n in cells{
            let d=sq(p.point,course.nodes[n].point)*(0.39+Double(p.rank)*0.28)
            if d<best{best=d;aim=n}
        }
        if (aim==nil && r==nil) || sq(p.point,ring)>(radius-60)*(radius-60){aim=course.nearest(ring)}
        else if aim==nil,let r{aim=course.nearest(r.point)}
        if aim==echo.next,sq(p.point,course.nodes[echo.next].point)<16*16{
            let links=course.nodes[echo.next].links;aim=links[Int(random()*Double(links.count))]
        }
        p.aim=aim
    }
    private func observe(_ o:LightDriverObservation?,_ p:Rival)->Bool{
        guard let o,[o.point.x,o.point.z,o.altitude,o.groundHeight,o.azimuth].allSatisfy({$0.isFinite}),
              abs(o.point.x)<=1080,abs(o.point.z)<=1080, o.warp>=0 else{
            if elapsed>2.5{eliminate(p,"left")};return false
        }
        p.away=o.away
        if !p.born{
            if dist(o.point,p.point)>35{if elapsed>2.5{eliminate(p,"left")};return false}
            p.warp=o.warp;p.born=true
        }
        let span=elapsed-(p.stamp ?? 0)
        if o.ridge || o.prototype || o.warp != p.warp || dist(o.point,p.point)>14+min(0.6,span)*155{
            eliminate(p,"left");return false
        }
        p.stamp=elapsed;p.x=o.point.x;p.z=o.point.z;p.airY=abs(o.altitude-o.groundHeight)
        p.azimuth=atan2(sin(o.azimuth),cos(o.azimuth))
        return true
    }
    private func crossing(_ a:LightPoint,_ b:LightPoint,_ goal:LightPoint,_ radius:Double)->Double{
        func wrap(_ n:Double)->Double{n-2160*floor((n+1080)/2160)}
        let u=wrap(a.x-goal.x),v=wrap(a.z-goal.z),x=wrap(b.x-a.x),z=wrap(b.z-a.z)
        let d=x*x+z*z,c=u*u+v*v-radius*radius
        if c<=0{return 0};if d==0{return -1}
        let dot=u*x+v*z
        if dot>=0 || dot*dot<d*c{return -1}
        let t=(-dot-sqrt(max(0,dot*dot-d*c)))/d
        return t<=1 ? t:-1
    }
    /// Real event cadence is one 1/30 s substep from the existing game owner.
    /// No hidden timer; no all-game admission on a synthetic test trace.
    func step(observation:LightDriverObservation?,geometry:(Int,Double,Double)->LightArcSite?)throws{
        let dt=1.0/30
        if phase=="done"{return}
        elapsed+=dt;let time=elapsed,isFinal=phase=="dash"
        if !isFinal{collapse()}
        var first:Rival?,closest:Rival?,best=Double.infinity,shortest=Double.infinity
        for p in cars{
            if p.place != 0{continue}
            p.from=p.point;let aim=target(p)
            if p.id<4{if !observe(observation,p){continue}}
            else{
                if aim==nil{think(p)}
                guard var echo=p.echo,let dest=aim ?? p.aim else{throw LightCourseFailure.invalidState}
                echo.rank=p.rank;echo.paired=p.pair != nil
                try course.drive(&echo,target:dest,dt:dt,required:aim != nil || p.charge<9,geometry:{x,z in geometry(p.id,x,z)})
                p.echo=echo;p.x=echo.x;p.z=echo.z;p.azimuth=echo.azimuth;p.v=echo.v
            }
            if p.place != 0{continue}
            if !isFinal{
                let outside=dist(p.point,ring)-radius
                p.charge=clamp(p.charge+dt*(outside>0 ? -1-min(0.72,outside/320):0.62),0,9)
                if p.charge==0{eliminate(p,"storm");continue}
                if p.airY==nil || p.airY!<4 {
                    for i in cells.indices.reversed(){
                        if crossing(p.from,p.point,course.nodes[cells[i]].point,10)<0{continue}
                        cells.remove(at:i);increase(p);revision+=1;break
                    }
                }
            }
            if let aim {
                let goal=course.nodes[aim].point,fraction=crossing(p.from,p.point,goal,11)
                if fraction>=0,!p.away,p.airY==nil || p.airY!<4{
                    let previous=p.last ?? time-dt
                    let when=previous+(time-previous)*fraction
                    p.hit=min(p.hit,when)
                }
                if isFinal {
                    if p.hit<best{best=p.hit;first=p}
                    let d=sq(p.point,goal);if d<shortest{shortest=d;closest=p}
                }
            }
            p.last=time
        }
        if !isFinal{
            for i in pairs.indices.reversed(){
                let pair=pairs[i],a=rival(pair.a)!,b=rival(pair.b)!,goal=course.nodes[pair.target].point
                let seen=min(a.hit,b.hit)
                if a.place==0,b.place==0,time<seen+0.16,time<pair.until{continue}
                let winner=a.place != 0 ? b:b.place != 0 ? a:a.hit != b.hit ? (a.hit<b.hit ? a:b):(sq(a.point,goal)<sq(b.point,goal) ? a:b)
                let loser=winner===a ? b:a
                eliminate(loser,"duel")
                if winner.place==0{winner.wins+=1;increase(winner);winner.ready=time+3.8}
                a.pair=nil;b.pair=nil;a.hit = .infinity;b.hit = .infinity;pairs.remove(at:i)
            }
        }
        if solo{
            let car=cars[0]
            if car.place != 0 || time >= (isFinal ? until:90){
                if car.place==0{eliminate(car,"timeout")};phase="done";revision+=1
            }else if isFinal,let first{victory(first)}
            else if !isFinal,car.pickups>=3{final()}
            return
        }
        if alive<=1{
            if let p=cars.first(where:{$0.place==0}){victory(p)}else{phase="done"};return
        }
        if isFinal{
            if let first,time>=best+0.16{victory(first)}
            else if time>until,let closest{victory(closest)}
            return
        }
        let chase=time>=140 || alive<=3
        if chase,!pairs.contains(where:{$0.a<4 || $0.b<4}){final();return}
        if time>=nextThink{
            nextThink=time+0.5
            for i in cells.indices.reversed(){if sq(course.nodes[cells[i]].point,ring)>(radius-14)*(radius-14){cells.remove(at:i)}}
            if Double(cells.count)<ceil(radius/144){drop()}
        }
        if time>=nextFight,time<136{
            nextFight=time+0.47
            if time>6{for p in cars where p.id>=4 && p.place==0 && p.pair==nil{_=challenge(p.id,ai:true)}}
        }
    }
    /// Only the outer offline entry may end the heat when its captain
    /// leaves. No remaining bot can continue scoring in free drive.
    func endIfCaptainOut(){
        if cars[0].place != 0 {phase="done"}
    }
    // Read-only local cue context; never exposes mutable Rival references.
    var captainContext:LightCaptainContext {
        let p=cars[0],pair=pairs.first{$0.id==p.pair}
        return .init(ready:p.ready,goal:target(p),deadline:pair?.until ?? (finish == nil ? 140:until),
                     opponent:pair.map{$0.a==0 ? $0.b:$0.a},incoming:pair?.b==0,
                     nearby:challenger(p)?.id)
    }
    var phaseName:String{phase}
    var elapsedTime:Double{elapsed}
    var captainProgress:(place:Int,out:String,wins:Int,pickups:Int){
        let p=cars[0];return(p.place,p.out,p.wins,p.pickups)
    }
    var readout:LightHeatReadout {
        .init(phase:phase,elapsed:elapsed,alive:alive,revision:revision,ringX:ring.x,ringZ:ring.z,radius:radius,finish:finish,cells:cells,cars:cars.map{p in
            .init(id:p.id,x:p.x,z:p.z,azimuth:p.azimuth,v:p.v,charge:p.charge,rank:p.rank,place:p.place,pickups:p.pickups,wins:p.wins,out:p.out,pairTarget:pairs.first(where:{$0.id==p.pair})?.target)
        })
    }
}

struct LightCaptainContext:Equatable {let ready:Double;let goal:Int?;let deadline:Double;let opponent:Int?;let incoming:Bool;let nearby:Int?}
