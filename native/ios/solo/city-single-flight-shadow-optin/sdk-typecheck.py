#!/usr/bin/env python3
"""Source plan + actual Apple iPhoneOS SDK typecheck, no link/IPA/render.
Never invokes xcrun in plan mode; actual mode requires the exact source plan.
"""
from pathlib import Path
import hashlib,json,os,re,subprocess,sys
H=lambda b:hashlib.sha256(b).hexdigest()
C=lambda v:(json.dumps(v,sort_keys=True,separators=(',',':'))+'\n').encode()
BASE='edb9f1d89f61c62b90c3c83f4bb7693ec429cd10995aa89b4426bedfffb0fb34'
FINAL='c1ae67cb614ed801071c7821eb522688d57ff8a1257371368e8ced0602c5d846'
PRIOR_PLAN='e67401bbcec4af0ccf50896f17b0e8aaaeb98cc112d31d40ec8cac32f6fcf95c'
RECEIPT='1d2e08088e238d1717b8eca17596810448f20ce474f7c454dc229487340897d7'
OWNER='c2400efa5cdf94075fe21b2c36635b503bda8bf2'
FLAG='HIGHWAY_CITY_SINGLE_FLIGHT_SHADOW'
def read_graph(path,count,pin):
 files={p.name:H(p.read_bytes()) for p in path.iterdir()}
 assert len(files)==count and all(x.endswith('.swift') for x in files) and H(C(files))==pin,(path,count,pin)
 return files
def plan(base,graph,owner,prior,receipt):
 old=read_graph(base,345,BASE);new=read_graph(graph,346,FINAL)
 assert H(prior.read_bytes())==PRIOR_PLAN and H(receipt.read_bytes())==RECEIPT
 prev=json.loads(prior.read_bytes());proof=json.loads(receipt.read_bytes())
 assert prev['graph']==BASE and prev['sources']==345 and prev['target']=='arm64-apple-ios16.0' and prev['owner']==OWNER
 flags=prev['compileFlags'];assert len(flags)==18 and len(set(flags))==18 and FLAG not in flags
 assert 'HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW' in flags and 'HIGHWAY_TIDAL_LIVE_CANDIDATE' in flags
 assert proof['base']==BASE and proof['privateGraph']==FINAL and proof['flagOffRestoredSourceGraph']==BASE and proof['untouchedExistingSources']==344
 assert proof['explicitRecordOptInOnly'] and proof['disabledObserverNoStorage'] and not proof['AppleSDKVerified'] and not proof['productActivated']
 n='CityAsterionProductController.swift';helper='CityLateFrameShadow.swift'
 assert set(new)==set(old)|{helper}
 assert [x for x in old if old[x]!=new[x]]==[n]
 assert proof['changedController']=={'before':old[n],'after':new[n]} and proof['addedObserverSHA256']==new[helper]
 assert subprocess.check_output(['git','-C',str(owner),'rev-parse','HEAD'],text=True).strip()==OWNER
 entries=[p.name for p in graph.iterdir() if re.search(rb'(?m)^@main\b',p.read_bytes())]
 assert entries==['UnifiedNativeModeApplication.swift']
 return {'base':BASE,'graph':FINAL,'sources':346,'priorCombinedPlanSHA256':PRIOR_PLAN,'optinGraphReceiptSHA256':RECEIPT,'owner':OWNER,
         'target':'arm64-apple-ios16.0','moduleName':'HighwayNative','swiftVersion':'5','appEntries':entries,
         'flagOff':flags,'flagOn':flags+[FLAG],'compileMode':['-typecheck'],'sourceOnlyPlan':True,
         'diagnosticOptInOnly':True,'actualiPhoneOSSDKTypecheck':False,'actualiPhoneOSLink':False,'actualGPU':False,'physicalDevice':False,'productActivation':False,'noIPA':True}
def args(flags):
 return [y for f in flags for y in ('-D',f)]
