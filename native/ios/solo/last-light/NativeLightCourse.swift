import Foundation

struct LightPoint:Codable,Equatable {var x,z:Double}
struct LightNode:Codable,Equatable {let id:Int;let x,z:Double;let links:[Int];var point:LightPoint{.init(x:x,z:z)}}
enum LightCourseFailure:Error{case invalidGraph,invalidState,unqualifiedSite}
/// Source BFS order and per-node original link order are part of AI parity.
/// One cached distance field per destination bucket; no search on every tick.
final class NativeLightCourse {
    let nodes:[LightNode]
    private let grid:[Int?]
    private struct Field {var goal:Int = -1;var first=0,end=0;var d:[UInt16],queue:[Int]}
    private var fields:[Field]
    init(nodes:[LightNode]=NativeLightNodes.original)throws {
        guard nodes==NativeLightNodes.original,nodes.count==285,nodes.enumerated().allSatisfy({i,n in n.id==i && n.x.isFinite && n.z.isFinite && !n.links.isEmpty && Set(n.links).count==n.links.count && n.links.allSatisfy({nodes.indices.contains($0) && $0 != i})})else{throw LightCourseFailure.invalidGraph}
        for n in nodes {for id in n.links{
            let q=nodes[id]
            guard q.links.contains(n.id),abs(q.x-n.x)+abs(q.z-n.z)==120 else{throw LightCourseFailure.invalidGraph}
        }}
        var visited:Set<Int>=[0],queue=[0],i=0
        while i<queue.count {
            for id in nodes[queue[i]].links where visited.insert(id).inserted{queue.append(id)}
            i+=1
        }
        guard visited.count==nodes.count else{throw LightCourseFailure.invalidGraph}
        self.nodes=nodes
        var byCell=[Int?](repeating:nil,count:17*17)
        for node in nodes{let col=Int((node.x+960)/120),row=Int((node.z+960)/120);byCell[row*17+col]=node.id}
        grid=byCell
        fields=(0..<16).map{_ in Field(d:Array(repeating:0,count:nodes.count),queue:Array(repeating:0,count:nodes.count))}
    }
    static func sq(_ a:LightPoint,_ b:LightPoint)->Double{let x=a.x-b.x,z=a.z-b.z;return x*x+z*z}
    func nearest(_ p:LightPoint)->Int?{
        guard p.x.isFinite,p.z.isFinite,abs(p.x)<1e9,abs(p.z)<1e9 else{return nil}
        func cell(_ value:Double)->Int{let x=value/120,f=floor(x);return Int(f+(x-f>=0.5 ? 1:0))+8}
        let col=cell(p.x),row=cell(p.z)
        if (0..<17).contains(col),(0..<17).contains(row),let id=grid[row*17+col] {
            let n=nodes[id]
            if abs(p.x-n.x)<120*0.49 && abs(p.z-n.z)<120*0.49{return id}
        }
        var best=Double.infinity,id:Int?
        for n in nodes {let d=Self.sq(n.point,p);if d<best{best=d;id=n.id}}
        return id
    }
    func nextHop(id:Int,from:Int,to:Int,back:Int,last:Int?,older:Int?,required:Bool)->Int? {
        guard nodes.indices.contains(from),nodes.indices.contains(to),nodes.indices.contains(back),(0...31).contains(id)else{return nil}
        if from==to{return from}
        let slot=to%fields.count
        if fields[slot].goal != to {
            fields[slot].goal=to;fields[slot].first=0;fields[slot].end=1
            for i in nodes.indices{fields[slot].d[i]=0}
            fields[slot].d[to]=1;fields[slot].queue[0]=to
        }
        // Mutate the existing field in place: do not clone its two arrays
        // for every partially expanded route. Only read the immutable
        // distance view after expansion has finished.
        while fields[slot].first<fields[slot].end && (fields[slot].d[from]==0 || fields[slot].d[fields[slot].queue[fields[slot].first]]<=fields[slot].d[from]) {
            let i=fields[slot].queue[fields[slot].first];fields[slot].first+=1
            let depth=fields[slot].d[i]+1
            for other in nodes[i].links where fields[slot].d[other]==0 {
                let end=fields[slot].end
                guard end<nodes.count else{return nil}
                fields[slot].d[other]=depth;fields[slot].queue[end]=other;fields[slot].end+=1
            }
        }
        let d=fields[slot].d
        let links=nodes[from].links,depth=d[from]
        guard depth>0 else{return nil}
        let bias=((id+1)*17+from*31+to)%links.count
        var best=from,score=Int.max
        for i in links.indices{
            let q=links[(i+bias)%links.count],cost=d[q],rank:Int
            if cost<depth{rank=q==back ? (required ? 1:3):0}
            else if !required,q != back,cost==depth+1,nodes[q].links.contains(where:{$0 != from && d[$0]==cost-1}){rank=2}
            else{continue}
            let weight=rank*8+(q==last ? 2:0)+(q==older ? 1:0)
            if weight<score{score=weight;best=q}
        }
        return best
    }
}

