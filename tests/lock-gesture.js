import assert from 'node:assert/strict'

// Both a tap and a repeat must leave cruise off. Only a swipe on the
// dedicated switch may latch it. The accelerator itself stays momentary.
export async function swipeLock(page){
  const button=page.locator('#autoDrive')
  await button.tap()
  await button.tap()
  assert.equal(await page.evaluate(()=>highwayReport().assisted),false)
  const {x,y,width,height}=await button.boundingBox()
  await page.mouse.move(x+width/2,y+height/2)
  await page.mouse.down()
  await page.mouse.move(x+width/2,y+height/2-55,{steps:5})
  await page.mouse.up()
}
