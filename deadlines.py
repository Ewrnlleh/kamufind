"""Explicit application deadlines. Never infer dates from publication offsets."""
from sources import root, norm, months, dt, re, json, clean
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlsplit

from facts import periods, facts, attach

def deadline(text):
    return periods(text)[1]

def lookup(pair):
    from playwright.sync_api import sync_playwright
    key,urls=pair
    result={}
    if not urls:return result
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='msedge')
        page=browser.new_page()
        page.route('**/*',lambda r:r.abort() if r.request.resource_type in ['image','media','font'] else r.continue_())
        misses=0
        for url in urls:
            if misses>=3:
                print(key,'unreachable; keeping cached details')
                break
            if urlsplit(url).hostname not in ('ilan.memurlar.net','www.ilan.gov.tr'):continue
            try:
                response=page.goto(url,wait_until='domcontentloaded',timeout=13000)
                if not response.ok:
                    misses+=1
                    continue
                if key=='Memurlar.net':
                    text=page.locator('body').inner_text()[:1800].split('ÇOK OKUNANLAR')[0]
                else:text=page.locator('.tab-pane.active').first.inner_text(timeout=6000)
                if len(text or '')>60:
                    result[url]=facts(text)
                    misses=0
                else:misses+=1
            except Exception as exc:
                misses+=1
                print('Detail',ascii(exc)[:70])
        browser.close()
    return result

def enrich(jobs,online):
    file=root/'dates.json'
    cache=json.loads(file.read_text(encoding='utf8')) if file.exists() else {}
    today=str(dt.date.today())
    keys=['Memurlar.net','İlan.gov.tr']
    pending={k:[] for k in keys}
    titles={}
    for j in jobs:
        if j['end'] or j.get('notice'):continue
        for k,u in j['sources'].items():
            if k not in pending:continue
            titles[u]=j.get('memTitle',j['title']) if k=='Memurlar.net' else j['title']
            previous=cache.get(u,{})
            limit=3 if previous.get('values') else 1
            cutoff=str(dt.date.today()-dt.timedelta(days=limit))
            if previous.get('title',titles[u])!=titles[u] or previous.get('day','')<=cutoff:
                pending[k].append(u)
    if online:
        with ThreadPoolExecutor(2) as pool:
            for result in pool.map(lookup,pending.items()):
                for u,values in result.items():
                    if not values['values'] and cache.get(u,{}).get('values') and cache[u].get('title',titles[u])==titles[u]:
                        values['values']=cache[u]['values']
                    cache[u]=dict(day=today,title=titles[u],**values)
        print('Details requested',sum(map(len,pending.values())),flush=True)
        file.write_text(json.dumps(cache,indent=1),encoding='utf8')
    for j in jobs:
        if j['end'] or j.get('notice'):continue
        evidence={k:cache[u]['values'] for k,u in j['sources'].items() if cache.get(u,{}).get('values')}
        dates={x for values in evidence.values() for x in values}
        if len(dates)==1:j['end']=dates.pop()
        if evidence:j['dateSources']=evidence
        for k,url in j['sources'].items():
            info=cache.get(url,{})
            attach(j,info)
            if info.get('start') and j['end'] in info.get('values',[]):j['start']=info['start']
        if not j['end'] and j.get('published') and len(j['sources'])==1:
            j['historical']=j['published']<str(dt.date.today()-dt.timedelta(days=365))