def sources(graph):
 return [str(p) for p in sorted(graph.glob('*.swift'))]
def lexical(graph,spec,out):
 out.mkdir(parents=True,exist_ok=False)
 sw=os.environ.get('SWIFTC','swiftc')
 ctrl=(graph/'CityAsterionProductController.swift').read_text().splitlines(keepends=True)
 assert ctrl[0].startswith('#if HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW') and ctrl[-1].strip()=='#endif'
 # Syntax witness for controller body excluded by canImport(UIKit) in Linux.
 # Do not mistake lexical parse of the copied body for real Apple typecheck.
 body=out/'ControllerSyntax.swift';body.write_text(''.join(ctrl[1:-1]))
 for key in ('flagOff','flagOn'):
  flags=args(spec[key]);cmd=[sw,'-frontend','-parse','-swift-version','5','-module-cache-path',str(out/'cache'),*flags]
  subprocess.run([*cmd,*sources(graph)],check=True)
  subprocess.run([*cmd,str(body),str(graph/'CityLateFrameShadow.swift')],check=True)
  print('CITY_SINGLE_FLIGHT_OPTIN_HOST_LEXICAL_PASS',key,'sources=346 actualSDK=false',flush=True)
 (out/'SDK-PLAN.json').write_bytes(C(spec))
def actual(repo,graph,spec,planfile,out):
 assert planfile.read_bytes()==C(spec)
 assert sys.platform=='darwin','real macOS + iPhoneOS SDK required'
 out.mkdir(parents=True,exist_ok=False)
 sdk=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip()
 version=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-version'],text=True).strip()
 compiler=subprocess.check_output(['xcrun','--sdk','iphoneos','swiftc','--version'],text=True).strip()
 assert sdk.endswith('.sdk') and version and compiler
 results={}
 for key in ('flagOff','flagOn'):
  log=out/(key+'-iphoneos-typecheck.log')
  cmd=['xcrun','--sdk','iphoneos','swiftc','-target',spec['target'],'-sdk',sdk,'-module-name',spec['moduleName'],
       '-swift-version',spec['swiftVersion'],'-parse-as-library','-module-cache-path',str(out.parent/('shadow-'+key+'-cache')),
       *args(spec[key]),*sources(graph),'-typecheck']
  with log.open('wb') as f:subprocess.run(cmd,stdout=f,stderr=subprocess.STDOUT,check=True)
  results[key]={'status':0,'logBytes':log.stat().st_size,'logSHA256':H(log.read_bytes()),'flags':spec[key]}
  print('CITY_SINGLE_FLIGHT_OPTIN_ACTUAL_IPHONEOS_TYPECHECK_PASS',key,'sources=346 target=arm64-apple-ios16.0',flush=True)
 source=subprocess.check_output(['git','-C',str(repo),'rev-parse','HEAD'],text=True).strip()
 receipt={'source':source,'base':BASE,'graph':FINAL,'sources':346,'sdkTarget':spec['target'],'sdkVersion':version,'compiler':compiler,
          'planSHA256':H(planfile.read_bytes()),'results':results,'actualiPhoneOSSDKTypecheck':True,
          'actualiPhoneOSLink':False,'actualGPU':False,'physicalDevice':False,'productActivation':False,'noIPA':True}
 (out/'SDK-TYPECHECK.json').write_bytes(C(receipt))
def main():
 mode=sys.argv[1]
 if mode=='--check-plan':
  base,graph,owner,prior,receipt,out=map(Path,sys.argv[2:])
  lexical(graph,plan(base,graph,owner,prior,receipt),out)
 elif mode=='--typecheck':
  repo,base,graph,owner,prior,receipt,planfile,out=map(Path,sys.argv[2:])
  actual(repo,graph,plan(base,graph,owner,prior,receipt),planfile,out)
 else:raise SystemExit('unknown mode')
if __name__=='__main__':main()
