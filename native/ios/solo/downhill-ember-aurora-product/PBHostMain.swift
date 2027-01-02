import Foundation
@main @MainActor enum EightRoutePBHostMain {
    static func main()throws {
        switch CommandLine.arguments.last! {
            case "eight-pb":try PracticeEightChecks.main()
            case "old-pb":try PBChecks.main()
            default:fatalError("explicit PB check mode")
        }
    }
}
