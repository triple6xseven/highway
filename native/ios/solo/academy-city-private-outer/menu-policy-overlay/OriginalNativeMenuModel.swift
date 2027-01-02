#if HIGHWAY_NATIVE_ORIGINAL_MENU
import Foundation

/// Source menu identities, not an additional Stage or capability owner.
/// The current Build60 owner is the only source of a launch offer.
enum OriginalMenuPage:Equatable {case home,passes,events,trials,hangar,academy,worldMap}
struct OriginalMenuSelection:Equatable {
    var page:OriginalMenuPage = .home
    var world:NativeSoloWorld = .isles
    var direction:NativeSoloDirection = .downhill
    var objective:NativeSoloObjective = .practice
    var lastLightBots=true
    var selectedPass=0
    mutating func open(_ page:OriginalMenuPage){self.page=page}
    mutating func close(){
        switch page {
        case .trials,.hangar,.academy:page = .events
        default:page = .home
        }
    }
    mutating func cycleWorld(){
        let all=NativeSoloWorld.allCases
        world=all[(all.firstIndex(of:world)!+1)%all.count]
    }
    mutating func selectPassAfterAdmission(_ pass:NativeSoloPassChoice){selectedPass=pass.index;direction=pass.direction}
}
enum OriginalNativeMenuPolicy {
    static let homeDestinationIDs=["arcade","city","downhill"]
    static let launchBarIDs=["openGarage","events","online"]
    static let eventIDs=["start","lightSolo","drift","tougeEvents","testFleet","explore"]
    static let networkIDs=["solo","lan","global"]
    static let headerIDs=["splitStart","partyInvite","menuVhs","sound","settings"]
    /// Original City card maps to one truthful current whole-city offer.
    /// No duplicate City/Expanded item; bounded fallback only if full offer
    /// absent. Tidal is a distinct district for the actual City map owner;
    /// never surfaced here as a fourth mode or aliased to a whole-city launch.
    static func city(_ snapshot:NativeSoloLaunchSnapshot?)->NativeSoloChoice? {
        #if HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW
        if snapshot?.offers[.expandedCity] == .expandedCityPreview{return .expandedCity}
        #endif
        if snapshot?.offers[.city] == .boundedCityPreview{return .city}
        return nil
    }
    static func exactOffer(_ choice:NativeSoloChoice,_ snapshot:NativeSoloLaunchSnapshot?)->NativeSoloChoice? {
        guard let q=snapshot?.offers[choice] else{return nil}
        switch (choice,q) {
        #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
        case let (.academy(index),.restrictedSwitchbackAcademy) where (0..<8).contains(index):return choice
        #endif
        case let (.downhill(p),.restrictedCanyonPractice) where p.index==0 && p.layout==1 && p.direction == .downhill:return choice
        #if HIGHWAY_NATIVE_SAFFRON_ROUTE
        case let (.downhill(p),.restrictedSaffronPractice) where p.index==1 && p.layout==1 && p.direction == .downhill:return choice
        #endif
        #if HIGHWAY_NATIVE_FOXFIRE_ROUTE
        case let (.downhill(p),.restrictedFoxfirePractice) where p.index==2 && p.layout==1 && p.direction == .downhill:return choice
        #endif
        #if HIGHWAY_NATIVE_PEARL_ROUTE
        case let (.downhill(p),.restrictedPearlPractice) where p.index==3 && p.layout==1 && p.direction == .downhill:return choice
        #endif
        #if HIGHWAY_NATIVE_VIOLET_ROUTE
        case let (.downhill(p),.restrictedVioletPractice) where p.index==4 && p.layout==1 && p.direction == .downhill:return choice
        #endif
        #if HIGHWAY_NATIVE_ORCHARD_ROUTE
        case let (.downhill(p),.restrictedOrchardPractice) where p.index==5 && p.layout==1 && p.direction == .downhill:return choice
        #endif
        #if HIGHWAY_NATIVE_EMBER_ROUTE
        case let (.downhill(p),.restrictedEmberPractice) where p.index==6 && p.layout==1 && p.direction == .downhill:return choice
        #endif
        #if HIGHWAY_NATIVE_AURORA_ROUTE
        case let (.downhill(p),.restrictedAuroraPractice) where p.index==7 && p.layout==1 && p.direction == .downhill:return choice
        #endif
        #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
        case let (.mountainTrials(p,o),.restrictedMountainTrial) where p.direction == .downhill && p.layout==1 && NativeSoloLaunchSnapshot.supportsMountainTrialRoute(p.index) && NativeSoloObjective.allCases.contains(o):return choice
        #endif
        // Future qualified modes remain under the existing owner gate; the
        // Build60 publication cannot produce these today.
        default:return nil
        }
    }
    static func pass(_ row:NativeSoloRouteRow,_ direction:NativeSoloDirection)->NativeSoloPassChoice? {
        try? .init(index:row.index,layout:row.layout,direction:direction.rawValue)
    }
    static func admittedPasses(_ snapshot:NativeSoloLaunchSnapshot?,_ direction:NativeSoloDirection)->[NativeSoloPassChoice] {
        NativeSoloLaunchSource.routes.compactMap{row in
            guard let p=pass(row,direction),exactOffer(.downhill(p),snapshot) != nil else{return nil};return p
        }
    }
    static func networkAvailable(_ id:String,_ snapshot:NativeSoloLaunchSnapshot?)->Bool {id=="solo" && snapshot != nil}
}
/// Original landscape CSS rules projected in native points. At default
/// scale the original widths, row ratios, breakpoints and margins are used;
/// native hit targets and safe-area limits remain physical boundaries.
struct OriginalMenuInsets:Equatable {let top,left,bottom,right:CGFloat}
struct OriginalNativeMenuLayout:Equatable {
    let header,logo,grid:CGRect
    let networkHeight,destinationHeight,launchHeight,spacing,statusHeight:CGFloat
    let contentHeight:CGFloat
    let passColumns,eventColumns:Int
    static func frame(width w:CGFloat,height h:CGFloat,insets:OriginalMenuInsets,
                      scale s:CGFloat,largerText:Bool=false)->Self? {
        guard w.isFinite,h.isFinite,s.isFinite,w>h,h>0,(0.8...1.1).contains(s),
              [insets.top,insets.left,insets.bottom,insets.right].allSatisfy({$0.isFinite && $0>=0}) else{return nil}
        let left=max(w*0.047,insets.left+10),right=max(w*0.032,insets.right+12)
        let top=h/s<=550 ? max(14*s,insets.top):max(h*0.045,insets.top+10)
        let bottom=h/s<=550 ? max(17*s,insets.bottom+5):max(h*0.055,insets.bottom+12)
        let available=w-left-right
        guard available>=190,h-top-bottom>=44 else{return nil}
        func clamp(_ lo:CGFloat,_ value:CGFloat,_ hi:CGFloat)->CGFloat{max(lo,min(value,hi))}
        let compact=h/s<=680,large=largerText ? CGFloat(1.45):1
        let headerHeight=max(44,44*s*large)
        let headerWidth=min(available,max(300*s,340*s*large))
        let header=CGRect(x:w-right-headerWidth,y:top,width:headerWidth,height:headerHeight)
        let logoW=min(available,compact ? min(w*0.36,h*0.62):min(w*0.38,h*0.76))
        let logoH=max(50*s,logoW*0.34)
        var logoY=compact ? top+h*0.01:h*0.10
        if left+logoW+8>header.minX && logoY<header.maxY{logoY=header.maxY+8}
        let logo=CGRect(x:left,y:logoY,width:logoW,height:logoH)
        let networkH=max(44,38*s*large),cardH=max(60,compact ? clamp(71*s,h*0.195,100*s):clamp(90*s,h*0.13,166*s))*large
        let launchH=max(44,(compact ? 45*s:clamp(50*s,h*0.066,74*s))*large)
        let gap=compact ? 6*s:9*s
        let statusH=largerText ? 2*16*s*large:24*s
        let gridH=networkH+gap+cardH+gap+launchH+gap+statusH
        let baseWidth=compact ? clamp(301*s,w*0.40,451*s):clamp(355*s,min(w*0.36,h*0.66),605*s)
        // When enlarged, more width is useful before vertical scroll. Exact
        // default width remains untouched when there is room.
        let gridW=min(available,max(baseWidth,min(available,320*s*large)))
        let gridY=max(logo.maxY+12,h-bottom-gridH)
        let grid=CGRect(x:left,y:gridY,width:gridW,height:gridH)
        let content=max(h,grid.maxY+bottom)
        let columns=w/s>=1050 ? 5:w/s>=700 ? 4:w/s>=530 ? 3:2
        return .init(header:header,logo:logo,grid:grid,networkHeight:networkH,destinationHeight:cardH,
                     launchHeight:launchH,spacing:gap,statusHeight:statusH,contentHeight:content,
                     passColumns:largerText ? min(2,columns):columns,eventColumns:h/s<=525 && !largerText ? 2:1)
    }
}
#endif
