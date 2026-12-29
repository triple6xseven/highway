// Generated from src/vinyl.js with generate-catalog.mjs. Stable integer IDs, original ordering.
struct VinylLook { let name:String, colors:[Int], layers:[VinylLayer] }
enum VinylCatalog {
    static let motifs = ["Horizon","Flash","Raptor","Blossom","Race flag","Comet","Flames","Monogram","Shooting star","Vector","Ring","Stripes","Peak","Number disc","Diamond","Band","Type","Breaker","Palm","Crescent","Moth","Circuit","Skyline","Nova","Koi","Flight","Crown","СЕЛА ДАЛА"]
    static let faces = ["Both","Left","Right","Top","Nose","Tail"]
    static let inkColors = [16643822,1380390,16005744,16746564,16765515,2162649,4691199,10646527]
    static let collections = ["Sunset","Grid","Midnight","Arcade"]
    static let rows:[VinylLook] = [
        .init(name:"Palm Drive",colors:[16725373,16751176],layers:[
            try! VinylLayer(2,0,529,708,83,2,1511979),
            try! VinylLayer(2,0,528,695,78,2,16725373),
            try! VinylLayer(11,0,515,780,79,0,2686955),
            try! VinylLayer(0,0,500,594,16,0,16759891),
            try! VinylLayer(16,0,640,550,16,-7,16775402,"AFTERGLOW"),
            try! VinylLayer(0,3,155,500,18,90,16725373),
            try! VinylLayer(11,3,598,265,90,0,2686955),
            try! VinylLayer(11,3,598,736,90,0,2686955),
            try! VinylLayer(16,3,137,503,15,90,16775402,"HIGHWAY"),
            try! VinylLayer(11,5,490,819,78,0,2686955)
        ]),
        .init(name:"Night Rally",colors:[4653027,5210367],layers:[
            try! VinylLayer(9,0,515,620,92,-4,1511979),
            try! VinylLayer(9,0,529,672,91,-4,2686955),
            try! VinylLayer(4,0,677,667,30,0,16775402),
            try! VinylLayer(13,0,452,622,13,0,16775402),
            try! VinylLayer(16,0,454,622,9,0,1511979,"77"),
            try! VinylLayer(16,0,451,342,14,0,16775402,"R A L L Y"),
            try! VinylLayer(11,3,500,360,109,0,1511979),
            try! VinylLayer(15,3,500,485,108,0,2686955),
            try! VinylLayer(16,3,161,500,16,90,16775402,"77"),
            try! VinylLayer(4,5,285,487,28,0,16775402)
        ]),
        .init(name:"Bloom",colors:[16751579,14125823],layers:[
            try! VinylLayer(5,0,501,582,80,-6,1511979),
            try! VinylLayer(5,0,511,601,78,-6,16140438),
            try! VinylLayer(3,0,606,535,17,17,16775402),
            try! VinylLayer(3,0,455,648,11,-21,16759772),
            try! VinylLayer(3,0,390,525,6,9,16760541),
            try! VinylLayer(3,0,694,697,7,5,16753867),
            try! VinylLayer(3,3,139,371,18,14,16741291),
            try! VinylLayer(3,3,189,633,10,34,16775402),
            try! VinylLayer(3,5,784,714,12,17,16760541)
        ]),
        .init(name:"Backfire",colors:[16761660,16732706],layers:[
            try! VinylLayer(6,0,320,568,60,0,1511979),
            try! VinylLayer(6,0,306,568,59,0,16730145),
            try! VinylLayer(6,0,242,605,45,0,16765736),
            try! VinylLayer(8,0,602,548,19,-12,16775402),
            try! VinylLayer(16,0,602,655,13,-9,1511979,"TURBO"),
            try! VinylLayer(6,3,158,500,34,0,1511979),
            try! VinylLayer(6,3,124,500,29,0,16748325),
            try! VinylLayer(7,5,713,757,13,0,16775402)
        ]),
        .init(name:"Tidal Echo",colors:[2686955,2319086],layers:[
            try! VinylLayer(5,0,500,700,105,-2,1384799),
            try! VinylLayer(17,0,525,552,22,0,1384799),
            try! VinylLayer(17,0,510,542,19,3,4824831),
            try! VinylLayer(17,0,390,684,12,-10,2686955),
            try! VinylLayer(17,0,618,642,10,-10,16775402),
            try! VinylLayer(5,0,465,817,90,-4,16775402),
            try! VinylLayer(17,3,172,510,21,90,1384799),
            try! VinylLayer(17,3,170,510,17,90,2686955),
            try! VinylLayer(11,5,500,790,81,0,16775402)
        ]),
        .init(name:"Late Checkout",colors:[16750151,16725373],layers:[
            try! VinylLayer(0,0,521,498,20,0,16762442),
            try! VinylLayer(0,0,520,590,17,0,16725373),
            try! VinylLayer(22,0,480,692,43,0,1511979),
            try! VinylLayer(18,0,604,471,21,0,1511979),
            try! VinylLayer(18,0,395,589,14,-20,1511979),
            try! VinylLayer(11,0,504,871,81,0,2686955),
            try! VinylLayer(0,3,160,526,21,90,16725373),
            try! VinylLayer(18,3,176,565,18,80,1511979),
            try! VinylLayer(16,5,501,700,29,0,16762442,"SUNDOWN")
        ]),
        .init(name:"Club 62",colors:[16762442,1511979],layers:[
            try! VinylLayer(15,0,518,603,113,0,1511979),
            try! VinylLayer(11,0,500,376,110,0,16762442),
            try! VinylLayer(11,0,500,835,110,0,16762442),
            try! VinylLayer(13,0,468,594,16,0,16775402),
            try! VinylLayer(16,0,465,598,11,0,1511979,"62"),
            try! VinylLayer(16,0,635,615,14,0,16762442,"CLUB"),
            try! VinylLayer(15,3,500,320,109,0,1511979),
            try! VinylLayer(11,3,500,510,109,0,16762442),
            try! VinylLayer(13,3,158,500,17,0,16775402),
            try! VinylLayer(16,3,160,500,12,90,1511979,"62")
        ]),
        .init(name:"Pit Viper",colors:[13303620,1384799],layers:[
            try! VinylLayer(9,0,565,525,107,-5,1511979),
            try! VinylLayer(1,0,581,545,33,16,13303620),
            try! VinylLayer(1,0,504,601,30,15,1511979),
            try! VinylLayer(2,0,453,736,94,-3,13303620),
            try! VinylLayer(16,0,391,592,14,-8,16775402,"VPR"),
            try! VinylLayer(1,3,282,484,49,61,13303620),
            try! VinylLayer(1,3,256,532,46,61,1511979),
            try! VinylLayer(1,5,495,540,24,0,13303620)
        ]),
        .init(name:"Ice Section",colors:[4824831,16775402],layers:[
            try! VinylLayer(12,0,621,563,36,0,1384799),
            try! VinylLayer(12,0,420,651,26,0,16775402),
            try! VinylLayer(12,0,509,715,21,0,4824831),
            try! VinylLayer(11,0,530,849,94,0,1384799),
            try! VinylLayer(16,0,653,698,13,0,16775402,"ALPINE"),
            try! VinylLayer(12,3,140,498,23,90,16775402),
            try! VinylLayer(15,3,514,205,107,0,4824831),
            try! VinylLayer(11,3,494,802,103,0,4824831),
            try! VinylLayer(12,5,720,600,18,0,16775402)
        ]),
        .init(name:"Slipstream",colors:[16732705,16775402],layers:[
            try! VinylLayer(25,0,553,565,88,-3,1511979),
            try! VinylLayer(25,0,547,569,80,-3,16732705),
            try! VinylLayer(25,0,536,535,64,-3,16775402),
            try! VinylLayer(7,0,411,610,13,-5,1511979),
            try! VinylLayer(16,0,534,821,22,-4,16775402,"REFLEXCORE"),
            try! VinylLayer(25,3,226,237,42,0,16732705),
            try! VinylLayer(25,3,246,714,42,0,1511979),
            try! VinylLayer(7,3,152,496,14,90,16775402),
            try! VinylLayer(25,5,510,690,43,0,16775402)
        ]),
        .init(name:"Pole Position",colors:[16725373,1511979],layers:[
            try! VinylLayer(4,0,495,660,67,-9,1511979),
            try! VinylLayer(4,0,515,690,57,-9,16775402),
            try! VinylLayer(15,0,461,657,36,-9,16725373),
            try! VinylLayer(16,0,466,652,16,-9,16775402,"01"),
            try! VinylLayer(11,0,500,356,83,-9,16725373),
            try! VinylLayer(4,3,434,443,86,0,1511979),
            try! VinylLayer(11,3,496,746,115,0,16725373),
            try! VinylLayer(16,3,153,494,19,90,16775402,"01"),
            try! VinylLayer(4,5,511,789,59,0,16725373)
        ]),
        .init(name:"Long Division",colors:[16765777,4824831],layers:[
            try! VinylLayer(15,0,423,821,96,0,1384799),
            try! VinylLayer(15,0,473,694,56,-23,1384799),
            try! VinylLayer(15,0,554,647,56,-23,16762442),
            try! VinylLayer(15,0,621,666,46,-23,4824831),
            try! VinylLayer(16,0,385,547,18,0,16775402,"DIV / 03"),
            try! VinylLayer(15,3,475,278,98,0,1384799),
            try! VinylLayer(15,3,475,533,98,0,16762442),
            try! VinylLayer(11,3,475,759,99,0,4824831),
            try! VinylLayer(16,5,510,429,22,0,4824831,"03")
        ]),
        .init(name:"Moonwater",colors:[11832575,2686955],layers:[
            try! VinylLayer(19,0,515,509,18,-16,11832575),
            try! VinylLayer(17,0,472,702,15,0,16775402),
            try! VinylLayer(5,0,532,762,83,0,2686955),
            try! VinylLayer(23,0,610,370,6,0,16775402),
            try! VinylLayer(23,0,383,459,5,0,4824831),
            try! VinylLayer(19,3,155,542,19,90,16775402),
            try! VinylLayer(17,3,190,418,14,90,4824831),
            try! VinylLayer(11,5,498,762,66,0,11832575)
        ]),
        .init(name:"Silk Night",colors:[16755656,11832575],layers:[
            try! VinylLayer(20,0,504,547,23,0,1511979),
            try! VinylLayer(20,0,506,552,20,0,16755656),
            try! VinylLayer(20,0,380,420,9,-25,11832575),
            try! VinylLayer(20,0,655,690,11,26,11832575),
            try! VinylLayer(23,0,595,355,5,9,16775402),
            try! VinylLayer(23,0,366,694,4,0,16775402),
            try! VinylLayer(20,3,142,500,24,90,1511979),
            try! VinylLayer(20,3,142,500,21,90,11832575),
            try! VinylLayer(20,5,320,709,12,10,16775402)
        ]),
        .init(name:"Night Market",colors:[16725373,16762442],layers:[
            try! VinylLayer(13,0,560,486,17,0,16725373),
            try! VinylLayer(22,0,517,631,66,0,1511979),
            try! VinylLayer(22,0,475,711,49,0,7422141),
            try! VinylLayer(16,0,475,730,24,0,16775402,"NIGHT MARKET"),
            try! VinylLayer(11,0,500,877,83,0,16762442),
            try! VinylLayer(0,3,144,514,20,90,16725373),
            try! VinylLayer(22,3,146,534,35,90,1511979),
            try! VinylLayer(16,5,476,654,38,0,16775402,"OPEN 24H")
        ]),
        .init(name:"Koi Garden",colors:[15944224,16775402],layers:[
            try! VinylLayer(10,0,522,553,21,0,16762442),
            try! VinylLayer(24,0,500,563,18,21,1511979),
            try! VinylLayer(24,0,505,554,16,21,16730657),
            try! VinylLayer(24,0,571,578,10,-143,16775402),
            try! VinylLayer(3,0,389,649,8,7,16762442),
            try! VinylLayer(3,0,676,483,7,-21,16762442),
            try! VinylLayer(24,3,151,459,22,82,16730657),
            try! VinylLayer(24,3,212,607,16,-87,16775402),
            try! VinylLayer(3,5,718,636,16,0,16762442)
        ]),
        .init(name:"Black Crown",colors:[14522691,1511979],layers:[
            try! VinylLayer(25,0,560,580,80,0,1511979),
            try! VinylLayer(25,0,553,563,66,0,16762442),
            try! VinylLayer(13,0,442,558,19,0,1511979),
            try! VinylLayer(10,0,442,558,16,0,16762442),
            try! VinylLayer(26,0,440,555,12,0,16762442),
            try! VinylLayer(16,0,581,507,14,0,1511979,"REGENT"),
            try! VinylLayer(15,3,510,500,107,0,1511979),
            try! VinylLayer(26,3,148,496,18,90,16762442),
            try! VinylLayer(26,5,500,518,19,0,16762442)
        ]),
        .init(name:"Vespers",colors:[15669069,13289198],layers:[
            try! VinylLayer(2,0,476,642,91,-4,15669069),
            try! VinylLayer(14,0,510,557,23,0,1511979),
            try! VinylLayer(14,0,510,556,17,0,15669069),
            try! VinylLayer(14,0,425,617,12,0,15669069),
            try! VinylLayer(14,0,598,502,12,0,15669069),
            try! VinylLayer(23,0,510,553,8,0,16775402),
            try! VinylLayer(14,3,141,490,24,90,1511979),
            try! VinylLayer(14,3,147,490,17,90,15669069),
            try! VinylLayer(14,5,704,450,16,0,15669069)
        ]),
        .init(name:"Bit Crush",colors:[13303620,2686955],layers:[
            try! VinylLayer(21,0,532,562,81,-2,1511979),
            try! VinylLayer(21,0,516,527,79,-2,13303620),
            try! VinylLayer(21,0,480,630,65,-2,2686955),
            try! VinylLayer(13,0,497,608,13,0,1511979),
            try! VinylLayer(16,0,496,608,8,0,13303620,"1UP"),
            try! VinylLayer(21,3,400,381,74,0,1511979),
            try! VinylLayer(21,3,480,507,99,0,13303620),
            try! VinylLayer(21,5,496,542,82,0,2686955)
        ]),
        .init(name:"Supernova",colors:[11832575,16762442],layers:[
            try! VinylLayer(5,0,455,631,88,-2,1511979),
            try! VinylLayer(8,0,470,565,24,0,11832575),
            try! VinylLayer(23,0,546,556,23,7,1511979),
            try! VinylLayer(23,0,547,545,18,7,16762442),
            try! VinylLayer(23,0,412,349,7,0,16775402),
            try! VinylLayer(23,0,650,702,8,12,11832575),
            try! VinylLayer(8,3,155,489,24,100,11832575),
            try! VinylLayer(23,3,152,533,21,100,16762442),
            try! VinylLayer(23,5,522,612,14,0,16775402)
        ]),
        .init(name:"After Hours",colors:[6765293,16725373],layers:[
            try! VinylLayer(15,0,526,626,98,-2,1511979),
            try! VinylLayer(21,0,455,652,66,-2,7420415),
            try! VinylLayer(16,0,477,598,28,-2,2686955,"AFTER HOURS"),
            try! VinylLayer(0,0,665,509,13,0,16725373),
            try! VinylLayer(11,0,472,846,98,-2,16725373),
            try! VinylLayer(16,3,156,508,22,90,2686955,"02:00"),
            try! VinylLayer(11,3,510,290,98,0,16725373),
            try! VinylLayer(11,3,510,720,98,0,11832575),
            try! VinylLayer(0,5,300,634,16,0,16725373)
        ]),
        .init(name:"Gold Rush",colors:[16762442,15153449],layers:[
            try! VinylLayer(6,0,615,583,68,180,14037281),
            try! VinylLayer(6,0,715,536,58,180,16762442),
            try! VinylLayer(26,0,444,507,16,-9,1511979),
            try! VinylLayer(26,0,447,483,13,-9,16775402),
            try! VinylLayer(16,0,442,693,22,-9,16762442,"GOLD RUSH"),
            try! VinylLayer(6,3,301,344,52,180,16762442),
            try! VinylLayer(6,3,289,646,49,180,14037281),
            try! VinylLayer(26,5,490,577,17,0,16775402)
        ]),
        .init(name:"Air Mail",colors:[4824831,16725373],layers:[
            try! VinylLayer(25,0,584,575,61,1,4824831),
            try! VinylLayer(25,0,572,630,58,1,16725373),
            try! VinylLayer(25,0,566,689,53,1,16775402),
            try! VinylLayer(13,0,446,570,19,0,1384799),
            try! VinylLayer(8,0,439,535,16,4,16775402),
            try! VinylLayer(16,0,440,733,14,0,16775402,"AIR MAIL"),
            try! VinylLayer(8,3,157,493,23,90,16775402),
            try! VinylLayer(11,3,490,267,101,0,4824831),
            try! VinylLayer(11,3,490,735,101,0,16725373),
            try! VinylLayer(8,5,482,449,17,0,16775402)
        ]),
        .init(name:"Coin Op",colors:[16756480,2686955],layers:[
            try! VinylLayer(13,0,480,580,21,0,1511979),
            try! VinylLayer(10,0,481,580,18,0,16762442),
            try! VinylLayer(23,0,481,580,13,0,16762442),
            try! VinylLayer(13,0,616,502,12,0,1511979),
            try! VinylLayer(10,0,616,502,10,0,2686955),
            try! VinylLayer(23,0,616,502,7,0,2686955),
            try! VinylLayer(16,0,344,620,12,0,16762442,"x 99"),
            try! VinylLayer(10,3,158,536,23,90,16762442),
            try! VinylLayer(23,3,158,536,18,90,16762442),
            try! VinylLayer(16,5,499,734,32,0,16775402,"PLAY AGAIN")
        ])
    ]
}
