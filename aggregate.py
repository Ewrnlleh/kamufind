from sources import *
from sync import download
import copy
cities="Adana Adıyaman Afyonkarahisar Ağrı Aksaray Amasya Ankara Antalya Ardahan Artvin Aydın Balıkesir Bartın Batman Bayburt Bilecik Bingöl Bitlis Bolu Burdur Bursa Çanakkale Çankırı Çorum Denizli Diyarbakır Düzce Edirne Elazığ Erzincan Erzurum Eskişehir Gaziantep Giresun Gümüşhane Hakkari Hatay Iğdır Isparta İstanbul İzmir Kahramanmaraş Karabük Karaman Kars Kastamonu Kayseri Kırıkkale Kırklareli Kırşehir Kilis Kocaeli Konya Kütahya Malatya Manisa Mardin Mersin Muğla Muş Nevşehir Niğde Ordu Osmaniye Rize Sakarya Samsun Siirt Sinop Sivas Şanlıurfa Şırnak Tekirdağ Tokat Trabzon Tunceli Uşak Van Yalova Yozgat Zonguldak".split()
def classify(j):
    t=norm(j['title'])
    if 'tpao' in t:return 'personel'
    if 'kuvvetleri komutanligi' in t:return 'pilot' if 'pilot' in t else re.sub('^.*komutanligi ','',t)
    return next((k for k in ['mimar','zabita','itfaiye','ogretim uyesi','ogretim elemani','arastirma gorevlisi','bilisim','vergi mufettis','mufettis','uzman yardimci','sozlesmeli','memur','isci','personel'] if k in t),'')
def matches(a,b):
    if any(re.search(r'\b(iptal|duzeltme)\b',norm(j['title'])) for j in (a,b)):return False
    if not classify(a) or classify(a)!=classify(b):return False
    if a['end'] and b['end'] and a['end']!=b['end']:return False
    if a['count'] and b['count'] and a['count']!=b['count']:return False
    if classify(a)=='pilot' or 'kuvvetleri komutanligi' in norm(a['title']):return True
    def org(j):
        s=norm(re.sub(r'\([^)]*\)','',j['name']))
        if s=='memurlar net' or s.endswith('iskur'):s=norm(j['title'])
        s=s.split(' ili ')[-1].removeprefix('t c ').removeprefix('cumhurbaskanligi ')
        if 'buyuksehir belediye' in s:return s.split(' buyuksehir')[0]+' buyuksehir belediye'
        if 'belediye' in s:return s.split(' belediye')[0].split()[-1]+' belediye'
        return s.split(' rektorlugu')[0]
    x,y=org(a),org(b)
    return min(len(x),len(y))>=6 and ((' '+x+' ') in (' '+y+' ') or (' '+y+' ') in (' '+x+' '))

