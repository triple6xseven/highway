import Foundation
@main struct Checks {
    static func main() {
        var n=0
        func check(_ ok:Bool){precondition(ok);n+=1}
        let old=UUID(),new=UUID()
        for _ in 0..<1000 {
            var route=NativeGarageRouteLifetime()
            check(!route.close(old,actualReleased:true));check(route.begin(old));check(!route.begin(new))
            check(!route.mounted(new));check(route.mounted(old));check(route.editing)
            check(!route.finish(new));check(route.finish(old));check(route.settling)
            check(!route.close(old,actualReleased:false));check(!route.close(new,actualReleased:true))
            check(route.close(old,actualReleased:true));check(route.begin(new));check(!route.finish(old))
            check(route.mounted(new));check(route.revoke(new));check(!route.finish(new));check(!route.close(new,actualReleased:true))
            check(!route.afterActualDrain(old));check(route.afterActualDrain(new));check(route.phase == .closed)
            check(route.begin(old));check(route.notOpened(old));check(route.begin(new));check(route.finish(new))
            check(!route.notOpened(new));check(route.revoke(new));check(route.afterActualDrain(new))
        }
        print("ASHLEY_GARAGE_ROUTE_LIFETIME_PASS assertions=\(n) noUIKit=true noGPU=true")
    }
}
