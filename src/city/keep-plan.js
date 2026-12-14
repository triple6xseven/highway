// The gate, galleries and crossing share a single footprint with the collision
// grid. The southern and northern processional ways meet in an open rotunda.
export const bells=[848,795,731,640,551,489,424]
export const keep=[]
export const statues=[]
for(const side of [-1,1]){
  for(const z of [880,816,715,569,403]){
    statues.push({x:640+side*(z===715?20:17),z,side})
  }
}
const side=[-1,1]
const add=(model,x,z,scale,turn=0,rise=0)=>keep.push({model,x:640+x,z,scale,turn,rise})
for(const s of side){
  const pair=(type,x,z,k,r=0,a=0)=>add(type,x*s,z,k,-s*a,r)
  pair('tower',19,796,1.58,0,.24)
  pair('nave',37,784,1.62,0,.13)
  pair('tower',57,778,2.4,1)
  pair('nave',77,768,1.45,.84,.28)
  pair('tower',99,758,2.91,1,.46)
  pair('nave',139,742,2.24,1,.4)
  pair('tower',17,850,.89)
  pair('nave',32,727,1.53,.1,1.26)
  pair('tower',60,713,1.82,.83)
  pair('tower',120,688,2.34,1)
  pair('nave',91,583,1.94,.76,.92)
  pair('tower',63,560,2.44,1,.21)
  pair('tower',20,552,2.04)
  pair('nave',41,546,1.76,0,.07)
  pair('nave',69,506,2.49,.94,1.2)
  pair('tower',20,424,1.57)
  pair('nave',43,429,1.82,.8,.55)
  pair('tower',54,386,2.62,1,.14)
  pair('tower',129,479,2.38,1)
  for(const z of [448,480,512])pair('tower',29,z,1.3+.38*Math.cos(z),.34)
  for(let n=0;n<6;n++)pair('spire',154+18*Math.sin(n*33),400+95*n,1.6+.7*Math.sin(n*3.4),1,.23*n)
  // High, inverted chapels are suspended above the approach.
  for(const z of [425,603,795])pair('inverted',85+29*Math.cos(z),z,1.72,.87,.7)
}
add('gate',0,795,1)
add('gate',0,552,1.07)
add('gate',0,424,1,Math.PI)
for(const z of [848,759,731])add('arch',0,z,.97)
for(let i=0;i<8;i++)add('vault',0,432+i*16,1)
for(const s of side)add('arch',s*111,640,1.24,Math.PI*s*.5)

export function sanctumWalls(put){
  function wall(x,z,w,d,h,y=0){put({kind:'keep',x,z,w,d,h,y})}
  for(const {x,z} of statues)wall(x,z,3.8,3.8,8.5)
  for(const {model,x,z,scale,turn} of keep){
    if(model==='inverted')continue
    if(model==='arch'||model==='gate'||model==='vault'){
      const step=model==='vault'?13.6:13
      const dx=Math.cos(turn)*step*scale,dz=Math.sin(turn)*step*scale
      for(const s of side)wall(x+dx*s,z+dz*s,2.9*scale,model==='vault'?16:3*scale,14*scale)
      if(model==='gate'||model==='vault')wall(x,z,24*scale,model==='gate'?7:16,9,model==='gate'?20*scale:18)
    }else{
      const k=model==='nave'?12.5:5.7
      wall(x,z,k*scale,k*scale,(model==='nave'?16:20)*scale)
    }
  }
}