def combine(cache):
    jobs=[]
    for key in links:
        seen=set()
        for row in cache.get(key,[]):
            j=copy.deepcopy(row)
            ident=(j['url'],j['title'] if key=='MSB' else '')
            if ident in seen or urlsplit(j['url']).scheme!='https':continue
            seen.add(ident)
            j['sources']={key:j['url']}
            if not (root/'logos'/j['logo'].split('/')[-1]).is_file():j['logo']=''
            j['noKPSS']=bool(j.get('noKPSS') or no_kpss(j['title']))
            t=norm(j['title'])
            count=re.search(r'^(\d{1,3})\b(?! b\b)',t)
            j['count']=int(count[1]) if count and count[1] not in ['2026','2027'] else 0
            if key=='İlan.gov.tr':
                number=re.search(r'(\d{1,3}) (?:personel|zabita|memur|itfaiye|sozlesmeli)',t)
                if number:j['count']=int(number[1])
            if key=='Memurlar.net':
                count=re.search(r'\b(\d{1,3}) (?!b\b)',t)
                if count:j['count']=int(count[1])
            places=[norm(x).split(' ')[0] for x in j.get('cities',[])]
            if key=='Yerel Yönetimler' or 'buyuksehir belediye' in norm(j['name']):places.append(norm(j['name']).split(' ')[0])
            j['cities']=[c for c in cities if norm(c) in places]
            j['education']=j.get('education',[])
            if 'onlisans' in t or 'on lisans' in t:j['education'].append('Ön lisans')
            elif 'lisans mezunu' in t:j['education'].append('Lisans')
            for field in ['roles','scores']:j.setdefault(field,[])
            candidates=[a for a in jobs if key not in a['sources'] and matches(a,j)]
            if len(candidates)==1:
                a=candidates[0]
                a['sources'].update(j['sources'])
                for field in ('vacancies','rules','portals','exams'):
                    if j.get(field):a[field]=j[field]
                if j.get('noKPSS'):a['noKPSS']=True
                if 'categories' in j:
                    a['categories']=j['categories']
                    a['memTitle']=j['title']
                for field in ['cities','roles','education','scores']:a[field]=sorted(set(a[field]+j[field]))
                for field in ['start','end','count']:a[field]=a[field] or j[field]
            else:jobs.append(j)
    for j in jobs:
        if re.search(r'\b(iptal|duzeltme)\b',norm(j['title'])):
            j['notice']=True
            prefix=norm(j['name']).split(' ili ')[-1].split(' belediye')[0]
            for other in jobs:
                if other is not j and prefix+' belediye' in norm(other['name']):
                    other.setdefault('warnings',{})[j['title']]=j['url']
    return jobs

def collect(key):
    from time import monotonic
    start=monotonic()
    try:return collect_rows(key)
    finally:print('Source',key,round(monotonic()-start,1),'s',flush=True)

def collect_rows(key):
    if key=='SBB':
        try:rows=parse(get(base).decode())
        except (OSError,ValueError,IndexError):rows=rendered(key)
        (root/'logos').mkdir(exist_ok=True)
        with ThreadPoolExecutor(3) as pool:list(pool.map(download,set(j['logo'] for j in rows)))
        return rows
    if key=='İŞKUR':return iskur()
    if key=='Kariyer Kapısı':return career()
    if key=='ÖSYM':return osym()
    if key=='Yerel Yönetimler':return municipalities()
    return rendered(key)
def stamp():return dt.datetime.now().astimezone().isoformat()
def save(path,text):
    tmp=path.with_suffix('.tmp')
    tmp.write_text(text,encoding='utf8')
    tmp.replace(path)
def refresh(seed=None):
    file=root/'cache.json'
    state=json.loads(file.read_text(encoding='utf8')) if file.exists() else {'cache':{},'status':{},'archive':[]}
    cache,status=state['cache'],state['status']
    today=str(dt.date.today())
    old=combine(cache)
    with ThreadPoolExecutor(4) as pool:
        tasks={k:pool.submit(collect,k) for k in links} if seed is None else {}
        for k,url in links.items():
            if seed is not None and k not in seed:continue
            info=status.setdefault(k,dict(url=url))
            try:
                rows=tasks[k].result() if seed is None else seed[k]
                if not rows:raise ValueError('No records')
                if k=='Memurlar.net':
                    info['categories']=rows[0].pop('categoryCounts',{})
                info['partial']=sum(bool(row.get('partial')) for row in rows)
                cache[k]=rows
                info.update(updated=stamp(),count=len(rows),failed=False)
            except Exception as exc:
                print(k,ascii(exc)[:160],flush=True)
                info['failed']=True
    jobs=combine(cache)
    from deadlines import enrich
    enrich(jobs,seed is None)
    archive={j['url']:j for j in state['archive']+old+jobs if j['end'] and j['end']<today}
    for j in jobs:
        if not j['end'] or j['end']>=today:archive.pop(j['url'],None)
    state['archive']=list(archive.values())
    jobs=[j for j in jobs if not j['end'] or j['end']>=today]
    jobs.sort(key=lambda j:not j['end'])
    out=dict(updated=stamp(),jobs=jobs+state['archive'],status=status)
    save(file,json.dumps(state,ensure_ascii=False))
    save(root/'data.js','window.feed='+json.dumps(out,ensure_ascii=False,indent=1))
    print(len(jobs),'ilan',flush=True)
if __name__=='__main__':refresh()
