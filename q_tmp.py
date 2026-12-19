from sources import *
from playwright.sync_api import sync_playwright
d=json.loads((root/'data.js').read_text(encoding='utf8')[12:])
def run(k):
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='msedge')
  p=b.new_page()
  p.route('**/*',lambda r:r.abort() if r.request.resource_type in ['image','media','font'] else r.continue_())
  data={}
  for j in d['jobs']:
   if k not in j['sources'] or j.get('notice') or j['end']:continue
   u=j['sources'][k]
   try:
    p.goto(u,wait_until='domcontentloaded',timeout=15000)
    data[u]=clean(p.locator('.tab-pane.active' if k=='İlan.gov.tr' else 'body').first.inner_text(timeout=7000))
    (root/(k+'-q.tmp')).write_text(json.dumps(data))
   except Exception as e:print(str(e)[:50])
  b.close()
def csb():
 for u in (links['Yerel Yönetimler'],links['Yerel Yönetimler']+'/2'):
  try:
   r=get(u)
   print('CSB',len(r),len(local(r)))
  except Exception as e:print(str(e)[:60])
with ThreadPoolExecutor(3) as pool:
 pool.submit(csb)
 list(pool.map(run,['İlan.gov.tr','Memurlar.net']))
