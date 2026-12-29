#!/usr/bin/env python3
"""Read the pinned X34 unified graph; produce reviewable TEMPORARY inputs only.
Default portability check: exact seams and negative drift; --sdk additionally
typechecks the single real Swift product with the iPhoneOS SDK. No shared file,
project, release workflow, identifier, binary, signing or simulator mutation.
"""
import argparse, ast, hashlib, importlib.util, os, subprocess, sys, tempfile
from pathlib import Path
sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parent
ASH=HERE.parents[1]
X='9f121590d9e512a2134ac77395d44f1adf21949d'
X35='f804364bf7203335ce7aac8208f618305fd74535'
PINS={
'CityAdvancedClearMaterial.swift':'c3f619c265cff14fe4b716696932b7d1cf73ea96afced9e15175c2f6c22a2ab0',
'CityAdvancedPlayerDrawPlan.swift':'77923e63de099d8ef64cc93b4a245c04c16781b311121f1b01e269eaf36bf4dd',
'CityX34SharedPassTransaction.swift':'a5f23adcac6d04279677d4c3af05141c57791cad35a3583c124adcaca1630d47',
'NativeCityVehicleDraw.swift':'a4d3525d60a7d4d21660487cf26647ae7f0c1866e9ab9894051b4350e5a3fb0b',
'CityStageAdvancedMetalResources.swift':'79d0d1e107c391b564942747cdf4e100a221952d8def8888a02650253f06db70',
'CityX33PreviewResources.swift':'663ee963fb51d2392c9ae663ecdb74b1bddd9e9505ee7647ea904935ed717ead'}
def need(x,msg):
    if not x: raise ValueError(msg)
def replace(s,a,b):
    need(s.count(a)==1,'ambiguous or missing X34 seam: '+a[:110]);return s.replace(a,b)
