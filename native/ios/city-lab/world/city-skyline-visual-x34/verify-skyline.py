"""Pinned original source assets, native optimized CPU and compiled mutants."""
from pathlib import Path
import hashlib,argparse,json,os,subprocess,sys,tempfile
from concurrent.futures import ThreadPoolExecutor
HERE=Path(__file__).resolve().parent;ROOT=HERE.parents[4];WORLD=HERE.parent
BASE='60f19a3af4cd176c6677045c095b4a65c8c8aff2'
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def run(*args,**kw):return subprocess.run(list(map(str,args)),check=True,**kw)
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('witness',type=Path);p.add_argument('advanced',type=Path);p.add_argument('materials',type=Path);p.add_argument('--negative-controls',action='store_true');p.add_argument('--jobs',type=int,choices=(1,2,3),default=1);p.add_argument('--regenerate-population',type=Path,help='Exact context_loader population JSON; rerun original distantCity and compare sealed exports.')
 a=p.parse_args()
 for f,d in [(a.witness,'f54697a0454a73556940cb0ab5b38c250a9a9a7ef66d28e96eccb973060ef0a1'),(a.advanced,'af7612dda719c693a770356ccdeab0936738689ec667e81b410919e4592cca2e'),(a.materials,'f89eab56e91dd80545950b7f63bb5c98560b9da27bc26cbfc9837cf37f97e79c')]:
  if f.is_symlink() or sha(f)!=d:raise ValueError('exact original source witness drift: '+str(f))
 archive=WORLD/'CityTileArchive.swift';rel=str(archive.relative_to(ROOT));original=subprocess.check_output(['git','-C',str(ROOT),'show',BASE+':'+rel])
 if archive.is_symlink() or archive.read_bytes()!=original:raise ValueError('base archive owner drift')
 manifest=json.loads((HERE/'manifest.json').read_text())
 for name,row in manifest['assetSHA256'].items():
  f=HERE/name if name.startswith('source/') else HERE/'fixtures'/name
  if f.is_symlink() or f.stat().st_size!=row['bytes'] or sha(f)!=row['sha256']:raise ValueError('sealed source file drift: '+name)
 with tempfile.TemporaryDirectory(prefix='x34-skyline-gate-') as d:
  temp=Path(d);metal=temp/'CitySkyline.metal'
  run('node',HERE/'make-skyline-shader.mjs',metal)
  if metal.read_bytes()!=(HERE/metal.name).read_bytes():raise ValueError('committed MSL translation drift')
  if a.regenerate_population:
   again=temp/'assets';witness=temp/'witness.json';run('node',HERE/'export-skyline.mjs',a.advanced,a.regenerate_population,again,witness)
   if sha(witness)!=sha(a.witness):raise ValueError('original source witness not reproducible')
   for name,row in manifest['assetSHA256'].items():
    if sha(again/name)!=row['sha256']:raise ValueError('actual original regenerated asset drift: '+name)
   if (again/'manifest.json').read_bytes()!=(HERE/'manifest.json').read_bytes():raise ValueError('source manifest drift')
   print('CITY_SKYLINE_ORIGINAL_REGENERATION_IDENTICAL',flush=True)
  swift=os.environ.get('SWIFTC','swiftc');run(swift,'--version')
  resource=HERE/'CitySkylineVisualResources.swift';selection=HERE/'CitySkylineSelection.swift';test=HERE/'SkylineHostChecks.swift'
  # Snapshot the three independent candidate sources once for deterministic
  # compiled controls; no writable source-owner file is changed.
  for f in (resource,selection,test):(temp/f.name).write_bytes(f.read_bytes())
  resource,selection,test=[temp/f.name for f in (resource,selection,test)]
  args=[HERE/'fixtures',a.witness,a.advanced,a.materials]
  def build(name,r,s,expected=None):
   exe=temp/name;run(swift,'-O','-whole-module-optimization','-swift-version','5','-parse-as-library','-module-cache-path',temp/(name+'-modules'),archive,r,s,test,'-o',exe)
   result=subprocess.run(list(map(str,[exe,*args])),capture_output=True,text=True)
   if expected is None:
    if result.returncode:raise ValueError(result.stdout+result.stderr)
    print(result.stdout.strip(),flush=True)
   else:
    if result.returncode==0 or expected not in result.stdout+result.stderr:raise ValueError('mutant did not reject '+name+': '+result.stdout+result.stderr)
    return ('X34_SKYLINE_COMPILED_MUTANT_RED',name,expected)
  build('native',resource,selection)
  if a.negative_controls:
   mutations=[('lostFrustum',False,'if !visible{continue}','// missing original source frustum reject','exact original ordered skyline rows'),
              ('lostNear',False,'if farX*farX+farY*farY+farZ*farZ<inner{continue}','// missing original near fade exclusion','exact original ordered skyline rows'),
              ('lostWrap',False,'let b=sources[i],dx=CityTileGrid.wrap(b.x-eye.x),dz=CityTileGrid.wrap(b.z-eye.z)','let b=sources[i],dx=b.x-eye.x,dz=b.z-eye.z','exact original ordered skyline rows'),
              ('lostOrder',False,'return result','return Array(result.reversed())','exact original ordered skyline rows'),
              ('changedFarScale',True,'Float(w*0.997)','Float(w)','exact original ordered skyline rows')]
   def mutate(item):
    name,res,old,new,expected=item;f=resource if res else selection;text=f.read_text()
    if text.count(old)!=1:raise ValueError('source mutation seam drift: '+name)
    q=temp/(name+'.swift');q.write_text(text.replace(old,new,1));return build(name,q if res else resource,selection if res else q,expected)
   with ThreadPoolExecutor(max_workers=a.jobs) as pool:
    for result in pool.map(mutate,mutations):print(*result,flush=True)
if __name__=='__main__':main()
