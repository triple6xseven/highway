// One import per document, shared by solo and split renderers. Browser
// module errors are sticky at the same URL; surface failure rather than
// spinning a warming frame or retrying the same rejected request forever.
export function lazyScene(load){
  let state='idle',value
  return {
    get value(){return value},
    get state(){return state},
    request(){
      if(state==='idle'){
        state='pending'
        Promise.resolve().then(load).then(scene=>{value=scene;state='ready'},()=>{state='failed'})
      }
      return state
    }
  }
}
