// Friend secrets only travel inside a confirmed lobby. A new random challenge
// on each local connection keeps a stranger from seeing persistent player IDs.
const key='highway.afterglow.v1.friends'
const maxFriends=64
const get=id=>document.getElementById(id)
const valid=s=>typeof s==='string'&&/^[a-f0-9]{32}$/.test(s)
const hex=bytes=>Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join('')
const random=()=>hex(crypto.getRandomValues(new Uint8Array(16)))
const encoder=new TextEncoder()
async function proof(secret,challenge){
  const k=await crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign'])
  const bytes=await crypto.subtle.sign('HMAC',k,encoder.encode(challenge))
  return hex(new Uint8Array(bytes,0,16))
}

function button(label,action){
  const el=document.createElement('button')
  el.type='button'
  el.textContent=label
  el.onclick=action
  return el
}

export function installFriends(saved,{notify,create,join,storage}){
  let loaded=false,pair=null,token
  const friends=new Map(),nearby=new Map()
  function load(){
    if(loaded||!valid(saved.driverId))return
    loaded=true
    try{
      const data=JSON.parse((storage??localStorage).getItem(key))
      if(data?.id!==saved.driverId||!Array.isArray(data.list))return
      for(const row of data.list.slice(0,maxFriends)){
        if(valid(row?.id)&&valid(row.secret)&&typeof row.nick==='string'){
          friends.set(row.id,{id:row.id,nick:row.nick.slice(0,28),secret:row.secret})
        }
      }
    }catch{}
  }
  function save(){
    try{
      const list=[...friends.values()].map(({id,nick,secret})=>({id,nick,secret}))
      ;(storage??localStorage).setItem(key,JSON.stringify({id:saved.driverId,list}))
    }catch{notify('Friends are only available for this session.')}
    render()
  }
  function send(action,info={}){
    const ok=pair?.send({type:'friends',action,...info})
    if(!ok)notify('Could not send. Check the connection.')
    return ok
  }
  function add(secret){
    friends.set(pair.id,{id:pair.id,nick:pair.nick,secret})
    pair.incoming=pair.outgoing=null
    notify(pair.nick+' added to friends')
    save()
  }
  function accept(){
    if(!pair?.incoming)return
    const secret=random()
    if(send('accept',{request:pair.incoming,secret}))add(secret)
  }
  function controls(){
    const bar=get('friendBar')
    if(!bar)return
    bar.replaceChildren()
    if(!pair)return
    if(friends.has(pair.id)){
      const mark=document.createElement('b')
      mark.textContent='✓ Friends'
      bar.append(mark)
    }else if(pair.incoming){
      bar.append(button('Accept friend',accept),button('Decline',()=>{
        send('decline',{request:pair.incoming})
        pair.incoming=null
        controls()
      }))
    }else if(pair.outgoing){
      const label=document.createElement('b')
      label.textContent='Friend request sent'
      bar.append(label)
    }else if(friends.size<maxFriends){
      bar.append(button('+ Add friend',()=>{
        const request=random()
        if(send('request',{request}))pair.outgoing=request
        controls()
      }))
    }
  }
  function forget(friend){
    if(friend.confirm){
      friends.delete(friend.id)
      save()
    }else{
      friend.confirm=true
      render()
      setTimeout(()=>{friend.confirm=false;render()},4500)
    }
  }
  function render(){
    controls()
    const list=get('friendList')
    if(!list)return
    list.replaceChildren()
    if(!friends.size)return
    const title=document.createElement('small')
    title.textContent='Friends'
    list.append(title)
    const online=new Map()
    for(const state of nearby.values())if(state.id)online.set(state.id,state)
    const rows=[...friends.values()]
    const rank=f=>online.get(f.id)?.invite?2:online.has(f.id)?1:0
    for(const friend of rows.sort((a,b)=>rank(b)-rank(a))){
      const state=online.get(friend.id)
      const row=document.createElement('div')
      row.className='friend-row'+(state?' live':'')
      const name=document.createElement('strong')
      name.textContent=friend.nick
      row.append(name)
      if(state?.invite){
        row.classList.add('invited')
        const invited=state.invite
        row.append(button('Accept invite',()=>{
          state.invite=null
          render()
          join(invited)
        }),button('Decline',()=>{
          state.invite=null
          state.send({action:'decline'})
          render()
        }))
      }else{
        if(state){
          row.append(button('Invite',()=>{
            token=random()
            if(state.send({action:'invite',token}))create()
            else notify('Friend unavailable. Try again.')
          }))
        }else{
          const offline=document.createElement('span')
          offline.textContent='Offline'
          row.append(offline)
        }
        const remove=button(friend.confirm?'Remove?':'×',()=>forget(friend))
        remove.setAttribute('aria-label','Remove '+friend.nick)
        row.append(remove)
      }
      list.append(row)
    }
  }
  return {
    get token(){return token},
    pair(id,nick,transport){
      if(!valid(id)||id===saved.driverId||pair&&pair.id!==id)return
      load()
      token=null
      pair??={id,send:transport}
      pair.nick=nick
      const old=friends.get(id)
      if(old&&old.nick!==nick){old.nick=nick;save()}
      controls()
    },
    unpair(){token=pair=null;render()},
    receive(m){
      if(!pair||friends.has(pair.id)||!valid(m?.request))return
      if(m.action==='request'){
        if(friends.size>=maxFriends){send('decline',{request:m.request});return}
        if(pair.incoming)return
        pair.incoming=m.request
        // When both drivers ask at once, only one generates the new secret.
        if(pair.outgoing&&saved.driverId<pair.id)accept()
        else if(!pair.outgoing)notify(pair.nick+' sent a friend request')
      }else if(pair.outgoing===m.request){
        if(m.action==='accept'&&valid(m.secret))add(m.secret)
        else if(m.action==='decline'){pair.outgoing=null;notify('Friend request declined')}
      }
      controls()
    },
    refresh(){load();render()},
    nearby(link,local,send){
      load()
      if(!friends.size||!crypto.subtle)return
      const state={send,local,remote:link.c.peer,nonce:random()}
      nearby.set(link,state)
      send({action:'hello',nonce:state.nonce})
    },
    async message(link,msg){
      const state=nearby.get(link)
      if(!state||!msg)return
      if(msg.action==='hello'&&valid(msg.nonce)&&!state.other){
        state.other=msg.nonce
        const local=state.local+'|'+state.nonce,remote=state.remote+'|'+state.other
        const rows=[...friends.values()]
        const sign=(a,b)=>Promise.all(rows.map(row=>proof(row.secret,'highway|'+a+'|'+b)))
        state.expected=sign(remote,local).then(out=>new Map(out.map((s,i)=>[s,rows[i].id]))).catch(()=>null)
        const proofs=await sign(local,remote).catch(()=>null)
        if(proofs&&nearby.get(link)===state)state.send({action:'proof',proofs})
      }else if(msg.action==='proof'&&state.expected&&!state.id&&
        Array.isArray(msg.proofs)&&msg.proofs.length<=maxFriends){
        const expected=await state.expected
        if(!expected||nearby.get(link)!==state)return
        for(const proof of msg.proofs){
          const id=expected.get(proof)
          if(!id||!friends.has(id))continue
          state.id=id
          render()
          break
        }
      }else if(state.id&&friends.has(state.id)){
        const nick=friends.get(state.id).nick
        if(msg.action==='invite'&&valid(msg.token)&&!state.invite){
          state.invite=msg.token
          clearTimeout(state.timer)
          state.timer=setTimeout(()=>{state.invite=null;render()},60000)
          render()
          get('friendList')?.querySelector('.invited')?.scrollIntoView({block:'nearest'})
          notify(nick+' invited you · Online → Wi-Fi LAN',5500)
        }else if(msg.action==='decline'&&token)notify(nick+' declined your invite')
      }
    },
    offline(link){
      const state=nearby.get(link)
      if(!state)return
      clearTimeout(state.timer)
      nearby.delete(link)
      if(state.id)render()
    }
  }
}
