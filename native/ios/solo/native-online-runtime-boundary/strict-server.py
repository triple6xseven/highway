import asyncio, json, pathlib, sys
from websockets.asyncio.server import serve
async def run():
 proc=await asyncio.create_subprocess_exec('node',sys.argv[1],sys.argv[2],stdin=asyncio.subprocess.PIPE,stdout=asyncio.subprocess.PIPE)
 lock=asyncio.Lock()
 count=0; live={}; pending={}; accepted={}
 async def rpc(obj):
  async with lock:
   proc.stdin.write((json.dumps(obj)+'\n').encode());await proc.stdin.drain()
   line=await proc.stdout.readline()
   if not line:raise RuntimeError('Worker process ended')
   result=json.loads(line)
   if 'error' in result:raise RuntimeError(result['error'])
  return result
 async def dispatch(result):
  for row in result['outputs']:
   i=row['id']; target=live.get(i)
   if target is None:pending.setdefault(i,[]).append(row);continue
   if row['op']=='send':
    # Cleartext test token may be seen by the application ONLY, not relay JSON.
    assert 'native-loopback-token' not in row['raw']
    await target.send(row['raw'])
   elif row['op']=='close':asyncio.create_task(target.close(code=row['code']))
 async def handshake(ws,req):
  nonlocal count
  count+=1;i=str(count);origin=req.headers.get('Origin','');ws.id_for_worker=i
  result=await rpc({'op':'open','id':i,'origin':origin,'url':'http://127.0.0.1'+req.path})
  print('WORKER_HTTP_STATUS',origin,result['status'],flush=True)
  if result['status']!=101:
   assert not result['outputs'];return ws.respond(result['status'],'Rejected by actual Worker origin gate')
  accepted[i]=True
  await dispatch(result)
 async def handler(ws):
  i=ws.id_for_worker;assert accepted.pop(i);live[i]=ws
  try:
   await dispatch({'outputs':pending.pop(i,[])})
   async for raw in ws:
    assert isinstance(raw,str)
    assert 'native-loopback-token' not in raw
    await dispatch(await rpc({'op':'message','id':i,'raw':raw}))
  finally:
   live.pop(i,None);result=await rpc({'op':'disconnect','id':i})
   await dispatch(result);print('WORKER_LIFETIME',json.dumps(result['stats']),flush=True)
 async with serve(handler,'127.0.0.1',int(sys.argv[4]) if len(sys.argv)>4 else 0,process_request=handshake) as server:
  pathlib.Path(sys.argv[3]).write_text(str(server.sockets[0].getsockname()[1]))
  try:await asyncio.Future()
  finally:proc.terminate();await proc.wait()
asyncio.run(run())
