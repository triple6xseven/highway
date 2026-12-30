"""A candidate repair, applied only to the isolated diagnostic until Apple validates it."""
BEFORE='        self.directory=directory.standardizedFileURL.resolvingSymlinksInPath();self.legacy=legacy'
AFTER='''        self.directory=Self.canonicalDirectory(directory.standardizedFileURL);self.legacy=legacy
    }
    // Foundation can leave parent aliases unresolved for non-existing
    // destinations. Resolve the closest existing ancestor first, then append
    // missing components without creating anything. Keep the existing strict
    // write-time check, so a later symlink substitution is still refused.
    private static func canonicalDirectory(_ p:URL)->URL {
        if FileManager.default.fileExists(atPath:p.path){return p.resolvingSymlinksInPath()}
        let parent=p.deletingLastPathComponent()
        guard parent.path != p.path else{return p.resolvingSymlinksInPath()}
        return canonicalDirectory(parent).appendingPathComponent(p.lastPathComponent,isDirectory:true)'''
def patch(s):
    if s.count(BEFORE)!=1:raise ValueError('atomic owner drift')
    return s.replace(BEFORE,AFTER,1)
