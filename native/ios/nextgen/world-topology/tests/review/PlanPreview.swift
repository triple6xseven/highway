import Foundation

/// Offline plan proof, not an in-game screenshot.
@main private struct PlanPreview {
    static func main() throws {
        let district=HATidalSwitchyard.district(), g=try HAWorldTopology(district)
        func xy(_ p: HAPlanPoint) -> String {String(format:"%.2f,%.2f",360.0+p.x*1.14,272.0-p.z*1.14)}
        func label(_ p: HAPlanPoint, _ s: String, _ dx: Double, _ dy: Double) -> String {
            "<text x='\(360+p.x*1.14+dx)' y='\(272-p.z*1.14+dy)' class='mapLabel'>\(s)</text>"
        }
        var svg=["<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 720 482' role='img' aria-labelledby='title desc'>",
                 "<title id='title'>Tidal Switchyard: district topology study</title><desc id='desc'>Three routes between Signal and East Gate, five off-road pedestrian sites and a one-way freight chute.</desc>",
                 "<rect width='720' height='482' fill='#17232a'/><style>text{font-family:system-ui,sans-serif;fill:#f2eee2}.mapLabel{font-size:10px;font-weight:650;paint-order:stroke;stroke:#17232a;stroke-width:3px;stroke-linejoin:round}</style>",
                 "<text x='32' y='38' font-size='26' font-weight='680'>Tidal Switchyard</text><text x='33' y='60' font-size='11' fill-opacity='.78'>NATIVE DISTRICT STUDY  /  metre-scale plan  /  north up</text>"]
        for pair in [(HAStreetKind.boulevard,"#63cccc"),(.climb,"#eab075"),(.promenade,"#d4cda2"),(.marketLane,"#d4cda2")] {
            for road in district.roads where road.kind==pair.0 {
                let arc=HAStreetArc(road:road.id,reverse:false), length=g.length(of:road.id)!
                let points=(0...64).map{xy(g.pose(on:arc,meters:length*(Double($0)/64))!.point)}.joined(separator:" ")
                svg.append("<polyline points='\(points)' fill='none' stroke='\(pair.1)' stroke-width='\(road.width*1.14)' stroke-linecap='round'/>")
                if road.oneWay {
                    let p=g.pose(on:arc,meters:length*0.42)!, t=p.forward, n=HAPlanPoint(-t.z,t.x)
                    let aa=p.point+t*3.5, bb=p.point-t*2.7+n*2.0, cc=p.point-t*2.7-n*2.0
                    svg.append("<polygon points='\(xy(aa)) \(xy(bb)) \(xy(cc))' fill='#17232a'/>")
                }
            }
        }
        for f in g.frontages {
            let t=f.forward*(f.length/2), n=HAPlanPoint(-f.forward.z,f.forward.x)*(f.depth/2)
            let points=[f.center+t+n,f.center+t-n,f.center-t-n,f.center-t+n].map(xy).joined(separator:" ")
            svg.append("<polygon points='\(points)' fill='#a4c88a' stroke='#c9e8af' stroke-width='1.0'><title>\(f.landmark)</title></polygon>")
        }
        let locations:[String:(String,Double,Double)]=[
            "signal":("Signal",-30,20),"east-gate":("East Gate",8,15),"drydock":("Drydock",-36,21),
            "foundry":("Foundry",4,20),"spindle":("Spindle",9,15),"glasshouse":("Glasshouse",-8,-16),
            "terraces":("Terraces",-32,-13)]
        for node in district.nodes {
            let p=node.point
            svg.append("<circle cx='\(360+p.x*1.14)' cy='\(272-p.z*1.14)' r='3.7' fill='#17232a' stroke='#faf4e5' stroke-width='1.5'/>")
            if let (name,dx,dy)=locations[node.id] {svg.append(label(p,name,dx,dy))}
        }
        svg.append("<g font-size='11'><rect x='32' y='421' width='15' height='4' fill='#63cccc'/><text x='54' y='427'>Quay boulevard</text><rect x='181' y='421' width='15' height='4' fill='#eab075'/><text x='204' y='427'>Terrace climb</text><rect x='323' y='421' width='15' height='4' fill='#d4cda2'/><text x='345' y='427'>Market cut-throughs</text><rect x='513' y='417' width='12' height='10' fill='#a4c88a'/><text x='533' y='427'>Pedestrian parcel</text></g>")
        svg.append("<text x='32' y='458' font-size='11' fill-opacity='.70'>Compiled from authored centreline and frontage data. This is a plan, not a Metal frame.</text></svg>")
        print(svg.joined(separator:"\n"))
    }
}
