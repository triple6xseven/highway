#!/usr/bin/env python3
"""Trusted-main publisher for the bundled iPhone game, never the Native Lab.

Only GitHub's official download-artifact action retrieves artifacts. This
script validates its raw ZIP against the independently queried API digest;
source branch code is never imported/executed in publication.
"""
import argparse
from datetime import datetime, timedelta
import hashlib
import io
import json
import os
from pathlib import Path, PurePosixPath
import re
import stat
import subprocess
import tempfile
import time
import urllib.request
import zipfile

import verify_ipa
import verify_simulator_smoke as smoke
import verify_wrapper_diagnostics as diagnostics

REPO = 'triple6xseven/highway'
REPO_ID = 1494980959
BRANCH = 'agent-x/direct-ios-wrapper-refresh-15de3f197458'
WORKFLOW_ID = 470896241
WORKFLOW = '.github/workflows/highway-ios.yml'
WORKFLOW_NAME = 'Highway bundled iOS diagnostics candidate'
WORKFLOW_SHA256 = '0de0c6ab32f4783e4a3c56f76cdb0911a571f224cc27158a803f47f30f53b950'
GAME = '15de3f197458577e654bf5d1dd4d99cb92c61ee2'
PREVIOUS_GAME = '9c9b6057e748332cb172de3b7a96a4158debb9c6'
WEB_ASSET_COUNT = 66
GAME_TREE = '2b3d158e8c2e2a16834acb555ddf43ef6c7def82'
SPM = '569aa206ea1f05715ee02dadd70301c969b3fe38'
ALIAS = 'Highway-Afterglow-WKWebView-latest-unsigned.ipa'
NATIVE = 'Highway-Native-Lab-ZXC-latest-unsigned.ipa'
SUMS = 'SHA256SUMS.txt'
DEVICE_SUMS = 'SHA256SUMS'
MANIFEST = 'bundled-latest.json'
README = 'README.md'
WEB_MANIFEST = Path(__file__).with_name('web-assets.sha256')
WEB_MANIFEST_HASH = 'b7d66ea69a320aed03cc72a9fcc81c58155b6934fe3f2cfa1f86e8debe6266cb'
MAX_ZIP = 64 * 1024 * 1024
MAX_JSON = 1024 * 1024
BASE = f'https://raw.githubusercontent.com/{REPO}/ios-downloads/downloads/ios/'
TABLE = '| File | Source and status |\n| --- | --- |\n'
QUALIFICATION = 'locked-web-assets-arm64-device-bundle-and-real-landscape-simulator-diagnostic-journal'
GATES = ('Pin original source and build exact game', 'Generate the isolated application',
         'Build unsigned physical iPhone app', 'Verify the native bundle and package IPA',
         'Build and launch an iPhone Simulator smoke')
SMOKE_FILES = {'launch.png', 'witness-before-screenshot.json', 'witness.json', 'poll-result.txt', 'result.json', 'wrapper-diagnostics.json'}


def require(condition, label):
    if not condition:
        raise ValueError(label)


def hex_value(value, width):
    require(isinstance(value, str) and re.fullmatch(r'[0-9a-f]{%d}' % width, value), 'Invalid hex identity')
    return value


def positive(value):
    require(type(value) is int and value > 0, 'Invalid numeric GitHub identity')
    return value


def sha(blob):
    return hashlib.sha256(blob).hexdigest()


def json_object(pairs):
    result = {}
    for key, value in pairs:
        require(key not in result, 'Duplicate JSON field')
        result[key] = value
    return result


def bad_number(_):
    raise ValueError('Nonfinite JSON number')


def parse_json(data):
    return json.loads(data, object_pairs_hook=json_object, parse_constant=bad_number)


def json_bytes(value):
    return (json.dumps(value, sort_keys=True, indent=2, allow_nan=False) + '\n').encode()


def read_regular(path, max_size=MAX_ZIP):
    require(stat.S_ISREG(path.lstat().st_mode) and path.stat().st_size <= max_size, 'Unexpected file type or size')
    return path.read_bytes()


