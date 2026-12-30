import Foundation
private enum ProbeFailure:Error{case expectation(String)}
@main @MainActor enum AtomicPathProbe {
    static func main()throws{
        let fm=FileManager.default
        let full=NativeRelicHunt.ledgerKey,old=NativeRelicHunt.originalKey
        let seed=String(repeating:"0",count:78),short=String(repeating:"0",count:50)
        let root=fm.temporaryDirectory.appendingPathComponent("highway-relic-metal-"+UUID().uuidString,isDirectory:true)
        try fm.createDirectory(at:root,withIntermediateDirectories:false)
        defer{try? fm.removeItem(at:root)}
        let canonical=root.standardizedFileURL.resolvingSymlinksInPath()
        let alias=root.appendingPathComponent("alias",isDirectory:true)
        try fm.createSymbolicLink(at:alias,withDestinationURL:canonical)
        defer{try? fm.removeItem(at:alias)}
        func fixture(_ name:String,_ base:URL)throws {
            let folder=base.appendingPathComponent(name,isDirectory:true)
            let initial=folder.standardizedFileURL.resolvingSymlinksInPath()
            let store=NativeCityRelicAtomicStorage(directory:folder)
            print("RELIC_PATH_BEFORE name=\(name) folder=\(folder.path) canonical=\(initial.path) abs=\(initial.absoluteString)")
            do {
                let existing=try store.read(full)
                guard existing==nil && !fm.fileExists(atPath:folder.path) else{throw ProbeFailure.expectation("read created path")}
                try store.write(seed,key:full)
                try store.write(short,key:old)
                guard try store.read(full)==seed,try store.read(old)==short else{throw ProbeFailure.expectation("read mismatch")}
                let reopen=NativeCityRelicAtomicStorage(directory:folder)
                guard try reopen.read(full)==seed else{throw ProbeFailure.expectation("reopen mismatch")}
                print("RELIC_PATH_RESULT name=\(name) realAtomicWrite=true reopen=true")
            }catch{
                print("RELIC_PATH_RESULT name=\(name) realAtomicWrite=false error=\(error)")
                let now=initial.resolvingSymlinksInPath()
                print("RELIC_PATH_AFTER name=\(name) exists=\(fm.fileExists(atPath:initial.path)) beforeURL=\(initial.absoluteString) afterURL=\(now.absoluteString) urlEqual=\(initial==now) pathEqual=\(initial.path==now.path)")
                for leaf in ["highway.reflex.r1.bitmap","highway.reflex.r2.bitmap"]{
                    let p=initial.appendingPathComponent(leaf)
                    let q=p.resolvingSymlinksInPath()
                    let attrs=try? fm.attributesOfItem(atPath:p.path)
                    print("RELIC_PATH_LEAF name=\(name) leaf=\(leaf) present=\(fm.fileExists(atPath:p.path)) type=\(String(describing:attrs?[.type])) size=\(String(describing:attrs?[.size])) urlEqual=\(p==q) pathEqual=\(p.path==q.path) resolved=\(q.absoluteString)")
                }
                failures+=1
            }
        }
        try fixture("raw",root)
        try fixture("canonical",canonical)
        try fixture("alias-child",alias)
        let safe=canonical.appendingPathComponent("safe-replacement",isDirectory:true)
        let guarded=NativeCityRelicAtomicStorage(directory:safe)
        let other=canonical.appendingPathComponent("replacement-target",isDirectory:true)
        try fm.createDirectory(at:other,withIntermediateDirectories:false)
        try fm.createSymbolicLink(at:safe,withDestinationURL:other)
        do{try guarded.write(seed,key:full);throw ProbeFailure.expectation("replacement accepted")}
        catch NativeCityRelicStorageError.malformed{}
        guard try fm.contentsOfDirectory(atPath:other.path).isEmpty else{throw ProbeFailure.expectation("replacement written")}
        try fm.removeItem(at:safe)
        let leafFolder=canonical.appendingPathComponent("leaf-refusal",isDirectory:true)
        try fm.createDirectory(at:leafFolder,withIntermediateDirectories:false)
        let target=other.appendingPathComponent("target")
        try Data(seed.utf8).write(to:target)
        try fm.createSymbolicLink(at:leafFolder.appendingPathComponent("highway.reflex.r2.bitmap"),withDestinationURL:target)
        let refusal=NativeCityRelicAtomicStorage(directory:leafFolder)
        do{try refusal.write(seed,key:full);throw ProbeFailure.expectation("leaf alias accepted")}
        catch NativeCityRelicStorageError.malformed{}
        guard try Data(contentsOf:target)==Data(seed.utf8) else{throw ProbeFailure.expectation("target changed")}
        print("RELIC_ATOMIC_DIAGNOSTIC cases=3 failures=\(failures) replacedDirectoryRefused=true symlinkLeafRefused=true")
        if CommandLine.arguments.last=="candidate" && failures != 0{throw ProbeFailure.expectation("candidate unresolved")}
        // This is a diagnostic of the exact prior implementation. Preserve
        // all evidence even when the previous implementation fails.
    }
    static var failures=0
}
