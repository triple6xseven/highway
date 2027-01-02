import Foundation
@main @MainActor enum PairHostMain {
    static func main()throws {
        let args=CommandLine.arguments,dir=URL(fileURLWithPath:args[1]),roots=[URL(fileURLWithPath:args[2]),URL(fileURLWithPath:args[3])],store=NativeSoloRecordStore(directory:URL(fileURLWithPath:args[4]));let p=try EightRouteDigitalPairs.plan(dir)
        var count=0
        for (i,route) in p.routes.enumerated(){let t=try EightRouteDigitalPairs.target(route,root:roots[i]),q=try EightRouteDigitalPairs.qualify(t).0,scope=try NativeSoloTougeScope(index:route.index,direction:.downhill)
            try EightRouteDigitalPairs.require(try store.saveAttack(q,incumbent:nil,isCurrent:{true}),"seed actual route target");var incumbent=q
            for race in route.cases {let a=try EightRouteDigitalPairs.drive(route:route,race:race,tape:t,directory:dir);count+=a.count;let qualified=try EightRouteDigitalPairs.qualify(a.tape).0;let saves=qualified.penalizedTicks<incumbent.penalizedTicks
                try EightRouteDigitalPairs.require((try store.saveAttack(qualified,incumbent:incumbent,isCurrent:{true}))==saves,"actual corrected PB policy");if saves{incumbent=qualified}
                try EightRouteDigitalPairs.require((try store.attackCandidate(scope))?.originalJSON==incumbent.tape.originalJSON,"actual sequential PB persisted")
            }
        }
        try EightRouteDigitalPairs.require(count==48924,"actual all four source grouped pairs");print("EIGHT_ROUTE_DIGITAL_PAIRS_HOST_PASS",count,"no Apple GPU")
    }
}