def transform(name,raw):
    need(hashlib.sha256(raw).hexdigest()==PINS[name],'X34 drift: '+name);s=raw.decode()
    if name=='CityAdvancedClearMaterial.swift':
        s=replace(s,'snapshot.prepared.descriptor.vehicleID==31 && snapshot.prepared.descriptor.equipped == .stock',
                  'ZxcX34KitFrame.supports(snapshot)')
    elif name=='CityAdvancedPlayerDrawPlan.swift':
        s=replace(s,'    let draw:CityVehicleDrawPlan','    let appearance:ZxcX34KitFrame?\n    var acceptedLook:ZxcAppearanceSelectionOwner.Snapshot {source.look}\n    let draw:CityVehicleDrawPlan')
        s=replace(s,'owner:CityAdvancedClearMaterialOwner){','owner:CityAdvancedClearMaterialOwner,appearance:ZxcX34KitFrame?){\n        self.appearance=appearance')
        s=replace(s,'                  actual.look.prepared.descriptor.equipped == .stock,','                  ZxcX34KitFrame.supports(actual.look),')
        s=replace(s,'return .init(draw:draw,source:actual,owner:materialOwner)','''let kit = actual.look.prepared.descriptor.equipped == .stock ? nil : try ZxcX34KitFrame(accepted:actual,stock:draw)
            return .init(draw:draw,source:actual,owner:materialOwner,appearance:kit)''')
    elif name=='NativeCityVehicleDraw.swift':
        s=replace(s,'        var opaqueRanges:[Range<Int>] {source.opaqueRanges}','''        // These ranges refer only to the owner's authentic UInt32 buffer.
        // Additive parts have their own bounded UInt16 indices and stable IDs.
        var opaqueRanges:[Range<Int>] {
            guard source.appearance?.kit.suppressFactoryWing==true else{return source.opaqueRanges}
            return [ZxcCityOpaqueKit.first,ZxcCityOpaqueKit.second,ZxcCityOpaqueKit.last]+Array(source.opaqueRanges.dropFirst())
        }
        var expectedOpaque:Int {source.appearance?.expectedOpaque ?? 5}
        var accessoryIDs:[String] {source.appearance?.kit.accessoryIDs ?? []}
        var equippedRevision:String? {source.acceptedLook.catalogSHA256}
        var equippedGeneration:UInt64? {source.acceptedLook.generation}''')
        s=replace(s,'var indexCount:Int {source.draw.resource.opaqueIndices+source.draw.resource.opticIndices}',
         'var indexCount:Int {source.draw.resource.opaqueIndices+source.draw.resource.opticIndices-(source.appearance?.kit.suppressFactoryWing==true ? 348:0)+(source.appearance?.kit.accessoryIndices ?? 0)}')
        s=replace(s,'var actualBufferBytes:Int {source.draw.resource.bufferBytes}','var actualBufferBytes:Int {source.draw.resource.bufferBytes+(source.appearance?.kit.equippedBufferBytes ?? 0)}')
        # Default arguments preserve the original no-override ABI/path for
        # legacy renderer and stock. New finish changes only these values.
        s=replace(s,'entry:CityVehicleDrawPlan.Entry,index:MTLBuffer) {',
                    'entry:CityVehicleDrawPlan.Entry,index:MTLBuffer,finish:NativeVehicleFinish.UniformColors?=nil) {')
        s=replace(s,'eyeBrake:plan.eyeBrake,paint:gpu.paint,rim:gpu.rim)',
                    'eyeBrake:plan.eyeBrake,paint:finish?.paint ?? gpu.paint,rim:finish?.rim ?? gpu.rim)')
        s=replace(s,'private func emitOpaque(_ encoder:MTLRenderCommandEncoder,plan:CityVehicleDrawPlan) {',
                    'private func emitOpaque(_ encoder:MTLRenderCommandEncoder,plan:CityVehicleDrawPlan,finish:NativeVehicleFinish.UniformColors?=nil) {')
        s=replace(s,'entry:entry,index:gpu.opaqueIndex)','entry:entry,index:gpu.opaqueIndex,finish:finish)')
        s=replace(s,'private func emitOptical(_ encoder:MTLRenderCommandEncoder,plan:CityVehicleDrawPlan) {',
                    'private func emitOptical(_ encoder:MTLRenderCommandEncoder,plan:CityVehicleDrawPlan,finish:NativeVehicleFinish.UniformColors?=nil) {')
        s=replace(s,'entry:plan.optical,index:gpu.opticIndex)','entry:plan.optical,index:gpu.opticIndex,finish:finish)')
        s=replace(s,'        emitOptical(encoder,plan:prepared.source.draw)',
                  """        let finish=ZxcX34FinishBinding.override(prepared.source.acceptedLook,stockPaint:gpu.paint,stockRim:gpu.rim)
        emitOptical(encoder,plan:prepared.source.draw,finish:finish)""")
        s=replace(s,'        guard let color=descriptor.colorAttachments[0].texture,let depth=descriptor.depthAttachment.texture,\n              plan.matches',
         '''        if let appearance=plan.appearance {
            try ZxcCityOpaqueKit.validate(kit:appearance.kit,source:.init(vertices:gpu.opaqueVertex,indices:gpu.opaqueIndex),device:device)
        }
        guard let color=descriptor.colorAttachments[0].texture,let depth=descriptor.depthAttachment.texture,
              plan.matches''')
        s=replace(s,'        emitOpaque(encoder,plan:prepared.source.draw)\n        advancedPhase=1','''        let n:Int
        let finish=ZxcX34FinishBinding.override(prepared.source.acceptedLook,stockPaint:gpu.paint,stockRim:gpu.rim)
        if let appearance=prepared.source.appearance {
            let draw=prepared.source.draw,c=draw.view.projection
            let u=ZxcMaterialUniforms(viewProjection:simd_float4x4(columns:(c[0],c[1],c[2],c[3])),model:draw.opaque[0].model.metalMatrix,
                    eyeBrake:draw.eyeBrake,paint:finish?.paint ?? gpu.paint,rim:finish?.rim ?? gpu.rim)
            // Bind X34's own GL-clip shader, depth and original geometry.
            encoder.setRenderPipelineState(gpu.opaquePipeline);encoder.setDepthStencilState(gpu.opaqueDepth)
            encoder.setFrontFacing(.counterClockwise);encoder.setCullMode(.none)
            n=try ZxcCityOpaqueKit.encode(encoder,kit:appearance.kit,source:.init(vertices:gpu.opaqueVertex,indices:gpu.opaqueIndex),
                                         bodyUniform:u,wheels:appearance.wheels)
        }else{emitOpaque(encoder,plan:prepared.source.draw,finish:finish);n=prepared.source.draw.opaque.count}
        guard n==prepared.expectedOpaque else{throw CityVehicleDrawError.invalidResource}
        advancedPhase=1''')
        s=replace(s,'        return prepared.source.draw.opaque.count','        return n')
    elif name=='CityX34SharedPassTransaction.swift':
        s=replace(s,'static func encode<E>(current:','static func encode<E>(expectedPlayerOpaque:Int=5,current:')
        s=replace(s,'        try check();try preflight();try check()','        guard (5...16).contains(expectedPlayerOpaque) else{throw CityX33SharedPassFailure.invalidCount}\n        try check();try preflight();try check()')
        s=replace(s,'layer == .playerOpaque ? 5:', 'layer == .playerOpaque ? expectedPlayerOpaque:')
    elif name=='CityX33PreviewResources.swift':
        s=replace(s,'    let appearance:ZxcAppearanceSelectionOwner','    let appearance:ZxcAppearanceSelectionOwner\n    let appearanceStore:ZxcAccessoryKitStore')
        s=replace(s,'color:.bgra8Unorm_srgb,depth:.depth32Float,sampleCount:1)',
                  'color:.bgra8Unorm_srgb,depth:.depth32Float,sampleCount:1,renderMode:.boundOpaqueOnly)')
        s=replace(s,'appearance:appearance,skyGeometry:skyGeometry','appearance:appearance,appearanceStore:store,skyGeometry:skyGeometry')
    elif name=='CityStageAdvancedMetalResources.swift':
        s=replace(s,'CityX34SharedPassTransaction.encode(current:', 'CityX34SharedPassTransaction.encode(expectedPlayerOpaque:playerPlan.expectedOpaque,current:')
    return s
