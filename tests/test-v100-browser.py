"""v1.0.0 regression: robust Delete behavior for preview markers and applied points."""
import json
import asyncio
from pathlib import Path
from PIL import Image, ImageDraw
from playwright.async_api import async_playwright
R=Path(__file__).resolve().parents[1]
F=R/'tests'/'fixtures'
MARKER=F/'T11-marker-delete.png'

def make_fixture():
    w,h=920,520
    im=Image.new('RGB',(w,h),'white'); d=ImageDraw.Draw(im)
    left,right,top,bottom=120,870,100,455
    for y in range(top,bottom+1,70): d.line((left,y,right,y),fill=(210,214,216),width=2)
    d.line((left,top,left,bottom),fill=(120,126,130),width=2);d.line((left,bottom,right,bottom),fill=(120,126,130),width=2)
    xs=[125,192,260,327,395,463,532,600,668,735,803,868]
    ys=[388,365,299,267,238,134,156,254,171,287,351,398]
    blue=(0,89,152)
    d.line(list(zip(xs,ys)),fill=blue,width=6,joint='curve')
    for x,y in zip(xs,ys): d.rectangle((x-8,y-8,x+8,y+8),fill=blue)
    im.save(MARKER)

def xy(box,px,py,width=920,height=520):
    return box['x']+box['width']*px/width,box['y']+box['height']*py/height

async def click_img(page,px,py):
    c=page.locator('#graphCanvas');await c.scroll_into_view_if_needed();box=await c.bounding_box();assert box
    x,y=xy(box,px,py);await page.mouse.click(x,y);await page.wait_for_timeout(50)

async def main():
  make_fixture()
  async with async_playwright() as p:
    browser=await p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-gpu'])
    try:
      page=await browser.new_page(viewport={'width':1400,'height':900},locale='ja-JP')
      errors=[];network=[]
      page.on('pageerror',lambda e:errors.append(str(e)))
      page.on('request',lambda r:network.append(r.url) if r.url.startswith(('http:','https:')) else None)
      await page.set_content((R/'dist/index.html').read_text(),wait_until='load')
      assert (await page.locator('#buildVersion').text_content()).strip()==json.loads((R/'app.config.json').read_text())['version']
      await page.locator('#imageInput').set_input_files(str(MARKER));await page.wait_for_timeout(120)
      await page.locator('[data-step="axis"]').click()
      for key,value in {'x1':'1','x2':'12','y1':'0','y2':'250'}.items():
        inp=page.locator(f'[data-axis-input="{key}"]');await inp.fill(value);await inp.dispatch_event('input')
      for pt in ((120,455),(870,455),(120,455),(120,100)):await click_img(page,*pt)
      await page.locator('#toExtractButton').click();await page.locator('#traceMarkerModeButton').click()
      await page.locator('#tracePickColorButton').click();await click_img(page,125,388)
      await page.locator('#traceAxisRangeButton').click();await page.locator('#traceRunButton').click();await page.wait_for_timeout(650)
      summary=(await page.locator('#traceSummary').text_content()).strip();assert '12' in summary,summary
      assert await page.locator('#traceMarkerDeleteHint').is_visible()
      assert 'Delete' in (await page.locator('#traceMarkerDeleteHint').text_content())

      # Click a detected marker in the preview, then delete it before applying.
      await click_img(page,463,134)
      await page.keyboard.press('Delete');await page.wait_for_timeout(80)
      summary=(await page.locator('#traceSummary').text_content()).strip();assert '11' in summary,summary

      # Apply 11 preview points, select one applied point, Delete it, and verify 10 remain.
      await page.locator('#traceApplyButton').click();await page.wait_for_timeout(80)
      # Click a known applied marker and delete it by keyboard.
      await click_img(page,125,388)
      await page.keyboard.press('Delete');await page.wait_for_timeout(80)
      await page.locator('#toResultButton').click();await page.wait_for_timeout(80)
      assert await page.locator('#pointRows tr').count()==10

      assert not errors,errors;assert not network,network
      print('PASS v1.0.0 robust preview marker selection + Delete + applied point Delete',flush=True)
    finally:
      await browser.close()

asyncio.run(main())
