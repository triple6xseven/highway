import Foundation
private enum Failure:Error {case bad(String)}
private func need(_ v:Bool,_ what:String)throws {if !v{throw Failure.bad(what)}}
private func nonnil<T>(_ x:T?,_ what:String)throws->T{guard let x else{throw Failure.bad(what)};return x}
@MainActor private final class CountedStore:NativeCityRelicStorage {
    var values:[String:String],reads=0,writes=[String](),failKey:String?
    var failCount=0
    init(_ values:[String:String]=[:]){self.values=values}
    func read(_ key:String)throws->String?{reads+=1;return values[key]}
    func write(_ value:String,key:String)throws{
        writes.append(key)
        if key==failKey,failCount>0{failCount-=1;throw NativeCityRelicStorageError.writeRefused}
        values[key]=value
    }
}
@main @MainActor enum HostChecks {
    static func main()throws{
        if CommandLine.arguments.count==3,CommandLine.arguments[1]=="--verify-atomic" {
            let folder=URL(fileURLWithPath:CommandLine.arguments[2],isDirectory:true)
            try need(folder.lastPathComponent.hasPrefix("relic-qual-"),"disposable directory required")
            let atomic=NativeCityRelicAtomicStorage(directory:folder)
            let owner=NativeCityRelicProgress(storage:atomic)
            let full=try atomic.read(NativeRelicHunt.ledgerKey)
            try need(owner.visualHunt.found==Set([0,1,21]) && owner.status.save == .clean && full?.count==78 && full?.suffix(3)=="101","normal separate-process reload")
            print("ASHLEY_CITY_RELIC_ATOMIC_RELAUNCH_PASS actualNewProcess=true exactIDs=0,1,21 futureBits=true physicalDevice=false")
            return
        }
        let cwd=URL(fileURLWithPath:CommandLine.arguments[1],isDirectory:true)
        let legacy=try CityPracticeResourceBundle.load(root:cwd.appendingPathComponent("CityComposedVisualAssetsV1/CityPracticeAssets"))
        let advanced=try CityPracticeAdvancedResourcesV1.load(root:cwd.appendingPathComponent("CityPracticeAdvancedAssetsV1"))
        let physical=CityStageQualifiedRecoveryAssets(world:advanced.terrainWest,trafficRegistry:advanced.trafficRegistry)
        func digest(_ d:Data)throws->String{CityArchiveDigest.hex(d)}
        func stream(_ read:((Data)throws->Void)throws->Void)throws->String{var d=Data();try read{d.append($0)};return try digest(d)}
        func open()throws->CityPracticeStage{
            try CityPracticeStage.openQualifiedLocalRecoveryForHost(legacy.stageAssets,recoveryAssets:physical,start:.orbital,streamDigest:stream,digest:digest)
        }
        let old=NativeRelicHunt.originalKey,full=NativeRelicHunt.ledgerKey
        func bits(_ n:Int,_ found:[Int])->String{(0..<n).map{found.contains($0) ? "1":"0"}.joined()}
        let seed=[old:bits(50,[0]),full:bits(78,[1,75,77])]
        let storage=CountedStore(seed),store=NativeCityRelicProgress(storage:storage)
        let stage=try open(),baseline=try open()
        try need(store.status.found==2 && storage.writes.isEmpty,"legacy and future ledger load without writes")
        try need(stage.installLocalRelicProgress(store) && !stage.installLocalRelicProgress(store),"one local owner")
        let forbidden=try CityPracticeStage.openForHost(legacy.stageAssets,start:.orbital,trig:.node24LinuxX64,streamDigest:stream,digest:digest)
        try need(!forbidden.installLocalRelicProgress(store),"legacy practice refused")
        try forbidden.retire()
        let run=try stage.resume(),control=try baseline.resume()
        let composedURL=cwd.appendingPathComponent("CityComposedVisualAssetsV1")
        let composed=try CityComposedVisualResources.load(root:composedURL)
        let obstacles=try Data(contentsOf:cwd.appendingPathComponent("CityAdvancedChaseObstacles.json"))
        let stock=try NativeBodyAppearanceDescriptor(vehicleID:31,equipped:.stock)
        let appearance=try ZxcAppearanceSelectionOwner(store:ZxcAccessoryKitStore("ffb7e2f0ce846666646cec5eecec50fa1e44b368950b50899912c059e202be81"),initial:stock,projectedPixels:512)
        let cache=CityTerrainVisualSelectionCache(composed.terrain.selection)
        try need(try stage.openAdvancedQualificationForHost(run:run,resources:composed,obstacles:obstacles,appearance:appearance,cache:cache),"actual source owner")
        _=try nonnil(stage.advancedQualificationFrame(run:run,dt:0,width:896,height:414),"initial actual source frame")
        let fresh=stage.readout.snapshot
        try need(!stage.installLocalRelicProgress(store),"running reattachment refused")
        let reads=storage.reads
        let command=PassAssistCommand(steer:0,throttle:1,brake:0,handbrake:0,nitro:false)
        try need(stage.input(command,run:run) && baseline.input(command,run:control),"actual throttle")
        try need(stage.advance(seconds:0,run:run)?.committed==0 && store.commits==0 && storage.reads==reads && storage.writes.isEmpty,"zero ticks no storage")
        var count=0,pickedTick:Int?
        for _ in 0..<2400 {
            let a=try nonnil(stage.advance(seconds:TickClock.stepSeconds,run:run),"actual local advance")
            let b=try nonnil(baseline.advance(seconds:TickClock.stepSeconds,run:control),"control advance")
            try need(a.readout.snapshot==b.readout.snapshot && a.committed==b.committed,"exact physics unchanged")
            count+=a.committed
            if store.visualHunt.found.contains(21){pickedTick=a.readout.snapshot.ticks;break}
            try need(storage.reads==reads && storage.writes.isEmpty,"no ordinary tick storage read/write")
            if a.committed==0{break}
        }
        guard let pickup=pickedTick else{throw Failure.bad("no actual pickup count=\(count) pose=\(stage.readout.snapshot.pose.body) phase=\(stage.readout.phase)")}
        try need(pickup>0 && fresh.ticks==0 && store.commits==count && store.status.found==3 && store.status.save == .clean,"actual committed pickup")
        try need(storage.writes==[full,old] && storage.values[full]==bits(78,[0,1,21,75,77]) && storage.values[old]==bits(50,[0,1,21]),"original ordered keys, future bits preserved")
        let readout=stage.readout
        try need(stage.pause(run:run) && baseline.pause(run:control),"explicit pause")
        let writes=storage.writes.count,commits=store.commits,pausedReads=storage.reads
        try need(stage.advance(seconds:1.0/120.0,run:run)==nil && stage.relicStatus?.found==3,"old run refused")
        try need(storage.writes.count==writes && storage.reads==pausedReads && store.commits==commits,"paused/render projection no mutation")
        let garage=try nonnil(stage.openPausedGarageForHost(),"actual Garage scope")
        // A separate frozen stage cannot receive a live commit while garage
        // owns the source. No need to acquire or submit a GPU frame here.
        try need(stage.advance(seconds:1.0/120.0,run:run)==nil && store.commits==commits && store.visualHunt.found.contains(21),"garage no authority")
        let generation=try nonnil(appearance.capture(),"actual appearance").generation
        _=try nonnil(stage.pausedGarageFrame(garage,generation:generation,yaw:1.2,width:896,height:414),"real paused garage frame")
        try need(stage.readout.snapshot==readout.snapshot && store.commits==commits && storage.reads==pausedReads && storage.writes.count==writes,"frozen actual snapshot and no storage")
        try need(stage.closePausedGarage(garage),"actual scope close")
        // A restart is tested on a separate actual local owner below since
        // this one deliberately remains in a scoped Garage.
        let reopened=NativeCityRelicProgress(storage:storage)
        try need(reopened.status.found==3 && storage.writes.count==writes,"reopen and no migration-on-read")
        try baseline.retire()
        try stage.retire()
        let next=try open();try need(next.installLocalRelicProgress(store),"same app owner after retirement")
        let nr=try next.resume()
        try need(next.input(command,run:nr),"restart throttle")
        for _ in 0..<pickup+12{guard let a=next.advance(seconds:TickClock.stepSeconds,run:nr),a.committed==1 else{break}}
        try need(store.status.found==3 && storage.writes.count==writes,"repeat collectible no double write")
        try need(next.pause(run:nr),"pause actual owner")
        try next.restart();try need(next.relicStatus?.found==3,"restart preserves progress")
        let resetRun=try next.resume()
        try need(next.advance(seconds:0,run:resetRun)?.committed==0 && store.status.found==3,"zero after restart no collectible")
        try next.retire()
        // Fail the legacy projection after the authoritative ledger write,
        // then let the same actual Stage run-end cut retry.
        let damaged=CountedStore(seed),fault=NativeCityRelicProgress(storage:damaged),failedStage=try open()
        damaged.failKey=old;damaged.failCount=1
        try need(failedStage.installLocalRelicProgress(fault),"fault owner")
        let fr=try failedStage.resume();try need(failedStage.input(command,run:fr),"fault route")
        for _ in 0..<pickup{try need(failedStage.advance(seconds:TickClock.stepSeconds,run:fr)?.committed==1,"fault actual route")}
        try need(fault.status.save == .unavailable && damaged.values[full]==bits(78,[0,1,21,75,77]) && damaged.values[old]==seed[old],"interrupted second write preserves authoritative ledger")
        try need(failedStage.pause(run:fr) && fault.status.save == .clean && damaged.values[old]==bits(50,[0,1,21]),"explicit run end repair")
        try failedStage.retire()
        let invalid=CountedStore([old:"malformed",full:bits(78,[1,75,77])]),bad=NativeCityRelicProgress(storage:invalid),badStage=try open()
        try need(bad.status.found==1 && bad.status.save == .unavailable,"sound ledger loaded despite malformed legacy")
        try need(badStage.installLocalRelicProgress(bad),"invalid storage owner")
        let br=try badStage.resume();try need(badStage.input(command,run:br),"bad route")
        for _ in 0..<pickup {try need(badStage.advance(seconds:TickClock.stepSeconds,run:br)?.committed==1,"bad actual route")}
        try need(bad.status.found==2 && bad.status.save == .unavailable && invalid.writes.isEmpty && invalid.values[old]=="malformed" && invalid.values[full]==bits(78,[1,75,77]),"no destructive overwrite")
        try badStage.retire()
        // A real disposable atomic primary plus the original UserDefaults
        // import. The normal separate-process test below has no mirror.
        let suite="highway.relic.qual."+UUID().uuidString
        let defaults=try nonnil(UserDefaults(suiteName:suite),"test suite")
        defer{defaults.removePersistentDomain(forName:suite)}
        defaults.set(seed[old],forKey:old);defaults.set(seed[full],forKey:full)
        let folder=URL(fileURLWithPath:CommandLine.arguments[2],isDirectory:true)
        try need(folder.lastPathComponent.hasPrefix("relic-qual-") && !FileManager.default.fileExists(atPath:folder.path),"fresh disposable primary")
        let storage2=NativeCityRelicAtomicStorage(directory:folder,legacy:NativeCityRelicDefaultsStorage(defaults))
        let actual=NativeCityRelicProgress(storage:storage2),actualStage=try open()
        try need(actual.status.found==2 && !FileManager.default.fileExists(atPath:folder.path),"real import no migration on read")
        try need(actualStage.installLocalRelicProgress(actual),"actual atomic owner")
        let ar=try actualStage.resume();try need(actualStage.input(command,run:ar),"actual defaults route")
        for _ in 0..<pickup{try need(actualStage.advance(seconds:TickClock.stepSeconds,run:ar)?.committed==1,"defaults real tick")}
        try actualStage.retire()
        let again=NativeCityRelicProgress(storage:NativeCityRelicAtomicStorage(directory:folder))
        try need(again.status.found==3 && defaults.string(forKey:full)==bits(78,[0,1,21,75,77]),"actual primary reopen and legacy mirror")
        do{try storage2.write(bits(78,[0,1]),key:full);throw Failure.bad("stale writer truncated progress")}catch NativeCityRelicStorageError.changed{}
        try need(try storage2.read(full)==bits(78,[0,1,21,75,77]),"stale writer refused without loss")
        print("ASHLEY_CITY_RELIC_LIVE_HOST_PASS actualPickupID=21 tick=\(pickup) comparedTicks=\(count) idleStorageReads=0 futureBits=true repeatNoWrites=true garageRefused=true restartPreserved=true partialWriteRecovered=true malformedPreserved=true atomicReopen=true staleWriteRefused=true legacyMirror=true GPU=false physicalDevice=false")
    }
}
