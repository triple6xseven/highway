#!/usr/bin/env python3
"""Capture real Xcode SDK and Swift identity before simulator boot, then validate identical bytes before the fresh link. No late xcrun Swift version query."""
from pathlib import Path
import hashlib,json,os,subprocess,time
assert __debug__
C=lambda x:(json.dumps(x,sort_keys=True,separators=(',',':'))+'\n').encode()
H=lambda b:hashlib.sha256(b).hexdigest()
TARGETS={'iphoneos':'arm64-apple-ios16.0','iphonesimulator':'x86_64-apple-ios16.0-simulator'}

def file_identity(path):
    p=Path(path);assert p.is_absolute() and p.is_file();q=p.resolve(strict=True)
    h=hashlib.sha256()
    with q.open('rb') as f:
        for b in iter(lambda:f.read(1024*1024),b''):h.update(b)
    return {'path':str(p),'resolvedPath':str(q),'bytes':q.stat().st_size,'sha256':h.hexdigest()}

def sdk_identity(path):
    p=Path(path);assert p.is_absolute() and p.is_dir();q=p.resolve(strict=True)
    settings={n:file_identity(q/n) for n in ('SDKSettings.json','SDKSettings.plist') if (q/n).is_file()};assert settings
    return {'path':str(p),'resolvedPath':str(q),'settings':settings}

def developer_path(value):
    p=Path(value);assert p.is_absolute() and p.is_dir()
    if p.suffix=='.app':p=p/'Contents/Developer'
    p=p.resolve(strict=True);assert p.is_dir();return p

def query(label,args,limit=600):
    # Actual pre-boot process only. No raw argv, environment or output in timing logs; tool version retained as technical evidence separately.
    start=time.monotonic();print('SWIFT_IDENTITY_QUERY_START',label,flush=True)
    try:return subprocess.check_output(list(map(str,args)),timeout=limit,text=True).strip()
    finally:print('SWIFT_IDENTITY_QUERY_END',label,round(time.monotonic()-start,3),'seconds',flush=True)

def capture_toolchain():
    dev=developer_path(os.environ.get('DEVELOPER_DIR') or query('developer-selector',['xcode-select','-p']))
    os.environ['DEVELOPER_DIR']=str(dev) # freeze the actual selected Developer path for this and following steps
    xcode=query('xcode-version',['xcodebuild','-version']);assert xcode.startswith('Xcode ') and 'Build version ' in xcode
    rows={}
    for name,target in TARGETS.items():
        sdk=query(name+'-sdk-path',['xcrun','--sdk',name,'--show-sdk-path'])
        # Preserve invocation basename swiftc (it may be a symlink); do not execute resolved swift-driver basename.
        driver=query(name+'-swiftc-path',['xcrun','--sdk',name,'--find','swiftc']);p=Path(driver)
        assert p.name=='swiftc' and p.is_absolute() and os.access(p,os.X_OK)
        d=file_identity(p);frontend=file_identity(p.parent/'swift-frontend');sd=sdk_identity(sdk)
        assert Path(d['resolvedPath']).is_relative_to(dev) and Path(frontend['resolvedPath']).is_relative_to(dev) and Path(sd['resolvedPath']).is_relative_to(dev)
        v=query(name+'-swiftc-version-direct',[driver,'--version']);assert 'Apple Swift version' in v
        info=json.loads(query(name+'-swiftc-target-direct',[driver,'-sdk',sdk,'-target',target,'-print-target-info']));assert info['compilerVersion'] in v and info['target']['triple']==target
        rows[name]={'target':target,'driver':d,'frontend':frontend,'sdk':sd,'compilerVersion':v,'targetInfoSHA256':H(C(info))}
    identity={'schema':'native-apple-toolchain-identity-v1','developerDir':str(dev),'xcodeVersion':xcode,'targets':rows}
    print('SWIFT_TOOLCHAIN_PREBOOT_IDENTITY_PASS',H(C(identity)),flush=True)
    return identity

def verify_toolchain(identity,name):
    start=time.monotonic();assert identity['schema']=='native-apple-toolchain-identity-v1' and set(identity['targets'])==set(TARGETS) and name in TARGETS
    assert os.environ.get('DEVELOPER_DIR'), 'Exact preflight DEVELOPER_DIR missing; do not silently select another Xcode'
    dev=developer_path(os.environ['DEVELOPER_DIR']);assert str(dev)==identity['developerDir']
    d=identity['targets'][name];assert d['target']==TARGETS[name] and 'Apple Swift version' in d['compilerVersion']
    for k in ('driver','frontend'):
        p=Path(d[k]['path']);assert p.is_absolute() and os.access(p,os.X_OK) and file_identity(p)==d[k] and Path(d[k]['resolvedPath']).is_relative_to(dev),k
    assert Path(d['driver']['path']).name=='swiftc'
    assert sdk_identity(d['sdk']['path'])==d['sdk'] and Path(d['sdk']['resolvedPath']).is_relative_to(dev),'SDK identity changed'
    print('SWIFT_TOOLCHAIN_CURRENT_BYTES_PASS',name,H(C(identity)),round(time.monotonic()-start,3),'seconds',flush=True)
    # The version is actual preflight output bound to identical current driver/frontend/SDK bytes.
    # An additional version query is unnecessary; the next command is the fresh actual full Swift link.
    return d['sdk']['path'],d['driver']['path'],d['compilerVersion'],H(C(identity))
