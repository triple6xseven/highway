"""Exact prior source regression, but the live pickup uses real atomic files."""
from pathlib import Path
HERE=Path(__file__).resolve().parent
OLD=HERE.parent/'city-expanded-relics'
GRAPH='008fff2f129e41999bab7fa78ffb89c9119cc7f41a5bc98ffa7a164310481983'
def edit(s,a,b):
 if s.count(a)!=1:raise ValueError('host seam drift '+a)
 return s.replace(a,b,1)
s=(OLD/'verify-host.py').read_text().replace('7b8407fcca58257916b57a227e33cdefa9f77d8da56039d70c4d765abeaf9d64',GRAPH)
tail=(OLD/'RelicTail.swift.txt').read_text()
tail=edit(tail,'        let relicStore=ExpandedRelicAuditStore([oldKey:initialOld,fullKey:initialFull])','''        let relicFM=FileManager.default
        let relicTemp=relicFM.temporaryDirectory.appendingPathComponent("hwy-expanded-atomic-"+UUID().uuidString,isDirectory:true)
        try relicFM.createDirectory(at:relicTemp,withIntermediateDirectories:false)
        defer{try? relicFM.removeItem(at:relicTemp)}
        let realFolder=relicTemp.appendingPathComponent("save",isDirectory:true)
        let atomic=NativeCityRelicAtomicStorage(directory:realFolder)
        try require(try atomic.read(fullKey)==nil && !relicFM.fileExists(atPath:realFolder.path),"fresh atomic store read cannot create directory")
        try atomic.write(initialFull,key:fullKey);try atomic.write(initialOld,key:oldKey)
        let relicStore=ExpandedRelicAuditStore(atomic)''')
needle='        try require(first.sourceReadout.snapshot==controlFirst.sourceReadout.snapshot,"same physical seed")'
tail=edit(tail,needle,needle+'''
        let initialRelicRows=controlFirst.population?.decoration?.relic.map(\\.id) ?? []
        try require(initialRelicRows.contains(21),"actual first-scene source badge visible in control")
        print("ASHLEY_EXPANDED_RELIC_FIRST_SOURCE_PASS id=21 rows=\\(initialRelicRows.count) actualDrawPlan=true ticks=0 GPU=false physicalDevice=false")
''')
tail=edit(tail,'        try require(relicStore.writes==[fullKey,oldKey]', '        let actualFull=try atomic.read(fullKey),actualOld=try atomic.read(oldKey)\n        try require(relicStore.writes==[fullKey,oldKey]')
tail=edit(tail,'relicStore.values[fullKey]==expandedRelicBits','actualFull==expandedRelicBits')
tail=edit(tail,'relicStore.values[oldKey]==expandedRelicBits','actualOld==expandedRelicBits')
tail=edit(tail,'        let reopened=NativeCityRelicProgress(storage:relicStore)','''        let freshAtomic=NativeCityRelicAtomicStorage(directory:realFolder)
        let reopened=NativeCityRelicProgress(storage:freshAtomic)
        do{try freshAtomic.write(initialFull,key:fullKey);try require(false,"stale writer accepted")}
        catch NativeCityRelicStorageError.changed{}
        try require(try freshAtomic.read(fullKey)==expandedRelicBits(78,[0,1,21,75,77]),"stale write refused, exact future bits")
        print("ASHLEY_EXPANDED_RELIC_ATOMIC_PICKUP_PASS realAtomic=true independentReopen=true staleRefused=true futureBits=true")''')
# First retain the previous exact 240-tick test, then repeat with the
# actual production cadence gate at 30 and 60 on a 120Hz callback stream.
rateTail=(HERE.parent/'city-asterion-product-drawable/DrawableTail.swift.txt').read_text()
rateTail=edit(rateTail,'        for skipping in [false,true] {','        for skipping in [false,true] {\n            var cadence=NativeDrawCadence(rate)')
rateTail=edit(rateTail,'                if skipping && t%3 != 0{','                let canDraw=cadence.permit(at:220+Double(t)*dt)\n                if skipping && !canDraw{')
rateTail=edit(rateTail,'else if t%3==0{allDrawn.append(v)}','else if canDraw{allDrawn.append(v)}')
rateTail=edit(rateTail,'observed==80 && allDrawn.count==41&&skipDrawn.count==41','observed==120-rate.rawValue && allDrawn.count==rate.rawValue+1&&skipDrawn.count==rate.rawValue+1')
rateTail=edit(rateTail,'print("ASHLEY_ASTERION_DRAWABLE_HOST_PASS simulatedReceiptOrders=2 actualTicks=240 observedOnly=80 matchedDraws=41 exactPhysics=true exactCamera=true noPreDisplayInput=true realDrawable=false physicalDevice=false")','print("ASHLEY_PRESENTATION_RATE_CITY_PASS requested=\\(rate.rawValue) actualTicks=240 observedOnly=\\(observed) matchedDraws=\\(skipDrawn.count) exactPhysics=true exactCamera=true exactMaterial=true realDrawable=false physicalDevice=false")')
tail+='\n        for rate in [NativePresentationRate.fps30,.fps60] {\n'+rateTail+'\n        }\n'
s=edit(s,"ns['SCENE_AUDIT']+=RELIC_AUDIT", "ns['SCENE_AUDIT']+=RELIC_AUDIT\ns=overlay.edit(s, "+repr("'CityAsterionPresentationProof.swift']")+", "+repr("'CityAsterionPresentationProof.swift','NativePresentationRate.swift','NativeSoloSettings.swift','NativeSoloCameraCatalogue.generated.swift']")+")")
audit=(OLD/'RelicAudit.swift.txt').read_text()
audit=edit(audit,'''    var values:[String:String],reads=0,writes=[String]()
    init(_ values:[String:String]){self.values=values}
    func read(_ key:String)throws->String?{reads+=1;return values[key]}
    func write(_ value:String,key:String)throws{writes.append(key);values[key]=value}''','''    private let base:NativeCityRelicAtomicStorage
    var reads=0,writes=[String]()
    init(_ base:NativeCityRelicAtomicStorage){self.base=base}
    func read(_ key:String)throws->String?{reads+=1;return try base.read(key)}
    func write(_ value:String,key:String)throws{writes.append(key);try base.write(value,key:key)}''')
s=edit(s,"'RELIC_TAIL':(HERE/'RelicTail.swift.txt').read_text()","'RELIC_TAIL':ATOMIC_TAIL")
s=edit(s,"'RELIC_AUDIT':(HERE/'RelicAudit.swift.txt').read_text()","'RELIC_AUDIT':ATOMIC_AUDIT")
exec(compile(s,str(OLD/'verify-host.py'),'exec'),{'__file__':str(OLD/'verify-host.py'),'__name__':'expanded_relic_atomic_host','ATOMIC_TAIL':tail,'ATOMIC_AUDIT':audit})