def run(*a,**k):
    return subprocess.run(list(map(str,a)),check=True,**k)
def qualify(x,out,sdk=False,x35=False):
    check=lambda *a:subprocess.check_output(['git','-C',str(x),*a]).decode().strip()
    need(check('rev-parse','HEAD')==(X35 if x35 else X),'wrong Agent X review SHA')
    need(not check('status','--porcelain','--untracked-files=no'),'modified Agent X source')
    need(out.is_dir() and not any(out.iterdir()),'empty scratch required')
    need(x not in out.resolve().parents and ASH not in out.resolve().parents,'no output under either source')
    lab=x/'native/ios/city-lab';f=lab/'frame';pop=f/'stage-populated-metal-x34';player=out/'player'
    run(sys.executable,f/'advanced-player-draw-x33/make-player-overlays.py',player)
    render=out/'CityStageAdvancedMetalResources.swift';run(sys.executable,pop/'make-populated-renderer-overlay.py',render)
    app=out/'app';run(sys.executable,pop/'make-populated-app-overlay.py',app)
    inputs=[f/'advanced-look-x32/CityAdvancedClearMaterial.swift',f/'advanced-player-draw-x33/CityAdvancedPlayerDrawPlan.swift',
            pop/'CityX34SharedPassTransaction.swift',player/'NativeCityVehicleDraw.swift',render,app/'CityX33PreviewResources.swift']
    patched=out/'qualified';patched.mkdir()
    for path in inputs:
        b=path.read_bytes();s=transform(path.name,b)
        try: transform(path.name,b+b'\n')
        except ValueError: pass
        else: raise ValueError('drift not rejected: '+path.name)
        (patched/path.name).write_text(s)
    shader=player/'ZxcAdvancedPlayer.metal'
    need(hashlib.sha256(shader.read_bytes()).hexdigest()=='a2bb531cbb2ac35cfd38aa078bba274ecbbcdf4c78bb2daae9243cf4953d3c81','advanced shader mismatch')
    # Ask the reviewed owner for its complete 1-app graph, taking its source
    # list only. The interception is limited to the exact final parse call;
    # all of its integrity/graph gates run, then we invoke actual SDK ourselves.
    # Do NOT execute the old graph's standalone build, packaging or publish.
    graph=lab/'app/native-mode-product-x34/verify-unified-sdk.py'
    need(hashlib.sha256(graph.read_bytes()).hexdigest()=='65d5fc2cce18ce05b8e70169c9a4f762e4cc34bca1651341da3daf8de9b0d8d5','X34 graph drift')
    # Preserve the script's __file__ for owner-relative imports and resource paths.
    src=graph.read_text()
    if x35:
        # X35 is the same verified X34 graph plus the owner's exact pacing
        # transform. Extract only its pinned literal insertion, preserve all
        # owner-relative checks, no rewrite/approximation of pacing logic.
        pacing=lab/'app/frame-pacing-x35/verify-pacing-sdk.py'
        raw=pacing.read_bytes()
        need(hashlib.sha256(raw).hexdigest()=='491b0ea769911de66e1b4938163cf655650148a77d5faf3d8170bacd7bdd0fad','X35 pacing SDK wrapper drift')
        assignments={n.targets[0].id:n.value for n in ast.parse(raw.decode()).body if isinstance(n,ast.Assign) and len(n.targets)==1 and isinstance(n.targets[0],ast.Name)}
        anchor=ast.literal_eval(assignments['anchor']); insertion=assignments['replace']
        need(isinstance(insertion,ast.BinOp) and isinstance(insertion.op,ast.Add) and isinstance(insertion.left,ast.Name) and insertion.left.id=='anchor','X35 source insertion shape drift')
        src=replace(src,anchor,anchor+ast.literal_eval(insertion.right))
        print('ASHLEY_X35_PACING_GRAPH_SEAL_PASS source='+X35)
    old='''        if graph_only:
            run('swiftc','-frontend','-parse',*files)
            print('Source graph + Swift lexical parse only:',len(files),'inputs')
            return'''
    new='''        if graph_only:
            qualify_actual_sdk(files,flags,work)
            return'''
    src=replace(src,old,new)
    def compile_graph(files,flags,work):
        selected={n:patched/n for n in PINS}
        selected.update({n:ASH/n for n in ['ZxcAccessoryMetal.swift','ZxcAccessoryKitStore.swift','ZxcAppearanceSelectionOwner.swift']})
        need(all(sum(p.name==n for p in files)==1 for n in selected),'ambiguous replacement')
        joined=[selected.get(p.name,p) for p in files]+[ASH/'city/ZxcCityOpaqueKit.swift',ASH/'city/ZxcX34KitFrame.swift']
        mains=[p for p in joined if any(line.startswith('@main') for line in p.read_text().splitlines())]
        need(len(mains)==1 and mains[0].name=='UnifiedNativeModeApplication.swift','single product entry')
        need(len(joined)==len(set(p.name for p in joined)),'duplicate basename')
        garage=[ASH/q for q in ["garage/NativeGarageKitStore.swift","garage/NativeGarageEditSession.swift","integration/ZxcGaragePresentationBinding.swift","integration/NativeGaragePreviewReceiptGate.swift","integration/ZxcNativeGarageHost.swift","integration/ZxcX34GarageReceiptBridge.swift","ui/GarageBodyBoardModel.swift","ui/ZxcBodyBoardCatalog.swift","ui/NativeGarageBodyBoardController.swift"]]
        if any(p.exists() for p in garage):
            need(all(p.is_file() and not p.is_symlink() for p in garage),'partial garage module in Ashley checkout')
            need(len(set(p.name for p in joined+garage))==len(joined+garage),'garage duplicate basename')
            joined+=garage
        shelf=ASH/'looks/NativeBodyLookShelfStore.swift'
        need(shelf.is_file() and not shelf.is_symlink(),'missing named body shelf')
        joined.append(shelf)
        finish=ASH/'finish/NativeVehicleFinish.swift'
        need(finish.is_file() and not finish.is_symlink(),'missing finish contract')
        joined.append(finish)
        # Exact related production paths, no recursive globs/tests.
        finishSession=[ASH/q for q in ["finish/session/NativeFinishFileStore.swift","finish/session/NativeFinishEditSession.swift","finish/ui/FinishHexEditor.swift","finish/ui/NativeFinishBoardController.swift"]]
        if any(p.exists() for p in finishSession):
            need(all(p.is_file() and not p.is_symlink() for p in finishSession),'partial finish session/UI')
            joined+=finishSession
        # Mechanical garage is a saved-value and setup calculation only.
        # Original core tuning files are pinned, no parallel physical solver.
        core=ASH.parent/'core/tuning'
        pin_tuning={'TuningSelection.swift':'834e3621a2008b2c618f437c783acdb616c996b3cacd9f443617194422debd35',
                    'TuningSetup.swift':'5d1685ce2fed8113282d980eed98e044754ec99ed112e195949662a0c5fce5ae',
                    'TuningStockData.generated.swift':'c9074e7fec863f824420ee3a73876bcfcac0a9dccfd7903d6c09fc15355ad818'}
        for name,digest in pin_tuning.items():
            p=core/name
            need(p.is_file() and not p.is_symlink() and hashlib.sha256(p.read_bytes()).hexdigest()==digest,'unqualified tuning source '+name)
            joined.append(p)
        tuning=[ASH/q for q in ['tuning/NativeGarageTuningStore.swift','tuning/NativeGarageTuningEditSession.swift',
                    'tuning/NativeGarageSetupHandoff.swift','tuning/ui/GarageTuningCatalog.swift','tuning/ui/GarageTuningControlModel.swift',
                    'tuning/ui/NativeGarageTuningBoardController.swift']]
        need(all(p.is_file() and not p.is_symlink() for p in tuning),'partial mechanical value editor')
        joined+=tuning
        need(len(set(p.name for p in joined))==len(joined),'duplicate basename after garage integration')
        if not sdk:
            print(('ASHLEY_X35' if x35 else 'ASHLEY_X34')+'_OWNER_GRAPH_PASS inputs='+str(len(joined))+' entry='+mains[0].name+' compiler=false runtime=false')
            return
        sdkroot=run('xcrun','--sdk','iphoneos','--show-sdk-path',capture_output=True,text=True).stdout.strip()
        run('xcrun','--sdk','iphoneos','swiftc','-swift-version','5','-parse-as-library','-typecheck','-target','arm64-apple-ios16.0',
            '-sdk',sdkroot,'-module-cache-path',work/'modules',*[v for flag in flags for v in ('-D',flag)],*joined)
        run('xcrun','--sdk','iphoneos','metal','-fno-fast-math','-c',shader,'-o',out/'actual-player.air')
        print(('ASHLEY_X35' if x35 else 'ASHLEY_X34')+'_ACTUAL_IPHONEOS_PASS singleProduct=1 inputs='+str(len(joined))+' appliedSeams=6 shader=originalAdvanced runtime=false')
    data={'__file__':str(graph),'__name__':'reviewed_x34_graph','qualify_actual_sdk':compile_graph}
    exec(compile(src,str(graph),'exec'),data)
    args=sys.argv[:];sys.argv=[str(graph),'--graph-only']
    try:data['main']()
    finally:sys.argv=args
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('x34',type=Path);p.add_argument('scratch',type=Path);p.add_argument('--sdk',action='store_true');p.add_argument('--x35',action='store_true');a=p.parse_args()
    qualify(a.x34.resolve(),a.scratch.resolve(),a.sdk,a.x35);print('ASHLEY_X34_HANDOFF_PASS exactSeams=6 mutatedSourcesRefused=6 noSharedWrites=true')
