import pathlib,sys,re
parent,out=map(pathlib.Path,sys.argv[1:]);s=(parent/'SaltglassProductChecks.swift').read_text();assert s.count('@MainActor enum SaltglassProductChecks')==1
for name,index in [('Saltglass',8),('Kestrel',9),('Vesper',10)]:
 t=(parent/(name+'ProductChecks.swift')).read_text().replace('for i in 11..<NativeSoloLaunchSource.routes.count','for i in 14..<NativeSoloLaunchSource.routes.count');(out/(name+'ProductChecks.swift')).write_text(t)
t=(parent/'PairProductChecks.swift').read_text().replace('@main @MainActor enum PairProductChecks','@MainActor enum PairProductChecks').replace('for i in 11..<NativeSoloLaunchSource.routes.count','for i in 14..<NativeSoloLaunchSource.routes.count');(out/'PairProductChecks.swift').write_text(t)
for name,index,case in [('Sunline',11,'sunline'),('LanternRest',12,'lanternRest'),('BlackSun',13,'blackSun')]:
 t=s.replace('SALTGLASS',name.upper()).replace('Saltglass',name).replace('saltglass',case).replace('route8-',f'route{index}-').replace('ridge8',f'ridge{index}').replace('index:8,',f'index:{index},').replace('p.routeIndex==8',f'p.routeIndex=={index}').replace('for i in 11..<NativeSoloLaunchSource.routes.count','for i in 14..<NativeSoloLaunchSource.routes.count')
 t=t.replace('let sourceCrossSectionUV:[Float];','let sourceCrossSectionUV,physicalCrossSectionX:[Float];').replace(f'plan.sourceCrossSectionUV=={name}RouteData.crossSection&&',f'plan.sourceCrossSectionUV=={name}RouteData.crossSection&&plan.physicalCrossSectionX=={name}RouteData.physicalCrossSectionX&&').replace('let x=Double(plan.sourceCrossSectionUV[2*k]),y=', 'let x=Double(plan.physicalCrossSectionX[k]),y=')
 (out/(name+'ProductChecks.swift')).write_text(t)
