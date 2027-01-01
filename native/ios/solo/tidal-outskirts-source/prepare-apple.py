"""Private original Metal harness projection: actual mesh before/after, two eyes, 6 captures."""
from pathlib import Path
import hashlib,sys
source,out=map(Path,sys.argv[1:])
assert hashlib.sha256(source.read_bytes()).hexdigest()=='83cefb9d40ded22be6d4df812aa54f471d559fa4661d0df60207dbeb7273b513'
s=source.read_text()
a=s.index('        let cameras:[(String,Camera)]=[');b=s.index('        func packed',a)
s=s[:a]+'''        let cameras:[(String,Camera)]=[
            ("interior",Camera(eye:SIMD3(12,21,28),target:SIMD3(13,2,28),aspect:Float(w)/Float(h))),
            ("outskirts",Camera(eye:SIMD3(278,15,-108),target:SIMD3(285,2,-108),aspect:Float(w)/Float(h)))]
'''+s[b:]
a=s.index('            let shadowCommand=');s=s[:a]+'''            guard let annex=mesh.sections.last,annex.id=="terrain.tidal-outskirts" else{throw PreviewError.missing("actual fringe required")}
            for variant in ["base","annexA","annexB"] {
            let count=variant=="base" ? annex.firstIndex:mesh.indices.count
'''+s[a:]
s=s.replace('indexCount:mesh.indices.count,indexType:', 'indexCount:count,indexType:')
assert s.count('indexCount:count,indexType:')==2
s=s.replace('            var previous:Data?,previousDepth:Data?\n            for option in [0,3,7] {','            let option=7')
a=s.index('                try need(valid>w*h/20');b=s.index('        try JSONSerialization.data',a)
s=s[:a]+'''                let stem=name+"-"+variant
                try png(bytes,stem)
                try bytes.write(to:root.appendingPathComponent(stem+".bgra"))
                try z.write(to:root.appendingPathComponent(stem+".depth"))
                summaries.append(["name":name,"variant":variant,"occupied":valid,"indexCount":count,"gpuMS":(command.gpuEndTime-command.gpuStartTime)*1000])
            }
        }
'''+s[b:]
s=s.replace('views=3 shadowPairs=6','views=2 draws=6')
out.write_text(s)
