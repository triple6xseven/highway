"""Strict identical moving seam fingerprints A/A/B, never onscreen FPS."""
from pathlib import Path
import copy,json,math,re,struct,sys
CROSSES=[1909,3961,5874,8938,10253]
CAPTURE=[t for c in CROSSES for t in (c-1,c)]
MODES=('A1','A2','B')
HEX=re.compile(r'^[0-9a-f]{64}$')
def require(ok,why):
 if not ok:raise ValueError(why)
def verify(rows):
 require(list(rows)==list(MODES),'exact modes')
 for mode,r in rows.items():
  require(r['mode']==mode and r['ticks']==11262 and r['crossings']==CROSSES,'same original route')
  require(r['actualOffscreen'] is True and r['actualPresented'] is False and r['physicalDevice'] is False,'no onscreen/device claim')
  require(r['readCount']==(8 if mode=='B' else 0) and r['archiveBytes']==(0 if mode=='B' else 255512),'no unexpected I/O/admission')
  require(r['frames']==65 and r['skipped']==11198 and r['readbacks']==19 and r['peakTiles']==4,'exact draw/observe partition')
  require(math.isfinite(r['maxAdmissionMS']) and 0<=r['maxAdmissionMS']<8.33,'host admission budget exceeded')
  require(math.isfinite(r['coldMS']) and r['coldMS']>0 and r['peakMetalBytes']>0,'real resource evidence')
  require(bool(HEX.fullmatch(r['stateSHA'])) and [s['tick'] for s in r['seams']]==CAPTURE,'exact ten paired seam ticks')
  for s in r['seams']:
   require(all(HEX.fullmatch(s[k]) for k in ('colorSHA','depthSHA','materialSHA','cameraSHA')),'real hash format')
   require(986*455/2<s['nonBlack']<=986*455 and 0<s['occupiedDepth']<=986*455,'nonblank color and depth')
   require(len(s['drawCounts'])==17 and all(type(x)==int and x>=0 for x in s['drawCounts']) and s['drawCounts'][0]>0 and s['drawCounts'][1]>0 and s['drawCounts'][7]>0,'real populated geometry')
   require(1<=len(s['window'])<=4 and s['owner'] in s['window'],'real physical window')
 a,b,c=(rows[m] for m in MODES)
 # Qualify repeatability before claiming transport equivalence. All actual
 # color/depth words, original material/camera values and layer draw counts
 # must match at each moving seam, not just average FPS or a screenshot.
 require(a['stateSHA']==b['stateSHA'],'A/A physical repeat failed')
 require(a['seams']==b['seams'],'A/A visual repeat failed')
 require(a['stateSHA']==c['stateSHA'],'A/B physical state differs')
 require(a['seams']==c['seams'],'A/B moving seam differs')
 return {'ticks':a['ticks'],'captures':len(a['seams']),'stateSHA':a['stateSHA'],'colorDepthExact':True,'materialCameraExact':True,'drawCountsExact':True,'archiveBytes':{m:rows[m]['archiveBytes'] for m in MODES},'reads':{m:rows[m]['readCount'] for m in MODES},'maxAdmissionMS':{m:rows[m]['maxAdmissionMS'] for m in MODES},'actualOffscreen':True,'actualPresented':False,'physicalDevice':False,'noIPA':True}
def main(root):
 rows={m:json.loads((root/m/'receipt.json').read_text()) for m in MODES}
 s=verify(rows)
 for m in MODES:
  pngs=sorted((root/m).glob('seam-*.png'));require(len(pngs)==10,'complete actual readbacks')
  for p,t in zip(pngs,CAPTURE):
   b=p.read_bytes();require(p.name==f'seam-{t:05d}.png' and b[:8]==b'\x89PNG\r\n\x1a\n' and struct.unpack_from('>II',b,16)==(986,455),'exact original landscape PNG')
 (root/'comparison.json').write_text(json.dumps(s,sort_keys=True,indent=2)+'\n')
 print('ASHLEY_CITY_SEEK_STAGE_AAB_PASS ticksPerRun=11262 runs=3 capturesPerRun=10 exactColorDepth=true exactMaterialCamera=true exactDrawCounts=true exactState=true actualOffscreen=true actualPresented=false physicalDevice=false noIPA=true')
def selftest():
 # Comparator unit negatives only; these values are deliberately synthetic.
 # They never serve as a route or Apple GPU qualification receipt.
 h='a'*64
 rows={m:dict(mode=m,ticks=11262,crossings=CROSSES,actualOffscreen=True,actualPresented=False,physicalDevice=False,readCount=8 if m=='B' else 0,archiveBytes=0 if m=='B' else 255512,frames=65,skipped=11198,readbacks=19,peakTiles=4,maxAdmissionMS=.1,coldMS=4,peakMetalBytes=1,stateSHA=h,seams=[dict(tick=t,colorSHA=h,depthSHA=h,materialSHA=h,cameraSHA=h,nonBlack=986*455,occupiedDepth=1,drawCounts=[1]*17,owner=189,window=[189]) for t in CAPTURE]) for m in MODES}
 verify(rows);n=0
 for mut in [lambda x:x['A2']['seams'][0].update(colorSHA='b'*64),lambda x:x['B']['seams'][0].update(depthSHA='b'*64),lambda x:x['B']['seams'].pop(),lambda x:x['B'].update(readCount=9),lambda x:x['B'].update(maxAdmissionMS=8.33),lambda x:x['B'].update(actualPresented=True),lambda x:x['B'].update(stateSHA='b'*64),lambda x:x['B']['seams'][0].update(occupiedDepth=0)]:
  bad=copy.deepcopy(rows);mut(bad)
  try:verify(bad)
  except ValueError:n+=1
  else:raise AssertionError('counterexample accepted')
 print(f'ASHLEY_CITY_SEEK_STAGE_COMPARATOR_PASS negatives={n} syntheticComparatorOnly=true')
if __name__=='__main__':
 if sys.argv[1]=='--self-test':selftest()
 else:main(Path(sys.argv[1]))
