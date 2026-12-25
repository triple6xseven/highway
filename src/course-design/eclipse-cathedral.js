import {eclipseHalfWidth} from './eclipse-cathedral-contract.js'
export * from './eclipse-cathedral-contract.js'

// Three distinct 19m-clear roads through the Gothic ravine, neon uplands and
// astral escarpments. Each opens into the common plazas twice. The layout
// is an ordinary continuous descent, not adjacent themed lanes or triggers.
export default {
  revision:3,
  halfWidth:eclipseHalfWidth,
  // Mirrored heading changes on the two fan transitions balance the
  // integrated length of the physical outside roads. Wide offsets stay
  // comfortably inside the local radius; the branches never self-fold.
  headings:[
    [0,0],[80,0],[200,.10],[460,.35],[610,.50],[760,.35],[1020,.10],
    [1120,.10],[1220,.10],[1360,.10],[1620,-.22],[1760,-.38],[1900,-.22],
    [2160,.10],[2280,.10],[2400,0]
  ],
  vertical:{
    drop:152,
    harmonics:[[1,-6.7],[2,2.4],[3,.8],[5,.32]],
    crests:[[205,86,.52],[650,100,.8],[1020,102,.6],[1580,95,.9],[1880,110,.75],[2260,80,.48]]
  },
  sections:[
    [0,'Prelude of Glass'],[80,'First Commonwealth Plaza'],[200,'Threefold Gate'],
    [460,'The Divided Nave'],[760,'First Confluence'],[1020,'Crossroads'],
    [1220,'Second Commonwealth Plaza'],[1360,'Crown Junction'],
    [1620,'Eclipse Choir'],[1900,'Last Confluence'],[2160,'The Last Vault']
  ],
  tunnels:[],bridges:[],lookouts:[[0,80],[460,760],[1020,1360],[1620,1900],[2160,2400]]
}
