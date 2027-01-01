#!/usr/bin/env python3
"""Independent synthetic ownership/scheduling model; does NOT execute Swift,
Stage, controller, Metal, CADisplayLink, GPU or screen presentation.
"""
from dataclasses import dataclass
import itertools,json,math
P=1000/60
@dataclass
class Source:
    run:int; ordinal:int; tick:int; time:float; target:float; due:bool; enabled:bool
    state:str='new'
class Model:
    def __init__(self,lane='full'):
        self.lane=lane;self.run=None;self.tick=0;self.ord=0;self.pending=None;self.source=None;self.ledger={};self.sent=[];self.nextcommand=0;self.allowed=False
    def begin(self,run):
        assert self.pending is None and self.source is None
        self.run=run;self.allowed=True
    def consume(self,s,how):
        assert s is self.source and s.run==self.run and s.state=='new'
        s.state=how
        assert s.ordinal not in self.ledger
        self.ledger[s.ordinal]=how
    def close_source(self,*,cut=False):
        if self.source is None:return
        s=self.source
        if s.state=='new':
            if cut:self.consume(s,'cut')
            else:self.consume(s,'observe')
        # Prepared source naturally invalidates on superseding real callback.
        self.source=None
    def submit(self,s,now,late=False):
        assert self.run==s.run and self.source is s and self.pending is None and self.allowed and s.due
        assert s.state in ('new','prepared')
        if s.state=='new':self.consume(s,'prepare')
        self.nextcommand+=1;self.pending=(s.run,self.nextcommand)
        self.sent.append((s.run,s.ordinal,self.nextcommand,now,late))
        self.source=None
        return self.pending
    def callback(self,run,t,*,due=True,enabled=True,hold=True):
        if run!=self.run or not self.allowed:return None
        assert math.isfinite(t)
        self.close_source() # *before* advance; never lose a live interval
        self.tick+=2;self.ord+=1
        self.source=Source(run,self.ord,self.tick,t,t+P,due,enabled)
        s=self.source
        if self.pending is None and due:return self.submit(s,t)
        if self.pending is None or not(due and enabled and hold) or self.lane=='baseline':
            self.close_source();return None
        if self.lane=='ahead':self.consume(s,'prepared')
        return None
    def terminal(self,identity,now,*,success=True,run=None,tick=None,focus=True,full=10,prep=4,post=6):
        if identity!=self.pending or identity is None:return None
        self.pending=None
        if not success or not focus:
            self.cut();return None
        s=self.source
        if s is None:return None
        if run!=self.run or tick!=s.tick or s.run!=self.run or not s.due or not s.enabled:
            self.close_source();return None
        if self.lane=='ahead':
            start=max(now,s.time+prep)
            fits=s.target-start>=post
        else:
            start=now;fits=s.target-start>=full
        if fits:return self.submit(s,start,late=True)
        self.close_source();return None
    def cut(self):
        self.close_source(cut=True);self.allowed=False;self.run=None
    def valid(self):
        # Actual source intervals are never consumed more than once. One
        # current source is allowed to be unconsumed, none lost on advance.
        live=(int(self.source is not None and self.source.state=='new'))
        assert len(self.ledger)+live==self.ord
        assert len({x[1] for x in self.sent})==len(self.sent)
        assert all(self.ledger[x[1]] in ('prepare','prepared') for x in self.sent)
        return True

def cases():
    cases=0
    for lane in ['full','ahead']:
      for supersede,stale_cmd,stale_tick,focus,success,due,enabled,headroom,cut in itertools.product(range(2),repeat=9):
        m=Model(lane);m.begin(1)
        old=m.callback(1,0);assert old
        m.callback(1,P,due=bool(due),enabled=bool(enabled))
        now=P+2
        if supersede:m.callback(1,2*P,due=bool(due),enabled=bool(enabled));now=2*P+2
        if not headroom:now+=P
        tick=m.tick+stale_tick
        if cut:m.cut()
        ident=old if not stale_cmd else (1,900)
        out=m.terminal(ident,now,run=1,tick=tick,focus=bool(focus),success=bool(success))
        expect=not(stale_cmd or stale_tick or cut) and focus and success and due and enabled and headroom
        assert bool(out)==bool(expect),(lane,supersede,stale_cmd,stale_tick,focus,success,due,enabled,headroom,cut,out,expect)
        # Duplicate old terminal cannot grant again or retire a new command.
        before=list(m.sent);pending=m.pending
        assert m.terminal(old,now,run=1,tick=tick)==None or stale_cmd
        if not stale_cmd: assert m.sent==before and m.pending==pending
        # A run that is paused/cut cannot acquire new source/command authority.
        m.cut()
        assert m.callback(1,3*P)==None
        if m.pending:m.terminal(m.pending,now+1,run=1,tick=tick)
        m.begin(2)
        assert m.callback(1,4*P)==None
        current=m.callback(2,4*P)
        assert m.terminal(old,now+2,run=1,tick=tick)==None and m.pending==current
        m.valid();cases+=1
    return cases

def simulate(lane,cpu,gpu,delay,source=3.0,n=1200):
    # Illustrative timing arithmetic ONLY. No actual display, rendering,
    # CPU scheduling, thermal model, or measured paired frame trace.
    m=Model(lane);m.begin(1)
    terminal=None;normal=late=0
    def schedule(cmd,t,islate):
        nonlocal terminal,normal,late
        if cmd is None:return
        normal+=not islate;late+=islate
        work=cpu-source if lane=='ahead' and islate else cpu
        terminal=(cmd,t+work+gpu+delay)
    for i in range(n):
        t=i*P
        # Process terminal(s) at their synthetic times before next callback.
        # Single pending slot; no burst because each source consumed once.
        while terminal and terminal[1]<t-1e-8:
            ident,end=terminal;terminal=None
            cmd=m.terminal(ident,end,run=1,tick=m.tick)
            schedule(cmd,m.sent[-1][3] if cmd else end,True)
        cmd=m.callback(1,t)
        if cmd:schedule(cmd,t,False)
        m.valid()
    sent={x[1] for x in m.sent}
    return {'normal':normal,'late':late,'submissions':normal+late,'observeOnly':sum(x=='observe' for x in m.ledger.values()),
            'preparedButNotSubmitted':sum(x=='prepared' and k not in sent for k,x in m.ledger.items())}
def main():
 print('SYNTHETIC_OWNERSHIP_MODEL_PASS',cases())
 scenarios=[]
 for cpu,gpu,delay in [(6.4,13.2,1.5),(6.4,13.2,4.0),(7.966,15.148,1.5),(7.966,15.148,9.185)]:
  scenarios.append({'assumedCPUms':cpu,'assumedGPUms':gpu,'assumedOtherDelayms':delay,'pulses':1200,
                    **{l:simulate(l,cpu,gpu,delay) for l in ['baseline','full','ahead']}})
 print(json.dumps({'scope':'synthetic submissions only; no presentations/FPS claim','cases':scenarios},sort_keys=True,indent=2))
if __name__=='__main__':main()
