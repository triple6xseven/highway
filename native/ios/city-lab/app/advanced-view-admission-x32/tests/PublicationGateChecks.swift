import Foundation
@main enum PublicationGateChecks {
    struct Failure:Error {}
    static func main()throws {
        guard !CityAdvancedViewPublicationGate.productionAvailable else{throw Failure()}
        do {
            try CityAdvancedViewPublicationGate.requireProductionAdmission()
            throw Failure()
        } catch CityAdvancedViewPublicationGate.Failure.physicalDeviceEvidenceRequired {}
        print("X32_ADVANCED_PRODUCTION_REMAINS_BLOCKED no source, SDK, offscreen or fake-device success is a production permit")
    }
}
