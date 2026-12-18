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
  let loaded=false,pair=null,token,onPairChange,inLobby=()=>false
  const friends=new Map(),nearby=new Map(),tickets=new Map()
  // The lookup token is public on the room card. The one-use admission
  // ticket is sent only over the authenticated friend channel.
  function prune(){
    const now=performance.now()
    for(const [key,entry] of tickets)if(entry.until<=now||!friends.has(entry.id))tickets.delete(key)
  }
  function invite(state){
    prune()
    if(!state.id||!friends.has(state.id)||![...nearby.values()].includes(state))return
    const ticket=random()
    token??=random()
    if(!state.send({action:'invite',token,ticket})){notify('Friend unavailable. Try again.');return}
    for(const [key,entry] of tickets)if(entry.id===state.id)tickets.delete(key)
    tickets.set(ticket,{id:state.id,until:performance.now()+60000})
    create()
    render()
    setTimeout(()=>{if(tickets.delete(ticket))render()},60000)
  }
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
  // A nickname or saved ID alone cannot unlock ride chat. Each new paired
  // connection must prove possession of the shared friend secret in both directions.
  function verify(){
    if(!pair||pair.nonce||!friends.has(pair.id)||!crypto.subtle)return
    pair.nonce=random()
    if(!pair.send({type:'friends',action:'verify',request:pair.nonce}))pair.nonce=null
  }
  async function checkProof(m,friend){
    const current=pair
    if(!crypto.subtle)return
    if(m.action==='verify'&&!current.answered){
      current.answered=true
      const signature=await proof(friend.secret,'ride|'+saved.driverId+'|'+current.id+'|'+m.request)
      if(current===pair&&friends.get(current.id)===friend){
        current.send({type:'friends',action:'verified',request:m.request,signature})
      }
    }else if(m.action==='verified'&&valid(m.signature)&&m.request===current.nonce&&!current.checked){
      current.checked=true
      const expected=await proof(friend.secret,'ride|'+current.id+'|'+saved.driverId+'|'+m.request)
      if(current===pair&&friends.get(current.id)===friend&&m.signature===expected){
        current.verified=true
        controls()
      }
    }
  }
  function add(secret){
    friends.set(pair.id,{id:pair.id,nick:pair.nick,secret})
    pair.incoming=pair.outgoing=null
    verify()
    notify(pair.nick+' added to friends')
    save()
  }
  function accept(){
    if(!pair?.incoming)return
    const secret=random()
    if(send('accept',{request:pair.incoming,secret}))add(secret)
  }
  function controls(){
    onPairChange?.()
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
      if(pair?.id===friend.id){
        if(pair.verified)pair.send({type:'friends',action:'unlink',request:pair.nonce})
        pair.nonce=null
        pair.verified=pair.checked=pair.answered=false
      }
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
    const pending=[...nearby.values()].filter(state=>state.invite).length
    const badge=get('driverInvites')
    if(badge){badge.hidden=!pending;badge.textContent=pending}
    prune()
    renderList(get('friendList'),false)
    renderList(get('profileFriends'),true)
  }
  function renderList(list,profile){
    if(!list)return
    list.replaceChildren()
    if(!friends.size){
      if(profile){
        const note=document.createElement('p')
        note.textContent='Send a lobby link, then use Add friend once you’re connected.'
        list.append(note)
      }
      return
    }
    const title=document.createElement('small')
    title.textContent='Friends'
    if(!profile)list.append(title)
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
      if(pair?.id===friend.id||inLobby(friend.id)){
        const note=document.createElement('span')
        note.textContent='In lobby'
        row.append(note)
        const remove=button(friend.confirm?'Remove?':'×',()=>forget(friend))
        remove.setAttribute('aria-label','Remove '+friend.nick)
        row.append(remove)
      }else if(state?.invite){
        row.classList.add('invited')
        const invited=state.invite
        row.append(button('Accept invite',()=>{
          state.invite=null
          render()
          join(invited.token,invited.ticket)
        }),button('Decline',()=>{
          state.invite=null
          state.send({action:'decline'})
          render()
        }))
      }else{
        if(state){
          const waiting=[...tickets.values()].some(t=>t.id===friend.id)
          const b=button(waiting?'Invited':'Invite',()=>invite(state))
          b.disabled=waiting
          b.dataset.invite='1'
          row.append(b)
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
    get token(){prune();return tickets.size?token:undefined},
    get size(){load();return friends.size},
    consumeInvitation(ticket){
      if(!valid(ticket))return false
      prune()
      const ok=tickets.delete(ticket)
      if(ok)render()
      return ok
    },
    get mutual(){return !!pair?.verified&&friends.has(pair.id)},
    observePair(fn){onPairChange=fn},
    roster(fn){inLobby=fn},
    pair(id,nick,transport){
      if(!valid(id)||id===saved.driverId||pair&&pair.id!==id)return
      load()
      pair??={id,send:transport}
      pair.nick=nick
      const old=friends.get(id)
      if(old&&old.nick!==nick){old.nick=nick;save()}
      verify()
      render()
    },
    unpair(){token=pair=null;tickets.clear();render()},
    receive(m){
      if(!pair||!valid(m?.request))return
      const friend=friends.get(pair.id)
      if(friend){
        if(m.action==='unlink'){pair.verified=false;controls()}
        else return checkProof(m,friend).catch(()=>{})
        return
      }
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
          state.invite={token:msg.token,ticket:valid(msg.ticket)?msg.ticket:undefined}
          clearTimeout(state.timer)
          state.timer=setTimeout(()=>{state.invite=null;render()},60000)
          render()
          get('friendList')?.querySelector('.invited')?.scrollIntoView({block:'nearest'})
          notify(nick+' invited you · Lobby → Friends',5500)
        }else if(msg.action==='decline'&&token){
          for(const [key,entry] of tickets)if(entry.id===state.id)tickets.delete(key)
          render()
          notify(nick+' declined your invite')
        }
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
