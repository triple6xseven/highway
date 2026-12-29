"""Combine independently reviewed X34 population and mode source owners.
This generates temporary files only. No replacement of published app or source.
"""
import hashlib,json,re,subprocess,sys
from pathlib import Path
HERE=Path(__file__).resolve().parent
LAB=HERE.parents[1];IOS=LAB.parent;ROOT=IOS.parents[1]
MODE=LAB/'app/native-mode-integration-x34'
POP=LAB/'frame/stage-populated-metal-x34'
OLD_DRAIN='frames.drained && libraries==nil && depth==nil && surface.superview==nil && controls.superview==nil'
NEW_DRAIN='frames.drained && frames.run==nil && frames.pending==nil && libraries==nil && depth==nil && preview==nil && !uploadReady && installedOwner==nil && configuredExtent==nil && layout==nil && root==nil && !attached && surface.metalLayer.device==nil && surface.superview==nil && controls.superview==nil'
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def need(x,m):
    if not x:raise ValueError(m)
def run(*cmd):subprocess.run(list(map(str,cmd)),check=True)
def exact_row(row):
    p=IOS/row['path']
    need(p.is_file() and not p.is_symlink() and p.stat().st_size==row['bytes'] and sha(p)==row['sha256'],'Canyon source drift '+str(p))
    return p
def manifest():
    m=json.loads((MODE/'SourceJoinManifest.json').read_text())
    need(m['schema']==1 and m['bundleID']=='io.github.triple6xseven.highway.nativeprototype','mode manifest')
    return m
def join(work,files,flags,app):
    work.mkdir()
    mode=work/'mode'
    run(sys.executable,MODE/'make-mode-overlays.py',mode)
    source=app/'CityPracticeStageAdapter.swift'
    need(sha(source)=='fd79ad87c0e4345149bf865dbb4d4c825554a9828d54edbc0e374640e266e502','populated adapter drift')
    baseline=mode/'preview-adapter/CityPracticeStageAdapter.swift'
    need(sha(baseline)=='5ea9ad20f7e71a8502c79a0fc2a0a7a87849a6ca51f822c52418eafcfe9a034c','unified adapter drift')
    s=source.read_text()
    need(s.count(OLD_DRAIN)==1 and baseline.read_text().count(NEW_DRAIN)==1,'drain seam drift')
    joined=work/'CityPracticeStageAdapter.swift'
    joined.write_text(s.replace(OLD_DRAIN,NEW_DRAIN,1))
    # Do not keep either old @main or the old controller. Do not remove
    # other names that share a suffix; all expected replaced inputs explicit.
    remove={'CityDevApplication.swift','CityDevController.swift','CityPracticeStageAdapter.swift'}
    original=list(files)
    need(all(sum(p.name==n for p in original)==1 for n in remove),'preview graph ambiguous')
    files=[p for p in original if p.name not in remove]
    m=manifest()
    for row in m['canyonSwift']:
        path=exact_row(row)
        if row['path']=='platform/HighwayNativeApp.swift':continue
        if path not in files:files.append(path)
    files += [joined,mode/'CanyonModeStageController.swift',mode/'CityModeStageController.swift']+[MODE/n for n in m['nativeModeSources']]
    need(len(set(files))==len(files),'duplicate source path')
    need(len(set(p.name for p in files))==len(files),'ambiguous Swift source basenames')
    need(all(p.is_file() and not p.is_symlink() for p in files),'missing source leaf')
    # One app entry point only; source comments are not entry points.
    mains=[p for p in files if re.search(r"(?m)^@main\b",p.read_text())]
    need(mains==[MODE/'UnifiedNativeModeApplication.swift'],'unexpected application entry: '+str(mains))
    return files,flags+m['requiredNativeFlags']
def default_library_sources():
    return [exact_row(r) for r in manifest()['defaultMetalSources']]
if __name__=='__main__':
    out=Path(sys.argv[1]);out.mkdir()
    app=out/'app';run(sys.executable,POP/'make-populated-app-overlay.py',app)
    m=manifest()
    for key in ('canyonSwift','defaultMetalSources','canyonResources'):
        for row in m[key]:exact_row(row)
    files=[app/'CityPracticeStageAdapter.swift',LAB/'dev-app/CityDevApplication.swift',LAB/'dev-app/CityDevController.swift']
    sources,flags=join(out/'joined',files,[],app)
    print('Exact join inputs',len(sources),'flags',flags)
