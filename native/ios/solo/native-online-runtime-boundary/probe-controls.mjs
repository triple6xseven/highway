import assert from 'node:assert/strict'
const [port,phase]=process.argv.slice(2)
assert(/^[0-9]+$/.test(port)&&['control-before','control-after'].includes(phase))
const scope='0'.repeat(32),endpoint=phase==='control-before'?'gcontrolbefore':'gcontrolafter'
await new Promise((ok,no)=>{
 const socket=new WebSocket('ws://127.0.0.1:'+port+'/v1/'+scope+'/'+endpoint,{headers:{Origin:'https://triple6xseven.github.io'}})
 let ready=0,rooms=0,heart=0,opened=0,closed=0
 const timeout=setTimeout(()=>{socket.close();no(Error('real server positive control timed out'))},4000)
 socket.onopen=()=>opened++
 socket.onmessage=({data})=>{
  if(data==='ready')ready++
  else if(data==='["rooms",["r0"]]'){rooms++;socket.send('?')}
  else if(data==='!'){heart++;socket.close()}
  else no(Error('unexpected probe frame'))
 }
 socket.onerror=()=>{clearTimeout(timeout);no(Error('real positive control failed'))}
 socket.onclose=()=>{
  clearTimeout(timeout);closed++
  try{
   assert.deepEqual([opened,ready,rooms,heart,closed],[1,1,1,1,1])
   console.log('REAL_PROBE_CONTROL_PASS '+JSON.stringify({phase,opened,ready,rooms,heart,closed}))
   ok()
  }catch(e){no(e)}
 }
})
