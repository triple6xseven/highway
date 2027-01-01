"""Instrument a real local WebSocket server at TCP, HTTP and WS boundaries."""
import asyncio,json,pathlib,sys
from websockets.asyncio.server import serve,ServerConnection
port_file,phase_file=map(pathlib.Path,sys.argv[1:])
count=0
phases={'control-before','native-exact','native-diagnostic','control-after'}
def emit(event,**fields):
 print('PROBE_EVENT '+json.dumps({'event':event,**fields},sort_keys=True,separators=(',',':')),flush=True)
class Connection(ServerConnection):
 def connection_made(self,transport):
  global count
  count+=1;self.probe_id=count;self.probe_phase=phase_file.read_text().strip()
  assert self.probe_phase in phases
  peer=transport.get_extra_info('peername')
  assert peer and peer[0]=='127.0.0.1'
  emit('tcpAccept',id=self.probe_id,phase=self.probe_phase,loopback=True)
  super().connection_made(transport)
 def connection_lost(self,exc):
  emit('tcpClose',id=self.probe_id,phase=self.probe_phase,exceptionType=type(exc).__name__ if exc else None)
  super().connection_lost(exc)
def row(ws):return {'id':ws.probe_id,'phase':ws.probe_phase}
async def request(ws,req):
 emit('httpRequest',**row(ws),path=req.path,origin=req.headers.get_all('Origin'),connection=req.headers.get_all('Connection'),upgrade=req.headers.get_all('Upgrade'))
async def response(ws,req,res):
 emit('httpResponse',**row(ws),status=res.status_code)
async def handler(ws):
 emit('wsOpen',**row(ws))
 await ws.send('ready')
 await ws.send('["rooms",["r0"]]')
 emit('wsDirectorySent',**row(ws),rooms=1)
 try:
  async for raw in ws:
   emit('wsMessage',**row(ws),heartbeat=raw=='?')
   if raw=='?':await ws.send('!');emit('wsHeartbeatSent',**row(ws))
   else:await ws.close(code=1002)
 finally:emit('wsClose',**row(ws))
async def run():
 async with serve(handler,'127.0.0.1',0,create_connection=Connection,process_request=request,process_response=response,open_timeout=3) as s:
  address=s.sockets[0].getsockname();assert address[0]=='127.0.0.1'
  emit('listener',address=address[0],port=address[1],websockVersion=__import__('websockets').__version__)
  port_file.write_text(str(address[1]))
  await asyncio.Future()
asyncio.run(run())
