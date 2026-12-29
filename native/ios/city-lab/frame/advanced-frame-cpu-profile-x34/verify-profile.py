#!/usr/bin/env python3
"""Actual X33-source CPU profile, isolated same-file host extension; no GPU/FPS."""
import argparse,hashlib,importlib.util,json,os,subprocess,sys
from pathlib import Path
HERE=Path(__file__).resolve().parent
LAB=HERE.parents[1];ROOT=LAB.parents[2]
BASE='60f19a3af4cd176c6677045c095b4a65c8c8aff2'
ASH='fc5f2e3b8ffe782d9548f0f5b302f92e88ecb46f'
sys.dont_write_bytecode=True
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def run(*a,**kw):return subprocess.run(list(map(str,a)),check=True,**kw)
def git(*a):return subprocess.check_output(['git','-C',str(ROOT),*a])
def original(p):
    if p.is_symlink() or p.read_bytes()!=git('show',BASE+':'+str(p.relative_to(ROOT))):
        raise ValueError(f'actual source drift: {p}')
def make_fixture(raw,views,out,limit):
    if sha(raw)!='02a63e6044532aff10354becd779daa58e8839167f8cb2c1d10d4dfcea3aa2b7' or sha(views)!='af7612dda719c693a770356ccdeab0936738689ec667e81b410919e4592cca2e':
        raise ValueError('sealed exact original raw/view witness required')
    source=json.loads(views.read_text());tape=json.loads(raw.read_text())
    assert source['pin']==tape['sourceRevision'] and source['tree']==tape['sourceTree']
    by_name={t['name']:t for t in tape['traces']};traces=[]
    for t in source['traces']:
        if len(traces)==limit:break
        r=by_name[t['name']]
        assert r['start']==t['start']
        commands=[]
        for row in r['rows']:
            e=row['expected'];body=e['pose']['body']
            commands.append(dict(command=row['command'],tick=e['ticks'],warp=e['recoveryWarp'],time=e['pose']['time'],x=body['x'],z=body['z']))
        rows=[]
        for v in t['rows']:
            if not v['supported']:break
            rows.append(dict(tick=v['tick'],warp=v['warp'],phase=v['phase'],time=v['time'],dt=v['dt'],width=v['width'],height=v['height'],
                             x=v['state']['x'],z=v['state']['z'],clip=v['camera']['glClip'],bins=v['terrain']['bins']))
        traces.append(dict(name=t['name'],start=t['start'],ticks=commands,views=rows))
    out.write_text(json.dumps(dict(pin=source['pin'],tree=source['tree'],traces=traces),separators=(',',':'),allow_nan=False))
    print('X34 exact fixture traces',len(traces),'views',sum(len(t['views']) for t in traces),flush=True)
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('raw',type=Path);p.add_argument('views',type=Path);p.add_argument('legacy',type=Path);p.add_argument('advanced',type=Path);p.add_argument('composed',type=Path);p.add_argument('obstacles',type=Path)
    p.add_argument('--street-plan',type=Path);p.add_argument('--street-contacts',type=Path);p.add_argument('out',type=Path);p.add_argument('--traces',type=int,default=3);p.add_argument('--build-only',action='store_true');p.add_argument('--variant',choices=['baseline','immutable','street-pair'],default='baseline')
    a=p.parse_args();a.out=a.out.resolve();a.out.mkdir(exist_ok=True)
    if sha(a.obstacles)!='ace047060e89090078105f89f02167c6a871a502fd1d3ae2f9872e7ad4624182':raise ValueError('exact obstacles')
    fixture=a.out/'fixture.json';make_fixture(a.raw,a.views,fixture,a.traces)
    if git('rev-parse',ASH+':native/ios/appearance').decode().strip()!='6bd93c11701b2041c759f6105c1597246fc93d60':raise ValueError('wrong Ashley owner')
    stagefolder=LAB/'app/advanced-stage-flight-x33';original(stagefolder/'make-stage-overlay.py')
    for f in stagefolder.glob('*.swift.txt'):original(f)
    stage=a.out/'CityPracticeStage.swift';run(sys.executable,stagefolder/'make-stage-overlay.py',stage)
    stage.write_text(stage.read_text()+'\n'+(HERE/'StageScopeForHost.swift.txt').read_text())
    spec=importlib.util.spec_from_file_location('x30_sources',LAB/'frame/x30-composition-qualification/verify-perspective-scene.py')
    mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
    fs=[f for f in mod.sources(False) if f.name not in {'PerspectiveSceneChecks.swift','CityPracticeStage.swift'}]
    admission=LAB/'app/advanced-view-admission-x32/CityAdvancedViewAdmission.swift'
    fs += [LAB/'app/stage-composed-source-binding/CityStageComposedSourceBinding.swift',admission]
    for path in ['advanced-pose-x32','advanced-chase-world-x32','advanced-look-x32']:fs+=sorted((LAB/'frame'/path).glob('City*.swift'))
    for f in fs+[LAB/'stage/CityPracticeStage.swift']:original(f)
    for name in ['BodyKitSelection.swift','BodyLookBook.swift','ZxcAppearanceSelectionOwner.swift','tests/ZxcSelectionHostChecks.swift']:
        raw=git('show',ASH+':native/ios/appearance/'+name)
        if name.startswith('tests/'):
            anchor=b'@main @MainActor enum ZxcSelectionHostChecks'
            if raw.count(anchor)!=1:raise ValueError('Ashley host fixture drift')
            raw=raw.split(anchor)[0];name='StoreFixture.swift'
        f=a.out/name;f.write_bytes(raw);fs.append(f)
    if a.variant=='immutable':
        path=a.out/'CityAdvancedViewAdmission.proposed.swift'
        text=admission.read_text()
        # Keep default full parity checks in prepare, as today. For the
        # exact private immutable candidate scope only, retain all actual
        # binding/material/current/owner/cut/look checks and skip repeated
        # value equality that cannot change within the minted struct.
        old='binding:Binding,owner:CityAdvancedClearMaterialOwner)->Bool {'
        if text.count(old)!=1:raise ValueError('immutable probe anchor')
        text=text.replace(old,'binding:Binding,owner:CityAdvancedClearMaterialOwner,verifyImmutable:Bool=true)->Bool {',1)
        anchor='        let cut=cutID\n        guard !retired'
        if text.count(anchor)!=1:raise ValueError('immutable probe cut')
        text=text.replace(anchor,'''        @MainActor func parity(_ actual:CityAdvancedClearMaterialFrame)->Bool {
            if verifyImmutable {return exact(frame,actual,owner:owner,binding:binding)}
            // Full immutable exact checks already succeeded in prepare,
            // same private candidate fields. Recheck actual effective look.
            return owner.acceptsLook(frame.look) && owner.acceptsLook(actual.look)
        }
        let cut=cutID
        guard !retired''',1)
        text=text.replace('exact(frame,receipt,owner:owner,binding:binding)','parity(receipt)')
        text=text.replace('self.exact(frame,accepted,owner:owner,binding:binding)','parity(accepted)')
        old='self.sourceCurrent(actual,candidate.source,binding:binding,owner:materialOwner)'
        if text.count(old)!=1:raise ValueError('immutable scope anchor')
        text=text.replace(old,'self.sourceCurrent(actual,candidate.source,binding:binding,owner:materialOwner,verifyImmutable:false)')
        path.write_text(text);fs=[path if f==admission else f for f in fs]
    if a.variant=='street-pair':
        if not a.street_plan or not a.street_contacts or sha(a.street_plan)!='a9843bf9213266b932a3ce581dac7bc6a363778967328bf185a7794f8b2b3073' or sha(a.street_contacts)!='a2cbd1f238cd94a6caf6d896304fd861aaa5814341513ce371f368a43b8ff74e':
            raise ValueError('exact selected original street and contact source witnesses required')
        spec=importlib.util.spec_from_file_location('street_pair',HERE/'make-street-pair.py');pair=importlib.util.module_from_spec(spec);spec.loader.exec_module(pair)
        sourceCat,candidate=pair.generate(a.out)
        fs=[sourceCat if f==pair.CATALOGUE else f for f in fs];fs += [candidate,HERE/'StreetPair.swift']
        originalChecks=LAB/'frame/street-draw-x30/tests/StreetDrawPlanChecks.swift';original(originalChecks)
        checks=originalChecks.read_text()
        if checks.count('@main struct StreetDrawPlanChecks')!=1 or checks.count('static func main()throws')!=1 or checks.count('let args=CommandLine.arguments;')!=1:
            raise ValueError('street source oracle source drift')
        checks=checks.replace('@main struct StreetDrawPlanChecks','struct X34OriginalStreetPlanChecks').replace('static func main()throws','static func run(_ args:[String])throws').replace('let args=CommandLine.arguments;','').replace('CityStreetDrawPlan(', 'CityStreetDrawPlanCachedProbe(')
        f=a.out/'OriginalStreetPlanChecks.cached.swift';f.write_text(checks);fs.append(f)
    flags=[x for f in ('HIGHWAY_ASSET_CONTRACT_HOST_ONLY','HIGHWAY_PALM_PACK_HOST_ONLY','HIGHWAY_CITY_TERRAIN_HOST_ONLY','HIGHWAY_CITY_VISUAL_REPLAY_HOST_ONLY',
                        'HIGHWAY_STOCK_TERRAIN_HOST_ONLY','HIGHWAY_CITY_STAGE_HOST_ONLY','HIGHWAY_CITY_CHASE_VIEW','HIGHWAY_CITY_CHASE_HOST_ONLY','HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK',
                        'HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE','HIGHWAY_CITY_STAGE_ADVANCED_X33_CANDIDATE') for x in ('-D',f)]
    if a.variant=='street-pair':flags += ['-D','HIGHWAY_X34_STREET_PAIR']
    swift=os.environ.get('SWIFTC','swiftc')
    exe=a.out/a.variant
    run(swift,'-O','-whole-module-optimization','-swift-version','5','-parse-as-library','-module-cache-path',a.out/'modules',*flags,*fs,stage,HERE/'ProfileChecks.swift','-o',exe)
    if not a.build_only:
        # Fresh wrapper process: compiler peak RSS must not contaminate the
        # runtime's child resource usage. Linux KiB; not per-frame allocations.
        run(sys.executable,'-c','import subprocess,sys,resource,time;t=time.monotonic();r=subprocess.run(sys.argv[1:]);print("elapsed_s",time.monotonic()-t,"peak_rss_kib",resource.getrusage(resource.RUSAGE_CHILDREN).ru_maxrss);raise SystemExit(r.returncode)',
            exe,fixture,a.legacy,a.advanced,a.composed,a.obstacles,*([a.street_plan,a.street_contacts] if a.variant=='street-pair' else []))
if __name__=='__main__':main()
