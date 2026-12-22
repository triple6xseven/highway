import {bingoId} from '../collection.js'
import {profiles} from '../physics/profiles.js'

// Keep the saved model tied to the car actually driven, not the current
// Garage selection. This shares the client variant ordering with HWG1.
// Historic leaderboard rows, bridge validators and HWG1 headers match by
// model key. Never rewrite a signed/recorded result to update its nameplate.
const keyAt=variant=>variant===bingoId?'Skyfin':profiles[variant]?.name
export const recordCarTitle=key=>key==='Skyfin'?profiles[bingoId].name:key
const models=new Set(profiles.map((_,i)=>keyAt(i)))
export const validCar=name=>models.has(name)
export const carAt=variant=>Number.isInteger(variant)?keyAt(variant):undefined

export const driverName=name=>typeof name==='string'&&name.length<=32?Array.from(name.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,'').trim()).slice(0,14).join(''):''
export const identity=name=>driverName(name).normalize('NFC').toLowerCase()
