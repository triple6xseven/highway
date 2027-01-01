import Foundation
@main struct Tests {
    static func main()throws{
        let d=try Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1]))
        precondition(d.count==2178592)
        func word(_ id:Int,_ i:Int)->UInt32{
            let p=16+id*6724+i*4
            return UInt32(d[p])|UInt32(d[p+1])<<8|UInt32(d[p+2])<<16|UInt32(d[p+3])<<24
        }
        var edges=0,wrapEdges=0,words=0,oldMatches=0,newWrap=0,checks=0
        for id in 0..<324{
            let e=try CityToroidalNeighborhood.east(id),s=try CityToroidalNeighborhood.south(id)
            precondition(try! CityToroidalNeighborhood.adjacent(id,e));precondition(try! CityToroidalNeighborhood.adjacent(id,s))
            for n in 0..<41{precondition(word(id,n*41+40)==word(e,n*41));precondition(word(id,40*41+n)==word(s,n));words+=2}
            edges+=2;if id%18==17{wrapEdges+=1}
            if id/18==17{wrapEdges+=1}
            if id%18==17&&id<323{precondition(!(try! CityToroidalNeighborhood.adjacent(id,id+1)))}
            let (x,z)=CityTileGrid.origin(id)
            for dx in [0.0,0.00001,8.999,9,16.999,17,60,103,103.001,111,111.001,119.99999]{
                for dz in [0.0,0.00001,8.999,9,16.999,17,60,103,103.001,111,111.001,119.99999]{
                    for radius in [9.0,17.0]{
                        let px=x+dx,pz=z+dz
                        let actual=try CityToroidalNeighborhood.footprint(px,pz,radius)
                        let corners=try Set([-radius,radius].flatMap{a in try [-radius,radius].map{b in try CityTileGrid.owner(px+a,pz+b)}})
                        precondition(actual==corners.sorted()&&actual.count<=4&&CityToroidalNeighborhood.isNeighborhood(actual))
                        do {let previous=try Legacy.footprint(px,pz,radius)
                            precondition(previous==actual);oldMatches+=1
                        }catch{newWrap+=1;let cc=actual.map{$0%18},rr=actual.map{$0/18};precondition(cc.max()!-cc.min()!>1||rr.max()!-rr.min()!>1)}
                        checks+=1
                    }
                }
            }
        }
        let negatives:[[Int]]=[[],[0,0],[0,19],[17,18],[-1],[324],[0,2],[0,1,2],[0,1,18,19,20]]
        for x in negatives{precondition(!CityToroidalNeighborhood.isNeighborhood(x))}
        for x in [[17,0],[306,0],[17,0,323,306],[0,1,18,19]]{precondition(CityToroidalNeighborhood.isNeighborhood(x))}
        for xy in [(Double.nan,0.0),(Double.infinity,0),(10_000_001,0)]{do{_=try CityToroidalNeighborhood.footprint(xy.0,xy.1,9);fatalError("invalid admitted")}catch{}}
        do{_=try CityToroidalNeighborhood.footprint(0,0,18);fatalError("radius unsupported")}catch{}
        precondition(edges==648&&wrapEdges==36&&words==26568&&oldMatches+newWrap==checks)
        print("ASHLEY_CITY_TOROIDAL_TOPOLOGY_PASS edges=\(edges) wrap=\(wrapEdges) exactHeightWords=\(words) footprintChecks=\(checks) oldNonwrapExact=\(oldMatches) newWrapAddressOnly=\(newWrap) negatives=13 admissionChanged=false")
    }
}
