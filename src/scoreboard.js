const number=n=>n.toLocaleString('en-US')
function add(parent,tag,text,cls){
  const node=document.createElement(tag)
  if(cls)node.className=cls
  if(text!=null)node.textContent=text
  parent.append(node)
  return node
}

export function showRecords(panel,records){
  const total=records.totals()
  panel.replaceChildren()
  add(panel,'div',total.rating+' MMR   ·   '+total.wins+' W  /  '+total.losses+' L  /  '+total.draws+' D','duoTotal')
  add(panel,'p','Start at 1,000 MMR. A win earns 20, a loss costs 20. Draws, unfinished duels and Free Roam leave your rating unchanged.')
  const list=records.list()
  if(!list.length)add(panel,'p','Connect to a friend to start your shared history.')
  for(const entry of list){
    const block=add(panel,'article')
    const title=add(block,'h3')
    add(title,'b',entry.nick)
    add(title,'span',entry.rating+' MMR')
    const line=(name,left,right)=>{
      const row=add(block,'div',null,'duoLine')
      add(row,'span',name)
      add(row,'b',left)
      add(row,'b',right)
    }
    line('Head to head','You',entry.nick)
    line('Wins',entry.mine.wins,entry.other.wins)
    add(block,'p',entry.draws+' draws   ·   '+entry.rides+' Free Roam rides')
    for(const [field,label] of [['metres','Driven (m)'],['best','Best score'],['jumps','Jumps'],['hits','Hits']]){
      line(label,number(entry.mine[field]),number(entry.other[field]))
    }
  }
  add(panel,'p','Saved on both devices. Reconnect with the same browser profiles to sync. Catch up skips do not count as distance.')
}
