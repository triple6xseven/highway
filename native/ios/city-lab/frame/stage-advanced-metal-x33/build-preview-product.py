"""Actual unsigned ARM64 X33 hardware preview in the already installed native ID.
Called only after the actual source/shader SDK gate; no stable alias or deployment.
"""
import hashlib,json,os,plistlib,re,shutil,stat,struct,subprocess,sys,zipfile
from pathlib import Path
BUNDLE='io.github.triple6xseven.highway.nativeprototype'
NAME='HighwayNative'
VERSION='0.1.2'
BUILD='33'
HERE=Path(__file__).resolve().parent
LAB=HERE.parents[1];IOS=LAB.parent;ROOT=IOS.parents[1]
ASSET=LAB/'package/advanced-preview-x33/stage_preview_assets.py'
ICON=IOS/'platform/assets/NativeAppIcon.xcassets'
ICON_HASHES={'Contents.json':'0fd49ba3c3585c709678e0046a821c3c60685ec7063720d30d3a3448be3a208b',
             'AppIcon.appiconset/Contents.json':'3725fefca1cc2f15dcff52b03b7db47884c8141e5be1d4e559367b76117f8c48',
             'AppIcon.appiconset/AppIcon.png':'f00af2252b294b67ceb52d55ec8726f7b30d4fae836a28f60a7f387d612acaa3'}
RESOURCES=['CityComposedVisualAssetsV1','CityPracticeAdvancedAssetsV1','CityAdvancedSkyX33','CityAdvancedChaseObstacles.json','ZxcAppearanceStockV1','AdvancedPreviewResourceManifest.json']
LIBS=['Terrain','Traffic','Street','Player','Sky','default']
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def run(*a,**kw):return subprocess.run(list(map(str,a)),check=True,**kw)
def need(c,msg):
    if not c:raise ValueError(msg)
def pbx(g,depth=0):
    if isinstance(g,int):return str(g)
    if isinstance(g,str):return json.dumps(g)
    if isinstance(g,list):return '('+', '.join(pbx(v) for v in g)+')'
    if isinstance(g,dict):return '{\n'+''.join('\t'*(depth+1)+pbx(k)+' = '+pbx(v,depth+1)+';\n' for k,v in g.items())+'\t'*depth+'}'
    raise TypeError(g)
def project(work,files,flags,assets,libs):
    objects={};ref=[];src=[];res=[]
    def add(key,isa,**values):
        k=hashlib.sha256(('X33/'+key).encode()).hexdigest()[:24].upper()
        need(k not in objects,'duplicate project object')
        objects[k]=dict(isa=isa,**values);return k
    def addfile(p,t,items):
        need(p.is_file() or p.is_dir(),'missing exact source/resource '+str(p))
        p=p.resolve();k=str(p)
        r=add('file/'+k,'PBXFileReference',lastKnownFileType=t,path=str(p),sourceTree='<absolute>')
        ref.append(r);items.append(add('build/'+k,'PBXBuildFile',fileRef=r))
    for f in files:addfile(f,'sourcecode.swift',src)
    for name in RESOURCES:
        p=assets/name;addfile(p,'folder' if p.is_dir() else 'text.json',res)
    for name in LIBS:addfile(libs[name],'archive.metal-library',res)
    addfile(ICON,'folder.assetcatalog',res)
    prod=add('product','PBXFileReference',explicitFileType='wrapper.application',includeInIndex=0,path=NAME+'.app',sourceTree='BUILT_PRODUCTS_DIR')
    products=add('products','PBXGroup',children=[prod],name='Products',sourceTree='<group>')
    main=add('main','PBXGroup',children=ref+[products],sourceTree='<group>')
    sp=add('source-phase','PBXSourcesBuildPhase',buildActionMask=2147483647,files=src,runOnlyForDeploymentPostprocessing=0)
    fp=add('framework-phase','PBXFrameworksBuildPhase',buildActionMask=2147483647,files=[],runOnlyForDeploymentPostprocessing=0)
    rp=add('resources-phase','PBXResourcesBuildPhase',buildActionMask=2147483647,files=res,runOnlyForDeploymentPostprocessing=0)
    common={'SDKROOT':'iphoneos','SUPPORTED_PLATFORMS':'iphoneos','ARCHS':'arm64','ONLY_ACTIVE_ARCH':'NO',
      'IPHONEOS_DEPLOYMENT_TARGET':'16.0','SWIFT_VERSION':'5.0','SWIFT_STRICT_CONCURRENCY':'minimal',
      'SWIFT_OPTIMIZATION_LEVEL':'-O','SWIFT_COMPILATION_MODE':'wholemodule','SWIFT_ENABLE_BATCH_MODE':'NO',
      'CLANG_ENABLE_MODULES':'YES','ENABLE_USER_SCRIPT_SANDBOXING':'YES','CODE_SIGNING_ALLOWED':'NO',
      'CODE_SIGNING_REQUIRED':'NO','CODE_SIGN_STYLE':'Manual','CODE_SIGN_IDENTITY':'','DEVELOPMENT_TEAM':'',
      'PROVISIONING_PROFILE_SPECIFIER':'','SKIP_INSTALL':'YES','DEBUG_INFORMATION_FORMAT':'dwarf',
      'ENABLE_TESTABILITY':'NO','ENABLE_DEBUG_DYLIB':'NO'}
    pc=add('project/Release','XCBuildConfiguration',name='Release',buildSettings=common)
    tc=add('target/Release','XCBuildConfiguration',name='Release',buildSettings={**common,
      'PRODUCT_BUNDLE_IDENTIFIER':BUNDLE,'PRODUCT_NAME':NAME,'INFOPLIST_FILE':str(work/'Info.plist'),
      'TARGETED_DEVICE_FAMILY':'1','SUPPORTS_MACCATALYST':'NO','SUPPORTS_MAC_DESIGNED_FOR_IPHONE_IPAD':'NO',
      'SUPPORTS_XR_DESIGNED_FOR_IPHONE_IPAD':'NO','GENERATE_INFOPLIST_FILE':'NO','ASSETCATALOG_COMPILER_APPICON_NAME':'AppIcon',
      'MARKETING_VERSION':VERSION,'CURRENT_PROJECT_VERSION':BUILD,
      'SWIFT_ACTIVE_COMPILATION_CONDITIONS':'$(inherited) '+' '.join(flags),
      'LD_RUNPATH_SEARCH_PATHS':'$(inherited) @executable_path/Frameworks'})
    plc=add('projectConfigs','XCConfigurationList',buildConfigurations=[pc],defaultConfigurationIsVisible=0,defaultConfigurationName='Release')
    tlc=add('targetConfigs','XCConfigurationList',buildConfigurations=[tc],defaultConfigurationIsVisible=0,defaultConfigurationName='Release')
    target=add('target','PBXNativeTarget',buildConfigurationList=tlc,buildPhases=[sp,fp,rp],buildRules=[],dependencies=[],name=NAME,
      productName=NAME,productReference=prod,productType='com.apple.product-type.application')
    root=add('project','PBXProject',attributes={'LastSwiftUpdateCheck':'1600','LastUpgradeCheck':'1600'},buildConfigurationList=plc,
      compatibilityVersion='Xcode 14.0',developmentRegion='en',hasScannedForEncodings=0,knownRegions=['en','Base'],
      mainGroup=main,productRefGroup=products,projectDirPath='',projectRoot='',targets=[target])
    g=dict(archiveVersion=1,classes={},objectVersion=56,objects=objects,rootObject=root)
    path=work/(NAME+'.xcodeproj');path.mkdir()
    (path/'project.pbxproj').write_text('// !$*UTF8*$!\n'+pbx(g)+'\n')
    return path

