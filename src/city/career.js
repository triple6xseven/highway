// Device-local totals. City wins have no bearing on the friendship rating.
// A timed Storm Run is a separate discipline, even when it started online.
const count=n=>Number.isSafeInteger(n)&&n>=0&&n<=1e9?n:0
export function cityCareer(saved){
  const c=saved.cityCareer
  const starts=count(c?.starts),street=count(c?.street)
  return {
    starts,won:Math.min(count(c?.won),starts),
    knockouts:Math.min(count(c?.knockouts),starts*9),
    street,streetWon:Math.min(count(c?.streetWon),street),
    storms:count(c?.storms)
  }
}

export function followCareer(g,saved,save){
  let round=0,credited=0,finished=false
  // Guest snapshots replace the car objects. Deduplicate by the local grid
  // entry and the increasing count of duels awarded by the room owner.
  g.arena.onProgress=(serial,driver,solo)=>{
    const start=round!==serial
    if(start){round=serial;credited=0;finished=false}
    const wins=solo?0:Math.min(9,count(driver.wins))
    if(finished||!start&&!driver.place&&wins<=credited)return
    const c=cityCareer(saved)
    if(start&&!solo)c.starts++
    c.knockouts+=Math.max(0,wins-credited)
    credited=Math.max(credited,wins)
    if(driver.place){
      finished=true
      if(driver.place===1&&!driver.out){
        if(solo)c.storms++
        else c.won++
      }
    }
    saved.cityCareer=c
    save()
  }
  g.onStreetResult=won=>{
    const c=cityCareer(saved)
    c.street++
    if(won)c.streetWon++
    saved.cityCareer=c
    save()
  }
}
