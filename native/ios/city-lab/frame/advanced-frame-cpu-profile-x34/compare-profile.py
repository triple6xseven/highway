#!/usr/bin/env python3
"""Compare actual optimized source binaries across complete original admitted views."""
import argparse,json,re,statistics,subprocess,sys
from pathlib import Path

def execute(exe,fixture,resources,traced=False):
    code='import subprocess,sys,resource,time;t=time.monotonic();r=subprocess.run(sys.argv[1:]);print("elapsed_s",time.monotonic()-t,"peak_rss_kib",resource.getrusage(resource.RUSAGE_CHILDREN).ru_maxrss);raise SystemExit(r.returncode)'
    out=subprocess.run([sys.executable,'-c',code,str(exe),str(fixture),*map(str,resources)],capture_output=True,text=True)
    lines=out.stdout.splitlines()
    parity=next((x for x in lines if x.startswith('X34_PARITY ')),None)
    failure=next((x for x in lines if x.startswith('X34_PROFILE_FAIL ')),None)
    if traced:print(out.stdout,flush=True)
    return out,parity,failure

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('baseline',type=Path);p.add_argument('candidate',type=Path);p.add_argument('full_fixture',type=Path)
    p.add_argument('legacy',type=Path);p.add_argument('advanced',type=Path);p.add_argument('composed',type=Path);p.add_argument('obstacles',type=Path)
    p.add_argument('out',type=Path);p.add_argument('--repeats',type=int,choices=(1,3,5),default=3);p.add_argument('--admitted-only',action='store_true')
    a=p.parse_args();a.out.mkdir(exist_ok=True)
    resources=[a.legacy,a.advanced,a.composed,a.obstacles];fixture=json.loads(a.full_fixture.read_text())
    engines={'baseline':a.baseline.resolve(),'candidate':a.candidate.resolve()}
    admitted=[]
    if not a.admitted_only:
        for t in fixture['traces']:
            f=a.out/(t['name']+'.json');f.write_text(json.dumps({**fixture,'traces':[t]},separators=(',',':')))
            b,bp,bf=execute(engines['baseline'],f,resources);c,cp,cf=execute(engines['candidate'],f,resources)
            if b.returncode!=c.returncode or bp!=cp or bf!=cf:
                raise ValueError(f'actual source scope differential {t["name"]}: {bp}/{bf} vs {cp}/{cf}')
            if b.returncode:
                if bf!='X34_PROFILE_FAIL unsupportedRegion':raise ValueError(f'unexpected scope failure: {bf}')
                print('X34_SCOPE_REMAINS_UNSUPPORTED',t['name'],bf,flush=True)
            else:
                if bp is None:raise ValueError('missing actual benchmark parity')
                admitted.append(t)
                print('X34_SCOPE_MATCH',t['name'],len(t['views']),flush=True)
    else:
        admitted=fixture['traces']
    cohort=a.out/'admitted.json';cohort.write_text(json.dumps({**fixture,'traces':admitted},separators=(',',':')))
    if len(admitted)==0:raise ValueError('no admitted source cohort')
    stats={k:{} for k in engines};parity=None
    for i in range(a.repeats):
        order=list(engines) if i%2==0 else list(reversed(engines))
        for key in order:
            result,p,f=execute(engines[key],cohort,resources)
            if result.returncode or not p or (parity is not None and parity!=p):
                raise ValueError(f'actual cohort mismatch {key}: {result.stdout} {result.stderr}')
            parity=p
            print('X34_ROUND',i+1,key,flush=True)
            print(result.stdout,flush=True)
            for match in re.finditer(r'^X34_PROFILE (\S+) n=\d+ p50_us=([\d.]+) p95_us=([\d.]+)',result.stdout,re.M):
                name,p50,p95=match.groups();stats[key].setdefault(name,[]).append((float(p50),float(p95)))
            rss=re.search(r'peak_rss_kib (\d+)',result.stdout)
            if rss:stats[key].setdefault('runtime_peak_rss_kib',[]).append((int(rss.group(1)),int(rss.group(1))))
    print('X34_COMPLETE_PARITY',parity)
    for name in stats['baseline']:
        b=tuple(statistics.median(x[i] for x in stats['baseline'][name]) for i in (0,1))
        c=tuple(statistics.median(x[i] for x in stats['candidate'][name]) for i in (0,1))
        print(f'X34_COMPARE_MEDIANS {name} base_p50={b[0]:.3f} base_p95={b[1]:.3f} candidate_p50={c[0]:.3f} candidate_p95={c[1]:.3f}')
if __name__=='__main__':main()