def versioned(source):
    return f'Highway-Afterglow-WKWebView-15de3f1-diagnostics-{hex_value(source,40)}-unsigned.ipa'


def source_artifact(source):
    return versioned(source).removesuffix('.ipa')


def ci_url(receipt):
    return f'https://github.com/{REPO}/actions/runs/{positive(receipt["run_id"])}/attempts/{positive(receipt["attempt"])}'


def instant(value):
    require(isinstance(value, str) and re.fullmatch(r'\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ', value), 'Invalid GitHub UTC timestamp')
    return datetime.fromisoformat(value.replace('Z','+00:00'))


def validate_metadata(run, jobs, artifacts, run_id, attempt, source):
    """Strictly select the same repository/branch/workflow/attempt and gates."""
    positive(run_id); positive(attempt); hex_value(source,40)
    expected = {'id':run_id,'name':WORKFLOW_NAME,'workflow_id':WORKFLOW_ID,'path':WORKFLOW,'head_sha':source,
                'head_branch':BRANCH,'event':'push','status':'completed','conclusion':'success','run_attempt':attempt}
    require(all(run.get(k)==v for k,v in expected.items()), 'Run identity or conclusion mismatch')
    for key in ('repository','head_repository'):
        require(run[key]['id']==REPO_ID and run[key]['full_name']==REPO, 'Run/head repository mismatch')
    require(jobs['total_count']==len(jobs['jobs'])==1, 'Expected one complete iOS job, not a partial rerun')
    j=jobs['jobs'][0]
    require(j['run_id']==run_id and j.get('run_attempt')==attempt and j['head_sha']==source and j['name']=='ios' and j['status']=='completed' and j['conclusion']=='success', 'Exact iOS job attempt failed or missing')
    started, ended = instant(j['started_at']), instant(j['completed_at'])
    require(instant(run['run_started_at'])<=started<=ended<=instant(run['updated_at']),'Invalid run/job interval')
    mapped={}
    for step in j['steps']:
        name=step['name']; mapped.setdefault(name,[]).append(step)
    numbers=[]
    for name in GATES:
        steps=mapped.get(name,[])
        require(len(steps)==1 and steps[0]['status']=='completed' and steps[0]['conclusion']=='success', 'Required workflow gate missing, skipped or failed')
        numbers.append(positive(steps[0]['number']))
    require(numbers==sorted(set(numbers)),'Unexpected qualification step ordering')
    uploaded=mapped.get('Run actions/upload-artifact@v4',[])
    require(len(uploaded)==2 and all(s['status']=='completed' and s['conclusion']=='success' for s in uploaded), 'Required device/simulator upload steps failed')
    uploaded=sorted(uploaded,key=lambda s:s['number'])
    require(numbers[-2]<uploaded[0]['number']<numbers[-1]<uploaded[1]['number'], 'Unexpected artifact upload ordering')
    names=[source_artifact(source),'Highway-iPhone-Simulator-smoke']
    require(artifacts['total_count']==len(artifacts['artifacts'])==2, 'Expected exact two current candidate artifacts')
    a_by_name={a['name']:a for a in artifacts['artifacts']}
    require(set(a_by_name)==set(names),'Unexpected or duplicate artifact name')
    selected={}
    for kind,name,upload in zip(('device','simulator'),names,uploaded):
        a=a_by_name[name]; ar=a['workflow_run']
        require(ar=={'id':run_id,'repository_id':REPO_ID,'head_repository_id':REPO_ID,'head_branch':BRANCH,'head_sha':source}, 'Artifact producer identity mismatch')
        created = instant(a['created_at'])
        upload_started, upload_ended = instant(upload['started_at']), instant(upload['completed_at'])
        require(started <= upload_started <= upload_ended <= ended, 'Invalid upload interval')
        # GitHub run step and artifact metadata are distinct service timestamps
        # at whole-second precision. Real run 52239558870 recorded successful
        # device upload ending 06:31:44Z, artifact creation at 06:31:45Z.
        # Admit only that one-second upper-bound lag, never an earlier upload
        # or prior attempt, never beyond the successful current job interval.
        require(a.get('expired') is False and started <= created <= ended and
                upload_started <= created <= upload_ended + timedelta(seconds=1), 'Artifact expired or not from selected attempt/upload')
        require(instant(a['updated_at'])==instant(a['created_at']), 'Artifact metadata changed since upload')
        size=positive(a['size_in_bytes']); require(size<=MAX_ZIP,'Oversized artifact')
        digest=a.get('digest',''); require(isinstance(digest,str) and digest.startswith('sha256:'),'Missing official artifact digest')
        selected[kind]={'id':positive(a['id']),'name':name,'sha256':hex_value(digest[7:],64),'bytes':size}
    require(selected['device']['id']!=selected['simulator']['id'],'Duplicate artifact identity')
    return {'run_id':run_id,'attempt':attempt,'source_sha':source,'source_ref':'refs/heads/'+BRANCH,'workflow_id':WORKFLOW_ID,'job_id':positive(j['id']),'artifacts':selected}


