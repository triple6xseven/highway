"""Actual same-camera/asset quality resolution comparison, not a product mode."""
from pathlib import Path
import hashlib,sys
HERE=Path(__file__).resolve().parent
def pinned(p,sha):
 b=p.read_bytes();assert hashlib.sha256(b).hexdigest()==sha
 return b.decode()
def edit(s,a,b):
 assert s.count(a)==1,a[:100]
 return s.replace(a,b,1)
def source():
 prefix=pinned(HERE.parent/'city-asterion-product-drawable/AppleProductSmoke.swift','e00d1ea53aff927acdc7ae7526bcdbec5416ab45290064322d799be64bb7ad79')
 prefix=prefix.split('        // Actual product (not the qualificationForMetalTest constructor).')[0]
 prefix='import CoreGraphics\nimport ImageIO\nimport CryptoKit\n'+prefix
 prefix=edit(prefix,'a.count==7','a.count==10')
 prefix=edit(prefix,'CityHeliosPhysicalResourcesX44.load(root:physicalRoot)','CityHeliosPhysicalResourcesX44.load(root:physicalRoot,domain:.extended38)')
 prefix=edit(prefix,'CityTileArchive(data:physical.terrain,scope:.qualifiedAsterionX44)','CityTileArchive(data:physical.terrain,scope:physical.scope)')
 prefix=edit(prefix,'        let w=extent.width,h=extent.height,row=((w*4+255)/256)*256','''        let mode=a[8],result=URL(fileURLWithPath:a[9],isDirectory:true)
        try need(["eco","sharp","high","eco2"].contains(mode),"known resolution experiment")
        let w=(mode=="eco" || mode=="eco2") ? extent.width : mode=="sharp" ? 1120:1344
        let h=(mode=="eco" || mode=="eco2") ? extent.height : mode=="sharp" ? 518:621
        try need(abs(Double(w)/Double(h)-896.0/414.0)<0.004,"same landscape aspect")
        let row=((w*4+255)/256)*256''')
 relic=pinned(HERE.parent/'city-expanded-relic-gpu/AppleRelicTail.swift.txt','08213cfe122ddf7f8046854e71bae2d7f949710d8de85bd3a9bdd0e0ceed2261')
 copied=relic[relic.index('        func copied('):relic.index('        func draw(')]
 tail=pinned(HERE.parent/'city-expanded-admission/AppleContinuousTail.swift.txt','841d085b1f991090b0b54faad9588b1b0073725e804f5eeee02011d51a2cb8dc')
 tail=edit(tail,'a[8]','a[7]')
 tail=edit(tail,'        func checkPose(','''        // A selected reproducible route view at spawn and five physical
        // seams, plus two late scenes. Source/camera hashes accompany actual
        // readback PNG, without claiming native-display or XS Max timing.
        let capture:Set<Int>=[0,1909,3961,5874,8938,9120,10253,11262]
        var records=[[String:Any]](),sampleTicks=[Int](),gpuIntervals=[Double](),sourceIntervals=[Double]()
        func digest(_ data:Data)->String {SHA256.hash(data:data).map{String(format:"%02x",$0)}.joined()}
        func writePNG(_ rgba:[UInt32],tick:Int)throws{
            let data=rgba.withUnsafeBytes{Data($0)}
            guard let provider=CGDataProvider(data:data as CFData),let space=CGColorSpace(name:CGColorSpace.sRGB),
                  let image=CGImage(width:w,height:h,bitsPerComponent:8,bitsPerPixel:32,bytesPerRow:w*4,space:space,
                    bitmapInfo:[.byteOrder32Little,CGBitmapInfo(rawValue:CGImageAlphaInfo.noneSkipFirst.rawValue)],provider:provider,decode:nil,shouldInterpolate:false,intent:.defaultIntent),
                  let destination=CGImageDestinationCreateWithURL(result.appendingPathComponent(String(format:"view-%05d.png",tick)) as CFURL,"public.png" as CFString,1,nil)else{throw Fail.message("actual readback PNG")}
            CGImageDestinationAddImage(destination,image,nil);try need(CGImageDestinationFinalize(destination),"actual image written")
        }
        func checkPose(''')
 tail=edit(tail,'if t==0 || changed || windowChanged || t%240==0 || t==journey.rows.count {','if t==0 || changed || windowChanged || t%240==0 || t==journey.rows.count || capture.contains(t) {')
 tail=edit(tail,'                routeCPUms.append(Double(DispatchTime.now().uptimeNanoseconds-start)/1e6)','''                let cpuMS=Double(DispatchTime.now().uptimeNanoseconds-start)/1e6
                routeCPUms.append(cpuMS)
                sampleTicks.append(t);sourceIntervals.append(cpuMS)''')
 tail=edit(tail,'                if gpuMS.isFinite&&gpuMS>0{routeGPUms.append(gpuMS)}','''                if gpuMS.isFinite&&gpuMS>0{routeGPUms.append(gpuMS)}
                // Retain unavailable samples as -1, never infer GPU from CPU.
                gpuIntervals.append(gpuMS.isFinite&&gpuMS>0 ? gpuMS:-1)''')
 tail=edit(tail,'                if renderedOwners.insert(at).inserted || t==journey.rows.count {','''                let firstOwner=renderedOwners.insert(at).inserted
                if firstOwner || t==journey.rows.count || capture.contains(t) {''')
 tail=edit(tail,'                    routeReadbacks+=1','''                    routeReadbacks+=1
                    if capture.contains(t){
                        try writePNG(rgba,tick:t)
                        let material=f.materialWords.flatMap{[$0.x.bitPattern,$0.y.bitPattern,$0.z.bitPattern,$0.w.bitPattern]}
                        let b=f.sourceReadout.snapshot.pose.body
                        let pose=[b.x,b.z,b.altitude,b.mx,b.mz,b.v,b.azimuth].map{$0.bitPattern}
                        let poseHash=pose.withUnsafeBytes{digest(Data($0))},materialHash=material.withUnsafeBytes{digest(Data($0))}
                        let c=counts
                        let drawCounts=[c.terrain,c.facade,c.street,c.traffic,c.skyline,c.streetGlow,c.player,c.sky,c.palms,c.parked,c.optics,c.rail,c.relic,c.building,c.air,c.dynamicIndices]
                        records.append(["tick":t,"owner":at,"window":ids,"poseSHA":poseHash,"materialSHA":materialHash,"draws":drawCounts,"colorSHA":rgba.withUnsafeBytes{digest(Data($0))},"depthSHA":z.withUnsafeBytes{digest(Data($0))}])
                    }''')
 tail=edit(tail,'        func p95(_ v:[Double])->Double{','''        try need(records.count==capture.count && sampleTicks.count==routeRenders && gpuIntervals.count==routeRenders,"exact visual samples")
        let receipt:[String:Any]=["mode":mode,"width":w,"height":h,"ticks":journey.rows.count,"owners":routeOwners,"samples":records,"ticksRendered":sampleTicks,"cpuMs":sourceIntervals,"gpuMs":gpuIntervals,"peakMetalBytes":peakAllocated,"actualOffscreen":true,"physicalDevice":false]
        try JSONSerialization.data(withJSONObject:receipt,options:[.sortedKeys,.prettyPrinted]).write(to:result.appendingPathComponent("receipt.json"),options:.atomic)
        print("ASHLEY_CITY_RESOLUTION_PROFILE_PASS mode=\\(mode) width=\\(w) height=\\(h) captures=\\(records.count) samples=\\(routeRenders) owners=8 actualOffscreen=true noIPA=true physicalDevice=false")
        func p95(_ v:[Double])->Double{''')
 return prefix+copied+tail+'    }\n}\n'
if __name__=='__main__':Path(sys.argv[1]).write_text(source())
