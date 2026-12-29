#!/usr/bin/env python3
"""Disposable exact street cache candidate, compare against original unedited plan."""
from pathlib import Path
import argparse,hashlib,difflib
HERE=Path(__file__).resolve().parent
LAB=HERE.parents[1]
CATALOGUE=LAB/'world/vehicle-street-visual-qualification/CityStreetVisualQualification.swift'
PLAN=LAB/'frame/street-draw-x30/CityStreetDrawPlan.swift'
def exact(s,old,new):
    if s.count(old)!=1:raise ValueError('street source seam drift: '+old[:100])
    return s.replace(old,new,1)
def generate(out):
    c=CATALOGUE.read_text();p=PLAN.read_text()
    c=exact(c,'    let sites:[CityStreetVisualSite]\n','    let sites:[CityStreetVisualSite]\n    let x34SitesByTile:[Int:[CityStreetVisualSite]]\n')
    c=exact(c,'        self.scope=scope;sites=rows;byID=Dictionary(uniqueKeysWithValues:rows.map{($0.key.id,$0)});sourceRecords=all',
            '''        // Source construction already walks IDs strictly ascending. Seal
        // this once, not once per frame. Full source digest is unchanged.
        guard zip(rows,rows.dropFirst()).allSatisfy({$0.0.key.id<$0.1.key.id}) else{throw CityStreetVisualError.unsupportedSource}
        self.scope=scope;sites=rows;byID=Dictionary(uniqueKeysWithValues:rows.map{($0.key.id,$0)});sourceRecords=all
        x34SitesByTile=Dictionary(grouping:rows,by:{$0.key.ownerTile}).mapValues{$0.sorted(by:{$0.key.id<$1.key.id})}''')
    c+='''\n#if HIGHWAY_X34_STREET_PAIR
// Host negative only, never add this capability to shipping source.
func x34ForeignStreetKey(_ k:CityStreetVisualKey)->CityStreetVisualKey {
    .init(id:k.id+100_000,ownerTile:k.ownerTile,kind:k.kind)
}
#endif
'''
    anchor='struct CityStreetDrawPlan {'
    if p.count(anchor)!=1:raise ValueError('street plan exact seam')
    p='import Foundation\n\n'+p[p.index(anchor):]
    p=exact(p,'struct CityStreetDrawPlan {','struct CityStreetDrawPlanCachedProbe {')
    p=exact(p,'''        guard states.count==140,catalogue.sites.count==140,Set(states.map(\\.key)).count==140 else{throw CityStreetDrawError.invalidRows}
        self.uniforms=u
        let sites=Dictionary(uniqueKeysWithValues:catalogue.sites.map{($0.key,$0)}),p=u.eye''',
        '''        guard states.count==140,catalogue.sites.count==140 else{throw CityStreetDrawError.invalidRows}
        var stateMap=Dictionary<CityStreetVisualKey,CityStreetVisualState>(minimumCapacity:140)
        for state in states {guard stateMap.updateValue(state,forKey:state.key)==nil else{throw CityStreetDrawError.invalidRows}}
        self.uniforms=u
        let p=u.eye''')
    p=exact(p,'(),glowKeys=[CityStreetVisualKey](),rows=[CityStreetVisualKey:CityStreetVisualRow]()','(),glowKeys=[CityStreetVisualKey]()')
    p=exact(p,'''        for s in states.sorted(by:{$0.key.id<$1.key.id}) {
            guard let site=sites[s.key],let gx=site.collider.gx,let gz=site.collider.gz else{throw CityStreetDrawError.invalidRows}''',
        '''        for site in catalogue.sites {
            guard let s=stateMap[site.key],let gx=site.collider.gx,let gz=site.collider.gz else{throw CityStreetDrawError.invalidRows}''')
    p=exact(p,'            rows[s.key]=q\n','')
    p=exact(p,'''        let stateMap=Dictionary(uniqueKeysWithValues:states.map{($0.key,$0)})
        let groups=Dictionary(grouping:catalogue.sites,by:{$0.key.ownerTile})''','        let groups=catalogue.x34SitesByTile')
    p=exact(p,'for site in groups[tile,default:[]].sorted(by:{$0.key.id<$1.key.id}) {','for site in groups[tile,default:[]] {')
    p=exact(p,'guard let q=rows[site.key],let s=stateMap[site.key]else{continue}','guard let s=stateMap[site.key],let q=s.row else{continue}')
    out.mkdir(exist_ok=True)
    a=out/'CityStreetVisualQualification.cached-probe.swift';b=out/'CityStreetDrawPlanCachedProbe.swift'
    a.write_text(c);b.write_text(p)
    for f in (a,b):print(f.name,hashlib.sha256(f.read_bytes()).hexdigest(),flush=True)
    return a,b
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('out',type=Path)
    p.add_argument('--proposal',type=Path,help='write review-only patch; never edit original')
    a=p.parse_args();cat,plan=generate(a.out)
    if a.proposal:
        oldcat=CATALOGUE.read_text();newcat=cat.read_text()
        anchor='\n#if HIGHWAY_X34_STREET_PAIR'
        if newcat.count(anchor)!=1:raise ValueError('host-only helper seam')
        newcat=newcat.split(anchor)[0]
        oldplan=PLAN.read_text();newplan=plan.read_text()
        original='struct CityStreetDrawPlan {';candidate='struct CityStreetDrawPlanCachedProbe {'
        if oldplan.count(original)!=1 or newplan.count(candidate)!=1:raise ValueError('plan type seam')
        newplan=oldplan.split(original)[0]+newplan[newplan.index(candidate):].replace(candidate,original,1)
        root=LAB.parents[2]
        with a.proposal.open('x') as out:
            for path,old,new in [(CATALOGUE,oldcat,newcat),(PLAN,oldplan,newplan)]:
                rel=str(path.relative_to(root))
                out.writelines(difflib.unified_diff(old.splitlines(keepends=True),new.splitlines(keepends=True),'a/'+rel,'b/'+rel))
        print('review-only patch',a.proposal,hashlib.sha256(a.proposal.read_bytes()).hexdigest())