def github_api(path):
    # Normal repository-scoped read API. Never fetch archive URLs here; only
    # the official download-artifact action handles the signed artifact ZIP.
    proc=subprocess.run(['gh','api','--hostname','github.com',f'repos/{REPO}/{path}'],stdin=subprocess.DEVNULL,stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=60,check=False)
    require(proc.returncode==0 and len(proc.stdout)<=MAX_JSON,'GitHub metadata query failed')
    return parse_json(proc.stdout)


def metadata(run_id,attempt,source):
    positive(run_id);positive(attempt);hex_value(source,40)
    base=f'actions/runs/{run_id}'
    return validate_metadata(github_api(base),github_api(f'{base}/attempts/{attempt}/jobs?per_page=100'),github_api(f'{base}/artifacts?per_page=100'),run_id,attempt,source)


def verify_history(repo, source, previous):
    hex_value(source,40);hex_value(previous,40)
    require(source!=previous,'Already selected wrapper source')
    def git(*args):
        return subprocess.check_output(['git','-C',str(repo),*args],stderr=subprocess.DEVNULL).decode()
    require(git('rev-parse','HEAD').strip()==source,'Candidate branch advanced or wrong head')
    require(git('rev-parse',GAME+'^{tree}').strip()==GAME_TREE,'Unexpected pinned game tree')
    require(sha(subprocess.check_output(['git','-C',str(repo),'show',source+':'+WORKFLOW]))==WORKFLOW_SHA256,'Candidate workflow differs from reviewed gate')
    for older in (GAME,previous):
        require(subprocess.run(['git','-C',str(repo),'merge-base','--is-ancestor',older,source],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL).returncode==0,'Candidate not descended from game/current wrapper')
    paths=git('diff','--name-only','-z',GAME,source).strip('\0').split('\0')
    require(all(p.startswith('packaging/ios/') or p==WORKFLOW for p in paths),'Candidate contains non-wrapper changes')


def raw_archive(directory, expected_sha, expected_bytes=None):
    hex_value(expected_sha,64)
    require(directory.is_dir() and not directory.is_symlink(),'Missing raw artifact directory')
    paths=[]
    for path in directory.rglob('*'):
        mode=path.lstat().st_mode
        require(stat.S_ISDIR(mode) or stat.S_ISREG(mode),'Unexpected artifact download path')
        if stat.S_ISREG(mode): paths.append(path)
    require(len(paths)==1,'Expected a single raw artifact ZIP')
    blob=read_regular(paths[0]);require(sha(blob)==expected_sha and (expected_bytes is None or len(blob)==expected_bytes),'Official raw ZIP digest or byte count mismatch')
    return blob