/// Read-only original City geometry adapter. Native physical owner must
/// qualify these actual queries; unknown sites are not shortcut permission.
struct LightArcSite:Codable,Equatable {
    let streetDistance:Double
    let insideSolid,propBlocked,rampBlocked:Bool
}
struct LightCornerCut:Codable,Equatable{
    let ax,az,bx,bz:Double
    var t:Double
    let exit:Int
}
struct NativeLightEcho:Codable,Equatable{
    let id:Int
    var x,z,azimuth,v,pace:Double
    var rank:Int
    var paired:Bool
    var next:Int,prev:Int
    var approach:Int?,required:Bool?,then:Int?,lastJunction:Int?,olderJunction:Int?,checked:Int?,turnaround:Bool?
    var cut:LightCornerCut?
    var point:LightPoint{.init(x:x,z:z)}
}
extension NativeLightCourse {
    private static func clamp(_ n:Double,_ a:Double,_ b:Double)->Double{min(b,max(a,n))}
    private func hop(_ p:NativeLightEcho,from:Int,to:Int,required:Bool)throws->Int{
        guard let q=nextHop(id:p.id,from:from,to:to,back:p.prev,last:p.lastJunction,older:p.olderJunction,required:required) else{throw LightCourseFailure.invalidState};return q
    }
    private func entered(_ p:inout NativeLightEcho,_ junction:Int){
        p.olderJunction=p.lastJunction;p.lastJunction=p.prev;p.prev=junction
    }
    /// Exact 33-point source arc. Caller cannot authorize a shortcut with
    /// absent geometry. Source test records are NOT installed game data.
    private func corner(_ p:NativeLightEcho,next:Int,exit:Int,geometry:(Double,Double)->LightArcSite?)->LightCornerCut?{
        let n=nodes[next],q=nodes[exit]
        let ax=p.x-n.x,az=p.z-n.z,bx=(q.x-n.x)*0.45,bz=(q.z-n.z)*0.45
        for i in 8...40{
            let t=Double(i)/48,s=1-t,x=n.x+ax*s*s+bx*t*t,z=n.z+az*s*s+bz*t*t
            guard let site=geometry(x,z),site.streetDistance.isFinite,site.streetDistance>=0 else{return nil}
            if site.streetDistance<6.4{continue}
            if site.streetDistance>14.2 || site.insideSolid || site.propBlocked || site.rampBlocked{return nil}
        }
        return .init(ax:ax,az:az,bx:bx,bz:bz,t:0,exit:exit)
    }
    private func bank(_ p:inout NativeLightEcho,target:Int,dt:Double,required:Bool)throws{
        guard var c=p.cut,nodes.indices.contains(c.exit),c.t.isFinite,(0...1).contains(c.t),[c.ax,c.az,c.bx,c.bz].allSatisfy({$0.isFinite && abs($0)<=130})else{throw LightCourseFailure.invalidState}
        let n=nodes[p.next],dx=c.bx*c.t-c.ax*(1-c.t),dz=c.bz*c.t-c.az*(1-c.t)
        let limit=min(p.pace+Double(p.rank-1)*1.95,24.8-4.9*sin(Double.pi*c.t))
        p.v+=Self.clamp(limit-p.v,-10*dt,dt*7.4)
        let length=2*hypot(dx,dz)
        guard length>0,length.isFinite else{throw LightCourseFailure.invalidState}
        c.t=min(1,c.t+dt*p.v/length);let t=c.t,s=1-t;p.cut=c
        p.x=n.x+c.ax*s*s+c.bx*t*t;p.z=n.z+c.az*s*s+c.bz*t*t
        p.azimuth=atan2(c.bx*t-c.ax*s,c.az*s-c.bz*t)
        if t==1 {
            entered(&p,p.next);p.next=c.exit;p.approach=target;p.required=required
            p.then=try hop(p,from:p.next,to:target,required:required);p.cut=nil;p.checked=nil
        }
    }
    /// One actual original echo movement interval. No local player/clock or
    /// navigation teleport authority. Physical City stages remain separate.
    func drive(_ value:inout NativeLightEcho,target:Int,dt:Double,required:Bool,geometry:(Double,Double)->LightArcSite?)throws{
        guard nodes.indices.contains(target),nodes.indices.contains(value.next),nodes.indices.contains(value.prev),
              [value.then,value.approach,value.checked,value.lastJunction,value.olderJunction].allSatisfy({$0.map(nodes.indices.contains) ?? true}),(0...31).contains(value.id),(1...5).contains(value.rank),
              dt.isFinite,dt>0,dt<=0.1,[value.x,value.z,value.azimuth,value.v,value.pace].allSatisfy({$0.isFinite}),
              value.v>=0,value.v<200,value.pace>=0,value.pace<200 else{throw LightCourseFailure.invalidState}
        var p=value
        if p.cut != nil {try bank(&p,target:target,dt:dt,required:required);value=p;return}
        let next=nodes[p.next],gap=sqrt(Self.sq(p.point,next.point))
        if (p.approach != target || p.required != required) && (p.then==nil || gap>49 || p.then==p.next){
            p.approach=target;p.required=required;p.then=try hop(p,from:p.next,to:target,required:required)
        }
        guard let then=p.then else{throw LightCourseFailure.invalidState}
        let exit=nodes[then],prev=nodes[p.prev]
        let dot=(exit.x-next.x)*(next.x-prev.x)+(exit.z-next.z)*(next.z-prev.z)
        let isCorner=then != p.next && dot<=0,reverse=isCorner && then==p.prev
        if isCorner,dot==0,p.next != target,gap<=55,gap>=50,p.checked != p.next,(p.paired || p.id%3==next.id%3){
            p.checked=p.next;p.cut=corner(p,next:p.next,exit:then,geometry:geometry)
            if p.cut != nil{try bank(&p,target:target,dt:dt,required:required);value=p;return}
        }
        let exitSpeed=reverse ? 4.8:13
        if gap<(reverse ? 2.5:isCorner ? 6.6:4),then != p.next{
            p.checked=nil;p.turnaround=reverse;entered(&p,p.next)
            p.next=then;p.then=try hop(p,from:p.next,to:target,required:required)
        }
        let node=nodes[p.next],dx=node.x-p.x,dz=node.z-p.z,turn=atan2(dx,-dz)-p.azimuth
        let error=atan2(sin(turn),cos(turn))
        if p.turnaround==true,abs(error)<0.035{p.turnaround=false}
        let slow:Double
        if p.turnaround==true{slow=4.8}else if abs(error)>0.55{slow=7}
        else if isCorner || p.then==next.id{slow=sqrt(exitSpeed*exitSpeed+21*max(0,gap-9))}
        else{slow=50}
        let speed=min(slow,p.pace+Double(p.rank-1)*1.95+(p.paired ? 2.45:0))
        p.v+=Self.clamp(speed-p.v,-13*dt,dt*(6.9+Double(p.rank)*0.75))
        let yawStep=dt*(p.turnaround==true ? 1.35:2.55)
        p.azimuth+=Self.clamp(error,-yawStep,yawStep)
        if abs(p.azimuth)>Double.pi{p.azimuth-=(p.azimuth>0 ? 1:-1)*Double.pi*2}
        p.x+=dt*p.v*sin(p.azimuth);p.z-=dt*p.v*cos(p.azimuth)
        value=p
    }
}
enum NativeLightNodes {}
