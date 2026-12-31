import Foundation
var checks = 0
func check(_ value: Bool, _ why: String) {
    precondition(value,why); checks += 1
}
func inside(_ outer: CGRect, _ inner: CGRect) -> Bool { outer.contains(inner) }
func contrast(_ a: RouteFolio.Ink,_ b: RouteFolio.Ink) -> Double {
    func luminance(_ c: RouteFolio.Ink) -> Double {
        func lin(_ v: UInt8) -> Double { let s=Double(v)/255;return s<=0.04045 ? s/12.92 : pow((s+0.055)/1.055,2.4) }
        return 0.2126*lin(c.r)+0.7152*lin(c.g)+0.0722*lin(c.b)
    }
    let a=luminance(a),b=luminance(b); return (max(a,b)+0.05)/(min(a,b)+0.05)
}
for c in [RouteFolio.paper,.init(170,184,181),RouteFolio.ember] { check(contrast(c,RouteFolio.asphalt)>=4.5,"WCAG text contrast") }
for (w,h) in [(568,320),(667,375),(736,414),(812,375),(896,414),(932,430),(1024,768)] {
    for inset in [0,20,44,59] { for mirror in [false,true] {
        let safe=CGRect(x:mirror ? inset:0,y:0,width:w-inset,height:h-(inset>0 ? 21 : 0))
        for scale in [0.8,0.9,1,1.1] {
            let p=RouteFolio.page(width:safe.width,height:safe.height,scale:scale,accessibility:false)
            if p.reading == .paired {
                check(p.ledgerWidth>=188 && p.ledgerWidth<=296,"ledger width")
                if p.columns>1 { check((safe.width-p.ledgerWidth-46)/2>=CGFloat(235*scale),"route text width") }
            } else { check(p.columns==1,"compact single roll") }
            check(RouteFolio.page(width:safe.width,height:safe.height,scale:scale,accessibility:true).reading == .single,"accessible roll")
        }
        let steering=CGRect(x:safe.minX+6,y:safe.maxY-66,width:120,height:60)
        let gas=CGRect(x:safe.maxX-76,y:safe.maxY-80,width:70,height:74)
        let gasLock=CGRect(x:safe.maxX-76,y:safe.maxY-133,width:70,height:44)
        let gauge=CGRect(x:safe.midX-55,y:safe.minY+6,width:110,height:52)
        let obs=[gas,gasLock,gauge]
        guard let a=RouteFolio.instruments(safe:safe,steering:steering,occupied:obs) else { fatalError("accepted viewport \(safe)") }
        check(a==RouteFolio.instruments(safe:safe,steering:steering,occupied:Array(obs.reversed())),"order independent")
        check(a.recovery.maxY<steering.minY && a.recovery.midX<safe.midX,"reset over left steering")
        check(a.radio.minX>safe.midX && safe.maxY-a.radio.maxY<=60,"two-thumb radio")
        check(a.ping.minY-safe.minY<10,"ping upper")
        let controls=[a.radio,a.recovery,a.ping]
        for (i,c) in controls.enumerated() {
            check(c.width>=44 && c.height>=44 && inside(safe,c),"safe target")
            check((obs+[steering]+controls.dropFirst(i+1)).allSatisfy{ !$0.intersects(c.insetBy(dx:-5,dy:-5)) },"clear including opaque PS gauge")
        }
        check(RouteFolio.instruments(safe:safe,steering:steering,occupied:obs+[safe]) == nil,"blocked means no replacement")
        check(RouteFolio.instruments(safe:safe,steering:steering,occupied:Array(repeating:gauge,count:41)) == nil,"bounded")
    } }
}
for ids in [[0,2,9],[7,1],[9,4,0,15]] {
    for (i,id) in ids.enumerated() {
        check(RouteFolio.neighbor(in:ids,current:id,toward:.next)==ids[(i+1)%ids.count],"stable authored ID next")
        check(RouteFolio.neighbor(in:ids,current:id,toward:.previous)==ids[(i+ids.count-1)%ids.count],"stable authored ID prev")
    }
}
for bad in [[Int](),[4],[1,1],[1,2]+Array(repeating:1,count:63)] { check(RouteFolio.neighbor(in:bad,current:1,toward:.next) == nil,"reject bad shelf") }
check(RouteFolio.neighbor(in:[0,2,4],current:1,toward:.previous)==nil,"do not normalize stale draft")
check(RouteFolio.page(width:.nan,height:380,scale:1,accessibility:false).reading == .single,"invalid input")
// Original stable ordering, including front part 5 preceding 4, not a synthetic index.
var edges = 0
for row in ZxcBodyBoardCatalog.rows {
    let ids=row.choices.map(\.id);var kit=NativeBodyKitCode.stock
    var inspect=GarageBodyInspection()
    for _ in ids {
        let start=kit.part(at:row.slot)
        guard let id=RouteFolio.neighbor(in:ids,current:start,toward:.next) else { fatalError("no catalog successor") }
        let next=kit.fitting(id,at:row.slot)
        check(next.part(at:row.slot)==id,"native owner accepted ID")
        check(RouteFolio.neighbor(in:ids,current:id,toward:.previous)==start,"back-forward symmetry")
        check(NativeBodySlot.allCases.filter{$0 != row.slot}.allSatisfy{ next.part(at:$0)==kit.part(at:$0) },"no unrelated slot mutation")
        let focus=inspect.accepted(slot:row.slot,before:kit,after:next)
        check(start==0 ? focus==row.inspectionYaw : focus==nil,"no camera reset on repeated swap")
        kit=next;edges += 1
    }
    check(kit == .stock,"full cycle returns original kit")
}
check(RouteFolio.instruments(safe:CGRect(x:100,y:0,width:-90,height:10),steering:.zero,occupied:[])==nil,"reject inverted input")
print("Route Folio: \(checks) host checks; \(edges) catalogue edges. No UIKit/GPU/device result implied.")
