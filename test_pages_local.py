from build_pages import root, Path
import tempfile
from zipfile import ZipFile
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
import sources
from playwright.sync_api import sync_playwright
if __name__=='__main__':
    with tempfile.TemporaryDirectory(dir=root) as tmp:
     dest=Path(tmp)/'kamufind'
     with ZipFile(root/'kamufind-pages.zip') as z:
      assert not any(x.endswith(('.py','.tmp','.json')) for x in z.namelist())
      z.extractall(dest)
     srv=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=tmp))
     Thread(target=srv.serve_forever,daemon=True).start()
     with sync_playwright() as pw:
      b=pw.chromium.launch(channel='msedge')
      p=b.new_page()
      p.set_default_timeout(4500)
      p.goto('http://127.0.0.1:'+str(srv.server_port)+'/kamufind/')
      print(p.locator('#heading').inner_text())
      p.locator('article').first.click()
      assert p.locator('#detail .facts').is_visible()
      p.keyboard.press('Escape')
      p.click('#urgent')
      assert p.evaluate("Array.from(document.querySelectorAll('article')).every(a=>closing(jobs[a.dataset.id]))")
      p.click('#all')
      p.check('#noKPSS')
      assert p.locator('article').count()>0
      p.click('#clear')
      p.click('#mapOpen')
      assert p.locator('#atlas path').count()==81
      p.locator('#atlas [data-city=Ankara]').press('Enter')
      assert p.input_value('#city')=='Ankara'
      p.click('#follow')
      p.click('#addRule')
      assert p.evaluate("interested({search:'',cities:['Ankara'],roles:[],title:''})")
      assert not p.evaluate("interested({search:'',cities:['Bursa'],roles:[],title:''})")
      p.keyboard.press('Escape')
      p.reload()
      assert p.evaluate("followRules[0].city")=='Ankara'
      print('Details, closing, KPSS, map, alerts OK')
      assert p.evaluate("async()=> (await fetch('./data.js')).ok")
      b.close()
     srv.shutdown()
     srv.server_close()

