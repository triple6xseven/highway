"""One exact product graph with independently reviewed Ashley and X44 material deltas."""
import argparse, importlib.util, json, shutil, sys
from pathlib import Path
sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parent
s=importlib.util.spec_from_file_location('appearance_graph44',HERE/'join-appearance.py');a=importlib.util.module_from_spec(s);s.loader.exec_module(a)
MATERIAL_SHA="20f7fb58fb64f550394abd0608f7a2949216834920c3d29c2149a78f44460676"
def merge(prior,appearance,material,out):
    old=a.load(prior/'JoinedGraph.v1.json');p,r,_,base,_=a.joined.originals()
    a.need(a.sha(a.canonical(old))==a.JOINED_SHA,'unknown joined base');a.joined.verify(prior,old,p,r,base)
    ap=a.load(appearance/'AppearanceGraph.v1.json');a.verify(appearance,ap)
    raw=(material/'MaterialGraph.v1.json').read_bytes()
    a.need(a.sha(raw)==MATERIAL_SHA,'unknown typed material graph')
    mt=json.loads(raw);a.need(mt['prior_sha256']==a.sha((prior/'JoinedGraph.v1.json').read_bytes()) and mt['default_flags']==old['default_flags'] and mt['diagnostic_flags']==old['diagnostic_flags'],'material base/flags drift')
    a.need(a.rows(material/'candidate',[v['name'] for v in mt['candidate']])==mt['candidate'],'material owner drift')
    prior_rows={x['name']:x for x in old['candidate']}
    materials={x['name']:x for x in mt['candidate']}
    appearances={x['name']:x for x in ap['candidate']}
    m_updated={n for n in prior_rows if prior_rows[n]!=materials.get(n)}
    a_updated={n for n in prior_rows if prior_rows[n]!=appearances.get(n)}
    m_added=set(materials)-set(prior_rows);a_added=set(appearances)-set(prior_rows)
    a.need(m_updated==set(mt['replaced_owners'])=={'CityPracticeStage.swift','CityHeliosProductBindingX43.swift'} and m_added=={'CityHeliosProductMaterialX44.swift'},'unexpected material seam')
    a.need(a_updated==set(ap['replacements']) and a_added==set(ap['additions']),'unexpected Ashley seam')
    a.need(not ((m_updated|m_added)&(a_updated|a_added)),'overlapping competing owner')
    out.mkdir(parents=True,exist_ok=False)
    shutil.copytree(prior/'baseline',out/'baseline');d=out/'candidate';shutil.copytree(material/'candidate',d)
    for n in sorted(a_updated|a_added):shutil.copyfile(appearance/'candidate'/n,d/n)
    names=[v['name'] for v in mt['candidate']]+ap['additions']
    rows=a.rows(d,names)
    expected={**materials,**{n:appearances[n] for n in a_updated|a_added}}
    a.need({x['name']:x for x in rows}==expected,'maybe lost a source owner')
    return {'schema':1,'priorSHA':a.JOINED_SHA,'materialSHA':MATERIAL_SHA,'appearanceSHA':a.sha(a.canonical(ap)),
        'default_flags':old['default_flags'],'diagnostic_flags':old['diagnostic_flags'],
        'candidate':rows,'activation':'One original Stage and shared render owner, both exact opt-in source proposals, no product frame, garage, hardware or IPA activation.'}
def verify(out,receipt):
    a.need(receipt==a.load(HERE/'ExpectedCombinedGraph.v1.json'),'unexpected combined graph receipt')
    p,r,_,base,_=a.joined.originals()
    a.need(a.rows(out/'baseline',[v['name'] for v in base['files']])==base['files'],'published baseline drift')
    a.need(a.rows(out/'candidate',[v['name'] for v in receipt['candidate']])==receipt['candidate'],'candidate graph bytes/inventory drift')
    return base
def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--prior',type=Path);parser.add_argument('--appearance',type=Path);parser.add_argument('--material',type=Path)
    parser.add_argument('--output',type=Path,required=True);parser.add_argument('--verify-existing',action='store_true');parser.add_argument('--apple-sdk',action='store_true')
    x=parser.parse_args();out=x.output.resolve()
    if x.verify_existing:
        a.need(x.prior is None and x.appearance is None and x.material is None,'verification cannot replace source');receipt=a.load(out/'CombinedGraph.v1.json')
    else:
        a.need(all(v is not None for v in (x.prior,x.appearance,x.material)),'exact three graphs required')
        receipt=merge(x.prior.resolve(),x.appearance.resolve(),x.material.resolve(),out)
        (out/'CombinedGraph.v1.json').write_text(json.dumps(receipt,sort_keys=True,indent=2)+'\n')
    base=verify(out,receipt)
    print('X44 COMBINED Ashley+material',len(base['files']),len(receipt['candidate']),a.sha(a.canonical(receipt)))
    a.joined.physical.check_sdk(out,receipt,base,x.apple_sdk)
if __name__=='__main__':main()
