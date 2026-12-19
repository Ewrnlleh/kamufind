from sources import *
from aggregate import refresh
from facts import facts
import shutil
priv=root/'.scanner'
state=json.loads((priv/'cache.json').read_text(encoding='utf8'))
cache=json.loads((priv/'dates.json').read_text(encoding='utf8'))
today=str(dt.date.today())
for k in ['Memurlar.net','İlan.gov.tr']:
    for url,text in json.loads((root/(k+'-q.tmp')).read_text()).items():
        if k=='Memurlar.net':text=text.split('ÇOK OKUNANLAR')[0][:1800]
        info=facts(text)
        if not info['values'] and cache.get(url,{}).get('values'):info['values']=cache[url]['values']
        cache[url]=dict(day=today,**info)
(root/'dates.json').write_text(json.dumps(cache,indent=1),encoding='utf8')
(root/'cache.json').write_text(json.dumps(state,ensure_ascii=False),encoding='utf8')
refresh({'Kariyer Kapısı':json.load(open('career-new.tmp'))})
for file in ['aggregate.py','sources.py','deadlines.py','facts.py','cache.json','dates.json']:
    text=(root/file).read_text(encoding='utf8').replace("launch(channel='msedge')","launch()")
    (priv/file).write_text(text,encoding='utf8')
shutil.copytree(root/'.gazette/v3',priv/'.gazette/v3',dirs_exist_ok=True)
d=json.loads((root/'data.js').read_text(encoding='utf8')[12:])['jobs']
print('missing',sum(not x['end'] and not x.get('historical') and not x.get('notice') for x in d),'historical',sum(bool(x.get('historical')) for x in d),'rules',sum(len(x.get('rules',[])) for x in d))
