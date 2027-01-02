import sys,pathlib,shutil,json
prior,out,lane=map(pathlib.Path,sys.argv[1:]);out.mkdir();p=prior/'native/ios/solo/downhill-ember-aurora-product';g=json.loads((lane/'GRAPH.json').read_text());current=g['candidateGraph'];base=g['baseGraph'];flags=json.loads((lane/'PRODUCT-FLAGS.json').read_text())
for n in ['check-host.sh','check-pb.sh','EightRouteChecks.swift','HostMain.swift','PracticeEightChecks.swift','PBHostMain.swift','verify-host.py','verify-retained.py']:
 s=(p/n).read_text()
 if n.startswith('check-'):
  lines=s.splitlines(keepends=True)
  for i,l in enumerate(lines):
   if l.startswith('names=('):lines[i]=l.rstrip()[:-1]+' SaltglassRouteData.generated KestrelRouteData.generated VesperRouteData.generated SunlineRouteData.generated LanternRestRouteData.generated BlackSunRouteData.generated NativeLayout2TrialWitnessAdmission Layout2RuntimePackets)\n'
   if l.startswith('flags=('):lines[i]=l.rstrip()[:-1]+' -D HIGHWAY_NATIVE_SALTGLASS_ROUTE -D HIGHWAY_NATIVE_SALTGLASS_PERIODIC_RENDER -D HIGHWAY_PRIVATE_LAYOUT2_TRIAL_QUALIFICATION -D HIGHWAY_NATIVE_KESTREL_ROUTE -D HIGHWAY_NATIVE_KESTREL_PERIODIC_RENDER -D HIGHWAY_NATIVE_VESPER_ROUTE -D HIGHWAY_NATIVE_VESPER_PERIODIC_RENDER -D HIGHWAY_NATIVE_SUNLINE_ROUTE -D HIGHWAY_NATIVE_SUNLINE_PERIODIC_RENDER -D HIGHWAY_NATIVE_LANTERN_REST_ROUTE -D HIGHWAY_NATIVE_LANTERN_REST_PERIODIC_RENDER -D HIGHWAY_NATIVE_BLACK_SUN_ROUTE -D HIGHWAY_NATIVE_BLACK_SUN_PERIODIC_RENDER)\n'
  s=''.join(lines)
 elif n=='EightRouteChecks.swift':
  assert s.count('for i in 8..<NativeSoloLaunchSource.routes.count')==1;s=s.replace('for i in 8..<NativeSoloLaunchSource.routes.count','for i in 14..<NativeSoloLaunchSource.routes.count').replace('excluded route8+','excluded route14+')
 elif n=='verify-host.py':
  s=s.replace('==474 and H(C(roster))', '==483 and H(C(roster))').replace('e67e4b191d2678fa8534adbc0f4252d1bc8be2a9b6a0fb8fd0dfb34ee5054d78',current).replace("len(g['flags'])==83","len(g['flags'])==96").replace('excluded route8+','excluded route14+')
 elif n=='verify-retained.py':
  s=s.replace('e67e4b191d2678fa8534adbc0f4252d1bc8be2a9b6a0fb8fd0dfb34ee5054d78',current).replace('import hashlib,json,pathlib,re,subprocess,sys','import hashlib,json,pathlib,re,subprocess,sys,os');a="subprocess.check_output(['git','-C',str(pathlib.Path(__file__).resolve().parent),'rev-parse','HEAD'],text=True).strip()";assert a in s;s=s.replace(a,"os.environ['GITHUB_SHA']")
 (out/n).write_text(s)
(out/'GRAPH.json').write_text(json.dumps({'candidate':current,'base':base,'flags':flags,'sourcePR83':'f94d5e864c8f7a58cfd644943b546ace52573a73'},sort_keys=True)+'\n');(out/'PRODUCT-FLAGS.json').write_text(json.dumps(flags)+'\n')