def zip_members(blob, expected, max_total=MAX_ZIP):
    with zipfile.ZipFile(io.BytesIO(blob)) as archive:
        infos=archive.infolist();names=[i.filename for i in infos]
        require(len(names)==len(set(names))==len(expected) and set(names)==set(expected),'Unexpected artifact ZIP membership')
        require(sum(i.file_size for i in infos)<=max_total,'Artifact expansion bound exceeded')
        result={}
        for i in infos:
            mode=i.external_attr>>16
            require(not i.is_dir() and not i.flag_bits&1 and stat.S_IFMT(mode) in (0,stat.S_IFREG) and not mode&0o111 and i.file_size<=MAX_ZIP,'Artifact member is not a bounded regular file')
            result[i.filename]=archive.read(i)
        return result


def web_assets():
    data=read_regular(WEB_MANIFEST,MAX_JSON);require(sha(data)==WEB_MANIFEST_HASH,'Trusted pinned asset manifest changed')
    result={}
    for line in data.decode().splitlines():
        m=re.fullmatch(r'([a-f0-9]{64})  ([A-Za-z0-9_./-]+)',line)
        require(m is not None,'Malformed pinned web manifest')
        digest,name=m.groups();p=PurePosixPath(name)
        require(str(p)==name and not p.is_absolute() and '..' not in p.parts and name not in result,'Unsafe pinned web asset path')
        result[name]=digest
    require(len(result)==WEB_ASSET_COUNT,'Incomplete locked web asset manifest')
    return data,result


def audit_device(files, source, temp):
    name=versioned(source);blob=files[name];digest=sha(blob)
    require(files[DEVICE_SUMS]==f'{digest}  {name}\n'.encode(),'Device IPA checksum receipt mismatch')
    for key,value in (('SOURCE-REVISION.txt',GAME),('SOURCE-TREE.txt',GAME_TREE),('WRAPPER-REVISION.txt',source),('CAPACITOR-SPM-REVISION.txt',SPM)):
        require(files[key]==(value+'\n').encode(),'Device source or framework receipt mismatch')
    expected,assets=web_assets()
    require(files['WEB-ASSETS.sha256']==expected,'Web asset receipt differs from prior qualified exact-source manifest')
    # Reconstruct the verified reference *only from independently pinned
    # hashes*, not by trusting candidate's own asset list or running its code.
    dist=temp/'dist';dist.mkdir(); ipa=temp/name;ipa.write_bytes(blob)
    with zipfile.ZipFile(ipa) as z:
        entries=z.infolist();require(0<len(entries)<=256 and sum(x.file_size for x in entries)<=MAX_ZIP,'IPA expanded bounds')
        for key,d in assets.items():
            arc=verify_ipa.ROOT+'public/'+key; matches=[x for x in entries if x.filename==arc]
            require(len(matches)==1 and matches[0].file_size<=16*1024*1024,'Missing/oversized pinned IPA web entry')
            data=z.read(matches[0]);require(sha(data)==d,'IPA web asset differs from locked prior qualified bytes')
            dest=dist/key;dest.parent.mkdir(parents=True,exist_ok=True);dest.write_bytes(data)
    result=verify_ipa.inspect_ipa(dist,ipa,GAME,source)
    require(len(files['BUNDLE-AUDIT.json'])<=MAX_JSON and parse_json(files['BUNDLE-AUDIT.json'])==result,'Independent IPA audit differs from candidate receipt')
    return result


def audit_simulator(files, source, temp):
    require(files['poll-result.txt']==b'ready\n','Simulator never reached ready within bounded wait')
    for name in SMOKE_FILES:
        require(len(files[name]) <= (MAX_ZIP if name=='launch.png' else MAX_JSON),'Oversized simulator receipt')
    before=parse_json(files['witness-before-screenshot.json']);after=parse_json(files['witness.json'])
    screen=temp/'launch.png';screen.write_bytes(files['launch.png'])
    result=smoke.verify_capture(smoke.classify(after,GAME[:10]),after,smoke.screenshot_evidence(screen),GAME[:10],before,True)
    require(result['state']=='ready' and result==parse_json(files['result.json']),'Independent landscape readiness or screenshot receipt failed')
    journal=temp/'journal.json';journal.write_bytes(files['wrapper-diagnostics.json'])
    diag=diagnostics.verify(journal,GAME,source)
    return {'landscape_sha256':result['screenshotSHA256'],'journal_sha256':sha(files['wrapper-diagnostics.json']),
            'journal_events':diag['events'],'ready_samples':diag['readySamples'],'web_asset_count':WEB_ASSET_COUNT}