def build(work,files,flags,assets,libs,out):
    need(not out.exists() and out.parent.is_dir(),'fresh IPA output directory required')
    run(sys.executable,ASSET,'verify',assets)
    need(set(libs)==set(LIBS) and all(f.is_file() and f.stat().st_size>0 for f in libs.values()),'actual six shader libraries required')
    for name,digest in ICON_HASHES.items():need(sha(ICON/name)==digest,'canonical icon changed '+name)
    source=run('git','-C',ROOT,'rev-parse','HEAD',capture_output=True,text=True).stdout.strip()
    need(bool(re.fullmatch(r'[0-9a-f]{40}',source)),'invalid exact build revision')
    info=plistlib.loads((LAB/'dev-app/Info.plist').read_bytes())
    # Same installed application identity; no separate diagnostic slot.
    info.update(CFBundleDisplayName='Highway Native Lab',CFBundleIdentifier=BUNDLE,CFBundleExecutable=NAME,CFBundleName=NAME,
       CFBundleShortVersionString=VERSION,CFBundleVersion=BUILD,HighwaySourceRevision=source)
    info['UIApplicationSceneManifest']['UISceneConfigurations']['UIWindowSceneSessionRoleApplication'][0]['UISceneDelegateClassName']=NAME+'.CityDevScene'
    (work/'Info.plist').write_bytes(plistlib.dumps(info))
    p=project(work,files,flags,assets,libs)
    product=work/'Products'
    args=['xcodebuild','-project',p,'-target',NAME,'-configuration','Release','-sdk','iphoneos',
          'CONFIGURATION_BUILD_DIR='+str(product),'OBJROOT='+str(work/'Intermediates'),
          'CODE_SIGNING_ALLOWED=NO','ENABLE_DEBUG_DYLIB=NO','ARCHS=arm64','ONLY_ACTIVE_ARCH=NO']
    settings=json.loads(run(*args,'-showBuildSettings','-json',capture_output=True,text=True).stdout)
    need(len(settings)==1,'wrong app target count')
    bs=settings[0]['buildSettings']
    for k,v in {'PRODUCT_BUNDLE_IDENTIFIER':BUNDLE,'PRODUCT_NAME':NAME,'SWIFT_OPTIMIZATION_LEVEL':'-O',
                'ENABLE_DEBUG_DYLIB':'NO','ARCHS':'arm64','CODE_SIGNING_ALLOWED':'NO','IPHONEOS_DEPLOYMENT_TARGET':'16.0'}.items():
        need(bs.get(k)==v,'wrong effective build setting '+k)
    run(*args,'build')
    app=product/(NAME+'.app')
    run(sys.executable,ASSET,'verify-app',app)
    built=plistlib.loads((app/'Info.plist').read_bytes())
    need(all(built.get(k)==v for k,v in {'CFBundleIdentifier':BUNDLE,'CFBundleDisplayName':'Highway Native Lab',
      'CFBundleExecutable':NAME,'CFBundleShortVersionString':VERSION,'CFBundleVersion':BUILD,'MinimumOSVersion':'16.0','HighwaySourceRevision':source}.items()),'actual app identity invalid')
    need(built.get('CFBundleSupportedPlatforms')==['iPhoneOS'] and built.get('UIDeviceFamily')==[1],'wrong app platform')
    need(bool(built.get('CFBundleIcons',{}).get('CFBundlePrimaryIcon',{}).get('CFBundleIconFiles')),'actual icon missing')
    exe=app/NAME
    need(exe.is_file() and os.access(exe,os.X_OK),'actual executable missing')
    need(run('xcrun','lipo','-archs',exe,capture_output=True,text=True).stdout.strip()=='arm64','not thin arm64')
    raw=exe.read_bytes();magic,cpu,sub,kind,cmds,nbytes,fl,res=struct.unpack_from('<8I',raw)
    need((magic,cpu,kind)==(0xfeedfacf,0x100000c,2) and 0<cmds<=1024,'not executable')
    off=32;platforms=[]
    for _ in range(cmds):
        cmd,size=struct.unpack_from('<II',raw,off)
        need(size>=8 and off+size<=32+nbytes and cmd!=0x1d,'embedded signature or invalid command')
        if cmd==0x32:platforms.append(struct.unpack_from('<I',raw,off+8)[0])
        off+=size
    need(off==32+nbytes and platforms==[2],'not actual iPhoneOS executable')
    expected=set(RESOURCES)|{'Info.plist',NAME,'Assets.car','PkgInfo'}|{name+'.metallib' for name in LIBS}
    actual={x.name for x in app.iterdir()}
    icons=actual-expected
    need('AppIcon60x60@2x.png' in icons and all(re.fullmatch(r'AppIcon(?:60x60@2x|76x76@2x~ipad|83\.5x83\.5@2x~ipad)\.png',x) for x in icons),'unexpected app output '+str(icons))
    need(expected<=actual,'app source/resource missing')
    need((app/'PkgInfo').read_bytes()==b'APPL????','invalid PkgInfo')
    # Notices and exact output provenance travel with the unsigned package.
    asset_manifest=assets/'AdvancedPreviewResourceManifest.json'
    license=ROOT/'LICENSE';v8=IOS/'core/physics/math/V8-LICENSE.txt'
    need(sha(license)=='967eb2e5226159fb57966f5854ba55d710e80a234cadc965f29d8c2964af2be9','license changed')
    need(sha(v8)=='78525c0d6f30a84a8f349cf11bdd11c9c0bd9df87c7cbfa1cf51b3dd1af1ad5b','V8 notice changed')
    out.mkdir()
    shutil.copyfile(license,app/'LICENSE.txt');shutil.copyfile(v8,app/'V8-LICENSE.txt')
    manifest={'schema':1,'bundle_id':BUNDLE,'version':VERSION,'build':BUILD,'source':source,
              'mode':'developer hardware preview optimized Swift -O; no physical GPU or production release admission',
              'asset_manifest_sha256':sha(asset_manifest),'executable_sha256':sha(exe),'libraries':{k:sha(app/(k+'.metallib')) for k in LIBS}}
    (app/'X33BuildManifest.json').write_text(json.dumps(manifest,sort_keys=True,indent=2)+'\n')
    ipa=out/'Highway-Native-Lab-X33-Preview-unsigned.ipa'
    with zipfile.ZipFile(ipa,'x',zipfile.ZIP_DEFLATED,compresslevel=9) as z:
        for f in sorted(app.rglob('*')):
            need(not f.is_symlink() and (f.is_file() or f.is_dir()),'unsafe product leaf')
            if f.is_file():z.write(f,'Payload/'+NAME+'.app/'+str(f.relative_to(app)))
    with zipfile.ZipFile(ipa) as z:
        need(z.testzip() is None and len(z.namelist())==len(set(z.namelist())),'invalid IPA zip')
        for f in app.rglob('*'):
            if f.is_file():need(z.read('Payload/'+NAME+'.app/'+str(f.relative_to(app)))==f.read_bytes(),'IPA payload drift')
    manifest['ipa_sha256']=sha(ipa);manifest['ipa_bytes']=ipa.stat().st_size
    (out/'BUILD-MANIFEST.json').write_text(json.dumps(manifest,sort_keys=True,indent=2)+'\n')
    (out/'SHA256SUMS.txt').write_text(sha(ipa)+'  '+ipa.name+'\n')
    print('X33 ACTUAL UNSIGNED SAME-BUNDLE PREVIEW IPA',ipa.stat().st_size,sha(ipa),flush=True)
