// Black Sun descends 155 m in three movements: exposed rim, a compact
// basalt dogleg, then the open floor. Long steady headings frame totality;
// two paired tightening bends do the driving work instead of a slalom.
export const blackSunDesign={
  revision:2,
  halfWidth:5.3,
  headings:[
    [0,0],[130,0],[280,-.30],[368,-.82],[454,-.82],[565,.48],
    [664,.76],[764,.76],[886,-.74],[963,-.52],[1136,-.43],
    [1248,.18],[1398,.22],[1576,.26],[1696,.26],[1800,-.53],
    [1910,-.38],[2070,.17],[2225,.18],[2360,0],[2400,0]
  ],
  vertical:{
    drop:155,
    harmonics:[[1,-4.8],[2,-1.1],[3,.75],[6,.32]],
    crests:[[389,79,.78],[919,66,1.05],[1185,87,.66],[1776,54,.68],[2224,90,.52]]
  },
  sections:[
    [0,'Totality Rim'],[280,'Cinder Turn'],[458,'Basalt Teeth'],[770,'Fault Line'],
    [976,'Umbra Throat'],[1120,'Corona Break'],[1280,'Ash Sea'],[1696,'Outer Caldera'],
    [2020,'Terminus Observatory']
  ],
  tunnels:[[976,1120]],
  bridges:[],
  lookouts:[[0,220],[1216,1696],[2016,2400]]
}

export default blackSunDesign
