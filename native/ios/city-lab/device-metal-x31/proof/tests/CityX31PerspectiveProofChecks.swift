import Foundation
@main @MainActor enum CityX31PerspectiveProofChecks {
    struct Failure:Error {let message:String}
    static func main()throws {
        func require(_ yes:Bool,_ what:String)throws {if !yes{throw Failure(message:what)}}
        guard CommandLine.arguments.count==2 else{throw Failure(message:"exact fixture root required")}
        let fixture=try CityX31DeviceFixture.load(root:URL(fileURLWithPath:CommandLine.arguments[1]))
        let proof=try CityX31PerspectiveProof(bytes:fixture.perspective),look=CityX31ProofLook()
        typealias Owner=CityX31PerspectiveProof.Owner
        func open()throws->Owner {
            try .init(legacy:fixture.legacy,advanced:fixture.advanced,resource:fixture.visual.terrain,
                cache:.init(fixture.visual.terrain.selection),start:proof.fixture.start,capture:look.capture,accepts:look.accepts)
        }
        let source=try open(),foreign=try open(),run=try source.resume(),foreignRun=try foreign.resume()
        defer{try? source.retire();try? foreign.retire()}
        let input=try proof.fixture.input(source.snapshot)
        let a=try proof.frame(from:source,run:run,input:input)
        let outsider=try proof.frame(from:foreign,run:foreignRun,input:try proof.fixture.input(foreign.snapshot))
        let counts=try proof.verify(a,owner:source,resources:fixture.visual)
        try CityX31ProofPolicy.requireDrawCounts(CityX31PerspectiveProof.countsArray(counts))
        try require(!source.current(outsider)&&foreign.current(outsider)&&source.current(a),"actual same-numeric foreign frame")
        do{_=try proof.verify(outsider,owner:source,resources:fixture.visual);throw Failure(message:"foreign actual source passed")}
        catch CityX31ProofFault.sourceMismatch {}
        look.change()
        let b=try proof.frame(from:source,run:run,input:input)
        try require(!source.current(a)&&source.current(b)&&a.snapshot==b.snapshot,"actual same-clock A/B")
        do{_=try proof.verify(a,owner:source,resources:fixture.visual);throw Failure(message:"stale actual source passed")}
        catch CityX31ProofFault.sourceMismatch {}
        let countsB=try proof.verify(b,owner:source,resources:fixture.visual)
        try require(countsB==counts,"fresh same source counts")
        var bytes=fixture.perspective;bytes[bytes.count/2]^=1
        do{_=try CityX31PerspectiveProof(bytes:bytes);throw Failure(message:"source byte corruption survived")}
        catch CityX31ProofFault.invalidFixture {}
        print("X31_ACTUAL_SOURCE_PASS terrainRows=32 traffic=49/7 street=132 glow=40 draws=3,2,15,1 exact native foreign/stale/source-corruption rejects=3; CPU only, not iPhone GPU")
    }
}
