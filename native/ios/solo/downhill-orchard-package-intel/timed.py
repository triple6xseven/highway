#!/usr/bin/env python3
"""Bounded process groups and numeric-only elapsed/CPU/RSS diagnostics. No argv, environment, paths, input, logs, or personal data collected."""
import json,os,signal,subprocess,sys,time,re
from pathlib import Path

def note(obj):
    assert all(type(k) is str for k in obj)
    row=json.dumps(obj,sort_keys=True,separators=(',',':'))
    print('BUILD_NATIVE_STAGE_TIMING',row,flush=True)
    dst=Path(os.environ['BUILD_NATIVE_PACKAGE_TIMING']);dst.parent.mkdir(parents=True,exist_ok=True)
    with dst.open('a',encoding='utf-8') as f:f.write(row+'\n')

def sample(pid):
    # ps output consists ONLY of numeric process IDs, CPU percentages and RSS. Report aggregate for this new subprocess group, never other processes.
    try:
        raw=subprocess.check_output(['ps','-axo','pid=,ppid=,%cpu=,rss='],text=True,timeout=5)
        rows={}
        for row in raw.splitlines():
            v=row.split()
            if len(v)!=4:continue
            try:rows[int(v[0])]=(int(v[1]),float(v[2]),int(v[3]))
            except ValueError:continue
        family={pid};more=True
        while more:
            new={p for p,v in rows.items() if v[0] in family}-family;more=bool(new);family|=new
        selected=[rows[p] for p in family if p in rows]
        if selected:return {'processCount':len(selected),'aggregateCPUPercent':round(sum(v[1] for v in selected),1),'aggregateRSSKiB':sum(v[2] for v in selected)}
    except (OSError,ValueError,subprocess.SubprocessError):pass
    return {'processSampleAvailable':False}

class PhaseTimer:
    def __init__(self,label,limit,pid=None):
        assert re.fullmatch('[A-Za-z0-9._-]{1,90}',label) and 1<=limit<=7200
        self.label=label;self.limit=limit;self.pid=pid;self.failed=False
    def __enter__(self):
        self.start=time.monotonic();self.last=self.start;note({'phase':self.label,'event':'start','limitSeconds':self.limit});return self
    def elapsed(self):return round(time.monotonic()-self.start,2)
    def expired(self):return time.monotonic()-self.start>=self.limit
    def fail(self):self.failed=True
    def heartbeat(self):
        if time.monotonic()-self.last<60:return
        self.last=time.monotonic();row={'phase':self.label,'event':'heartbeat','elapsedSeconds':self.elapsed()}
        if self.pid is not None:row.update(sample(self.pid))
        note(row)
    def __exit__(self,typ,val,tb):
        note({'phase':self.label,'event':'end','elapsedSeconds':self.elapsed(),'result':'failure' if typ or self.failed else 'success'})

def terminate_group(p):
    # This is strictly the process group created for this invocation. Never signal unrelated runner services or simulators.
    try:os.killpg(p.pid,signal.SIGTERM)
    except ProcessLookupError:return
    try:p.wait(timeout=5)
    except subprocess.TimeoutExpired:
        pass
    # Even when the group leader exited, descendants could survive. Kill only this invocation's PGID.
    try:os.killpg(p.pid,signal.SIGKILL)
    except ProcessLookupError:pass
    p.wait(timeout=5)

def run_timed(label,limit,args):
    # Inherit normal stdout/stderr; timing receipt intentionally contains no command line or content. Avoid raw argv on timeout/exit.
    with PhaseTimer(label,limit) as m:
        p=subprocess.Popen(list(map(str,args)),start_new_session=True)
        m.pid=p.pid
        try:
            while p.poll() is None:
                if m.expired():
                    terminate_group(p)
                    raise subprocess.TimeoutExpired(label,limit)
                m.heartbeat();time.sleep(1)
            if p.returncode!=0:
                m.fail();note({'phase':label,'event':'exit','exitCode':p.returncode})
                raise subprocess.CalledProcessError(p.returncode,label)
            return p.returncode
        except BaseException:
            if p.poll() is None:terminate_group(p)
            raise

if __name__=='__main__':
    assert len(sys.argv)>=4
    run_timed(sys.argv[1],int(sys.argv[2]),sys.argv[3:])
