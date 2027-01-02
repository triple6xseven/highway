#!/usr/bin/env python3
"""Add the exact real Stage simulator witness after inherited Build67 UI plan."""
from pathlib import Path
import hashlib,json,re,shutil,sys
here=Path(__file__).resolve().parent
graph,plan,link,tapes=map(Path,sys.argv[1:])
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
p=json.loads((here/'GRAPH.json').read_bytes());r={f.name:H(f.read_bytes()) for f in graph.glob('*.swift')};assert len(r)==453 and H(C(r))==p['candidate']
base='f8bd60cfd278e01bafab290b86bb1de2aacf0fbffa8a87dbfd783aa884d87df9'
g=json.loads((plan/'GRAPH.json').read_bytes());assert g['sourceCount']==452 and g['productGraph']==base;g['sourceCount']=453;g['productGraph']=p['candidate'];(plan/'GRAPH.json').write_bytes(C(g))
flags=json.loads((plan/'PRODUCT-FLAGS.json').read_bytes());new=json.loads((here/'PRODUCT-FLAGS.json').read_bytes());assert len(flags)==75 and new==flags+['HIGHWAY_NATIVE_ATTACK_GHOST','HIGHWAY_CITY_X_ORCHID_1166_CONTACT_QUALIFICATION'];(plan/'PRODUCT-FLAGS.json').write_bytes(C(new))
res=json.loads((plan/'RESOURCE-PINS.json').read_bytes());assert res['sourceGraph']==base and len(res['files'])==288;res['sourceGraph']=p['candidate'];(plan/'RESOURCE-PINS.json').write_bytes(C(res))
actual=json.loads((link/'LINK-RECEIPT.json').read_bytes());assert actual['sourceGraph']==p['candidate'] and actual['actualAppleLink'] and actual['sourceCount']==453 and actual['flags']==new
w=plan/'ui-witness';shutil.copyfile(here/'GhostStageUIKitChecks.swift',w/'GhostStageUIKitChecks.swift')
for name,pin in [('route0-attack-drift.attack.json','d694db0a4f3479f5b0376f58355afb5e65980105cb809bf5a4fee56ffdbcab6f'),('route0-attack-clean.attack.json','a96b81a6c3d875be27f29c5adf77805c3200bdf7379950526ded5f7db6f47383')]:
 raw=(tapes/name).read_bytes();assert H(raw)==pin;(w/name).write_bytes(raw)
shutil.copyfile(link/'LINK-RECEIPT.json',plan/'link/BUILD68-LINK-RECEIPT.json')
for name in ('default','DownhillGhost','VioletScene'):
 raw=(link/(name+'-simulator.metallib')).read_bytes();assert H(raw)==actual['simulatorLibraries'][name]
 (plan/'link'/(name+'.metallib')).write_bytes(raw)
def exact(s,a,b):assert s.count(a)==1,(a,s.count(a));return s.replace(a,b,1)
f=w/'OriginalMenuUIKitChecks.swift';s=f.read_text()
s=exact(s,'        try tap("objective.attack")','''        try tap("objective.attack")
        func labels(_ v:UIView)->[String]{var result:[String]=[];if let label=v as? UILabel,let text=label.text{result.append(text)};return result+v.subviews.flatMap{labels($0)}}
        try require(labels(panel).contains(where:{$0.contains("Race your verified local best")}) && !labels(panel).contains(where:{$0.contains("Ghost display not yet available")}),"actual ghost-enabled menu copy")''');f.write_text(s)
f=w/'UIKitWitnessHost.swift';s=f.read_text()
s=exact(s,'            guard parent.view.subviews.isEmpty,parent.children.isEmpty,let s=window?.windowScene,s===scene,s.activationState == .foregroundActive,UIApplication.shared.applicationState == .active,s.interfaceOrientation.isLandscape','''            guard let stageWindow=window else{throw NSError(domain:"Stage witness window unavailable",code:1)}
            suites["ghostStage"]=try await GhostStageUIKitChecks.run(window:stageWindow,parent:parent)
            guard parent.view.subviews.isEmpty,parent.children.isEmpty,let s=window?.windowScene,s===scene,s.activationState == .foregroundActive,UIApplication.shared.applicationState == .active,s.interfaceOrientation.isLandscape''')
s=exact(s,'"actualStage":false','"actualStage":suites["ghostStage"] != nil');f.write_text(s)
f=w/'run-ui-witness.py';s=f.read_text()
s=exact(s,'suite_names["trialResult"]=10;witness_files.append(here/"TrialResultUIKitChecks.swift")','''suite_names["trialResult"]=10;witness_files.append(here/"TrialResultUIKitChecks.swift")
suite_names["ghostStage"]=18;witness_files.append(here/"GhostStageUIKitChecks.swift")''')
m=re.search(r'^source_revision="([a-f0-9]{40})"$',s,re.M);assert m;s=exact(s,m.group(0),'source_revision="'+actual['sourceRevision']+'"')
s=exact(s,'app=out/"PrivateUIKitViewWitness.app";app.mkdir()','''app=out/"PrivateUIKitViewWitness.app";app.mkdir()
build68=json.loads((link/"BUILD68-LINK-RECEIPT.json").read_bytes());assert build68["sourceGraph"]==graph_id and build68["sourceRevision"]==source_revision
for name,pin in [("route0-attack-drift.attack.json","d694db0a4f3479f5b0376f58355afb5e65980105cb809bf5a4fee56ffdbcab6f"),("route0-attack-clean.attack.json","a96b81a6c3d875be27f29c5adf77805c3200bdf7379950526ded5f7db6f47383")]:
    raw=(here/name).read_bytes();assert digest(raw)==pin;(app/name).write_bytes(raw)
for name in ("ZxcSlice.json","ZxcMobile.json","ZxcMobile.materials.json","CanyonFullScenery.json","CanyonFullScenery.bin"):
    raw=(resources/name).read_bytes();assert resource_pins["files"][name]=={"bytes":len(raw),"sha256":digest(raw)};(app/name).write_bytes(raw)
for name in ("default","DownhillGhost"):
    raw=(link/(name+".metallib")).read_bytes();assert digest(raw)==build68["simulatorLibraries"][name];(app/(name+".metallib")).write_bytes(raw)''')
s=exact(s,'"WitnessProductVersion":"0.0.0","WitnessProductBuild":"1"}','"WitnessProductVersion":"0.0.0","WitnessProductBuild":"1","HighwayNativeSourceRevision":source_revision,"HighwaySourceRevision":source_revision}')
s=exact(s,'assert all(result[k] is False for k in ("productAppStarted","actualStage","actualMetalDisplayedFrame","physicalTouch","physicalIPhone"))','assert result["actualStage"] is True and all(result[k] is False for k in ("productAppStarted","actualMetalDisplayedFrame","physicalTouch","physicalIPhone"))')
s=exact(s,'deadline=time.monotonic()+300','deadline=time.monotonic()+600')
s=exact(s,'"fixtureVersionOnly":True,"releaseQualified":False','"ghostSimulatorLibrarySHA256":build68["simulatorLibraries"]["DownhillGhost"],"stockSimulatorLibrarySHA256":build68["simulatorLibraries"]["default"],"fixtureVersionOnly":True,"releaseQualified":False')
f.write_text(s);print("BUILD68_ACTUAL_STAGE_UI_PLAN",p['candidate'],453,77,288)
