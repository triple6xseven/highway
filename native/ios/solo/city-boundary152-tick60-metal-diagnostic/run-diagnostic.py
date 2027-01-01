#!/usr/bin/env python3
"""Authenticated prior Apple recipe with new bounded diagnostic driver only."""
from pathlib import Path
import hashlib,sys
D=Path(__file__).resolve().parent
args=sys.argv[1:];a=args[1:]if args[:1]==['--check-plan']else args;assert len(a)==9
repo=Path(a[0]).resolve();p=repo/'native/ios/solo/city-boundary152-apple/run-apple.py';b=p.read_bytes();assert hashlib.sha256(b).hexdigest()=='614d56cca0241c9b461b6fa720db7aa7ee278e232f8ceb229d306e734ed69ff8'
s=b.decode()
def rep(a,b):
 global s
 assert s.count(a)==1,(a[:120],s.count(a));s=s.replace(a,b)
rep("selected.extend([x41,out/'ContactChecks.swift',D/'AppleSupport.swift'])","selected.extend([x41,out/'ContactChecks.swift',DIAG/'AppleDiagnosticSupport.swift'])")
rep("run(sys.executable,'-B',D/'probe.py',repo,out/'AppleProbe.swift')","run(sys.executable,'-B',DIAG/'make-probe.py',repo,out/'AppleProbe.swift')")
rep("'expectedRoutePackets':96", "'expectedDiagnosticCommands':8,'previousActualFailureArtifactSHA256':'b1d3d7aaf4394d00b2032d038ed815c5560d5d55c6f86cecc7c764c15cc97c83','previousFailureUnqualified':True")
rep("plan=out/'ApplePlan.json';plan.write_bytes(canonical(report))","plan=out/'ApplePlan.json';plan.write_bytes(canonical(report));assert plan.read_bytes()==pinned(DIAG/'ApplePlan.json','fd96e88c9e309c306101bb6d481458e9749b4484232ca2da34bea84ed2b43bb1')")
a0=s.index(" t=log.read_text();assert 'CITY152_ACTUAL_OFFSCREEN_PRODUCT48_ZERO_GATE_PASS'");b0=s.index("\nif __name__",a0)
s=s[:a0]+''' t=log.read_text();assert 'CITY152_ACTUAL_OFFSCREEN_PRODUCT48_ZERO_GATE_PASS' in t and 'CITY152_TICK60_DIAGNOSTIC_CAPTURE_COMPLETE' in t
 run(sys.executable,'-B',DIAG/'verify-diagnostic.py',actual,out/'DIAGNOSTIC-RESULT.json')
 q=json.loads((out/'DIAGNOSTIC-RESULT.json').read_bytes());assert q['actualDiagnosticCommands']==8 and q['productQualification'] is False
 report['actualDiagnosticMetal']=True;report['actualMetal']=False;report['actualDiagnosticCommandReceiptSHA']=q['actualCommandReceiptSHA256'];report['actualDiagnosticResultSHA']=sha((out/'DIAGNOSTIC-RESULT.json').read_bytes());plan.write_bytes(canonical(report))
 print('CITY152_TICK60_METAL_DIAGNOSTIC_COMPLETE noQualification=true product=false physicalDevice=false',flush=True)'''+s[b0:]
sys.argv=[str(p),*args];exec(compile(s,str(p),'exec'),{'__file__':str(p),'__name__':'__main__','DIAG':D})
