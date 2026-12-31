// An original district composed for driving choices, not a tracing of the web map.
enum HATidalSwitchyard {
    static func district() -> HAWorldDistrict {
        typealias P = HAPlanPoint
        func node(_ id: String, _ x: Double, _ z: Double) -> HAPlanNode {
            .init(id:id,point:P(x,z))
        }
        func road(_ id: String,_ start: String,_ end: String,_ c1: P,_ c2: P,
                  _ width: Double,_ kind: HAStreetKind,_ oneWay: Bool=false) -> HAPlanRoad {
            .init(id:id,from:start,to:end,c1:c1,c2:c2,width:width,kind:kind,oneWay:oneWay)
        }
        func front(_ id: String,_ road: String,_ landmark: String,_ station: Double,
                   _ side: Int,_ setback: Double,_ length: Double,_ depth: Double) -> HAStreetFrontage {
            .init(id:id,road:road,landmark:landmark,station:station,side:side,
                  setback:setback,length:length,depth:depth)
        }
        return HAWorldDistrict(id:"tidal-switchyard",nodes:[
            node("signal",-220,0), node("drydock",-110,-90), node("foundry",70,-85),
            node("east-gate",210,5), node("glasshouse",95,120), node("terraces",-110,110),
            node("spindle",5,15)
        ],roads:[
            road("sluice-approach","signal","drydock",P(-172,-12),P(-162,-82),12,.boulevard),
            road("tidal-quay","drydock","foundry",P(-63,-100),P(13,-104),14,.boulevard),
            road("kiln-bank","foundry","east-gate",P(130,-81),P(189,-35),12,.boulevard),
            road("switchback-rise","signal","terraces",P(-233,82),P(-120,41),7,.climb),
            road("glasshouse-crest","terraces","glasshouse",P(-87,172),P(45,150),7,.climb),
            road("orchard-cut","glasshouse","east-gate",P(133,157),P(216,73),8,.climb),
            road("traders-row","drydock","spindle",P(-100,-45),P(-48,-24),7,.marketLane),
            road("lantern-run","spindle","glasshouse",P(45,74),P(50,103),8,.promenade),
            road("freight-chute","foundry","spindle",P(67,-48),P(42,-3),6,.marketLane,true),
            road("wheelwalk","spindle","terraces",P(-46,49),P(-48,88),7,.promenade)
        ],frontages:[
            front("quay-steps","tidal-quay","tide-clock",0.48,-1,4,34,11),
            front("market-arcade","traders-row","freight-weighhouse",0.53,1,6,21,10),
            front("kiln-yard","kiln-bank","brick-kiln",0.54,1,6,25,12),
            front("orchard-terrace","orchard-cut","glass-palmhouse",0.42,1,6,27,13),
            front("signal-garden","switchback-rise","signal-cabin",0.40,1,6,15,8)
        ])
    }
}
