import sys, pathlib, json, re, datetime as dt, urllib.request, unicodedata
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urljoin, urlsplit, parse_qs, urlencode
from xml.etree import ElementTree as ET
root=pathlib.Path(__file__).resolve().parent
sys.path.insert(0,str(root/'.deps'))
from bs4 import BeautifulSoup
from sync import get, clean, months, parse, base

links={'SBB':base,'Kariyer Kapısı':'https://kariyerkapisi.gov.tr/isealim','İŞKUR':'https://iskur.gov.tr/ilanlar/',
'ÖSYM':'https://www.osym.gov.tr/','Yerel Yönetimler':'https://yerelyonetimler.csb.gov.tr/duyurular',
'MSB':'https://personeltemin.msb.gov.tr/','İlan.gov.tr':'https://www.ilan.gov.tr/ilan/kategori/8/kamu-akademik-personel?ats=5',
'Memurlar.net':'https://ilan.memurlar.net/','Resmî Gazete':'https://www.resmigazete.gov.tr/'}
def norm(s):
    return ' '.join(re.findall('[a-z0-9]+',unicodedata.normalize('NFD',s.lower().replace('ı','i')).encode('ascii','ignore').decode()))
def soup(raw):return BeautifulSoup(raw.decode('utf8','replace') if isinstance(raw,bytes) else raw,'html.parser')
def date(s):return str(dt.datetime.strptime(s[:10].replace('/','.'),'%d.%m.%Y').date())
def item(name,title,url,start='',end='',**kwargs):
    return dict(name=clean(name),title=clean(title),url=url,start=start,end=end,logo='',**kwargs)
def parallel(fn,items,n=3):
    results=[]
    with ThreadPoolExecutor(n) as pool:
        for f in [pool.submit(fn,x) for x in items]:
            try:results.extend(f.result())
            except Exception as exc:print('Partial',ascii(exc)[:120],flush=True)
    return results

def iskur():
    def city(args):
        u,c,kind,expected=args
        rows=[]
        for r in soup(get(u)).select('tr[data-file-url]'):
            cells=r.select('td')
            if not r['data-file-url']:continue
            title=cells[1].get_text(strip=True)
            rows.append(item(title if kind=='İşçi' else c+' • İŞKUR', 'Kurum Dışı Kamu İşçi Alımı' if kind=='İşçi' else re.sub(r'\s*\d\d\.\d\d\.\d{4}$','',title),urljoin(u,r['data-file-url']),end=date(cells[0].get_text(strip=True)),cities=[c],kind=kind))
        if len(rows)!=expected:raise ValueError((c,expected,len(rows)))
        return rows
    pages=[]
    for slug,kind in [('kurumdisi-kamu-isci-alim-ilanlari','İşçi'),('kamu-memur-alim-ilanlari','Memur')]:
        u=links['İŞKUR']+slug+'/'
        groups=soup(get(u)).select('g[data-count]')
        if len(groups)!=81:raise ValueError('İl haritası eksik')
        for g in groups:
            if int(g['data-count'] or 0)>0:
                pages.append((u+'?'+urlencode({'idId':g['id'],'il':g['data-iladi']}),g['data-iladi'],kind,int(g['data-count'])))
    rows=parallel(city,pages)
    expected=sum(x[-1] for x in pages)
    print('ISKUR',len(rows),expected,flush=True)
    if len(rows)!=expected:raise ValueError('Eksik il')
    return rows

def no_kpss(text):
    return bool(re.search(r'\bkpss(?: [ab])?(?: puan[ıi]?| puan turu| sinavi)?(?: sarti| kosulu| zorunlulugu)? (?:aranma|aranmaya|istenme|gerekme|yoktur|olmaksizin)|\bkpsssiz\b',norm(text)))

