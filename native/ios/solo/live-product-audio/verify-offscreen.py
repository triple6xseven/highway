"""Actual full X35 City source/asset/Metal offscreen gate on Apple hardware.
No presentation is claimed. This is not a second shipping renderer or app.
"""
import importlib.util,plistlib,shutil,subprocess
from pathlib import Path
HERE=Path(__file__).resolve().parent
def run(*a,**kw):return subprocess.run(list(map(str,a)),check=True,**kw)
def verify(files,flags,shaders,default_sources,work,legacy,product_root):
    gate=work/'CityOffscreenGate';gate.mkdir()
    bundle=gate/'CityProbe.bundle';res=bundle/'Contents/Resources';res.mkdir(parents=True)
    (bundle/'Contents/Info.plist').write_bytes(plistlib.dumps({'CFBundlePackageType':'BNDL','CFBundleIdentifier':'io.github.highway.test.city-offscreen','CFBundleVersion':'1'}))
    p=product_root/'native/ios/city-lab/app/native-mode-product-x34/build-unified-product.py'
    spec=importlib.util.spec_from_file_location('city_package_assets',p);product=importlib.util.module_from_spec(spec);spec.loader.exec_module(product)
    assetwork=gate/'assets';assetwork.mkdir()
    actual,_,_=product.stage(assetwork,legacy)
    for leaf in actual.iterdir():
        dest=res/leaf.name
        if leaf.is_dir():shutil.copytree(leaf,dest)
        else:shutil.copy2(leaf,dest)
    def compile_library(name,inputs):
        airs=[]
        for i,source in enumerate(inputs):
            air=gate/f'{name}-{i}.air';run('xcrun','--sdk','macosx','metal','-fno-fast-math','-c',source,'-o',air);airs.append(air)
        run('xcrun','--sdk','macosx','metallib',*airs,'-o',res/(name+'.metallib'))
    compile_library('default',default_sources)
    for name,p in shaders:compile_library(name,[p])
    selected=[]
    for f in files:
        if f.name=='CityX33PreviewResources.swift':
            s=f.read_text()
            a='#if canImport(UIKit) && canImport(Metal) && HIGHWAY_CITY_STAGE_ADVANCED_X33_PREVIEW && !targetEnvironment(simulator)\nimport UIKit\n'
            if s.count(a)!=1:raise ValueError('exact resource loader seam drift')
            # The actual loader has no UIKit operations; only remove its
            # platform guard in this private offscreen test executable.
            q=gate/f.name;q.write_text(s.replace(a,'#if canImport(Metal) && HIGHWAY_CITY_STAGE_ADVANCED_X33_PREVIEW\n',1));selected.append(q)
        elif f.name not in {'NativeDriveAudioTelemetry.swift','NativeDriveAudioOwner.swift','VehicleVoice.swift','VehicleVoice.generated.swift','VehicleRoadAudio.swift','VehicleAudioSession.swift','VehicleAudioDSP.swift','VehicleAudioSource.swift','CanyonModeStageController.swift','UnifiedNativeModeApplication.swift','NativeRenderer.swift','NativeArrowTouchSurface.swift'}:
            selected.append(f)
    # Omit the Unity/UIKit app flags; retain the exact City source/runtime
    # flags and explicit offscreen-only Stage method.
    f=[x for x in flags if x not in {'HIGHWAY_NATIVE_UNIFIED_X34','HIGHWAY_RESTRICTED_PRACTICE'}]+['HIGHWAY_CITY_STAGE_METAL_TEST']
    run('xcrun','--sdk','macosx','swiftc','-swift-version','5','-parse-as-library','-O','-module-cache-path',gate/'cache',*[x for name in f for x in ('-D',name)],*selected,HERE/'tests/CityActualGPUChecks.swift','-o',gate/'CityGPU')
    run(gate/'CityGPU',bundle)
