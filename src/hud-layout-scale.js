export const layoutSizeDefault=100
export const layoutSizeMin=80
export const layoutSizeMax=150
export const layoutSizeStep=10

const valid=size=>Number.isInteger(size)&&size>=layoutSizeMin&&size<=layoutSizeMax&&size%layoutSizeStep===0
const sizeBag=row=>{
  const bag=row?._sizes
  return bag&&typeof bag==='object'&&!Array.isArray(bag)?bag:null
}
// A composed global × item scale is a runtime value, not a stored 10% step.
const rendered=percent=>Number.isFinite(percent)&&percent>0
const measured=box=>Number.isFinite(box?.width)&&box.width>0&&Number.isFinite(box.height)&&box.height>0

export function layoutSize(row,id){
  const bag=sizeBag(row)
  const value=bag&&Object.hasOwn(bag,id)?bag[id]:undefined
  return valid(value)?value:layoutSizeDefault
}

export function cleanLayoutSizes(row,allowedIds){
  const sizes={}
  for(const id of allowedIds){
    const value=layoutSize(row,id)
    if(value!==layoutSizeDefault)Object.defineProperty(sizes,id,{value,enumerable:true,writable:true,configurable:true})
  }
  return sizes
}

// Draft rows are shallow copies. Replacing the whole bag keeps an unfinished
// edit off the saved layout, including when a user resets back to 100%.
export function setLayoutSize(row,id,value){
  const current=layoutSize(row,id)
  if(!valid(value)||current===value)return current
  const sizes={...sizeBag(row),[id]:value}
  if(value===layoutSizeDefault)delete sizes[id]
  if(Object.keys(sizes).length)row._sizes=sizes
  else delete row._sizes
  return value
}

// Do not shrink an originally smaller control, nor take a larger mobile
// target below the minimum. Growth is still available for the small controls.
export function layoutSizeMinimum(box,floor=44){
  if(!measured(box))return layoutSizeDefault
  const target=Math.min(floor,box.width,box.height)
  let min=layoutSizeMin
  while(min<layoutSizeDefault&&Math.min(box.width,box.height)*(min/layoutSizeDefault)<target)min+=layoutSizeStep
  return min
}

export function usableLayoutSize(row,id,box,floor){
  return Math.max(layoutSize(row,id),layoutSizeMinimum(box,floor))
}

export function stepLayoutSize(row,id,delta,box,floor){
  const current=usableLayoutSize(row,id,box,floor),next=current+delta
  return Math.abs(delta)===layoutSizeStep&&measured(box)&&valid(next)&&next>=layoutSizeMinimum(box,floor)?next:current
}

// First protect the natural target when compacting the whole interface. The
// item editor's independent increments apply to this base, not its stored row.
export function interfaceLayoutSize(box,percent=100,floor=44){
  const base=Math.max(percent,layoutSizeMinimum(box,floor))
  return {width:box.width*base/100,height:box.height*base/100,percent:base}
}

// Individual CSS scale is visual: no flex rewrap and no extra layout node.
// A placed control's CSS left/top use its natural metrics; safe bounds and
// hit testing use the visible scaled box.
export function naturalLayoutSize(box,percent){
  const factor=(rendered(percent)?percent:layoutSizeDefault)/layoutSizeDefault
  return {width:box.width/factor,height:box.height/factor}
}

export function resizedLayoutRect(box,percent){
  const factor=(rendered(percent)?percent:layoutSizeDefault)/layoutSizeDefault
  const width=box.width*factor,height=box.height*factor
  const left=box.left+(box.width-width)/2,top=box.top+(box.height-height)/2
  return {left,top,right:left+width,bottom:top+height,width,height}
}

export function applyLayoutSize(node,percent){
  if(!rendered(percent)||percent===layoutSizeDefault){
    if(node.classList.contains('hudControlScaled')){
      node.classList.remove('hudControlScaled')
      node.style.removeProperty('--hud-control-scale')
    }
    return
  }
  const value=String(percent/layoutSizeDefault)
  if(node.style.getPropertyValue('--hud-control-scale')!==value)node.style.setProperty('--hud-control-scale',value)
  if(!node.classList.contains('hudControlScaled'))node.classList.add('hudControlScaled')
}
