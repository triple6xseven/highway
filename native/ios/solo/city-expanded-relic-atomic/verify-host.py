"""Exact prior source regression, but the live pickup uses real atomic files."""
from pathlib import Path
HERE=Path(__file__).resolve().parent
OLD=HERE.parent/'city-expanded-relics'
GRAPH='06d01b31057c22fd0c1449f367cf00f26b8f93439c12b26e782a3e226100ea12'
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
