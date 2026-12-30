"""Combine genuine Asterion Stage source with existing core drawable owners.
No change to the old four-tile material gate or release/Resume availability."""
import hashlib,json,sys
import metal
from pathlib import Path
HERE=Path(__file__).resolve().parent
BASE='4515e4507152e14d4ff11df32df43ebfa2dead2c6c5547ff3cbb2d9720bb8c33'
def sha(b):return hashlib.sha256(b).hexdigest()
def digest(files):return sha((json.dumps({n:sha(b) for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode())
def need(ok,msg):
 if not ok:raise ValueError(msg)
def edit(s,a,b):
 need(s.count(a)==1,'owner seam '+a);return s.replace(a,b,1)
def transform(files):
 need(len(files)==301 and digest(files)==BASE,'exact prior shared scene graph')
 out=dict(files)
 n='CityPracticeStage.swift';s=out[n].decode()
 s=edit(s,'    let biomeAir:CityBiomeAir.Sample?\n    let materialWords','    let biomeAir:CityBiomeAir.Sample?\n    let look:ZxcAppearanceSelectionOwner.Snapshot?\n    var sourceID:UUID {interval.id}\n    let materialWords')
 s=edit(s,'population:try population?.prepare(actual,snapshot:s),biomeAir:particles,materialWords:words','population:try population?.prepare(actual,snapshot:s),biomeAir:particles,look:try population?.captureLook(),materialWords:words')
 s=edit(s,'if let frame=receipt.population{guard source.population?.current(frame)==true else{return false}}','if let frame=receipt.population{guard source.population?.current(frame)==true,source.population?.acceptsLook(receipt.look)==true else{return false}}')
 s=edit(s,'''struct CityAsterionPopulationAssets {
    let facades:CityHeliosFacadeSupplement,skyline:CitySkylineVisualResources,palms:CityAdvancedPalmCatalogue
}''','''struct CityAsterionPopulationAssets {
    let facades:CityHeliosFacadeSupplement,skyline:CitySkylineVisualResources,palms:CityAdvancedPalmCatalogue
    let parked:CityParkedTrafficArchive?
    let appearance:ZxcAppearanceSelectionOwner?
    init(facades:CityHeliosFacadeSupplement,skyline:CitySkylineVisualResources,palms:CityAdvancedPalmCatalogue,
         parked:CityParkedTrafficArchive?=nil,appearance:ZxcAppearanceSelectionOwner?=nil) {
        self.facades=facades;self.skyline=skyline;self.palms=palms;self.parked=parked;self.appearance=appearance
    }
}''')
 s=edit(s,'let facades:CityHeliosFacadeHostPlan,skyline:[CitySkylineInstance],palms:CityAdvancedPalmCatalogue.Selection,traffic:CityTrafficFullContextAuthority.Frame','let facades:CityHeliosFacadeHostPlan,skyline:[CitySkylineInstance],palms:CityAdvancedPalmCatalogue.Selection,traffic:CityTrafficFullContextAuthority.Frame\n    let parked:CityParkedTrafficAuthority.Frame?')
 s=edit(s,'    private let run:CityTrafficFullContextAuthority.Run\n    init(assets:CityAsterionPopulationAssets','    private let run:CityTrafficFullContextAuthority.Run\n    private let parked:CityParkedTrafficAuthority?,parkedRun:CityParkedTrafficAuthority.Run?\n    init(assets:CityAsterionPopulationAssets')
 s=edit(s,'''        run=try traffic.begin()
    }
    func retire(){traffic.retire()}''','''        run=try traffic.begin()
        if let pack=assets.parked {
            let p=try CityParkedTrafficAuthority(session:session,registry:registry,archive:pack)
            parked=p;parkedRun=try p.begin()
        }else{parked=nil;parkedRun=nil}
    }
    func retire(){traffic.retire();parked?.retire()}
    func captureLook()throws->ZxcAppearanceSelectionOwner.Snapshot? {
        guard let appearance=assets.appearance else{return nil}
        guard let look=appearance.capture(),look.prepared.descriptor.vehicleID==31 else{throw CityHeliosRenderFailureX43.stale}
        return look
    }
    func acceptsLook(_ look:ZxcAppearanceSelectionOwner.Snapshot?)->Bool {
        if let appearance=assets.appearance{return look.map{appearance.accepts($0)}==true}
        return look==nil
    }''')
 s=edit(s,'''        traffic.matchesCurrent(frame.traffic,run:run,query:frame.traffic.query)
    }
    func prepare(_ camera''','''        guard traffic.matchesCurrent(frame.traffic,run:run,query:frame.traffic.query) else{return false}
        if let parked,let parkedRun,let p=frame.parked{return parked.matchesCurrent(p,run:parkedRun,query:p.query)}
        return parked==nil && frame.parked==nil
    }
    func prepare(_ camera''')
 s=edit(s,'        return .init(facades:facades,skyline:distant,palms:palms,traffic:moving)','''        let parkedFrame:CityParkedTrafficAuthority.Frame?
        if let parked,let parkedRun {
            let p=try parked.capture(query,run:parkedRun)
            guard p.stamp.physicalOwner==camera.pose.physicalOwner,p.stamp.tick==s.ticks,
                  parked.matchesCurrent(p,run:parkedRun,query:query) else{throw CityHeliosRenderFailureX43.stale}
            parkedFrame=p
        }else{parkedFrame=nil}
        return .init(facades:facades,skyline:distant,palms:palms,traffic:moving,parked:parkedFrame)''')
 out[n]=s.encode()
 n='CityVehicleDrawContract.swift';s=out[n].decode()
 s=edit(s,'#if HIGHWAY_CITY_ADVANCED_PLAYER_DRAW_X33 && HIGHWAY_CITY_CHASE_VIEW && HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK','#if (HIGHWAY_CITY_ADVANCED_PLAYER_DRAW_X33 || HIGHWAY_CITY_STAGE_HOST_ONLY) && HIGHWAY_CITY_CHASE_VIEW && HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK')
 s=edit(s,'''        let c=material.camera,pose=c.pose.pose,eye=c.view.eye
        let p=c.view.glClip''','''        try stockFromCamera(material.camera)
    }
    static func makeAsterionStock(_ source:CityAsterionSourceFrame)throws->Self {
        guard source.camera.pose.pose.snapshot==source.sourceReadout.snapshot,
              source.look?.prepared.descriptor.vehicleID==31 else{throw CityVehicleDrawError.invalidResource}
        return try stockFromCamera(source.camera)
    }
    private static func stockFromCamera(_ c:CityAdvancedChaseFrame)throws->Self {
        let pose=c.pose.pose,eye=c.view.eye
        let p=c.view.glClip''')
 out[n]=s.encode()
 n='ZxcX34KitFrame.swift';s=out[n].decode()
 s=edit(s,'''        let c=accepted.camera,pose=c.pose.pose
        look=accepted.look;kit=accepted.look.prepared''','''        try self.init(camera:accepted.camera,acceptedLook:accepted.look,sourceID:accepted.id,stock:stock)
    }
    init(camera c:CityAdvancedChaseFrame,acceptedLook:ZxcAppearanceSelectionOwner.Snapshot,sourceID:UUID,stock:CityVehicleDrawPlan)throws {
        let pose=c.pose.pose
        look=acceptedLook;kit=acceptedLook.prepared''')
 s=edit(s,'materialID=accepted.id;viewID=c.id;poseID=c.pose.id','materialID=sourceID;viewID=c.id;poseID=c.pose.id')
 out[n]=s.encode()
 n='CityX33TransparentOrder.swift';s=out[n].decode()
 s=edit(s,'private enum CityX33TransparentSourceMath {','enum CityX33TransparentSourceMath {')
 s=edit(s,'''    struct Result {let glowZ,opticalZ:Double;let order:CityX33TransparentOrder}
    static func project''','''    struct Result {let glowZ,opticalZ:Double;let order:CityX33TransparentOrder}
    static func asterionOrder(_ source:CityAsterionSourceFrame)throws->CityX33TransparentOrder {
        let m=source.camera.pose.pose.sprung
        let cols=[SIMD4(m.right.x,m.right.y,m.right.z,0),SIMD4(m.up.x,m.up.y,m.up.z,0),
            SIMD4(m.back.x,m.back.y,m.back.z,0),SIMD4(m.position.x,m.position.y,m.position.z,1)]
        return try project(source.camera.view.glClip,cols).order
    }
    static func project''')
 out[n]=s.encode()
 n='CityAdvancedSkyGeometry.swift';s=out[n].decode()
 s=edit(s,'''                        eye:[Double],width:Int,height:Int,sourceSky:[SIMD4<Float>])throws->Self{
        guard view.count''','''                        eye:[Double],width:Int,height:Int,sourceSky:[SIMD4<Float>])throws->Self{
        try make(view:view,projection:projection,clip:clip,eye:eye,width:width,height:height,sourceSky:sourceSky,maximumWet:0.122)
    }
    static func prepareAsterion(_ p:CityAsterionScenePacket)throws->Self {
        let v=p.source.camera.view,m=p.material.vectors,i=p.input
        let sky:[SIMD4<Float>]=[m[0],m[1],m[2],m[3],m[12],.init(m[13].z,0,0,0),m[10],m[11]]
        return try make(view:v.view,projection:v.glProjection,clip:v.glClip,eye:i.eye,width:i.width,height:i.height,sourceSky:sky,maximumWet:1)
    }
    private static func make(view:[SIMD4<Double>],projection:[SIMD4<Double>],clip:[SIMD4<Double>],
                        eye:[Double],width:Int,height:Int,sourceSky:[SIMD4<Float>],maximumWet:Float)throws->Self{
        guard view.count''')
 s=edit(s,'(0...Float(0.122)).contains(sourceSky[4].z)','(0...maximumWet).contains(sourceSky[4].z)')
 out[n]=s.encode()
 n='CityAdvancedPalmPacket.swift';s=out[n].decode()
 s=edit(s,'    @MainActor static func prepare(catalogue:CityAdvancedPalmCatalogue','''    static func prepareAsterion(_ p:CityAsterionScenePacket)throws->Self {
        guard let selection=p.source.population?.palms else{throw CityAdvancedPalmError.invalidSource}
        let v=p.input,m=p.material.vectors,c=p.source.camera.view.glClip
        let clip=c.map{SIMD4(Float($0.x),Float($0.y),Float(($0.z+$0.w)*0.5),Float($0.w))}
        let parameters=try NativePalmMaterialParameters(eye:SIMD3(m[0].x,m[0].y,m[0].z),reach:m[13].x,
            hazeDisplay:SIMD3(m[2].x,m[2].y,m[2].z),framebufferHeight:v.height,submerged:m[12].z,abyss:m[12].w,stormDensity:m[10].z)
        return .init(selection:selection,metalClip:clip,material:parameters,width:v.width,height:v.height)
    }
    @MainActor static func prepare(catalogue:CityAdvancedPalmCatalogue''')
 out[n]=s.encode()
 for n,fn in [('CityAdvancedSkyMetal.swift',metal.sky),('CityAdvancedPalmMetal.swift',metal.palms),('NativeCityVehicleDraw.swift',metal.player),('CityParkedTrafficMetal.swift',metal.parked),('CityAsterionSceneMetal.swift',metal.scene)]:
  out[n]=fn(out[n].decode(),edit).encode()
 for f in ['CityAsterionParkedSort.swift','CityAsterionCorePacket.swift']:
  if (HERE/f).exists():out[f]=(HERE/f).read_bytes()
 return out
if __name__=='__main__':
 src,o=map(lambda p:Path(p).resolve(),sys.argv[1:]);need(not o.exists(),'fresh destination')
 result=transform({p.name:p.read_bytes() for p in src.iterdir()});o.mkdir()
 for n,b in result.items():(o/n).write_bytes(b)
 print('ASHLEY_ASTERION_COMPLETE_CORE_GRAPH_PASS inputs='+str(len(result))+' graphSHA='+digest(result)+' activation=false')
