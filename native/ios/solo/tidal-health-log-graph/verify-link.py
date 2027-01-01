#!/usr/bin/env python3
"""Check exact complete source graph and prepare one optimized iPhoneOS link.

No link is performed by this source-only gate. The integrator may run the
emitted recipe only after genuine Apple Tidal visual qualification.
"""
from pathlib import Path
import ast, json, os, re, subprocess, sys
from compose import BASE, COUNT, FINAL, canon, sha, pin, graph, prove, assert_active, safe_output, SEAMS
OWNER='c2400efa5cdf94075fe21b2c36635b503bda8bf2'
OLD_SDK_GRAPH='864ecd2c872fe157ab8e2374daa177cb077856e0bdbc24535bbe6b07f5dcc133'
SDK_RECIPE_SHA='cb904f1121ffe8d121e7f70b0f0132a645386a2c08a9bf73096b598718d46328'
COMPOSE_RECEIPT_SHA='4f5114c7a4be184ee34e1d5c8c451b337c5f74a50d9e255c699cf490cc3dcf07'
ADDITIONAL=['HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW','HIGHWAY_CITY_EXPANDED_RELICS','HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_48_PRODUCT_CANDIDATE','HIGHWAY_CITY_LIGHT_PROP_SOURCE_QUALIFICATION','HIGHWAY_TIDAL_LIVE_CANDIDATE']
def edit(s,a,b,n=1):
 assert s.count(a)==n,(a,s.count(a));return s.replace(a,b)
def compiler_source(repo):
 p=repo/'native/ios/nextgen-live/verify-sdk.py';src=pin(p,SDK_RECIPE_SHA).decode()
 src=edit(src,OLD_SDK_GRAPH,FINAL);src=edit(src,'341','345',3)
 src=edit(src,"'HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE','HIGHWAY_TIDAL_LIVE_CANDIDATE'",','.join(repr(x) for x in ADDITIONAL[2:]))
 src=edit(src,'ASHLEY_TIDAL_LIVE_LINK_PASS','ASHLEY_TIDAL_HEALTH_SEND_IPHONEOS_LINK_PASS')
 ast.parse(src,filename=str(p))
 assert "'-O','-whole-module-optimization','-emit-executable','-Xlinker','-no_adhoc_codesign'" in src
 return p,src
def plan(repo,owner,base,final,healthreceipt,composereceipt,output):
 old,new=graph(base,BASE),graph(final,FINAL)
 assert canon(prove(repo,owner,old,new,healthreceipt))==pin(composereceipt,COMPOSE_RECEIPT_SHA)
 assert subprocess.check_output(['git','-C',str(owner),'rev-parse','HEAD'],text=True).strip()==OWNER
 manifest=json.loads(pin(owner/next(iter(SEAMS)),SEAMS[next(iter(SEAMS))]))
 defaults=manifest['default_flags'];flags=defaults+ADDITIONAL
 assert len(defaults)==10 and len(set(flags))==len(flags)==18
 entries=[n for n,b in new.items() if re.search(rb'(?m)^@main\b',b)]
 assert entries==['UnifiedNativeModeApplication.swift']
 recipe,src=compiler_source(repo)
 # An iPhoneOS SDK is not present on Linux. Parse all exact Swift files with
 # the planned compile-time flags; this cannot prove any Apple API or link.
 sw=os.environ.get('SWIFTC','swiftc')
 cmd=[sw,'-frontend','-parse','-swift-version','5',*[x for f in flags for x in ('-D',f)],*[str(final/n) for n in sorted(new)]]
 subprocess.run(cmd,check=True)
 data={'graph':FINAL,'sources':COUNT,'owner':OWNER,'compileFlags':flags,'appEntries':entries,
   'target':'arm64-apple-ios16.0','moduleName':'HighwayNative','swiftVersion':'5',
   'compileMode':['-O','-whole-module-optimization','-emit-executable','-Xlinker','-no_adhoc_codesign'],
   'priorSdkRecipeSHA256':SDK_RECIPE_SHA,'projectedSdkRecipeSHA256':sha(src.encode()),
   'composeReceiptSHA256':COMPOSE_RECEIPT_SHA,'hostLexicalPassed':True,'actualiPhoneOSLink':False,
   'actualNewGPUQualification':False,'qualificationRunRequired':53180319565,'productActivation':False,'noIPA':True}
 output=safe_output(output,repo,owner,base)
 assert final.resolve()!=output and final.resolve() not in output.parents
 output.mkdir()
 # Text, not a workflow or executable entry point. The integrator must
 # evaluate the recipe with __file__ set to original SDK helper path after
 # inspecting genuine Apple evidence; paths inside the helper are relative.
 (output/'APPLE-COMPILER-RECIPE.swift-python.txt').write_text(src)
 (output/'LINK-PLAN.json').write_bytes(canon(data))
 print('ASHLEY_TIDAL_HEALTH_SEND_LINK_PLAN_PASS '+canon(data).decode().strip())
if __name__=='__main__':
 assert_active();assert len(sys.argv)==9 and sys.argv[1]=='--check-plan'
 plan(*map(Path,sys.argv[2:]))
