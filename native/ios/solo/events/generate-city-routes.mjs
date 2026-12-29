import {dailyRide} from '../../../../src/city/daily.js'
import {eventById} from '../../../../src/city/atlas.js'
import {timedStreetLimits} from '../../../../src/city/challenge-entry.js'
import {scoreLimits} from '../../../../src/city/record-format.js'
import {readFileSync,writeFileSync} from 'node:fs'
const f=new URL('CityEventRoutes.generated.swift',import.meta.url)
const gate=g=>'.init(x:'+g.x+',z:'+g.z+',width:'+g.width+',order:'+g.order+',index:'+g.index+')'
const text='// Generated from original dailyRide, eventById, record-format.\nimport Foundation\nextension SoloRouteCatalog {\n    static let weekdays:[DailyRouteDefinition]=[\n'+Array.from({length:7},(_,i)=>dailyRide(i*86400000)).map(r=>'        .init(spot:"'+r.spot+'",title:"'+r.title+'",gates:['+r.gates.map(gate).join(',')+'])').join(',\n')+'\n    ]\n    static let streets:[CityTimedKind:CityStreetDefinition]=[\n'+['pulse','slalom'].map(id=>'        .'+id+':.init(title:'+JSON.stringify(eventById[id].title)+',limit:'+timedStreetLimits[id]+',minimumScore:'+scoreLimits[id][0]+',maximumScore:'+scoreLimits[id][1]+',gates:['+eventById[id].gates.map(gate).join(',')+'])').join(',\n')+'\n    ]\n}\n'
if(process.argv.includes('--check')){if(readFileSync(f,'utf8')!==text)throw Error('city source route drift')}else writeFileSync(f,text)
console.log('SOLO_CITY_ROUTES_SOURCE_PASS weekdays=7 timed=2')
