import Foundation
private enum Fault:Error{case mismatch(String)}
private func need(_ ok:Bool,_ what:String)throws{if !ok{throw Fault.mismatch(what)}}
@main struct HeliosArchiveChecks {
    @MainActor static func main()throws{
        let a=CommandLine.arguments;try need(a.count==4,"legacy four, old six, expanded thirteen")
        let old4=try Data(contentsOf:URL(fileURLWithPath:a[1])),old6=try Data(contentsOf:URL(fileURLWithPath:a[2])),data=try Data(contentsOf:URL(fileURLWithPath:a[3]))
        let four=try CityTileArchive(data:old4),six=try CityTileArchive(data:old6,scope:.qualifiedWest)
        let expanded=try CityTileArchive.load(from:URL(fileURLWithPath:a[3]),scope:.qualifiedHeliosX36)
        let ids=[133,134,135,136,151,154,169,170,171,187,188,189,190]
        try need(four.tileIDs==[170,171,188,189] && four.staticCount==38 && four.streetCount==159,"legacy default unchanged")
        try need(six.tileIDs==[169,170,171,187,188,189] && six.staticCount==45 && six.streetCount==236,"existing west unchanged")
        try need(expanded.tileIDs==ids && expanded.staticCount==67 && expanded.streetCount==508 && expanded.archiveHeightBytes==87412 && expanded.inputBytes==277524,"exact thirteen source identity")
        var rejected=0
        func reject(_ expected:CityTileError,_ why:String,_ fn:()throws->Void)throws {
            do{try fn();throw Fault.mismatch(why)}catch let e as CityTileError {try need(e==expected,why+" wrong refusal");rejected+=1}
        }
        try reject(.invalidPayload,"schema3 legacy default"){_=try CityTileArchive(data:data)}
        try reject(.invalidPayload,"schema3 old scope"){_=try CityTileArchive(data:data,scope:.qualifiedWest)}
        try reject(.unsupportedSource,"schema2 not schema3"){_=try CityTileArchive(data:old6,scope:.qualifiedHeliosX36)}
        // Interior lattice word, not a seam or a metadata change. Keep the
        // exact JSON length and all structure; the content pin alone must
        // refuse this finite one-bit change.
        let json=try JSONSerialization.jsonObject(with:data) as! [String:Any]
        let first=(json["tiles"] as! [[String:Any]])[0],encoded=first["heights"] as! String
        var raw=Data(base64Encoded:encoded)!;let offset=(20*41+20)*4
        raw[offset] ^= 1
        let changedEncoded=raw.base64EncodedString()
        let text=String(decoding:data,as:UTF8.self)
        try need(text.components(separatedBy:encoded).count==2,"unique target interior height payload")
        let changed=Data(text.replacingOccurrences(of:encoded,with:changedEncoded).utf8)
        try need(changed != data && changed.count==data.count,"mutation changed fixed-length source")
        try reject(.unsupportedSource,"mutated source hash"){_=try CityTileArchive(data:changed,scope:.qualifiedHeliosX36)}
        try reject(.invalidPayload,"trailing extra byte"){_=try CityTileArchive(data:data+Data([10]),scope:.qualifiedHeliosX36)}
        try reject(.unsupportedSource,"truncated source"){_=try CityTileArchive(data:Data(data.dropLast()),scope:.qualifiedHeliosX36)}
        try reject(.invalidWindow,"resident cap"){_=try CityTileCache(archive:expanded,capacity:5)}
        let cache=try CityTileCache(archive:expanded,capacity:4),lease=cache.begin()
        let windows=[[169,170,187,188],[170,171,188,189],[187,188,189,190],[133,134,151,169],[133,134,135,136],[135,136,154,190],[169,170,187,188]]
        var checks=0,last:CityTileWindow?,all=Set<Int>()
        for ids in windows{
            let w=try cache.admit(ids,lease:lease)!
            try need(cache.accepts(w) && w.tileIDs==ids.sorted() && cache.residentTiles==ids.count && cache.residentHeightBytes==ids.count*6724,"bounded atomic admission")
            if let last{try need(!cache.accepts(last) && last.revision<w.revision,"stale revision refused")}
            for id in ids {
                all.insert(id)
                let (x,z)=CityTileGrid.origin(id)
                // independent canonical owner boundary, terrain finite and street
                // distance exact original rectangular Helios grid.
                let xx=x+37.25,zz=z+62.75
                try need(try CityTileGrid.owner(xx,zz)==id,"canonical owner")
                try need(try w.baseHeight(x:xx,z:zz).isFinite,"finite source height")
                let expected=min(abs(xx-120*floor(xx/120+0.5)),abs(zz-120*floor(zz/120+0.5)))
                try need(try w.streetDistance(x:xx,z:zz)==expected,"street grid original")
                let g=try w.baseGradient(x:xx,z:zz);try need(g.gx.isFinite&&g.gz.isFinite,"finite source gradient")
                _=try w.nearbyStaticIDs(x:xx,z:zz);_=try w.streetCandidateIDs(x:xx,z:zz);_=try w.wallCandidateIDs(x:xx,z:zz)
                checks+=1
            }
            last=w
        }
        try need(all==Set(ids),"all thirteen checked")
        let current=cache.window(for:lease)!,metrics=cache.metrics
        try reject(.invalidWindow,"excluded pool/ramp"){_=try cache.admit([169,170,152,153],lease:lease)}
        try reject(.invalidWindow,"foreign id"){_=try cache.admit([169,170,323],lease:lease)}
        try reject(.invalidWindow,"duplicate"){_=try cache.admit([169,169],lease:lease)}
        try reject(.invalidWindow,"over-cap"){_=try cache.admit(Array(ids.prefix(5)),lease:lease)}
        try need(cache.accepts(current)&&cache.metrics==metrics,"rejected request atomic")
        try need(cache.metrics.peakTransientHeightBytes<=8*6724,"bounded old/new overlap")
        // Seam base gradient must use the neighboring admitted tile; query
        // exactly west/east around x=-120 on the existing two-tile edge.
        let w=try cache.admit([169,170,187,188],lease:lease)!
        let across=try w.baseGradient(x:-120,z:60);try need(across.gx.isFinite&&across.gz.isFinite,"true seam gradient")
        let thin=try cache.admit([169],lease:lease)!
        try reject(.unavailableTile,"unadmitted seam neighbor"){_=try thin.baseGradient(x:-120.25,z:60)}
        let stale=lease,new=cache.begin()
        try need(try cache.admit([133],lease:stale)==nil && cache.residentTiles==0 && !cache.accepts(thin),"stale lease terminal")
        let fresh=try cache.admit([133,134],lease:new)!
        try need(cache.accepts(fresh) && cache.retire(new) && !cache.accepts(fresh) && cache.residentHeightBytes==0,"retirement")
        print("X36_HELIOS_ARCHIVE_HOST_PASS 13 actual source tiles; 67 static, 508 street, payload 277524B; 87412 sealed height B; all \(checks) sampled window-owner positions; exact scope refusal, seam neighbor negative, stale/revision/cap atomicity; \(rejected) directed negatives; max four resident; no stage activation")
    }
}
