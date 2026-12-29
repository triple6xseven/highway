import Foundation
private enum Failure:Error {case test(String)}
private func need(_ yes:Bool,_ what:String)throws {if !yes{throw Failure.test(what)}}
private func nonnil<T>(_ x:T?,_ what:String)throws->T {guard let x else{throw Failure.test(what)};return x}
@main @MainActor enum LandscapeStageChecks {
    struct Base:Decodable {let schemaVersion,vehicleId:Int;let sourceRevision:String;let vertices:[[Double]];let indices:[Int]}
    struct Catalog:Decodable {
        struct Asset:Decodable {let id,packagePath,format,sha256:String;let bytes:Int}
        let artifacts:[Asset]
    }
    static func main()throws {
        let cwd=URL(fileURLWithPath:CommandLine.arguments[1],isDirectory:true)
        let composedURL=cwd.appendingPathComponent("CityComposedVisualAssetsV1")
        let legacy=try CityPracticeResourceBundle.load(root:composedURL.appendingPathComponent("CityPracticeAssets"))
        let advanced=try CityPracticeAdvancedResourcesV1.load(root:cwd.appendingPathComponent("CityPracticeAdvancedAssetsV1"))
        let composed=try CityComposedVisualResources.load(root:composedURL)
        let obstacles=try Data(contentsOf:cwd.appendingPathComponent("CityAdvancedChaseObstacles.json"))
        let physical=CityStageQualifiedRecoveryAssets(world:advanced.terrainWest,trafficRegistry:advanced.trafficRegistry)
        func digest(_ d:Data)throws->String{CityArchiveDigest.hex(d)}
        func stream(_ read:((Data)throws->Void)throws->Void)throws->String{var d=Data();try read{d.append($0)};return try digest(d)}
        let stage=try CityPracticeStage.openQualifiedLocalRecoveryForHost(legacy.stageAssets,recoveryAssets:physical,start:.orbital,streamDigest:stream,digest:digest)
        let root=cwd.appendingPathComponent("ZxcAppearanceStockV1")
        let cb=try Data(contentsOf:root.appendingPathComponent("catalog.json"))
        try need(try digest(cb)=="ffb7e2f0ce846666646cec5eecec50fa1e44b368950b50899912c059e202be81","actual catalog")
        let catalog=try JSONDecoder().decode(Catalog.self,from:cb)
        func asset(_ item:Catalog.Asset)throws->Data{
            let d=try Data(contentsOf:root.appendingPathComponent(item.packagePath))
            try need(d.count==item.bytes && (try digest(d))==item.sha256,"actual mesh hash "+item.id)
            return d
        }
        let base=try JSONDecoder().decode(Base.self,from:asset(nonnil(catalog.artifacts.first{$0.id=="zxc.base"},"base asset")))
        try need(base.schemaVersion==1 && base.vehicleId==31 && base.sourceRevision==CityVehiclePoseAsset.sourceRevision &&
                 base.vertices.count==24051 && base.indices.count==59532 && base.indices.allSatisfy{base.vertices.indices.contains($0)},"real base geometry")
        func points(_ range:Range<Int>)->[SIMD3<Double>] {
            Set(base.indices[range]).sorted().map{let p=base.vertices[$0];return SIMD3(p[0],p[1],p[2])}
        }
        var body=points(CityVehiclePoseAsset.bodyIndices)+points(56796..<59532)
        let wheelRanges=[CityVehiclePoseAsset.frontLeft,CityVehiclePoseAsset.frontRight,CityVehiclePoseAsset.rearLeft,CityVehiclePoseAsset.rearRight]
        let wheels=wheelRanges.map(points)
        var parts=0
        for item in catalog.artifacts where item.id.hasPrefix("zxc.") && item.format=="native-mesh-v1" {
            let raw=try asset(item)
            func u(_ p:Int)->UInt32 {UInt32(raw[p])|UInt32(raw[p+1])<<8|UInt32(raw[p+2])<<16|UInt32(raw[p+3])<<24}
            let count=Int(u(16))
            try need(raw.prefix(8)==Data("HWNMESH1".utf8) && 128+40*count<=raw.count && count>0,"signed pack envelope")
            for n in 0..<count{
                let p=128+40*n
                body.append(SIMD3(Double(Float(bitPattern:u(p))),Double(Float(bitPattern:u(p+4))),Double(Float(bitPattern:u(p+8)))))
            }
            parts+=1
        }
        try need(parts==22,"all genuine accessory variants")
        let stock=try NativeBodyAppearanceDescriptor(vehicleID:31,equipped:.stock)
        let store=ZxcAccessoryKitStore("ffb7e2f0ce846666646cec5eecec50fa1e44b368950b50899912c059e202be81")
        let appearance=try ZxcAppearanceSelectionOwner(store:store,initial:stock,projectedPixels:512)
        let run=try stage.resume(),cache=CityTerrainVisualSelectionCache(composed.terrain.selection)
        try need(try stage.openAdvancedQualificationForHost(run:run,resources:composed,obstacles:obstacles,appearance:appearance,cache:cache),"actual source owners open")
        _=try nonnil(stage.advancedQualificationFrame(run:run,dt:0,width:896,height:414),"first live source")
        try need(stage.pause(run:run),"explicit pause")
        let frozen=stage.readout,clock=stage.x33SourceClockForHost
        let scope=try nonnil(stage.openPausedGarageForHost(),"actual scope")
        let devices:[(Double,Double,Double,Double,Double)]=[
            (568,320,0,0,2),(896,414,44,21,3),(812,375,44,21,3),(852,393,59,21,3),(932,430,59,21,3),(1194,834,0,20,2),(1366,1024,0,24,2)]
        var sourceFrames=0,projections=0,clipped=0,highestX=0.0,highestY=0.0,minimumDepth=Double.infinity
        let generation=try nonnil(appearance.capture(),"actual appearance").generation
        for (w,h,side,bottom,scale) in devices {
            let screen=CGRect(x:0,y:0,width:w,height:h),safe=CGRect(x:side,y:0,width:w-2*side,height:h-bottom)
            let panelWidth=min(600,max(300,safe.width*0.55))
            let panel=CGRect(x:safe.maxX-panelWidth,y:safe.minY,width:panelWidth,height:safe.height)
            let layout=try nonnil(NativeGarageLandscapePreview.measure(root:screen,safe:safe,panel:panel,nativeScale:scale),"device layout")
            // Genuine frozen source camera, not an independent copied matrix.
            for angle in stride(from:-4,through:3,by:1){
                let yaw=Double(angle)*Double.pi/4
                let frame=try nonnil(stage.pausedGarageFrame(scope,generation:generation,yaw:yaw,width:layout.extent.width,height:layout.extent.height),"actual cropped camera aspect")
                let c=frame.camera,pose=c.pose.pose,m=c.view.glClip
                try need(c.width==layout.extent.width && c.height==layout.extent.height && c.view.aspect==Double(c.width)/Double(c.height) &&
                         c.terrainInput.width==c.width && c.terrainInput.height==c.height && frame.stamp.snapshot==frozen.snapshot &&
                         c.displaySeconds==0 && frame.sourceClock==clock,"exact frozen cropped-source dimensions")
                func project(_ pts:[SIMD3<Double>],_ model:CityVehicleModel){
                    for p in pts {
                        let q=model.point(p),v=m[0]*q.x+m[1]*q.y+m[2]*q.z+m[3]
                        let x=abs(v.x/v.w),y=abs(v.y/v.w),depth=v.z/v.w
                        highestX=max(highestX,x);highestY=max(highestY,y);minimumDepth=min(minimumDepth,v.w)
                        if !x.isFinite || !y.isFinite || v.w<=0 || x>1 || y>1 || abs(depth)>1{clipped+=1}
                        projections+=1
                    }
                }
                project(body,pose.sprung)
                for (pts,model) in zip(wheels,[pose.frontLeft,pose.frontRight,pose.rearLeft,pose.rearRight]){project(pts,model)}
                sourceFrames+=1
            }
        }
        try need(stage.readout==frozen && stage.x33SourceClockForHost==clock,"no hidden physical or clock advance")
        try need(stage.closePausedGarage(scope),"close actual scope")
        try stage.retire()
        print("ASHLEY_GARAGE_LANDSCAPE_STAGE frames=\(sourceFrames) projections=\(projections) genuineParts=\(parts) clipped=\(clipped) maxX=\(highestX) maxY=\(highestY) minW=\(minimumDepth) noGPU=true")
        try need(clipped==0,"actual car clipping in smaller viewport")
    }
}
