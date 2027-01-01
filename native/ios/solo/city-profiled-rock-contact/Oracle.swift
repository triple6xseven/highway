import Foundation

enum ProfiledRockOracle {
    struct Hit:Decodable{let nx,nz,depth,forward,right,low,high:Double,hasSolid,hasVertical:Bool}
    #if PROFILED_ROCK_WALL_CHECK
    struct Wall:Decodable{let serial,owner:Int,input,expected:CityWallState,hit:Hit?,part:Int?,tip,projection,rect:Bool,group:String}
    #endif
    struct Inside:Decodable{let serial,owner:Int,x,z,y,margin:Double,one,placed,full:Bool}
    struct Floor:Decodable{let serial,owner:Int,x,z,altitude,prior,y,gx,gz:Double,selected,fullMatches,crown,rect:Bool,kind:String}
    struct Prior:Decodable{let serial:Int,x,z,prior,altitude:Double,selected,crown,rect:Bool}
    struct Ray:Decodable{let serial,owner:Int,x,z,sn,cs,y,rise,length,one,full:Double}
    struct Mask:Decodable{let id:Int,rows:[UInt16],nearby:[Int]}
    struct Family:Decodable{let serial,owner,area:Int,nearby:[Int],x,y,z,w,d,h,top:Double,family:String}
    struct Counts:Decodable{let core,spur,clear,tip,projection,negativeRect,positiveOutsideRect,rockFloor,roofCorners,fullFloorSame,boomLimited,boomClear,fullBoomEqual,spurAboveNominal:Int;let spurCases:[Int];let spurIDs:[String:Int]}
    struct Meta:Decodable{let family:[Family],nulls:[Int],masks:[Mask],counts:Counts}
    struct Entry:Decodable{let name,sha256:String}
    static func require(_ yes:Bool,_ what:@autoclosure ()->String){if !yes{fatalError(what())}}
    static func load<T:Decodable>(_ type:T.Type,root:URL,file:String)throws->T{
        try JSONDecoder().decode(type,from:Data(contentsOf:root.appendingPathComponent(file)))
    }
    static func entries(_ root:URL)throws->[Entry]{
        let d=try Data(contentsOf:root.appendingPathComponent("files.json"))
        require(CityArchiveDigest.hex(d)=="1bae22dbc2579554a03e31f2644831f7ff4f8ac37d1b8dc43ee60821a5ff454a","exact source split oracle seal")
        return try JSONDecoder().decode([Entry].self,from:d)
    }
    static func visit<T:Decodable>(_ type:T.Type,root:URL,key:String,entries:[Entry],_ body:(T)throws->Void)throws{
        for entry in entries where entry.name.hasPrefix(key+"-") {
            let data=try Data(contentsOf:root.appendingPathComponent(entry.name));require(CityArchiveDigest.hex(data)==entry.sha256,"oracle chunk sha \(entry.name)")
            for row in try JSONDecoder().decode([T].self,from:data){try body(row)}
        }
    }
    static func meta(_ root:URL,_ entries:[Entry])throws->Meta{
        let data=try Data(contentsOf:root.appendingPathComponent("meta.json"));require(CityArchiveDigest.hex(data)==entries.first(where:{$0.name=="meta.json"})!.sha256,"metadata SHA")
        return try JSONDecoder().decode(Meta.self,from:data)
    }
}
