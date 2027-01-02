import Foundation
/// Mobile original Highway road data only; all state is read from existing
/// committed ride + scoped visual packet + actual chase and stock receipts.
/// The original view/road clock is supplied by the existing presentation owner.
struct NativeHighwayWideRoadFrame {
    enum Fault:Error{case mismatchedSource,invalidUniforms}
    let projection,view,clip:[Double]
    let screen,eye,camera,atmos,route,quality,horizonColor,lampOrigin,lampSpread,tail:[Double]
    var words:[Float]{
        let zero=[Double](repeating:0,count:4)
        let rows:[[Double]]=[clip,eye,screen,camera,atmos,route,quality,horizonColor,zero,zero,lampOrigin,lampSpread,tail,zero,zero,zero]
        return rows.flatMap{$0.map(Float.init)}
    }

    init(snapshot p:HighwayFreeRideSourceRide.Snapshot,visual:NativeHighwayVisualDomain.Packet,view c:NativeOriginalHighwayChase.Pose,stock:NativeHighwayStockVisual.Pose,width:Int,height:Int,dream:Double)throws{
        let m=p.ground.motion,a=p.ground.assists,v=visual.presentation,s=m.s,wet=visual.atmosphere.sea,magic=visual.atmosphere.magic
        guard visual.tick==p.ground.tick,visual.station==s,visual.road.count==16870,v.flow==c.flow,stock.grade==c.grade,width>=128,height>=128,Double(width)/Double(height)==v.aspect,!v.eco,!v.reduced,dream.isFinite,dream>=0 else{throw Fault.mismatchedSource}
        projection=c.projection;view=c.viewInverse;var metal=NativeHighwayStockVisual.multiply(c.projection,c.viewInverse)
        // Original OpenGL clip depth [-w,w], Metal [0,w]. No viewport flip
        // here: Metal fragment stage converts top-left screen to original GL.
        for col in 0..<4{let i=4*col;metal[i+2]=(metal[i+2]+metal[i+3])*0.5};clip=metal
        eye=c.position+[0];screen=[Double(width),Double(height),c.sourceHorizon,c.sun];camera=[v.aspect,c.scale,v.clock,dream]
        atmos=[wet,magic,0.5-0.5*cos(s*0.00264),a.nitro];route=[s.truncatingRemainder(dividingBy:960),s.truncatingRemainder(dividingBy:4096),s<230 ? 1:0,1]
        quality=[v.detail,284+144*v.factor,0,v.flow]
        let warm=[0.968-0.834*wet,0.429-0.218*wet,0.63-0.136*wet],night=[0.025,0.205,0.322];horizonColor=zip(warm,night).map{$0.0+($0.1-$0.0)*magic}+[0]
        lampOrigin=stock.lampOrigin;lampSpread=stock.lampSpread+[0];tail=[m.x,m.yaw,a.brake,c.cameraAir]
        guard words.count==76,words.allSatisfy(\.isFinite) else{throw Fault.invalidUniforms}
    }
}
