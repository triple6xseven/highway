"""One optimized, unsigned ARM64 Native Lab. Never publishes or signs.
Requires the actual source/shader SDK gate; preserves original Canyon loaders.
"""
import hashlib,importlib.util,json,os,plistlib,re,shutil,struct,subprocess,sys,zipfile
from pathlib import Path
sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parent
LAB=HERE.parents[1];IOS=LAB.parent;ROOT=IOS.parents[1]
def load(name,path):
    spec=importlib.util.spec_from_file_location(name,path);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
base=load('x33_product',LAB/'frame/stage-advanced-metal-x33/build-preview-product.py')
join=load('unified_join',HERE/'join-unified-source.py')
pop=load('population_assets',LAB/'frame/stage-populated-metal-x34/stage-population-assets.py')
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def need(x,m):
    if not x:raise ValueError(m)
def run(*a,**kw):return subprocess.run(list(map(str,a)),check=True,**kw)
def leaves(root):
    data={}
    for p in sorted(root.rglob('*')):
        need(not p.is_symlink() and (p.is_file() or p.is_dir()),'unsafe resource leaf')
        if p.is_file():data[str(p.relative_to(root))]={'bytes':p.stat().st_size,'sha256':sha(p)}
    return data
def stage(work,legacy):
    run(sys.executable,base.ASSET,'verify',legacy)
    target=work/'UnifiedResources';shutil.copytree(legacy,target)
    pop.main(target/'CityPopulationAssetsV1')
    extra=[]
    for row in join.manifest()['canyonResources']:
        source=join.exact_row(row);dest=target/source.name
        need(not dest.exists(),'duplicate root resource '+str(dest))
        shutil.copyfile(source,dest);extra.append(dest.name)
    return target,extra,leaves(target)
