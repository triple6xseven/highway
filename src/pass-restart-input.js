// The same paused drive may reclaim a live Gas contact once, during its
// synchronous restart. The input layer checks contact lifetime separately.
export function passRestartInput(input){
  let owner=null
  return {
    pause(drive){
      const {match,openLAN,course,warps}=drive
      owner={drive,match,seat:match?.seat,matchHost:match?.host,openLAN,host:openLAN?.host,course,warps,ridge:drive.player?.ridge}
      input.pauseHeldPedals()
    },
    leave(){owner=null},
    retry(drive,restart,allow=true){
      const carry=allow&&owner?.drive===drive&&owner.match===drive.match&&owner.openLAN===drive.openLAN&&
        owner.seat===drive.match?.seat&&owner.matchHost===drive.match?.host&&owner.host===drive.openLAN?.host&&owner.course===drive.course&&owner.warps===drive.warps&&owner.ridge===drive.player?.ridge
      if(owner&&!carry)input.clear()
      owner=null
      const action=()=>restart(drive)===true
      return carry?input.withHeldPedalRestart(action):action()
    }
  }
}
