import pathlib,sys,re
source,out=map(pathlib.Path,sys.argv[1:]);s=source.read_text();assert s.count('@main @MainActor enum SaltglassProductChecks')==1
s=s.replace('@main @MainActor enum SaltglassProductChecks','@MainActor enum SaltglassProductChecks').replace('for i in 9..<NativeSoloLaunchSource.routes.count','for i in 11..<NativeSoloLaunchSource.routes.count')
for name,index in [('Saltglass',8),('Kestrel',9),('Vesper',10)]:
 t=s if index==8 else s.replace('SALTGLASS',name.upper()).replace('Saltglass',name).replace('saltglass',name.lower()).replace('route8-',f'route{index}-').replace('ridge8',f'ridge{index}').replace('index:8,',f'index:{index},').replace('p.routeIndex==8',f'p.routeIndex=={index}').replace('source.appendingPathComponent("clean.json")',f'source.appendingPathComponent("{name.lower()}-clean.json")');(out/(name+'ProductChecks.swift')).write_text(t)
