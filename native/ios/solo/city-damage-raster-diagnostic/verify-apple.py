"""New actual GPU diagnosis rather than repeat the former full-scene test."""
from pathlib import Path
import tempfile,sys,hashlib
HERE=Path(__file__).resolve().parent
OLD=HERE.parent/'city-asterion-damage-drive'
GRAPH='38ea3cdd530e79420dff554e37e04bea4fa190cc60179773138e3f192d9c6822'
def edit(s,a,b):
 if s.count(a)!=1:raise ValueError('diagnostic seam '+a)
 return s.replace(a,b,1)
raw=(OLD/'AppleDamageDriveChecks.swift').read_bytes()
assert hashlib.sha256(raw).hexdigest()=='0907f1fbbf597a912063e665b2c2bac5c3b5c4206902414d7875414137a519e3'
s=raw.decode()
s=edit(s,'        let appearance=try ZxcAppearanceSelectionOwner(store:store,initial:stock,projectedPixels:512,finish:factory)','')
s=edit(s,'            let gpu=try makeGPU()','            let gpu=try makeGPU()\n            let appearance=try ZxcAppearanceSelectionOwner(store:store,initial:stock,projectedPixels:512,finish:factory)')
s=edit(s,'        let color=try target(.bgra8Unorm_srgb),depth=try target(.depth32Float)', '        let color=try target(.bgra8Unorm_srgb),depth=try target(.depth32Float)\n        let facadeColor=try target(.bgra8Unorm_srgb),facadeDepth=try target(.depth32Float)')
s=edit(s,'            let rgba,z:[UInt32],count:CityAsterionSceneMetal.Counts','''            let rgba,z,facadeRGBA,facadeDepth:[UInt32],count:CityAsterionSceneMetal.Counts
            let words,matrices:[SIMD4<Float>],rows:[CityHeliosFacadeHostPlan.Row]''')
s=edit(s,'            let selected:Set<Int>=[0,contact,contact+7,contact+15,contact+30]', '            let selected:Set<Int>=[0,contact+30]')
s=edit(s,'''                    let count=try nonnil(stage.withAsterionScene(f){p,authority,r,current in
                        try gpu.encode(p,authority:authority,run:r,command:cmd,color:color,depth:depth,current:{current()})
                    },"one actual scene")''','''                    let encoded=try nonnil(stage.withAsterionScene(f){p,authority,r,current in
                        let count=try gpu.encode(p,authority:authority,run:r,command:cmd,color:color,depth:depth,current:{current()})
                        let isolated=try gpu.encodeFacadeDiagnostic(p,command:cmd,color:facadeColor,depth:facadeDepth,current:current)
                        try need(isolated==count.facade,"same complete facade geometry")
                        let matrices=try nonnil(p.source.population?.decoration?.matrices,"exact source matrices")
                        return (count,p.facadeRows,matrices)
                    },"one actual scene")
                    let (count,rows,matrices)=encoded''')
# Copy full and isolated targets in the same actual readback command.
s=edit(s,'        struct Capture {','''        let facadeReadback=try nonnil(device.makeBuffer(length:row*h,options:.storageModeShared),"facade color readback")
        let facadeDepthReadback=try nonnil(device.makeBuffer(length:row*h,options:.storageModeShared),"facade depth readback")
        struct Capture {''')
s=edit(s,'[(color,readback),(depth,depthReadback)]','[(color,readback),(depth,depthReadback),(facadeColor,facadeReadback),(facadeDepth,facadeDepthReadback)]')
s=edit(s,'frames[tick] = .init(rgba:rgba,z:z,count:count,snapshot:f.sourceReadout.snapshot,view:f.camera.view.glClip)', 'frames[tick] = .init(rgba:rgba,z:z,facadeRGBA:words(facadeReadback),facadeDepth:words(facadeDepthReadback),count:count,words:f.materialWords,matrices:matrices,rows:rows,snapshot:f.sourceReadout.snapshot,view:f.camera.view.glClip)')
mark='        var totals=[Int](),frameCount=0'
assert s.count(mark)==1
s=s.split(mark)[0]+(HERE/'Compare.swift.txt').read_text()+'    }\n}\n'
script=(OLD/'verify-apple.py').read_text()
script=edit(script,"dc10ed4b94cdd7080e7d8f6ddb2c280c876500667067333ed381a9ee36075d08",GRAPH)
# Original verifier uses its overlay module for digest, pins and validation.
script=edit(script,"HERE/'AppleDamageDriveChecks.swift'","PROBE")
sys.path.insert(0,str(OLD))
# Don't allow our diagnostic overlay (which intentionally lacks helpers) to
# override the original verifier's import.
sys.modules.pop('overlay',None)
with tempfile.TemporaryDirectory(prefix='hwy-damage-raster-diagnostic-') as name:
 p=Path(name)/'DamageDiagnostic.swift';p.write_text(s)
 exec(compile(script,str(OLD/'verify-apple.py'),'exec'),{'__file__':str(OLD/'verify-apple.py'),'__name__':'__main__','PROBE':p})
