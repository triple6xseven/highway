// UI-only boundary. Use the same selected finish (including pair paint) as
// the showroom. Never let a missing/corrupt optional decal cancel a run.
import {garageFinish,rims} from './garage.js'
import {driverFinish} from './plate.js'
import {paintOf} from './paint.js'
import {nitroLook} from './nitro-looks.js'
import {isPrint,localPrint,readDesignRevision,prints} from './vinyl-book.js'
import {cleanGhostFinish} from './ghost-finish.js'

export function ghostFinishSource(saved){
  let cache,revision
  return variant=>{
    const selected=driverFinish(saved,variant),finish=garageFinish(variant,selected)
    const color=paintOf(finish),rim=rims[finish.rim][1],nitro=nitroLook(saved,variant)
    if(cache&&cache.variant===variant&&cache.color===color&&cache.rims===rim&&cache.stripe===finish.stripe&&
      cache.kit===finish.kit&&cache.plate===selected.plate&&revision===finish.ink&&
      cache.nitroLook?.effect===nitro?.effect&&cache.nitroLook?.color===nitro?.color)return cache
    let art=''
    if(isPrint(finish.ink))try{
      art=prints.records.get(finish.ink)??localPrint(readDesignRevision(variant,finish.ink))
    }catch{}
    revision=finish.ink
    return cache=cleanGhostFinish({v:1,variant,color,rims:rim,stripe:finish.stripe,
      kit:finish.kit,plate:selected.plate,art,nitroLook:nitro},variant)
  }
}
