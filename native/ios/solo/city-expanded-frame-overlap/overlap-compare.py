"""Strict exact pair image comparison, no timing threshold based on Mac."""
from pathlib import Path
import re,sys
FRAME=re.compile(r'^ASHLEY_CITY_PAIR_FRAME tick=(\d+) owner=(\d+) color=([a-f0-9]{64}) depth=([a-f0-9]{64}) draws=(\d+(?:,\d+){15})$')
PASS=re.compile(r'^ASHLEY_CITY_PAIR_PASS mode=(A1|A2|B|C) width=(\d+) height=(\d+) pairs=(\d+) frames=(\d+) maxRetained=(\d+) busyAtSecond=(\d+) totalPairMs=([\d.]+) peakMetalBytes=(\d+) actualOffscreen=true actualPresented=false physicalDevice=false$')
FIRST=set(range(0,11041,240))|{1908,3960,5873,8937,10252}
TICKS=sorted(FIRST|{x+1 for x in FIRST})
def parse(path,label):
 rows={};ending=[]
 for line in path.read_text().splitlines():
  if line.startswith('ASHLEY_CITY_PAIR_FRAME'):
   m=FRAME.fullmatch(line);assert m,line
   t=int(m[1]);assert t not in rows
   rows[t]=m.groups()[1:]
  if line.startswith('ASHLEY_CITY_PAIR_PASS'):
   m=PASS.fullmatch(line);assert m,line
   ending.append(m.groups())
 assert sorted(rows)==TICKS and len(ending)==1
 mode,w,h,pairs,frames,retained,busy,ms,peak=ending[0]
 assert mode==label and (int(w),int(h))==(986,455) and int(pairs)==len(FIRST) and int(frames)==len(TICKS) and int(retained)==2
 assert (0<=int(busy)<=len(FIRST)) if label in ('B','C') else int(busy)==0
 assert float(ms)>0 and int(peak)>0
 return rows,ending[0]
def compare(root,emit=True):
 a1,ra=parse(root/'A1.log','A1');a2,rb=parse(root/'A2.log','A2');b,rc=parse(root/'B.log','B')
 assert a1==a2,'A/A not deterministic; cannot claim equivalence'
 assert a1==b,'overlap changed exact color, depth, owner or draws'
 if not emit:return
 print(f'ASHLEY_CITY_PAIR_AAB_PASS pairs={len(FIRST)} framesPerRun={len(TICKS)} exactColorDepth=true exactDraws=true actualOffscreen=true busyAtSecond={rc[6]} noIPA=true physicalDevice=false')
 for row in [ra,rb,rc]:print('mode='+row[0]+' elapsedPairMs='+row[7]+' peakMetalBytes='+row[8])
def self_test():
 import tempfile
 with tempfile.TemporaryDirectory() as td:
  root=Path(td)
  raw=''.join(f'ASHLEY_CITY_PAIR_FRAME tick={t} owner=189 color={"a"*64} depth={"b"*64} draws='+','.join(['1']*16)+'\n' for t in TICKS)
  def write(label,body=raw):
   (root/(label+'.log')).write_text(body+f'ASHLEY_CITY_PAIR_PASS mode={label} width=986 height=455 pairs=52 frames=104 maxRetained=2 busyAtSecond={1 if label=="B" else 0} totalPairMs=200.0 peakMetalBytes=1 actualOffscreen=true actualPresented=false physicalDevice=false\n')
  for label in ('A1','A2','B'):write(label)
  compare(root,emit=False)
  for body in [raw.replace("a"*64,"c"*64,1),raw.replace("b"*64,"c"*64,1),raw.replace('owner=189','owner=188',1),raw.replace('draws=1,','draws=2,',1),raw.split('\n',1)[1],raw+raw.splitlines()[0]+'\n']:
   write('B',body)
   try:compare(root,emit=False)
   except AssertionError:pass
   else:raise AssertionError('mutated B accepted')
  write('B');write('A2',raw.replace("b"*64,"c"*64,1))
  try:compare(root,emit=False)
  except AssertionError:pass
  else:raise AssertionError('A/A mutation accepted')
  print('ASHLEY_CITY_PAIR_COMPARATOR_SELFTEST_PASS negatives=7 syntheticOnly=true')
if __name__=='__main__':
 if sys.argv[1]=='--self-test':self_test()
 else:compare(Path(sys.argv[1]))
