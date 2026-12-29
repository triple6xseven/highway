import Foundation
private struct Oracle:Decodable {
    let graph:[LightNode],nearestTests:[Nearest],trails:[Trail],attempts,cuts,decisions:Int;let hops:[Int]
    struct Nearest:Decodable{let x,z:Double,node:Int}
    struct Site:Decodable{let x,z,streetDistance:Double;let insideSolid,propBlocked,rampBlocked:Bool}
    struct Row:Decodable{let target:Int,required:Bool,dt:Double,after:NativeLightEcho,sites:[Site]}
    struct Trail:Decodable{let initial:NativeLightEcho,rows:[Row]}
}
@main struct LightCourseChecks{
    static func main()throws{
        let o=try JSONDecoder().decode(Oracle.self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1])))
        precondition(o.graph==NativeLightNodes.original)
        let course=try NativeLightCourse()
        var hopIndex=0
        for to in course.nodes {for from in course.nodes {for required in [false,true] {
            let links=from.links,k=from.id+to.id,id=4+k%9
            let hop=course.nextHop(id:id,from:from.id,to:to.id,back:links[k%links.count],last:links[(k+1)%links.count],older:links[(k+2)%links.count],required:required)
            precondition(hop==o.hops[hopIndex],"hop from \(from.id) to \(to.id)")
            hopIndex+=1
        }}}
        precondition(hopIndex==o.hops.count)
        for n in o.nearestTests{precondition(course.nearest(.init(x:n.x,z:n.z))==n.node)}
        var fields=0,ticks=0,queries=0,attempts=0,cuts=0,junctions=0,maxError=0.0
        func close(_ a:Double,_ b:Double,_ detail:String){
            maxError=max(maxError,abs(a-b));fields+=1
            precondition(abs(a-b)<max(0.0000001,abs(b)*0.00000000001),detail+" \(a) vs \(b)")
        }
        for trail in o.trails {
            var p=trail.initial
            for r in trail.rows {
                var i=0
                let before=p
                try course.drive(&p,target:r.target,dt:r.dt,required:r.required,geometry:{x,z in
                    guard i<r.sites.count else{fatalError("foreign corner query \(ticks)")}
                    let s=r.sites[i];i+=1;queries+=1
                    close(x,s.x,"corner x");close(z,s.z,"corner z")
                    return .init(streetDistance:s.streetDistance,insideSolid:s.insideSolid,propBlocked:s.propBlocked,rampBlocked:s.rampBlocked)
                })
                let a=r.after
                precondition(i==r.sites.count,"missing corner admission")
                precondition(p.next==a.next && p.prev==a.prev && p.then==a.then && p.approach==a.approach && p.required==a.required && p.lastJunction==a.lastJunction && p.olderJunction==a.olderJunction && p.checked==a.checked && p.turnaround==a.turnaround,"route state tick \(ticks)")
                for (u,v) in [(p.x,a.x),(p.z,a.z),(p.azimuth,a.azimuth),(p.v,a.v)]{close(u,v,"echo tick \(ticks)")}
                if let c=p.cut,let d=a.cut{
                    precondition(c.exit==d.exit)
                    for (u,v) in [(c.t,d.t),(c.ax,d.ax),(c.az,d.az),(c.bx,d.bx),(c.bz,d.bz)]{close(u,v,"cut \(ticks)")}
                }else{precondition(p.cut==nil && a.cut==nil)}
                if !r.sites.isEmpty{attempts+=1;if p.cut != nil{cuts+=1}}
                if before.next != p.next{junctions+=1}
                ticks+=1
            }
        }
        precondition(attempts==o.attempts && cuts==o.cuts && junctions==o.decisions && cuts>0 && junctions>0)
        var wrong=o.trails[0].initial;wrong.next = -1
        do{try course.drive(&wrong,target:0,dt:1.0/120,required:false,geometry:{_,_ in nil});fatalError("bad graph ID")}catch LightCourseFailure.invalidState{}
        precondition(course.nearest(.init(x:.nan,z:0))==nil)
        print("NATIVE_LIGHT_COURSE_PASS nodes=\(o.graph.count) hopChoices=\(hopIndex) ticks=\(ticks) fields=\(fields) cornerQueries=\(queries) attempts=\(attempts) cuts=\(cuts) junctions=\(junctions) maxError=\(maxError) liveCity=false")
    }
}
