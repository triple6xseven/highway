import Foundation
@main enum ShortcutGeometryChecks {
    enum Fault:Error{case bad(String)}
    static func main()throws {
        var checks=0,large=0,smallFallback=0,oldExact=0,rejected=0
        func require(_ yes:Bool,_ what:String)throws {checks+=1;if !yes{throw Fault.bad(what)}}
        var thumbs:[NativeOriginalThumbPreferences?]=[nil]
        for anchor in NativeSoloSettings.PadAnchor.allCases {for size in [90,120,200,400] {for handed in [false,true] {
            var s=NativeSoloSettings();s.control = .thumb;s.controlSize=size;s.padAnchor=anchor;s.leftHanded=handed
            thumbs.append(NativeOriginalThumbPreferences(s)!)
        }}}
        func same(_ a:NativeOriginalStageHUDGeometry?,_ b:NativeOriginalStageHUDGeometryBaseline?)->Bool {
            if let a,let b{return a.banner==b.banner && a.status==b.status && a.tools==b.tools && a.speed==b.speed};return a==nil && b==nil
        }
        func verify(_ g:NativeOriginalStageHUDGeometry,safe:CGRect,viewport:CGRect,p:NativeOriginalThumbPreferences?,camera:Bool)throws{
            let boxes=[g.banner,g.status,g.tools,g.speed];try require(boxes.allSatisfy{safe.contains($0)} && !boxes.enumerated().contains{(i,r)in boxes.dropFirst(i+1).contains{r.intersects($0)}},"all HUD frames safe and disjoint")
            try require(g.tools.width==(camera ? 148:96) && g.tools.height==44,"three or two exact 44pt tools")
            let frames:[NativeArrowControl:CGRect]?
            if let p {frames=NativeOriginalThumbSurfaceLayout.make(viewport:viewport,safe:safe,occupied:boxes,heading:nil,preferences:p)?.frames}
            else {frames=NativeArrowSurfaceLayout.make(viewport:viewport,safe:safe,occupied:boxes,heading:nil)?.frames}
            guard let fs=frames else{throw Fault.bad("actual input layout not certified")}
            try require(fs.values.allSatisfy{r in r.width>=44 && r.height>=44 && safe.contains(r) && !boxes.contains(where:{$0.intersects(r)})},"actual existing input boxes clear of full HUD")
            if camera {
                let c=CGRect(x:g.tools.minX+52,y:g.tools.minY,width:44,height:44)
                let point=CGPoint(x:c.midX,y:c.midY)
                try require(safe.contains(c) && g.tools.contains(c),"exact Camera button geometry")
                if let p {let a=NativeOriginalThumbSurfaceLayout.make(viewport:viewport,safe:safe,occupied:boxes,heading:nil,preferences:p)!;try require(!a.open(at:point) && a.control(at:point)==nil,"Camera is not Thumb open-view or input control")}
                else {let a=NativeArrowSurfaceLayout.make(viewport:viewport,safe:safe,occupied:boxes,heading:nil)!;try require(a.control(at:point)==nil,"Camera is not arrow input")}
            }
        }
        // Frozen representative landscape logical bounds and asymmetric safe insets.
        let sizes:[(Double,Double,Double,Double)]=[(568,320,12,12),(667,375,12,12),(736,414,12,12),(812,375,56,56),(844,390,56,56),(852,393,71,31),(896,414,56,56),(932,430,72,32),(956,440,72,32),(1024,768,12,12)]
        for (w,h,l,r) in sizes {
            let v=CGRect(x:0,y:0,width:w,height:h),safe=CGRect(x:l,y:8,width:w-l-r,height:h-29)
            for p in thumbs {for uniform in [false,true] {for recover in [false,true] {
                let old=NativeOriginalStageHUDGeometryBaseline.make(safe:safe,map:recover,recover:recover,viewport:v,thumbPreferences:p,unifiedToolReservation:uniform)
                let kept=NativeOriginalStageHUDGeometry.make(safe:safe,map:recover,recover:recover,viewport:v,thumbPreferences:p,unifiedToolReservation:uniform)
                try require(same(kept,old),"all old no-camera geometry exactly unchanged");oldExact+=1
            }}
                let g=NativeOriginalStageHUDGeometry.make(safe:safe,map:true,recover:true,viewport:v,thumbPreferences:p,unifiedToolReservation:true,camera:true)
                let fallback=NativeOriginalStageHUDGeometry.make(safe:safe,map:true,recover:true,viewport:v,thumbPreferences:p,unifiedToolReservation:true)
                if let g {try verify(g,safe:safe,viewport:v,p:p,camera:true);large+=1}
                else if let fallback {try verify(fallback,safe:safe,viewport:v,p:p,camera:false);smallFallback+=1;print("CERTIFIED_PHONE_FALLBACK",w,h,String(describing:p?.anchor),p?.controlSize ?? 0)}
                else {rejected+=1;print("UNSUPPORTED_PHONE_LAYOUT",w,h,String(describing:p?.anchor),p?.controlSize ?? 0)}
            }
        }
        // Real shortest old-admitted near-frontier fixtures; no new collision or shrink.
        for w in stride(from:330,through:570,by:10){for h in stride(from:190,through:320,by:10) where w>h {
            let v=CGRect(x:0,y:0,width:w+24,height:h+16),safe=CGRect(x:12,y:8,width:w,height:h)
            for p in [nil,thumbs[1],thumbs.last!] {
                let old=NativeOriginalStageHUDGeometryBaseline.make(safe:safe,map:true,recover:true,viewport:v,thumbPreferences:p,unifiedToolReservation:true)
                let fallback=NativeOriginalStageHUDGeometry.make(safe:safe,map:true,recover:true,viewport:v,thumbPreferences:p,unifiedToolReservation:true)
                try require(same(fallback,old),"tight fallback is not different old controls")
                let expanded=NativeOriginalStageHUDGeometry.make(safe:safe,map:true,recover:true,viewport:v,thumbPreferences:p,unifiedToolReservation:true,camera:true)
                if let expanded{try verify(expanded,safe:safe,viewport:v,p:p,camera:true)}
                else if let fallback{try verify(fallback,safe:safe,viewport:v,p:p,camera:false);smallFallback+=1}
                else{rejected+=1}
            }
        }}
        let impossible=CGRect(x:0,y:0,width:329,height:190)
        try require(NativeOriginalStageHUDGeometry.make(safe:impossible,map:true,recover:true,viewport:impossible,camera:true)==nil,"too-small unsupported safe layout rejected")
        try require(oldExact==1000 && large>0 && smallFallback>0 && rejected>0,"positive and negative geometry witnesses")
        print("CITY_CAMERA_HUD_GEOMETRY_PASS checks=\(checks) oldExact=\(oldExact) phoneCamera=\(large) fallback=\(smallFallback) rejected=\(rejected) actualUIKit=false physicalIPhone=false")
    }
}
