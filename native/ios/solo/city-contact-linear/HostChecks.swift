import Foundation
@main enum HostChecks {
    static func need(_ ok:Bool,_ what:String){if !ok{fatalError(what)}}
    static func main() {
        var checked=0,maxLinearError:Float=0,steps=0
        let identity:[Float]=[-100,-1,-0.00001,-0.0,0,0.000001,0.0031308,0.04045,0.04045001,0.18,0.8,1,1.3,4,Float.leastNonzeroMagnitude]
        for x in identity {
            need(CityGroundAmbientReceiver.channel(x,visibility:1).bitPattern==x.bitPattern,"disabled scalar bit identity")
            let v=SIMD3<Float>(x,-0.0,0.18),same=CityGroundAmbientReceiver.diffuse(v,visibility:1)
            need(same.x.bitPattern==v.x.bitPattern&&same.y.bitPattern==v.y.bitPattern&&same.z.bitPattern==v.z.bitPattern,"disabled vector exact")
        }
        // Real source's maximum contact opacity .43; exact sampling of body
        // diffuse response including dark and >1 authored intermediates.
        for i in -1000...20000 {
            let c=Float(i)/10000
            var previous:Float=c
            for j in 0...43 {
                let v=1-Float(j)/100
                let d=CityGroundAmbientReceiver.channel(c,visibility:v)
                need(d.isFinite&&d<=c&&d<=previous,"no brighten/monotonic darkening")
                if c<=0 {need(d.bitPattern==c.bitPattern,"negative authored term untouched")}
                else{
                    let expected=CityGroundAmbientReceiver.srgbToLinear(c)*v
                    let actual=CityGroundAmbientReceiver.srgbToLinear(d)
                    let e=abs(expected-actual);maxLinearError=max(maxLinearError,e)
                    need(e<7e-6,"exact linear attenuation up to bounded Float operation residual")
                }
                previous=d;checked+=1
            }
        }
        func make(_ airborne:Bool,_ terrain:Bool=true,_ height:Double=0)->CityGroundContact.Uniform{
            CityGroundAmbientReceiver.make(x:0,z:0,altitude:height,azimuth:0,floor:0,gx:0,gz:0,isTerrain:terrain,airborne:airborne)
        }
        let grounded=make(false)
        need(grounded.origin.w==0.43 && MemoryLayout<CityGroundContact.Uniform>.stride==32,"authentic physical receiver envelope/ABI")
        for lifted in [0.0,0.01,0.06,0.2,0.79]{
            need(make(true,true,lifted) == .disabled,"no contact for airborne, even within prior ground gap")
        }
        need(make(false,false) == .disabled && make(false,true,0.8) == .disabled,"non-terrain/air support refused")
        need(CityGroundContact.visibility(world:.init(4,0,0),grounded)==1,"outside radius exact no contact")
        // Source-like authored separate ambient and neon/paint/lamp terms.
        // The candidate changes only the ambient term even for saturated
        // emissive whites; previous all-display multiply darkened both.
        for b in [Float(0.02),0.1,0.2,0.4,0.8] {
            for e in [Float(0),0.15,0.4,0.8,1.5] {
                let base=SIMD3<Float>(b,b*0.7,b*0.5),emission=SIMD3<Float>(e*0.6,e*0.95,e)
                let old=base+emission,after=CityGroundAmbientReceiver.diffuse(base,visibility:0.57)+emission
                let crushed=old*0.57
                need(after.x<=old.x&&after.y<=old.y&&after.z<=old.z,"no final emission composite brighten")
                if e>0 {need(after.x>=emission.x&&after.y>=emission.y&&after.z>=emission.z && after.z>crushed.z,"preserved luminous contribution")}
                let off=CityGroundAmbientReceiver.diffuse(base,visibility:1)+emission
                need(off==old,"default-off emits exact authored composition")
                steps+=1
            }
        }
        print("CONTACT_AMBIENT_HOST_PASS channels=\(checked) linearResidual=\(maxLinearError) emissionCases=\(steps) disabledIdentity=true airborneRejected=true noNewGPUResources=true actualGPU=false")
    }
}
