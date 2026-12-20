import {readFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'

export function storage(){
  const raw=new DatabaseSync(':memory:')
  raw.exec(readFileSync(new URL('../diagnostics/schema.sql',import.meta.url),'utf8'))
  return {
    prepare(sql){return {bind:(...args)=>({sql,args}),sql}},
    batch(queries){
      raw.exec('BEGIN')
      try{
        const result=queries.map(({sql,args=[]})=>({results:raw.prepare(sql).all(...args)}))
        raw.exec('COMMIT')
        return result
      }catch(e){raw.exec('ROLLBACK');throw e}
    },
    keys:()=>raw.prepare('SELECT receipt FROM rides ORDER BY seq').all().map(row=>parseInt(row.receipt,16)),
    close:()=>raw.close()
  }
}