def career():
    from facts import facts, attach
    file=root/'cache.json'
    previous=json.loads(file.read_text(encoding='utf8')) if file.exists() else {}
    cache={j['url']:j for j in previous.get('cache',{}).get('Kariyer Kapısı',[])}
    def detail(node):
        url=node.findtext('link')
        signature=[node.findtext('title'),node.findtext('pubDate'),node.findtext('description')]
        old=cache.get(url,{})
        if old.get('rss')==signature and not old.get('partial') and old.get('checked')==str(dt.date.today()):return [old]
        def api(path):
            req=urllib.request.Request('https://api.kariyerkapisi.gov.tr/api/'+path,json.dumps({'ilanGuid':parse_qs(urlsplit(url).query)['i'][0]}).encode(),{'Content-Type':'application/json'})
            with urllib.request.urlopen(req,timeout=8) as r:return json.load(r)
        data=api('ilan/GetIlanPreviewPublic')
        title=data['ilanBaslik'].split(' - ',1)[-1]
        row=item(data['kurumAdi'],title,url,data['basTarih'][:10],data['bitTarih'][:10])
        parts=api('altilan/GetAltIlanInfoByIlanIdPublic') or []
        row.update(rss=signature,checked=str(dt.date.today()))
        vacancies=[]
        rules=[]
        attach(row,facts(data.get('ilanMetni') or ''))
        for part in parts:
            role=part.get('unvan') or part.get('ilanBaslik') or ''
            for c in part.get('kontenjanList') or []:
                vacancies.append([role,c.get('il') or '',c.get('kontenjan') or 0])
        row['vacancies']=vacancies
        row['noKPSS']=any(no_kpss(re.sub(r'\[.*?\]',' ',x.get('ilanMetni') or '')) for x in [data]+parts)
        roles=set();cities=set();scores=set();edu=set()
        for part in parts or [data]:
            role=part.get('unvan') or part.get('ilanBaslik')
            if role and parts:roles.add(role.strip())
            for c in part.get('kontenjanList') or []:
                city=(c.get('il') or '').split(' /')[0].strip()
                if city:cities.add(city)
            text=norm(re.sub(r'\[.*?\]',' ',part.get('ilanMetni') or ''))
            part_details=facts(text)
            attach(row,part_details)
            if parts and role:
                levels=sorted(set('Ön lisans' if level.startswith('on') else 'Lisans' if level=='lisans' else 'Lise' for level in re.findall(r'\b(?:on ?lisans|lisans|lise|ortaogretim)\b',text)))
                tests=part_details.get('exams',[])
                if levels or tests:rules.append([role,levels,tests])
            for m in re.finditer(r'\bon ?lisans\b|\blisans\b|\bortaogretim\b|\blise\b',text):
                edu.add('Ön lisans' if m[0].startswith('on') else 'Lisans' if m[0]=='lisans' else 'Lise')
            scores.update(int(x) for x in re.findall(r'kpss.{0,140}?en az (\d{2})\b',text) if 40<=int(x)<=99)
        row.update(rules=rules,roles=sorted(roles),cities=sorted(cities),education=sorted(edu),scores=sorted(scores))
        return [row]
    nodes=ET.fromstring(get('https://kariyerkapisi.gov.tr/RSS')).findall('.//item')
    rows=[]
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
        rows.append(row)
    return rows

def osym():
    u=links['ÖSYM']
    rows=[]
    for a in soup(get(urljoin(u,'Duyurular/Index'))).select('a.duyuru-list-item[href]'):
        title=re.sub(r'^\d+ \w+ 20\d\d ','',clean(a.get_text(' ',strip=True)))
        if not re.search(r'(kpss|ekpss).*tercih.*alin',norm(title)):continue
        url=urljoin(u,a['href'])
        text=soup(get(url)).get_text(' ',strip=True)
        dates=[f'{y}-{months.index(m)+1:02}-{int(d):02}' for d,m,y in re.findall(r'(\d{1,2}) (\w+) (20\d\d) tarihinde saat',clean(text)) if m in months]
        if len(dates)>=2:rows.append(item('ÖSYM',title,url,*dates[-2:]))
        elif str(dt.date.today().year) in title:print('OSYM dates',title[:30],flush=True)
    return rows

def local(raw):
    rows=[]
    for a in soup(raw).select('a[href]'):
        t=clean(a.get_text(' ',strip=True))
        if 'belediye' not in norm(t) or 'alim' not in norm(t):continue
        t=re.split(r'20\d\d\s+',t)[-1].strip('. ')
        t=re.sub(r'^(Pazartesi|Salı|Çarşamba|Perşembe|Cuma|Cumartesi|Pazar) ','',t)
        m=re.search(r'(.+?BELEDİYE BAŞKANLIĞI)NA .*?ÜZERE (.*)',t)
        rows.append(item(m[1] if m else 'Yerel Yönetimler',m[2] if m else t,urljoin(links['Yerel Yönetimler'],a['href'])))
    return rows

