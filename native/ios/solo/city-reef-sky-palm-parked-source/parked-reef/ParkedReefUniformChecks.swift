import Foundation
private enum Failure:Error {case check(String)}
private func need(_ ok:Bool,_ what:String)throws {if !ok{throw Failure.check(what)}}
@main enum ParkedReefUniformChecks {
    struct Witness:Decodable {
        struct State:Decodable {let label:String,width,height:Int;let material:[[Float]],glClip:[Double]}
        let sourceRevision,sourceTree:String
        let states:[State]
    }
    static func main()throws {
        let a=CommandLine.arguments;try need(a.count==2,"exact original source receipt")
        let bytes=try Data(contentsOf:URL(fileURLWithPath:a[1]))
        let w=try JSONDecoder().decode(Witness.self,from:bytes)
        try need(w.sourceRevision=="9c9b6057e748332cb172de3b7a96a4158debb9c6"&&w.sourceTree=="b6ee798ba74c022ec92094864d083bbe56fb7cd1"&&w.states.count==36,"exact source revision and row count")
        var words=0,neg=0,active=0,dry=0
        func reject(_ body:()throws->Void)throws {
            do{try body()}catch CityParkedReefUniformWords.Invalid.source {neg+=1;return}
            throw Failure.check("invalid numeric source unexpectedly accepted")
        }
        for r in w.states {
            try need(r.glClip.count==16&&r.material.count==16&&r.material.allSatisfy{$0.count==4},"numeric source shape")
            let m=r.material.map{SIMD4<Float>($0)},clip=(0..<4).map{j in SIMD4<Float>(Float(r.glClip[j*4]),Float(r.glClip[j*4+1]),Float(r.glClip[j*4+2]),Float(r.glClip[j*4+3]))}
            let packet=try CityParkedReefUniformWords.pack(clip:clip,material:m,width:r.width,height:r.height)
            let prefix=clip+[m[0],m[1],m[2],m[3],SIMD4(m[12].x,m[13].x,m[13].y,Float(r.height))]
            try need(packet.vectors.prefix(9).elementsEqual(prefix)&&packet.vectors[9]==SIMD4(m[12].y,m[12].z,m[12].w,0),"exact old 144B prefix / extra tide+abyss words")
            words+=packet.vectors.count*4;if m[12].w>0.01{active+=1}else{dry+=1}
            for (j,k,val) in [(12,3,Float(1.001)),(12,2,-0.01),(12,1,Float.nan),(10,2,0.01),(11,1,0.01),(13,0,306),(13,1,660.05),(14,0,1),(15,0,1),(0,3,1)] {
                var bad=m;bad[j][k]=val
                try reject{_=try CityParkedReefUniformWords.pack(clip:clip,material:bad,width:r.width,height:r.height)}
            }
            try reject{_=try CityParkedReefUniformWords.pack(clip:Array(clip.dropLast()),material:m,width:r.width,height:r.height)}
            try reject{_=try CityParkedReefUniformWords.pack(clip:clip,material:m,width:r.width,height:1)}
            var b=m;b[12].w=1;b[12].z=0.1
            try reject{_=try CityParkedReefUniformWords.pack(clip:clip,material:b,width:r.width,height:r.height)}
        }
        try need(words==1440&&active==28&&dry==8&&neg==468&&CityParkedReefUniformWords.uniformBytes==160&&CityParkedReefUniformWords.tideTextureSlot==0&&CityParkedReefUniformWords.tideMipLevels==8,"expected counts")
        print("PARKED_REEF_SOURCE_ABI_PASS rows=36 words=\(words) active=\(active) dormant=\(dry) negative=\(neg) exactOldPrefix=144 newBytes=160 actualMetal=false product=false")
    }
}
