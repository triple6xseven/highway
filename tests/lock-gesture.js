import assert from 'node:assert/strict'

// Use the centre of the real switch, never a mouse coordinate outside the
// phone screen. The stock landscape Arrows layout docks it by the top edge.
export async function swipeLock(page,{edge=false}={}){
  const button=page.locator('#autoDrive')
  const locked=()=>page.evaluate(()=>highwayReport().assisted)
  await button.tap()
  await button.tap()
  assert.equal(await locked(),false,'Repeated taps must not latch cruise')
  const box=await button.boundingBox()
  const x=box.x+box.width/2,y=box.y+box.height/2
  const screen=await page.evaluate(()=>({w:innerWidth,h:innerHeight}))
  const dy=y>=56?-55:55
  if(edge){
    assert(y<42,'The default landscape Arrows switch must exercise the upper-edge case')
    console.log('Gas Lock centre '+Math.round(x)+','+Math.round(y)+' on '+screen.w+'×'+screen.h)
  }
  const context=page.context()
  const touch=context.browser().browserType().name()==='chromium'?await context.newCDPSession(page):null
  const swipe=async(dx,dy,cancel=false)=>{
    assert(x+dx>=0&&x+dx<screen.w&&y+dy>=0&&y+dy<screen.h,'Swipe must fit on the screen')
    if(!touch){
      await page.mouse.move(x,y)
      await page.mouse.down()
      await page.mouse.move(x+dx,y+dy,{steps:4})
      await page.mouse.up()
      return
    }
    const send=(type,touchPoints)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints})
    await send('touchStart',[{x,y,id:1}])
    await send('touchMove',[{x:x+dx,y:y+dy,id:1}])
    await send(cancel?'touchCancel':'touchEnd',[])
  }
  try{
    if(edge){
      assert(touch,'Use real touch input for the edge and cancellation cases')
      await swipe(0,30)
      assert.equal(await locked(),false,'Short swipe latched cruise')
      await swipe(55,0)
      assert.equal(await locked(),false,'Horizontal swipe latched cruise')
      await swipe(55,55)
      assert.equal(await locked(),false,'Wide diagonal swipe latched cruise')
      await swipe(0,55,true)
      assert.equal(await locked(),false,'Interrupted swipe latched cruise')
    }
    await swipe(0,dy)
    assert.equal(await locked(),true,'An on-screen vertical swipe on the switch must latch cruise')
    if(edge){
      await button.tap()
      assert.equal(await locked(),false,'One tap must release cruise')
    }
  }finally{await touch?.detach()}
}
