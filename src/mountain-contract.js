// Stable mountain wire/save identities. No imports: the server only needs
// the contract, never the City terrain, browser, or a selected route.
export const tougeVersion=4
export const tougeLength=2400
export const sharedPassCount=8
// Native City scenery activates after the short portal/streaming apron.
export const cityMountainThreshold=58

// Index is used by scores, packs, standalone rooms and diagnostics. City ID
// is used by discoveries/checkpoints and City action links; pose is the City
// wire marker (0 means street). Replay's 4-bit slot already used 9–11 for
// hangar rides before poses 9–11 used slots 12–14. Later roads use the signed
// extension in the replay tape, without changing old samples.
export const mountainRoutes=Object.freeze([
  [0,'canyon','Midnight Touge',1,1],
  [1,'ridge1','Saffron Ridge',2,2],
  [2,'ridge2','Foxfire Steps',3,3],
  [3,'ridge3','Pearl Viaduct',4,4],
  [4,'ridge4','Violet Fang',5,5],
  [5,'ridge5','Cloud Orchard',6,6],
  [6,'ridge6','Ember Circuit',7,7],
  [7,'ridge7','Last Aurora',8,8],
  [8,'ridge8','Saltglass Causeway',9,12,2,1],
  [9,'ridge9','Kestrel Shelf',10,13,2,1],
  [10,'ridge10','Vesper Relay',11,14,2,1],
  // Keep old standalone indices/boards; new City/replay slots are append-only.
  [11,'ridge11','Sunline FM',12,15,2],
  [12,'ridge12','Lantern Rest',13,16,2],
  [13,'ridge13','Black Sun',14,17,2],
  // Pose 15 / film 18 are reserved for the preceding Bassline integration.
  [14,'ridge14','Orbital Descent',16,19,2,1],
  [15,'ridge15','Eclipse Cathedral',17,20,3,2],
  [16,'ridge16','Bassline Highway',15,18,2]
].map(([index,id,name,pose,replay,layout=1,previousLayout=null])=>Object.freeze({
  index,id,name,pose,replay,layout,previousLayout,number:String(index+1).padStart(2,'0'),shared:index<sharedPassCount
})))
// City arrays (obstacle serials, activity and short-film stop slots) are
// append-only in their published order, not reordered by standalone index.
const cityOrder=[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,16,15]
export const cityMountainRoutes=Object.freeze(cityOrder.map(index=>mountainRoutes[index]))
export const hasPreviousPassLayout=index=>{
  const route=mountainRoute(index)
  return Number.isInteger(route?.previousLayout)&&route.previousLayout>=1&&route.previousLayout<route.layout
}
const byIndex=[],byPose=[],byReplay=[]
for(const route of mountainRoutes){
  byIndex[route.index]=route
  if(route.pose!==null){
    byPose[route.pose]=route
    byReplay[route.replay]=route
  }
}

export const mountainRoute=index=>Number.isInteger(index)?byIndex[index]:undefined
export const routeFromPose=pose=>Number.isInteger(pose)?byPose[pose]:undefined
export const passIndexFromPose=pose=>routeFromPose(pose)?.index??-1
export const isSharedPass=index=>mountainRoute(index)?.shared===true
export const isLocalPass=index=>mountainRoute(index)?.shared===false

// Global ranking eligibility is independent of real-time room support.
// A fresh layout gets its own URL and Durable Object, never an old score.
export function passCourseLayout(kind,index){
  const route=mountainRoute(index)
  if(!route)return
  if(kind==='descent2'||kind==='ascent2'||(kind==='ridgeDown2'||kind==='ridgeUp2')&&route.pose!==null)return route.layout
}
export function globalPassSuffix(kind,index){
  const layout=passCourseLayout(kind,index)
  if(!layout)return (kind==='descent1'||kind==='ascent1')&&isSharedPass(index)?String(index):null
  return isSharedPass(index)?String(index):index+'/layout'+layout
}

const hangarToReplay=[0,9,10,11]
const replayToHangar=[0,0,0,0,0,0,0,0,0,1,2,3]
export const replayRouteCode=(pose,prototype)=>routeFromPose(pose)?.replay??hangarToReplay[prototype]??0
export const poseFromReplay=code=>byReplay[code]?.pose??0
export const prototypeFromReplay=code=>replayToHangar[code]??0


// Old City positions on a rebuilt road must not be interpreted on new geometry.
// Keep the discovered gate/entrance and all other player preferences.
export function cityParkMatchesLayout(park){
  if(!park?.ridge)return true
  const route=routeFromPose(park.ridge)
  return !!route&&(park.layout??1)===route.layout
}

// New and rebuilt physical routes use an explicit local PB namespace. Original
// keys remain available as a separate, read-only previous-layout board.
export function passStorageKey(table,weather,division,index,previous=false){
  const route=mountainRoute(index)
  const layout=(previous?route?.previousLayout:route?.layout)??1
  const prefix=layout>1?table+'.layout'+layout:table
  return 'highway.'+[prefix,weather,division,index].join('/')
}
