"""One real source packet, 12 mandatory lit/Tag repeats + private row/primitive markers."""
from pathlib import Path
import importlib.util,hashlib,sys
sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parent
def edit(s,a,b):
 assert s.count(a)==1,(a[:120],s.count(a));return s.replace(a,b)
def source(repo):
 p=repo/'native/ios/solo/city-facade-gradient/probe.py'
 assert hashlib.sha256(p.read_bytes()).hexdigest()=='5f9bc7f4536ddad36696656beb7b48725cbf2cab141fbb06b3df5f0b33c3c88d'
 spec=importlib.util.spec_from_file_location('prior_gradient_probe',p);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);s=m.source(repo)
 s=edit(s,'let focus:Set<Int>=[9120,9121,9361]','let focus:Set<Int>=[9361]')
 a='''        let gradGPU=try makeGPU("BuildingsGradient"),roughOriginal=try makeGPU("BuildingsRoughOriginal"),roughGradient=try makeGPU("BuildingsRoughGradient"),tagOriginal=try makeGPU("BuildingsTagOriginal"),tagGradient=try makeGPU("BuildingsTagGradient")
        let variants:[(String,CityAsterionSceneMetal)]=[("A1",routeGPU),("C1",gradGPU),("C2",gradGPU),("A2",routeGPU),("A3",routeGPU),("C3",gradGPU),("RO1",roughOriginal),("RG1",roughGradient),("RG2",roughGradient),("RO2",roughOriginal),("TO",tagOriginal),("TG",tagGradient)]'''
 b='''        let gradGPU=try makeGPU("BuildingsGradient"),tagOriginal=try makeGPU("BuildingsTagOriginal"),tagGradient=try makeGPU("BuildingsTagGradient")
        let rowOriginal=try makeGPU("BuildingsRowOriginal"),rowGradient=try makeGPU("BuildingsRowGradient")
        let primitivePaths=["BuildingsPrimitiveOriginal","BuildingsPrimitiveGradient"].map{libs.appendingPathComponent($0+".metallib")}
        let primitivePresent=primitivePaths.map{FileManager.default.fileExists(atPath:$0.path)}
        try need(primitivePresent[0]==primitivePresent[1],"both or neither optional primitive libraries")
        let canPrimitive=device.supportsShaderBarycentricCoordinates
        try need(!primitivePresent[0] || canPrimitive,"primitive_id queried hardware support")
        let primitiveOriginal=primitivePresent[0] ? try makeGPU("BuildingsPrimitiveOriginal"):nil
        let primitiveGradient=primitivePresent[0] ? try makeGPU("BuildingsPrimitiveGradient"):nil
        print("FACADE_TAG_PRIMITIVE_SUPPORT device=\\(device.name) hardware=\\(canPrimitive) active=\\(primitivePresent[0])")
        let coreVariants:[(String,CityAsterionSceneMetal)]=[("A1",routeGPU),("C1",gradGPU),("C2",gradGPU),("A2",routeGPU),("A3",routeGPU),("C3",gradGPU),("TO1",tagOriginal),("TG1",tagGradient),("TG2",tagGradient),("TO2",tagOriginal),("TO3",tagOriginal),("TG3",tagGradient)]
        var identityVariants:[(String,CityAsterionSceneMetal)]=[("ROWO1",rowOriginal),("ROWG1",rowGradient),("ROWG2",rowGradient),("ROWO2",rowOriginal)]
        var mipGPUs:[(String,CityAsterionSceneMetal)]=[("A",routeGPU),("C",gradGPU),("TO",tagOriginal),("TG",tagGradient),("ROWO",rowOriginal),("ROWG",rowGradient)]
        if let primitiveOriginal,let primitiveGradient{
            identityVariants += [("PRIMO1",primitiveOriginal),("PRIMG1",primitiveGradient),("PRIMG2",primitiveGradient),("PRIMO2",primitiveOriginal)]
            mipGPUs += [("PRIMO",primitiveOriginal),("PRIMG",primitiveGradient)]
        }'''
 s=edit(s,a,b)
 s=edit(s,'for (name,gpu) in [("A",routeGPU),("C",gradGPU),("RO",roughOriginal),("RG",roughGradient),("TO",tagOriginal),("TG",tagGradient)]{','for (name,gpu) in mipGPUs{')
 s=edit(s,'        var receipts=0','        var receipts=0,expectedReceipts=coreVariants.count')
 s=edit(s,'''                    @MainActor func capture(_ gpu:CityAsterionSceneMetal,_ label:String)throws{''', (HERE/'Attribution.swift.txt').read_text()+'''                    @MainActor func capture(_ gpu:CityAsterionSceneMetal,_ label:String)throws{''')
 s=edit(s,'''                        if label=="A1" || label=="C1"{try d.write(to:dir.appendingPathComponent(label+".depth"))}''','''                        if label=="A1" || label=="C1" || label=="TO1" || label=="TG1"{try d.write(to:dir.appendingPathComponent(label+".depth"))}
                        let probeWord=rgba[135*w+31]
                        let atPixel=String(format:"%08x",probeWord)
                        print("FACADE_TAG_PIXEL mode=\\(label) bgra=\\(atPixel) depth=\\(String(format:"%08x",z[135*w+31]))")
                        if label.hasPrefix("PRIM"){primitiveAtPixel(probeWord,label:label)}''')
 s=edit(s,'''                    for (label,gpu) in variants{try capture(gpu,label)}''','''                    for (label,gpu) in coreVariants{try capture(gpu,label)}
                    if identityBounds{
                        expectedReceipts+=identityVariants.count
                        for (label,gpu) in identityVariants{try capture(gpu,label)}
                    }else{print("FACADE_TAG_IDENTITY_UNAVAILABLE reason=sourceRowOrTriangleLimitMandatoryTagStillCaptured")}''')
 s=edit(s,'''try need(receipts==36&&routeRenders==3&&routeRenders+routeSkipped==9362&&routeOwners==[189,188,170,169,168,167,149]&&peakWindow<=4,"exact targeted source route")''','''try need(receipts==expectedReceipts&&routeRenders==1&&routeRenders+routeSkipped==9362&&routeOwners==[189,188,170,169,168,167,149]&&peakWindow<=4,"exact single targeted source route")''')
 s=edit(s,'''print("FACADE_GRADIENT_CAPTURE_COMPLETE ticks=9361 samples=3 passes=36 actualOffscreen=true actualPresented=false physicalDevice=false")''','''print("FACADE_TAG_CAPTURE_COMPLETE ticks=9361 samples=1 passes=\\(receipts) actualOffscreen=true actualPresented=false physicalDevice=false")''')
 # Keep existing authenticated source/capture log grammar from prior run to
 # reproduce exact source/depth and draw checks. No FPS reporting.
 return s
if __name__=='__main__':
 repo,dst=map(Path,sys.argv[1:]);dst.write_text(source(repo))