def qualify(meta,device_dir,sim_dir,out):
    source=meta['source_sha'];name=versioned(source)
    device=meta['artifacts']['device'];sim=meta['artifacts']['simulator']
    device_names={name,DEVICE_SUMS,'SOURCE-REVISION.txt','SOURCE-TREE.txt','WRAPPER-REVISION.txt','CAPACITOR-SPM-REVISION.txt','WEB-ASSETS.sha256','BUNDLE-AUDIT.json'}
    d=zip_members(raw_archive(device_dir,device['sha256'],device['bytes']),device_names)
    s=zip_members(raw_archive(sim_dir,sim['sha256'],sim['bytes']),SMOKE_FILES)
    with tempfile.TemporaryDirectory() as t:
        temp=Path(t);audit=audit_device(d,source,temp);witness=audit_simulator(s,source,temp)
    receipt={'schema':1,'candidate':meta,'qualification':QUALIFICATION,'game_sha':GAME,'game_tree':GAME_TREE,'spm_sha':SPM,
             'ipa_sha256':audit['archiveSHA256'],'ipa_bytes':audit['archiveBytes'],'bundle_audit_sha256':sha(d['BUNDLE-AUDIT.json']),'simulator':witness}
    require(not out.exists(),'Qualification output must be new')
    out.mkdir(parents=True);(out/name).write_bytes(d[name]);(out/'qualification.json').write_bytes(json_bytes(receipt))
    return receipt


def parse_sums(data):
    result={}
    for line in data.decode().splitlines():
        m=re.fullmatch(r'([a-f0-9]{64})  ([A-Za-z0-9.-]+\.ipa)',line)
        require(m is not None,'Invalid checksum index line');digest,name=m.groups()
        require(name not in result,'Duplicate checksum index name');result[name]=digest
    return result


def row(manifest):
    return (f"| [Highway Afterglow — fullscreen full game with local diagnostics]({manifest['versioned_file']}) | Web source `{GAME}`; wrapper `{manifest['source_sha']}`. "
            f"[ARM64 device, exact web bundle and actual landscape simulator/diagnostic readiness]({manifest['ci']}) passed. "
            "Same bundled local game and original save origin; personal signing required. Physical iPhone launch, performance and antivirus clearance remain unverified. |\n")


def make_manifest(qualified, meta, blob, previous, prior_digest):
    source=meta['source_sha'];hex_value(previous,40);hex_value(prior_digest,64)
    require(previous!=source,'No new wrapper revision')
    require(qualified.get('schema')==1 and qualified.get('candidate')==meta and qualified.get('qualification')==QUALIFICATION and
            qualified.get('game_sha')==GAME and qualified.get('game_tree')==GAME_TREE and qualified.get('spm_sha')==SPM and
            qualified.get('ipa_sha256')==sha(blob) and qualified.get('ipa_bytes')==len(blob),'Qualified IPA receipt does not match current exact successful producer')
    hex_value(qualified['bundle_audit_sha256'],64)
    witness=qualified['simulator']
    for k in ('landscape_sha256','journal_sha256'): hex_value(witness[k],64)
    require(witness['web_asset_count']==WEB_ASSET_COUNT and positive(witness['journal_events'])<=256 and 0<positive(witness['ready_samples'])<=witness['journal_events'],'Invalid qualified simulator counts')
    return {'schema':1,'source_sha':source,'source_ref':meta['source_ref'],'game_sha':GAME,'game_tree':GAME_TREE,
            'previous_source_sha':previous,'previous_ipa_sha256':prior_digest,'sha256':sha(blob),'bytes':len(blob),
            'versioned_file':versioned(source),'alias':ALIAS,'bundle_id':'io.github.triple6xseven.highway','minimum_ios':'16.0',
            'signed':False,'physical_device_verified':False,'qualification':QUALIFICATION,'ci':ci_url(meta),
            'qualification_receipt':qualified}


