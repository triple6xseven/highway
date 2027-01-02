import pathlib,sys,re,json,hashlib
source,out=map(pathlib.Path,sys.argv[1:]);s=source.read_text();plans=[('Kestrel',9,12489,12284,12285,594,7,'Vesper', 'Set([0,467,903,1438,1801,2401,3001,3601,4201,4801,5401,6001,6601,7201,7801,8401,9001,9601,10201,10801,11401,12001,12284,12285,12489]).union(stride(from:8200,through:11000,by:45))', '[2401,3001,4201,4801,6001,7201,9601,10801]'),('Vesper',10,11368,11124,11125,423,221,'Kestrel','Set([0,467,903,1438,1801,2401,3001,3601,4201,4801,5401,6001,6601,7201,7801,8401,9001,9601,10201,10801,11124,11125,11368]).union(stride(from:450,through:10950,by:260))','[2401,3001,4201,4801,6001,7201,9601,10801]')]
for name,index,ticks,before,after,far,halos,other,samples,ghost in plans:
 t=s.replace('@main @MainActor final class','@MainActor final class').replace('SALTGLASS',name.upper()).replace('Saltglass',name).replace('saltglass',name.lower()).replace('route8-',f'route{index}-').replace('committed route8',f'committed route{index}').replace('10747',str(ticks)).replace('10600',str(before)).replace('10601',str(after)).replace('c.farTriangles==387',f'c.farTriangles=={far}').replace('c.haloPoints<=3',f'c.haloPoints<={halos}').replace('actual three original halo points',f'actual source {halos} halo points').replace('"route":8',f'"route":{index}').replace('actual source ghost rows','actual route source ghost rows')
 # Witness independent resource gate for the other exact route in all three altered bundles.
 t=t.replace('"SaffronFullScenery.json"',f'"{other}FullScenery.json"').replace('"SaffronScene.metallib"',f'"{other}Scene.metallib"')
 t=t.replace('resource \\(name)")}',f'resource \\(name)");try Self.require({other}RuntimeSceneRenderer.packageResourcesReady(bundle:bundle),"unaffected independent {other} resource \\(name)")}}')
 t=re.sub(r'let sample:Set<Int>=\[[^\n]+?\];guard sample',f'let sample:Set<Int>={samples};guard sample',t)
 t=t.replace('[3213,3700,5298,7207,8986]',ghost)
 # Route-specific result path comes from common test runner and actual real source fixtures.
 t=t.replace('static func main()throws{let a=CommandLine.arguments,o=URL(fileURLWithPath:a[1]),s=URL(fileURLWithPath:a[2]),gpu=try '+name+'GPUWitness(out:o);','static func run(out o:URL,source s:URL)throws{let gpu=try '+name+'GPUWitness(out:o);')
 assert 'static func main' not in t and f'"route":{index}' in t and f'let sample:Set<Int>={samples}' in t and f'unaffected independent {other} resource' in t
 (out/(name+'GPUWitness.swift')).write_text(t)
