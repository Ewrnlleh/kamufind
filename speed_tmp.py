from pathlib import Path
def write(name,text):Path(name).write_text(text,encoding='utf8')
def read(name):return Path(name).read_text(encoding='utf8')
s=read('deadlines.py')
a=s.index('def deadline')
b=s.index('def lookup')
s=s[:a]+'''from facts import periods, facts, attach

def deadline(text):
    return periods(text)[1]

'''+s[b:]
s=s.replace('        for url in urls:',"""        misses=0
        for url in urls:
            if misses>=3:
                print(key,'unreachable; keeping cached details')
                break""").replace("if not response.ok:continue","if not response.ok:\n                    misses+=1\n                    continue").replace("text=page.locator('meta[name=description]').first.get_attribute('content',timeout=2000)","text=page.locator('body').inner_text()[:1800].split('ÇOK OKUNANLAR')[0]").replace("result[url]=deadline(text or '')","""if len(text or '')>60:
                    result[url]=facts(text)
                    misses=0
                else:misses+=1""").replace("except Exception as exc:print('Detail',ascii(exc)[:70])","except Exception as exc:\n                misses+=1\n                print('Detail',ascii(exc)[:70])")
s=s.replace("    pending={k:[] for k in keys}","    pending={k:[] for k in keys}\n    titles={}")
s=s.replace("            if k in pending and cache.get(u,{}).get('day')!=today:pending[k].append(u)","""            if k not in pending:continue
            titles[u]=j.get('memTitle',j['title']) if k=='Memurlar.net' else j['title']
            previous=cache.get(u,{})
            limit=3 if previous.get('values') else 1
            cutoff=str(dt.date.today()-dt.timedelta(days=limit))
            if previous.get('title',titles[u])!=titles[u] or previous.get('day','')<=cutoff:
                pending[k].append(u)""")
s=s.replace("for u,values in result.items():cache[u]=dict(day=today,values=values)","""for u,values in result.items():
                    if not values['values'] and cache.get(u,{}).get('values') and cache[u].get('title',titles[u])==titles[u]:
                        values['values']=cache[u]['values']
                    cache[u]=dict(day=today,title=titles[u],**values)
        print('Details requested',sum(map(len,pending.values())),flush=True)""")
s=s.replace("        if evidence:j['dateSources']=evidence","""        if evidence:j['dateSources']=evidence
        for k,url in j['sources'].items():
            info=cache.get(url,{})
            attach(j,info)
            if info.get('start') and j['end'] in info.get('values',[]):j['start']=info['start']
        if not j['end'] and j.get('published') and len(j['sources'])==1:
            j['historical']=j['published']<str(dt.date.today()-dt.timedelta(days=365))""")
write('deadlines.py',s)
s=read('sources.py').replace("    def detail(node):","""    from facts import facts, attach
    file=root/'cache.json'
    previous=json.loads(file.read_text(encoding='utf8')) if file.exists() else {}
    cache={j['url']:j for j in previous.get('cache',{}).get('Kariyer Kapısı',[])}
    def detail(node):""")
s=s.replace("        def api(path):","""        signature=[node.findtext('title'),node.findtext('pubDate'),node.findtext('description')]
        old=cache.get(url,{})
        if old.get('rss')==signature and old.get('checked')==str(dt.date.today()):return [old]
        def api(path):""")
s=s.replace('        vacancies=[]',"""        row.update(rss=signature,checked=str(dt.date.today()))
        vacancies=[]
        rules=[]
        attach(row,facts(data.get('ilanMetni') or ''))""")
s=s.replace("            for m in re.finditer", """            part_details=facts(text)
            attach(row,part_details)
            if parts and role:
                levels=sorted(set('Ön lisans' if level.startswith('on') else 'Lisans' if level=='lisans' else 'Lise' for level in re.findall(r'\\b(?:on ?lisans|lisans|lise|ortaogretim)\\b',text)))
                tests=part_details.get('exams',[])
                if levels or tests:rules.append([role,levels,tests])
            for m in re.finditer""")
s=s.replace("row.update(roles=sorted(roles)","row.update(rules=rules,roles=sorted(roles)")
s=s.replace("if offset and file.exists():","if file.exists() and (offset or dt.datetime.now().timestamp()-file.stat().st_mtime<21600):").replace("if offset:file.write_text","file.write_text")
s=s.replace("                reader=PdfReader(io.BytesIO(binary))","                reader=PdfReader(io.BytesIO(binary))")
s=s.replace("if any(len(p.strip())<35 for p in pages):","if any(len(p.strip())<35 and page.get('/Resources') for page,p in zip(reader.pages,pages)):")
s=s.replace("        if key=='Resmî Gazete':return gazette(page)","""        if key=='Resmî Gazete':return gazette(page)""")
s=s.replace("        doc=soup(get(url))","""        try:
            doc=soup(get(url))
        except OSError:
            # The ministry also serves the first page at /duyurular/1.
            if page!=1:raise
            doc=soup(get(first+'/1'))""")
write('sources.py',s)
s=read('aggregate.py').replace("                if j.get('vacancies'):a['vacancies']=j['vacancies']", """                for field in ('vacancies','rules','portals','exams'):
                    if j.get(field):a[field]=j[field]""")
s=s.replace("    for j in jobs:\n        if re.search", """    for j in jobs:
        if re.search""")
s=s.replace("def collect(key):","""def collect(key):
    from time import monotonic
    start=monotonic()
    try:return collect_rows(key)
    finally:print('Source',key,round(monotonic()-start,1),'s',flush=True)

def collect_rows(key):""")
write('aggregate.py',s)