LATEST_OLD='[**Latest bundled full game IPA**](Highway-Afterglow-WKWebView-latest-unsigned.ipa) is the fullscreen R2 build from current web source, with the original bundle ID and local save origin. The [build audit](wkwebview-9c9b605-fullscreen-r2/BUNDLE-AUDIT.json) verifies the archive and dependencies, not an antivirus verdict. If Chrome or Windows reports malware, do not bypass the warning; report the exact detection.'
LATEST_NEW='[**Latest bundled full game IPA**](Highway-Afterglow-WKWebView-latest-unsigned.ipa) is the qualified fullscreen bundled game with local diagnostics, the original bundle ID, and local save origin. See the [qualified publication manifest](bundled-latest.json). Hold four fingers still for about 1.2 seconds to open the local diagnostic share sheet. If Chrome or Windows reports malware, do not bypass the warning; report the exact detection.'


def prepare(directory, blob, manifest):
    require(directory.is_dir() and not directory.is_symlink() and not directory.parent.is_symlink(),'Unexpected downloads directory')
    previous=manifest['previous_source_sha'];prior=manifest['previous_ipa_sha256'];new=manifest['sha256'];name=manifest['versioned_file']
    require(name==versioned(manifest['source_sha']) and sha(blob)==new,'Wrong immutable wrapper name or bytes')
    sums_data=read_regular(directory/SUMS,MAX_JSON);sums=parse_sums(sums_data)
    current=sha(read_regular(directory/ALIAS));require(sums.get(ALIAS)==current,'Bundled alias does not match checksum index')
    require(sums.get(NATIVE)==sha(read_regular(directory/NATIVE)),'Native alias/checksum inconsistent; refusing publication')
    index=read_regular(directory/README,MAX_JSON).decode()
    oldpath=directory/MANIFEST
    old=parse_json(read_regular(oldpath,MAX_JSON)) if oldpath.exists() or oldpath.is_symlink() else None
    if current!=prior or (old and old.get('source_sha')==manifest['source_sha']):
        require(old==manifest and current==new and sums.get(name)==new and read_regular(directory/name)==blob and row(manifest) in index and LATEST_NEW in index,
                'Bundled alias/source advanced; compare-and-swap refused')
        return False
    matches=[n for n,d in sums.items() if n.startswith('Highway-Afterglow-WKWebView-') and n!=ALIAS and d==prior and
             any(f']({n})' in line and f'wrapper `{previous}`' in line and f'Web source `{PREVIOUS_GAME}`' in line for line in index.splitlines())]
    require(len(matches)==1 and sha(read_regular(directory/matches[0]))==prior,'Previous wrapper source/immutable IPA mismatch')
    if old is not None:
        require(old.get('source_sha')==previous and old.get('game_sha')==PREVIOUS_GAME and old.get('sha256')==prior and old.get('versioned_file')==matches[0] and old.get('alias')==ALIAS,'Previous wrapper manifest mismatch')
    require(name not in sums and not (directory/name).exists() and not (directory/name).is_symlink(),'Immutable wrapper filename exists')
    require(index.count(TABLE)==1,'Unexpected download table')
    require(index.count(LATEST_OLD)+index.count(LATEST_NEW)==1,'Unexpected bundled alias description')
    new_index=index.replace(LATEST_OLD,LATEST_NEW).replace(TABLE,TABLE+row(manifest))
    new_sums=sums_data.decode().replace(f'{prior}  {ALIAS}',f'{new}  {ALIAS}').rstrip('\n')+f'\n{new}  {name}\n'
    parsed=parse_sums(new_sums.encode());require(parsed.get(ALIAS)==parsed.get(name)==new and all(parsed[n]==d for n,d in sums.items() if n!=ALIAS),'Historic/native checksum changed')
    # No externally visible effect until one fast-forward git commit/push.
    with (directory/name).open('xb') as f:f.write(blob)
    (directory/ALIAS).write_bytes(blob);(directory/README).write_text(new_index);(directory/SUMS).write_text(new_sums);oldpath.write_bytes(json_bytes(manifest))
    return True