def build(work,files,flags,legacy,libs,out):
    need(not out.exists() and out.parent.is_dir(),'fresh output required')
    source=run('git','-C',ROOT,'rev-parse','HEAD',capture_output=True,text=True).stdout.strip()
    need(bool(re.fullmatch(r'[0-9a-f]{40}',source)),'exact build source required')
    assets,extra,manifest=stage(work,legacy)
    originals=list(base.RESOURCES)
    base.RESOURCES=originals+['CityPopulationAssetsV1']+extra
    base.LIBS=['Terrain','Traffic','Street','Player','Sky','default','Buildings','Skyline','Palm','Parked']
    base.VERSION='0.1.3';base.BUILD='34'
    need(set(libs)==set(base.LIBS) and all(f.is_file() and f.stat().st_size>0 for f in libs.values()),'actual ten shader libraries required')
    for n,h in base.ICON_HASHES.items():need(sha(base.ICON/n)==h,'icon drift')
    info=plistlib.loads((LAB/'dev-app/Info.plist').read_bytes())
    info.update(CFBundleDisplayName='Highway Native Lab',CFBundleIdentifier=base.BUNDLE,CFBundleExecutable=base.NAME,CFBundleName=base.NAME,
                CFBundleShortVersionString=base.VERSION,CFBundleVersion=base.BUILD,HighwaySourceRevision=source,HighwayNativeSourceRevision=source)
    scene=info['UIApplicationSceneManifest']['UISceneConfigurations']['UIWindowSceneSessionRoleApplication'][0]
    scene['UISceneDelegateClassName']=base.NAME+'.UnifiedNativeModeScene';scene['UISceneConfigurationName']='Highway Native Lab'
    (work/'Info.plist').write_bytes(plistlib.dumps(info))
    p=base.project(work,files,flags,assets,libs)
    product=work/'Products'
    args=['xcodebuild','-project',p,'-target',base.NAME,'-configuration','Release','-sdk','iphoneos','CONFIGURATION_BUILD_DIR='+str(product),
          'OBJROOT='+str(work/'Intermediates'),'CODE_SIGNING_ALLOWED=NO','ENABLE_DEBUG_DYLIB=NO','ARCHS=arm64','ONLY_ACTIVE_ARCH=NO']
    settings=json.loads(run(*args,'-showBuildSettings','-json',capture_output=True,text=True).stdout)
    need(len(settings)==1,'wrong app target count')
    bs=settings[0]['buildSettings']
    for k,v in {'PRODUCT_BUNDLE_IDENTIFIER':base.BUNDLE,'PRODUCT_NAME':base.NAME,'SWIFT_OPTIMIZATION_LEVEL':'-O','ENABLE_DEBUG_DYLIB':'NO','ARCHS':'arm64','CODE_SIGNING_ALLOWED':'NO','IPHONEOS_DEPLOYMENT_TARGET':'16.0'}.items():need(bs.get(k)==v,'wrong effective setting '+k)
    run(*args,'build')
    app=product/(base.NAME+'.app');built=plistlib.loads((app/'Info.plist').read_bytes())
    for k,v in {'CFBundleIdentifier':base.BUNDLE,'CFBundleDisplayName':'Highway Native Lab','CFBundleExecutable':base.NAME,'CFBundleShortVersionString':base.VERSION,'CFBundleVersion':base.BUILD,'MinimumOSVersion':'16.0','HighwaySourceRevision':source,'HighwayNativeSourceRevision':source,'CFBundleSupportedPlatforms':['iPhoneOS'],'UIDeviceFamily':[1]}.items():need(built.get(k)==v,'app identity invalid '+k)
    need(built['UIApplicationSceneManifest']['UISceneConfigurations']['UIWindowSceneSessionRoleApplication'][0]['UISceneDelegateClassName']==base.NAME+'.UnifiedNativeModeScene','wrong scene')
    need(bool(built.get('CFBundleIcons',{}).get('CFBundlePrimaryIcon',{}).get('CFBundleIconFiles')),'missing icon')
    # Read back exact legacy and new leaves independently. Original strict
    # verifier still runs on the complete unmodified legacy source package.
    # Canyon root files intentionally have duplicate *names* of nested City
    # originals, because current independent readers require those identities.
    expected=set(base.RESOURCES)|{'Info.plist',base.NAME,'Assets.car','PkgInfo'}|{name+'.metallib' for name in base.LIBS}
    actual={x.name for x in app.iterdir()}
    icons=actual-expected
    need(expected<=actual and 'AppIcon60x60@2x.png' in icons and all(re.fullmatch(r'AppIcon(?:60x60@2x|76x76@2x~ipad|83\.5x83\.5@2x~ipad)\.png',x) for x in icons),'unexpected app inventory '+str(actual^expected))
    for k,row in manifest.items():
        f=app/k;need(f.is_file() and not f.is_symlink() and f.stat().st_size==row['bytes'] and sha(f)==row['sha256'],'resource bytes drift '+k)
    for name in base.RESOURCES:
        a,b=assets/name,app/name
        if a.is_dir():need(leaves(a)==leaves(b),'resource directory inventory drift '+name)
    # Verify shader resources copied exactly and executable is real, thin unsigned iPhoneOS.
    for k,p in libs.items():need(sha(app/(k+'.metallib'))==sha(p),'shader copy drift '+k)
    exe=app/base.NAME
    need(exe.is_file() and os.access(exe,os.X_OK),'executable missing')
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
    need((app/'PkgInfo').read_bytes()==b'APPL????','invalid PkgInfo')
    need(sha(ROOT/'LICENSE')=='967eb2e5226159fb57966f5854ba55d710e80a234cadc965f29d8c2964af2be9','license changed')
    shutil.copyfile(ROOT/'LICENSE',app/'LICENSE.txt')
    need(sha(app/'V8-LICENSE.txt')=='78525c0d6f30a84a8f349cf11bdd11c9c0bd9df87c7cbfa1cf51b3dd1af1ad5b','V8 notice changed')
    out.mkdir()
    report={'schema':1,'bundle_id':base.BUNDLE,'version':base.VERSION,'build':base.BUILD,'source':source,
            'mode':'unified Downhill and bounded City native hardware preview, optimized -O; not physical GPU/release qualification',
            'executable_sha256':sha(exe),'libraries':{k:sha(app/(k+'.metallib')) for k in base.LIBS},'resources':manifest}
    (app/'X34BuildManifest.json').write_text(json.dumps(report,sort_keys=True,indent=2)+'\n')
    ipa=out/'Highway-Native-Lab-X34-Preview-unsigned.ipa'
    with zipfile.ZipFile(ipa,'x',zipfile.ZIP_DEFLATED,compresslevel=9) as z:
        for f in sorted(app.rglob('*')):
            need(not f.is_symlink() and (f.is_file() or f.is_dir()),'unsafe product leaf')
            if f.is_file():z.write(f,'Payload/'+base.NAME+'.app/'+str(f.relative_to(app)))
    with zipfile.ZipFile(ipa) as z:
        need(z.testzip() is None and len(z.namelist())==len(set(z.namelist())),'invalid IPA zip')
        for f in app.rglob('*'):
            if f.is_file():need(z.read('Payload/'+base.NAME+'.app/'+str(f.relative_to(app)))==f.read_bytes(),'IPA payload drift')
    report['ipa_sha256']=sha(ipa);report['ipa_bytes']=ipa.stat().st_size
    (out/'BUILD-MANIFEST.json').write_text(json.dumps(report,sort_keys=True,indent=2)+'\n')
    (out/'SHA256SUMS.txt').write_text(sha(ipa)+'  '+ipa.name+'\n')
    print('X34 ACTUAL UNSIGNED SAME-BUNDLE PREVIEW IPA',ipa.stat().st_size,sha(ipa),flush=True)
if __name__=='__main__':
    work=Path(sys.argv[1]);work.mkdir();target,extra,rows=stage(work,Path(sys.argv[2]))
    print('Unified exact resource readback:',len(rows),'leaves',sum(x['bytes'] for x in rows.values()),'bytes')
