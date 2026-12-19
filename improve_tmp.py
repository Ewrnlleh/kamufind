from pathlib import Path
p=Path('sources.py')
s=p.read_text(encoding='utf8')
s=s.replace('    rows=parallel(detail,nodes)\n    if len(rows)!=len(nodes):raise ValueError(\'Kadro verisi eksik\')','''    rows=[]
    for index in range(0,len(nodes),3):
        batch=nodes[index:index+3]
        fresh=parallel(detail,batch)
        rows.extend(fresh)
        if not fresh:break
    # RSS remains useful even when the separate detail service is unavailable.
    known={j['url'] for j in rows}
    for node in nodes:
        url=node.findtext('link')
        if url in known:continue
        title=node.findtext('title','')
        previous=cache.get(url,{})
        if previous and (not previous.get('rss') or previous['rss'][0]==title):
            row=previous.copy()
        else:
            name,sep,role=title.partition(' - ')
            row=item(name if sep else 'Kariyer Kapısı',role or title,url)
        row['partial']=True
        rows.append(row)''')
s=s.replace("and old.get('checked')==str(dt.date.today())","and not old.get('partial') and old.get('checked')==str(dt.date.today())")
s=s.replace("        try:parts=api('altilan/GetAltIlanInfoByIlanIdPublic') or []\n        except Exception:\n            parts=api('altilan/GetAltIlanInfoByIlanIdPublic') or []","        parts=api('altilan/GetAltIlanInfoByIlanIdPublic') or []")
s=s.replace("return json.loads(get(req))","with urllib.request.urlopen(req,timeout=8) as r:return json.load(r)")
s=s.replace("        if key=='Yerel Yönetimler':\n            return local(page.content())","""        if key=='SBB':
            rows=[]
            for a in soup(page.content()).select('#nav2 a[href]'):
                title=a.select_one('.alt_p2')
                if not title or not title.em:continue
                dates=title.em.extract()
                if 'iptal' in norm(title.text):continue
                # Reuse the same date parser for the browser-rendered timeline.
                rows.append((a,dates,title))
            return parse(page.locator('body').evaluate('() => document.documentElement.outerHTML').replace('"',"'").replace("id='nav2'",'id="nav2"').replace("><p class='alt_p1'","/><p class='alt_p1'"))
        if key=='Yerel Yönetimler':
            return local(page.content())""")
a=s.index("        if key=='SBB':")
b=s.index("        if key=='Yerel Yönetimler':",a)
s=s[:a]+"""        if key=='SBB':
            return parse(response.body().decode('utf8'))
"""+s[b:]
s=s.replace("        page.goto(u,wait_until='domcontentloaded')\n        if key=='SBB':","        response=page.goto(u,wait_until='domcontentloaded')\n        if key=='SBB':")
s=s.replace("""        try:
            doc=soup(get(url))
        except OSError:
            # The ministry also serves the first page at /duyurular/1.
            if page!=1:raise
            doc=soup(get(first+'/1'))""","""        doc=soup(get(url))""")
s=s.replace("        for row in local(str(doc)):", "        for row in local(str(doc)):")
s=s.replace("clean(doc.get_text(' ',strip=True))","clean(' '.join(a.get_text(' ',strip=True) for a in doc.select('a[href*=duyuru-]')))")
p.write_text(s,encoding='utf8')
p=Path('aggregate.py')
s=p.read_text(encoding='utf8').replace("        rows=parse(get(base).decode())","        try:rows=parse(get(base).decode())\n        except (OSError,ValueError,IndexError):rows=rendered(key)")
s=s.replace("                cache[k]=rows","""                info['partial']=sum(bool(row.get('partial')) for row in rows)
                cache[k]=rows""")
s=s.replace("    jobs=combine(cache)","""    jobs=combine(cache)""")
p.write_text(s,encoding='utf8')