def public_bytes(name,limit):
    require(name in (ALIAS,MANIFEST,README,SUMS) or re.fullmatch(r'Highway-Afterglow-WKWebView-15de3f1-diagnostics-[0-9a-f]{40}-unsigned\.ipa',name),'Invalid public verification path')
    with urllib.request.urlopen(urllib.request.Request(BASE+name,headers={'User-Agent':'Highway-bundled-ios-verifier'}),timeout=30) as resp:
        data=resp.read(limit+1)
    require(len(data)<=limit,'Oversized public object');return data


def verify_public(manifest):
    name=versioned(manifest['source_sha']);digest=hex_value(manifest['sha256'],64)
    require(manifest['versioned_file']==name and manifest['alias']==ALIAS,'Wrong public manifest scope')
    for attempt in range(24):
        try:
            require(sha(public_bytes(ALIAS,MAX_ZIP))==sha(public_bytes(name,MAX_ZIP))==digest,'Public IPA bytes changed')
            sums=parse_sums(public_bytes(SUMS,MAX_JSON));require(sums.get(ALIAS)==sums.get(name)==digest,'Public checksum index mismatch')
            require(public_bytes(MANIFEST,MAX_JSON)==json_bytes(manifest),'Public manifest differs from exact receipt')
            index=public_bytes(README,MAX_JSON).decode();require(LATEST_NEW in index and row(manifest) in index,'Public download index mismatch')
            return
        except (ValueError,OSError) as exc:
            print(f'Public verification {attempt+1}/24: {exc}',flush=True)
            if attempt==23: raise
            time.sleep(15)


def main():
    p=argparse.ArgumentParser(description=__doc__);sub=p.add_subparsers(dest='command',required=True)
    m=sub.add_parser('metadata');m.add_argument('run',type=int);m.add_argument('attempt',type=int);m.add_argument('source');m.add_argument('output',type=Path)
    h=sub.add_parser('history');h.add_argument('repo',type=Path);h.add_argument('source');h.add_argument('previous')
    q=sub.add_parser('qualify');q.add_argument('metadata',type=Path);q.add_argument('device',type=Path);q.add_argument('simulator',type=Path);q.add_argument('out',type=Path)
    s=sub.add_parser('stage');s.add_argument('metadata',type=Path);s.add_argument('normalized',type=Path);s.add_argument('digest');s.add_argument('previous');s.add_argument('prior_digest');s.add_argument('directory',type=Path);s.add_argument('manifest',type=Path)
    v=sub.add_parser('verify-public');v.add_argument('manifest',type=Path)
    a=p.parse_args()
    if a.command=='metadata':
        result=metadata(a.run,a.attempt,a.source);a.output.write_bytes(json_bytes(result));print(json.dumps(result,sort_keys=True))
    elif a.command=='history':verify_history(a.repo,a.source,a.previous)
    elif a.command=='qualify':qualify(parse_json(read_regular(a.metadata,MAX_JSON)),a.device,a.simulator,a.out)
    elif a.command=='stage':
        meta=parse_json(read_regular(a.metadata,MAX_JSON));name=versioned(meta['source_sha'])
        files=zip_members(raw_archive(a.normalized,a.digest),{name,'qualification.json'})
        manifest=make_manifest(parse_json(files['qualification.json']),meta,files[name],a.previous,a.prior_digest)
        changed=prepare(a.directory,files[name],manifest);a.manifest.write_bytes(json_bytes(manifest));print('staged' if changed else 'already published: verify only')
    else:verify_public(parse_json(read_regular(a.manifest,MAX_JSON)))


if __name__=='__main__':main()
