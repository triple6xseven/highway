import Foundation
@main @MainActor enum EightRouteHostMain {
    static func main()throws {
        let args=CommandLine.arguments
        switch args.last! {
            case "grid":try EightRouteChecks.grid()
            case "flight":try EightRouteChecks.flight(args[1],6);try EightRouteChecks.flight(args[2],7)
            case "records":try EightRouteChecks.records(args[1],args[2],args[3],args[4])
            case "ember":try EmberTrialChecks.main()
            case "aurora":try AuroraTrialChecks.main()
            case "orchard":try OrchardTrialChecks.main()
            case "old":try TrialChecks.main()
            case "old-ghost":try FullGhostTouchChecks.main()
            case "orchard-paired":try OrchardPairedChecks.main()
            case "orchard-grid":try OrchardProductHostChecks.main()
            default:fatalError("explicit check mode required")
        }
    }
}