def gazette(page):
    import io,base64
    from pypdf import PdfReader
    rows=[]
    folder=root/'.gazette'/ 'v3'
    folder.mkdir(exist_ok=True,parents=True)
    for offset in range(7):
        day=dt.date.today()-dt.timedelta(days=offset)
        u=day.strftime(links['Resmî Gazete']+'ilanlar/eskiilanlar/%Y/%m/%Y%m%d-4.htm')
        response=page.goto(u,wait_until='domcontentloaded')
        if response.status==404:continue
        if not response.ok:raise ValueError(response.status)
        for a in soup(page.content()).select('a[href$=".pdf"]'):
            name=clean(a.text).rstrip(':')

            url=urljoin(u,a['href'])
            try:
                file=folder/(url.split('/')[-1]+'.json')
                if not re.fullmatch(r'[0-9-]+[.]pdf[.]json',file.name):continue
                if file.exists() and (offset or dt.datetime.now().timestamp()-file.stat().st_mtime<21600):
                    rows.extend(json.loads(file.read_text()))
                    continue
                before=len(rows)
                raw=page.evaluate("""async url=>{
                let r=await fetch(url,{signal:AbortSignal.timeout(9000)})
                if(!r.ok)return ''
                let blob=await r.blob()
                if(blob.size>8000000)return ''
                return new Promise(resolve=>{let f=new FileReader(); f.onload=()=>resolve(f.result.split(',')[1]); f.readAsDataURL(blob)})
                }""",url)
                if not raw:continue
                binary=base64.b64decode(raw)
                reader=PdfReader(io.BytesIO(binary))
                pages=[p.extract_text() or '' for p in reader.pages]
                text=clean(' '.join(pages))
                if any(len(p.strip())<35 and page.get('/Resources') for page,p in zip(reader.pages,pages)):
                    from ocr_pdf import pdf_text
                    text=clean(pdf_text(binary)) or text
                if not text:continue
                t=norm(text)
                head=t[:1000]
                roles={'ogretim uyesi':'Öğretim Üyesi','ogretim elemani':'Öğretim Elemanı','arastirma gorevlisi':'Araştırma Görevlisi','zabita':'Zabıta Memuru','itfaiye':'İtfaiye Eri','vergi mufettis':'Vergi Müfettiş Yardımcısı','mufettis':'Müfettiş Yardımcısı','uzman yardimci':'Uzman Yardımcısı','sozlesmeli bilisim':'Sözleşmeli Bilişim Personeli','sozlesmeli':'Sözleşmeli Personel','memur':'Memur','isci':'İşçi'}
                if re.search(r'personel alim|personel alin|personel istihdam|memur alim|memur alin|ogretim uyesi|ogretim elemani|arastirma gorevlisi|yardimciligi giris sinav|isci alim|itfaiye eri|zabita memuru|sozlesmeli personel|bilisim personeli',t):
                    title=next((value for key,value in roles.items() if key in head),'Personel')+' Alımı'
                    if re.search(r'iptal ilani|iptal edilmistir|duzeltme ilani',head):
                        title='İptal veya düzeltme duyurusu'
                    from deadlines import deadline
                    dates=deadline(text)
                    rows.append(item(re.sub('(?:nden|ndan)$','',name),title,url,end=dates[0] if len(dates)==1 else '',noKPSS=no_kpss(text)))
                file.write_text(json.dumps(rows[before:]))
            except Exception as exc:print('PDF',ascii(exc)[:80],flush=True)
    return rows

