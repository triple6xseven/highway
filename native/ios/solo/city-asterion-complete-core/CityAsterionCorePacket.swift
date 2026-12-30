import Foundation

/// Extends the genuine expanded source packet with the remaining core
/// source layers. All fields are pure validated numeric/owner values,
/// no viewport, renderer, presentation or appearance authority of their own.
#if (HIGHWAY_CITY_ADVANCED_PLAYER_DRAW_X33 || HIGHWAY_CITY_STAGE_HOST_ONLY) && HIGHWAY_CITY_CHASE_VIEW && HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK
struct CityAsterionCorePacket {
    let scene:CityAsterionScenePacket
    let sky:CityAdvancedSkyPacket
    let palms:CityAdvancedPalmPacket
    let player:CityVehicleDrawPlan
    let transparentOrder:CityX33TransparentOrder
    let parked:CityParkedTrafficAuthority.Frame
    let look:ZxcAppearanceSelectionOwner.Snapshot
    @MainActor init(_ p:CityAsterionScenePacket)throws {
        guard let pop=p.source.population,let parked=pop.parked,let look=p.source.look,
              ZxcX34KitFrame.supports(look),
              parked.stamp.physicalOwner==p.source.camera.pose.physicalOwner,
              parked.stamp.tick==p.source.tick,parked.stamp.clock==p.source.sourceReadout.snapshot.pose.time else{throw CityHeliosRenderFailureX43.stale}
        scene=p;self.parked=parked;self.look=look
        sky=try CityAdvancedSkyPacket.prepareAsterion(p)
        palms=try CityAdvancedPalmPacket.prepareAsterion(p)
        player=try CityVehicleDrawPlan.makeAsterionStock(p.source)
        transparentOrder=try CityX33TransparentSourceMath.asterionOrder(p.source)
    }
}
#endif
