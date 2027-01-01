import asyncio, json, pathlib, sys
from websockets.asyncio.server import serve
async def run():
 async def handler(ws):
  print('REAL_UPGRADE',ws.request.path,ws.request.headers.get('Origin'),flush=True)
  await ws.send('ready')
  await ws.send('["rooms",["r0"]]')
  try:
   async for message in ws:
    print('REAL_RECEIVE',message,flush=True)
    if message=='?':await ws.send('!')
  except Exception as e: print('CLOSED',e,flush=True)
 async with serve(handler,'127.0.0.1',0) as s:
  pathlib.Path(sys.argv[1]).write_text(str(s.sockets[0].getsockname()[1]))
  await asyncio.Future()
asyncio.run(run())
