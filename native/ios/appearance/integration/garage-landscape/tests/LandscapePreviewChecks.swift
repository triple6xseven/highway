import Foundation
@main enum LandscapePreviewChecks {
    enum Failure:Error {case test(String)}
    static var checks=0
    static func check(_ actual:Bool,_ label:String)throws {
        checks+=1;if !actual{throw Failure.test(label)}
    }
    static func rect(_ w:Double,_ h:Double)->CGRect {CGRect(x:0,y:0,width:w,height:h)}
    static func main()throws {
        // Logical landscape point geometry (illustrative safe area, not
        // claimed measured on a physical iPhone). Panel uses original
        // board width 55%, min300 max600, constrained to actual safe width.
        let devices:[(String,Double,Double,Double,Double,Double)]=[
            ("SE",568,320,0,0,2),("XS-Max",896,414,44,21,3),("12-mini",812,375,44,21,3),
            ("15-Pro",852,393,59,21,3),("15-Pro-Max",932,430,59,21,3),
            ("iPad",1194,834,0,20,2),("Large",1366,1024,0,24,2)]
        var areaMin=1.0,areaMax=0.0,accepted=0,refused=0
        for (name,w,h,side,bottom,scale) in devices {
            let root=rect(w,h)
            for margin in [0.0,2,6,12,20] {
                let safe=CGRect(x:side+margin,y:margin,width:w-2*(side+margin),height:h-bottom-2*margin)
                let panelWidth=min(safe.width,min(600,max(300,safe.width*0.55)))
                let panel=CGRect(x:safe.maxX-panelWidth,y:safe.minY,width:panelWidth,height:safe.height)
                let old=CitySourceEcoResolution.extent(pointsWidth:w,pointsHeight:h,nativeScale:scale)!
                guard let a=NativeGarageLandscapePreview.measure(root:root,safe:safe,panel:panel,nativeScale:scale)else{
                    // Narrow accepted minimum is strict; never overlap.
                    try check(safe.width-panelWidth-16<128 || safe.height-68<128 || (safe.width-panelWidth-16)/(safe.height-68)<0.4,"unexpected refusal "+name)
                    refused+=1;continue
                }
                accepted+=1
                try check(a.extent.scale==old.scale,"same source density "+name)
                try check(a.extent.width==Int((Double(a.preview.width)*old.scale).rounded(.toNearestOrAwayFromZero)),"exact pixel width")
                try check(a.extent.height==Int((Double(a.preview.height)*old.scale).rounded(.toNearestOrAwayFromZero)),"exact pixel height")
                try check(!a.preview.intersects(a.panel) && !a.toolbar.intersects(a.panel) && !a.preview.intersects(a.toolbar),"regions disjoint")
                try check(a.toolbar.height==44 && safe.contains(a.preview) && safe.contains(a.toolbar),"safe area")
                let ratio=Double(a.extent.width*a.extent.height)/Double(old.width*old.height)
                try check(ratio<0.7,"pixel budget")
                areaMin=min(areaMin,ratio);areaMax=max(areaMax,ratio)
                try check(a.matches(root:root,safe:safe,panel:panel,surface:a.preview,drawableWidth:a.extent.width,drawableHeight:a.extent.height,nativeScale:scale),"exact layout")
                try check(!a.matches(root:root,safe:safe,panel:panel,surface:a.preview,drawableWidth:a.extent.width+1,drawableHeight:a.extent.height,nativeScale:scale),"wrong drawable")
                try check(!a.matches(root:root,safe:safe,panel:panel,surface:a.preview.offsetBy(dx:2,dy:0),drawableWidth:a.extent.width,drawableHeight:a.extent.height,nativeScale:scale),"stale surface")
                try check(!a.matches(root:root,safe:safe,panel:panel.offsetBy(dx:-1,dy:0),surface:a.preview,drawableWidth:a.extent.width,drawableHeight:a.extent.height,nativeScale:scale),"panel moved")
                try check(!a.matches(root:root,safe:safe.insetBy(dx:1,dy:0),panel:panel,surface:a.preview,drawableWidth:a.extent.width,drawableHeight:a.extent.height,nativeScale:scale),"stale safe")
            }
        }
        let root=rect(896,414),safe=CGRect(x:44,y:0,width:808,height:393),panel=CGRect(x:407.6,y:0,width:444.4,height:393)
        let invalid:[(CGRect,CGRect,CGRect,Double)]=[
            (rect(414,896),safe,panel,3),(root,.null,panel,3),(root,safe,.infinite,3),
            (root,safe,panel,0),(root,safe,panel,.nan),(root,safe,panel,9),
            (root,safe,panel.offsetBy(dx:-10,dy:0),3),(root,safe,panel.offsetBy(dx:0,dy:1),3),
            (root,safe,CGRect(x:100,y:0,width:752,height:393),3),
            (root,safe,CGRect(x:652,y:0,width:200,height:393),3),
            (root,CGRect(x:-10,y:0,width:906,height:414),panel,3)]
        for (r,s,p,d) in invalid {try check(NativeGarageLandscapePreview.measure(root:r,safe:s,panel:p,nativeScale:d)==nil,"invalid geometry")}
        print("ASHLEY_GARAGE_LANDSCAPE_PASS assertions=\(checks) accepted=\(accepted) refused=\(refused) sourceScaleUnchanged=true minAreaRatio=\(areaMin) maxAreaRatio=\(areaMax) physicalDevice=false")
    }
}
