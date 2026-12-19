from sources import *
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='msedge')
 p=b.new_page(viewport={'width':1320,'height':875},device_scale_factor=0.75)
 p.set_default_timeout(4000)
 p.goto('http://127.0.0.1:8765/')
 print(p.locator('#heading').inner_text())
 p.screenshot(path='desk.tmp.png')
 p.fill('#query','ziraat mühendisi')
 p.locator('article').first.click()
 print(p.locator('.rules').first.inner_text()[:90])
 p.keyboard.press('Escape')
 p.click('#clear')
 p.set_viewport_size({'width':390,'height':840})
 p.screenshot(path='mob.tmp.png')
 b.close()