def rendered(key):
    from playwright.sync_api import sync_playwright
    u=urljoin(links[key],'/') if key=='Yerel Yönetimler' else links[key]
    rows=[]
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='msedge')
        page=browser.new_page()
        page.set_default_timeout(25000)
        if key=='Resmî Gazete':return gazette(page)
        response=page.goto(u,wait_until='domcontentloaded')
        if key=='SBB':
            return parse(response.body().decode('utf8'))
        if key=='Yerel Yönetimler':
            return local(page.content())
        if key=='MSB':
            page.wait_for_selector('.vis-item-content')
            calendar=page.locator('.vis-item-content').all_text_contents()
            details={}
            try:
                page.goto(urljoin(u,'Anasayfa/Duyurular'),wait_until='domcontentloaded')
                page.wait_for_selector('.haber h3')
                for news in soup(page.content()).select('.haber'):
                    anchor=news.select_one('a.ayrinti[href]')
                    if anchor:details[norm(news.h3.text)]=urljoin(u,anchor['href'])
            except Exception as exc:print('MSB',ascii(exc)[:80])
            for t in calendar:
                m=re.match(r'(.+?)\s+(\d{2}/\d{2}/\d{4}) - (\d{2}/\d{2}/\d{4})',clean(t))
                if m:rows.append(item('Millî Savunma Bakanlığı',m[1],details.get(norm(m[1]),u),date(m[2]),date(m[3])))
        if key=='Memurlar.net':return memurlar(page)
        if key=='İlan.gov.tr':
            page.wait_for_selector('.search-results-row')
            total=int(re.search(r'Toplam\s+([\d.]+)\s+ilan',page.locator('body').inner_text())[1].replace('.',''))
            for i in range(1,total+1):
                page.wait_for_selector('.search-results-row')
                for a in soup(page.content()).select('a[title][href]'):
                    if not a.select_one('.search-results-row'):continue
                    cols=list(a.stripped_strings)
                    rows.append(item(cols[0],re.split(r' - (?:DPB|YOK)\d+$',a['title'])[0],urljoin(u,a['href'])))
                nxt=page.locator(f'a[title="{i+1}"]')
                if not nxt.count():break
                old=page.locator('a:has(.search-results-row)').first.get_attribute('href')
                nxt.first.click()
                page.wait_for_function("old=>document.querySelector('a:has(.search-results-row)')?.getAttribute('href')!==old && document.querySelector('.search-results-row')!==null",arg=old)
            if len({r['url'] for r in rows})!=total:raise ValueError(('İlan.gov.tr',len(rows),total))
        browser.close()
    return rows

def memurlar(page):
    base_url=links['Memurlar.net']
    records={}
    counts={}
    def add(anchor,category=None):
        url=urljoin(base_url,anchor['href'])
        match=re.match(r'https://ilan\.memurlar\.net/ilan/(\d+)(?:/|$)',url)
        if not match:return
        title=anchor.get('title') or anchor.get_text(' ',strip=True)
        row=records.setdefault(match[1],item('Memurlar.net',title,url,categories=[]))
        if category and category not in row['categories']:
            row['categories'].append(category)
            counts[category]+=1
    home=soup(page.content())
    for a in home.select('a[href]'):add(a)
    categories={a.get_text(strip=True):a['href'] for a in home.select('.narrow a[href^="/kategori/"]')}
    if not categories:raise ValueError('Kategori listesi bulunamadı')
    page.route('**/*',lambda route:route.continue_() if route.request.resource_type=='document' else route.abort())
    for name,href in categories.items():
        counts[name]=0
        path=urlsplit(href).path.rstrip('/')+'/'
        pending={1:path+'?Expire=false'}
        visited=set()
        while pending:
            number,link=pending.popitem()
            response=page.goto(urljoin(base_url,link),wait_until='domcontentloaded')
            doc=soup(page.content())
            if not response.ok or not doc.select_one('.narrow a[href^="/kategori/"]'):
                raise ValueError(f'{name} sayfa {number} okunamadı')
            visited.add(number)
            for a in doc.select('a.square-mini[href]'):add(a,name)
            for a in doc.select('a[href]'):
                target=urlsplit(a['href'])
                m=re.fullmatch(re.escape(path)+r'(\d+)\.sayfa',target.path)
                if m and int(m[1]) not in visited:
                    pending[int(m[1])]=target.path+'?Expire=false'
        print(name,len(visited),counts[name],flush=True)
    rows=list(records.values())
    if rows:rows[0]['categoryCounts']=counts
    return rows

def municipalities():
    first=links['Yerel Yönetimler']
    found={}
    url=first
    cutoff=dt.date.today()-dt.timedelta(days=60)
    page=1
    while url:
        doc=soup(get(url))
        for row in local(str(doc)):
            found[row['url']]=row
        dates=[dt.date(int(y),months.index(m)+1,int(d)) for d,m,y in re.findall(r'(\d{1,2}) (\w+) (20\d\d)',clean(' '.join(a.get_text(' ',strip=True) for a in doc.select('a[href*=duyuru-]')))) if m in months]
        if any(d<cutoff for d in dates):break
        page+=1
        url=next((first+'/'+str(page) for a in doc.select('a[href]') if urlsplit(a['href']).path.rstrip('/')=='/duyurular/'+str(page)),None)
    return list(found.values())
