import Foundation
@main enum CanyonWideCoverageChecks {
    struct Fixture:Decodable {
        struct Plan:Decodable {
            let w,h,strength,n,rows,sections,dash,vertices,indices,bytes:Int
            let capture,k,radius,gap:Double
        }
        let plans:[Plan],views,comparisons,omitted,omittedBoxes:Int
    }
    static func main()throws {
        let f=try JSONDecoder().decode(Fixture.self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1])))
        var assertions=0
        func check(_ actual:Bool){precondition(actual);assertions+=1}
        func near(_ x:Double,_ y:Double){check(abs(x-y)<1e-8)}
        check(f.views==14544);check(f.comparisons==3199680);check(f.omitted==365);check(f.omittedBoxes==1781)
        for p in f.plans {
            var s=NativeSoloSettings();s.wideStrength=p.strength
            let lens=try NativeWideLensPlan.make(settings:s,width:p.w,height:p.h,baseFOV:68)!
            let bound=try CanyonWideRoadCoverage.make(lens)
            near(lens.captureFOV,p.capture);near(lens.coefficient,p.k)
            near(bound.maxFrustumRadius,p.radius);near(bound.nearestOmittedZ,p.gap)
            check(bound.radiusLaps==p.n && bound.nearestOmittedZ>bound.maxFrustumRadius)
            check(bound.rows==p.rows);check(bound.sections==p.sections);check(bound.dashQuads==p.dash)
            check(bound.vertices==p.vertices);check(bound.indices==p.indices);check(bound.bufferBytes==p.bytes)
            check(bound.cycles.lowerBound == -p.n && bound.cycles.upperBound==p.n)
            if p.n>1 {
                let smaller=Double(p.n-1)*CanyonWideRoadCoverage.lapZ-CanyonWideRoadCoverage.requiredCorridor-CanyonWideRoadCoverage.halfWidth-CanyonWideRoadCoverage.windowPad-CanyonWideRoadCoverage.arithmeticMargin
                check(smaller<=bound.maxFrustumRadius)
            }
        }
        var refusals=0
        let s=NativeSoloSettings()
        for (f,w,h) in [(53.0,896,414),(68.0,416,100),(64.0,896,414),(68.0,250,100)]{
            do {
                guard let p=try NativeWideLensPlan.make(settings:s,width:w,height:h,baseFOV:f)else{fatalError("inactive")}
                _=try CanyonWideRoadCoverage.make(p);fatalError("wrong optics accepted")
            }catch{refusals+=1}
        }
        check(refusals==4)
        print("ASHLEY_WIDE_CANYON_HOST_PASS assertions=\(assertions) plans=12 refusals=\(refusals) noUIKit=true")
    }
}
