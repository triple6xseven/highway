#!/usr/bin/env python3
"""Do not occupy another Apple runner before exact SDK and Metal jobs qualify."""
import argparse,http.client,json,os,urllib.request
CHECKS=[
 {'run':52526330108,'sha':'a6f8c39e3fce35b4b5a83acca3651d833bb804eb','job':162508599076,'name':'apple-sdk','path':'.github/workflows/highway-ashley-native-product-menu.yml'},
 {'run':52532884483,'sha':'3f7434b6632eb9be7ec836121aeb7ae0f1c743bf','job':162530936420,'name':'apple-sdk','path':'.github/workflows/highway-ashley-native-product-settings.yml'},
 {'run':52537278781,'sha':'81d82979ce5fae4f713f9022c8d5a69e7a6ae164','job':162546062320,'name':'apple-sdk','path':'.github/workflows/highway-ashley-native-product-hud.yml'},
 {'run':52591497782,'sha':'fe5263e71dcd34ed5cfd9446b7d071d89288ed48','job':162734690088,'name':'apple-gpu','path':'.github/workflows/highway-ashley-paused-garage.yml'}]
REPO='triple6xseven/highway'
def accepted(check,run,jobs):
 return (run.get('id')==check['run'] and run.get('head_sha')==check['sha'] and run.get('path')==check['path']
     and run.get('status')=='completed' and run.get('conclusion')=='success'
     and any(j.get('id')==check['job'] and j.get('run_id')==check['run'] and j.get('name')==check['name']
             and j.get('status')=='completed' and j.get('conclusion')=='success' for j in jobs))
def fetch(path,token):
 req=urllib.request.Request('https://api.github.com/repos/'+REPO+path,headers={'Accept':'application/vnd.github+json','Authorization':'Bearer '+token,'X-GitHub-Api-Version':'2022-11-28','User-Agent':'highway-exact-candidate-gate'})
 with urllib.request.urlopen(req,timeout=25) as peer:return json.load(peer)
def live():
 token=os.environ.get('GH_TOKEN');repo=os.environ.get('GITHUB_REPOSITORY')
 if not token or repo!=REPO:raise ValueError('verified workflow repository/token required')
 results=[]
 for c in CHECKS:
  run=fetch(f"/actions/runs/{c['run']}",token);jobs=fetch(f"/actions/runs/{c['run']}/jobs?per_page=100",token)['jobs']
  results.append({'run':c['run'],'job':c['job'],'qualified':accepted(c,run,jobs),'runStatus':run.get('status')})
 return all(r['qualified'] for r in results),results
def selftest():
 n=0
 for c in CHECKS:
  r={'id':c['run'],'head_sha':c['sha'],'path':c['path'],'status':'completed','conclusion':'success'}
  j={'id':c['job'],'run_id':c['run'],'name':c['name'],'status':'completed','conclusion':'success'}
  assert accepted(c,r,[j]);n+=1
  for k,v in [('id',0),('head_sha','0'*40),('path','other.yml'),('status','in_progress'),('conclusion','failure')]:
   assert not accepted(c,dict(r,**{k:v}),[j]);n+=1
  for k,v in [('id',0),('run_id',0),('name','other'),('status','queued'),('conclusion','failure')]:
   assert not accepted(c,r,[dict(j,**{k:v})]);n+=1
  assert not accepted(c,r,[]);n+=1
 print('ASHLEY_X44_PREREQUISITE_FIXTURES_PASS scenarios='+str(n)+' actualCI=false')
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--live',action='store_true');a=p.parse_args()
 if not a.live:selftest()
 else:
  try:ready,rows=live()
  except (OSError,ValueError,KeyError,http.client.HTTPException) as e:
   # Unreachable or malformed evidence is never a qualification.
   ready=False;rows=[{'qualified':False,'reason':type(e).__name__}]
  print('ASHLEY_X44_PREREQUISITES '+json.dumps({'ready':ready,'runs':rows},sort_keys=True))
  with open(os.environ['GITHUB_OUTPUT'],'a') as f:f.write('ready='+str(ready).lower()+'\n')
