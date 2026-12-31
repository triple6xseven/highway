"""Actual UIKit visual controls, both sizes and every selected map state."""
from pathlib import Path
import hashlib,shlex,subprocess,sys,tempfile,importlib.util
HERE=Path(__file__).resolve().parent
OLD=HERE.parent/'product-city-map'
graph,out=map(lambda p:Path(p).resolve(),sys.argv[1:])
def edit(s,a,b):
 assert s.count(a)==1,a[:100]
 return s.replace(a,b,1)
p=(OLD/'MapSimulatorProbe.swift').read_text()
assert hashlib.sha256(p.encode()).hexdigest()=='88ccd72c3e2cedb210dac3e1bfea835b81b5c4416b3f4d99de5b6d1cb9344a22'
p=edit(p,'ASHLEY_CITY_MAP_UIKIT_PASS mapSizes=2 states=4 buttons=3 overlay=true landscapeComponent=true actualUIKit=true physicalDevice=false','ASHLEY_CITY_MAP_FIXED_UIKIT_PASS mapSizes=2 states=6 buttons=3 allReachable=true glyphPixels=true landscapeComponent=true actualUIKit=true physicalDevice=false')
p=edit(p,'            let image=raster(p),mapImage=raster(canvas)','''            // The previous screenshots showed temporarily invisible titles
            // and the compact scroll cut off the second action. Test actual
            // button glyph pixels and reachable bounds in every state, not
            // only title strings and nominal 44-point heights.
            var rects=[CGRect]()
            for id in ["city.map.close","city.map.zoom","city.map.labels"]{
                guard let b=button(p,id),let cg=raster(b).cgImage else{throw ProbeError.invalid("button render")}
                let rect=p.convert(b.bounds,from:b)
                try need(p.bounds.contains(rect)&&rect.width>=44&&rect.height>=44 && !b.isHidden && b.isEnabled,"always reachable "+id)
                try need(rects.allSatisfy{!$0.intersects(rect)},"buttons nonoverlap")
                rects.append(rect)
                let w=cg.width,h=cg.height
                var raw=[UInt8](repeating:0,count:w*h*4)
                let ok=raw.withUnsafeMutableBytes{buf -> Bool in
                    guard let ctx=CGContext(data:buf.baseAddress,width:w,height:h,bitsPerComponent:8,bytesPerRow:w*4,
                       space:CGColorSpaceCreateDeviceRGB(),bitmapInfo:CGImageAlphaInfo.premultipliedLast.rawValue) else{return false}
                    ctx.draw(cg,in:CGRect(x:0,y:0,width:w,height:h));return true
                }
                try need(ok,"actual button RGB")
                let glyphs=stride(from:0,to:raw.count,by:4).filter{raw[$0]>220&&raw[$0+1]>220&&raw[$0+2]>220&&raw[$0+3]>220}.count
                try need(glyphs>=16 && glyphs<w*h/2,"visible white button text "+id+" pixels=\\(glyphs)")
            }
            let image=raster(p),mapImage=raster(canvas)''')
p=edit(p,'''            if i==0{
                zoom.sendActions(for:.touchUpInside);try need(zoom.title(for:.normal)=="Whole city","actual nearby toggle")
                let b=try render(panel,"nearby");try need(a != b,"nearby changes actual pixels")
                zoom.sendActions(for:.touchUpInside);label.sendActions(for:.touchUpInside)
                try need(label.title(for:.normal)=="Show districts","actual biome toggle")
                let c=try render(panel,"biomes");try need(a != c,"biome overlay changes actual pixels")
            }''','''            zoom.sendActions(for:.touchUpInside);try need(zoom.title(for:.normal)=="Whole city","actual nearby toggle")
            let b=try render(panel,i==0 ? "nearby":"compact-nearby");try need(a != b,"nearby changes actual pixels")
            zoom.sendActions(for:.touchUpInside);label.sendActions(for:.touchUpInside)
            try need(label.title(for:.normal)=="Show districts","actual biome toggle")
            let c=try render(panel,i==0 ? "biomes":"compact-biomes");try need(a != c,"biome overlay changes actual pixels")''')
s=(OLD/'verify-simulator.sh').read_text()
assert hashlib.sha256(s.encode()).hexdigest()=='1a133b1a9614f84f3aee5eb60877b288631cf28bac30b1a751b84c1d43c2296b'
s=edit(s,'ASHLEY_CITY_MAP_UIKIT_PASS mapSizes=2 states=4 buttons=3 overlay=true landscapeComponent=true actualUIKit=true physicalDevice=false','ASHLEY_CITY_MAP_FIXED_UIKIT_PASS mapSizes=2 states=6 buttons=3 allReachable=true glyphPixels=true landscapeComponent=true actualUIKit=true physicalDevice=false')
s=edit(s,'for n in overview compact nearby biomes;','for n in overview compact nearby biomes compact-nearby compact-biomes;')
with tempfile.TemporaryDirectory(prefix='fixed-map-sim-') as d:
 d=Path(d)
 # Compile exact product candidate map sources; on CI only the small
 # map lane is needed, no full GPU graph construction.
 spec=importlib.util.spec_from_file_location('playability_overlay',HERE/'overlay.py')
 overlay=importlib.util.module_from_spec(spec);spec.loader.exec_module(overlay)
 hashes={'NativeCityMap.swift':'0092c4e072f88a0f2f2e3821a7e0046184b90f7fddf771568d21d14d73514c8b',
         'NativeCityMapSource.generated.swift':'3f20117f723ced854297a63ccb9731362d2ab763a85f9b72d70d72ee9e874a02',
         'NativeCityMapOverlay.swift':'2f3faca7743d1ff202b13a2ef6bc6da325cfa8a3859583e2c5ef8e5b281c7a0f'}
 for n,h in hashes.items():
    data=(graph/n).read_bytes()
    if graph==OLD and n=='NativeCityMapOverlay.swift':data=overlay.patch_map(data.decode()).encode()
    assert hashlib.sha256(data).hexdigest()==h,n
    (d/n).write_bytes(data)
 (d/'MapSimulatorProbe.swift').write_text(p)
 s=edit(s,'lane=native/ios/solo/product-city-map','lane='+shlex.quote(str(d)))
 subprocess.run(['bash','-n'],input=s,text=True,check=True)
 subprocess.run(['bash','-s','--',str(out)],input=s,text=True,check=True)
