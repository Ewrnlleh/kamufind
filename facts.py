"""Extract only labelled dates, application periods and job facts."""
from sources import norm, months, dt, re, no_kpss

MONTHS=[norm(m) for m in months]
DATE=r'\d{1,2} (?:\d{1,2}|'+'|'.join(MONTHS)+r') 20\d{2}\b'

def iso(value):
    day,month,year=value.split()
    try:
        m=int(month) if month.isdigit() else MONTHS.index(month)+1
        return str(dt.date(int(year),m,int(day)))
    except ValueError:return ''

def periods(text):
    s=norm(text)
    ends=set()
    labels=r'(?:son basvuru(?: tarihi| gunu)?|basvuru(?:larin)? (?:bitis|sona erme|son) tarihi)(?: ve saati)?'
    for value in re.findall(labels+r' ('+DATE+')',s):
        if iso(value):ends.add(iso(value))
    ranges=set()
    for m in re.finditer(r'\b('+DATE+r'|\d{1,2}) (?:tarihinden )?(?:[a-z ]{0,18}saat \d{1,2} \d{2}[a-z]* baslayip )?('+DATE+r')',s):
        before=s[max(0,m.start()-135):m.start()]
        after=s[m.end():m.end()+60]
        if not re.search(r'basvuru|adaylar tarafindan|sinava katilabilmek icin',before):continue
        if re.search(r'sinav tarihi|ucreti|itiraz|sonuc|mulakat|yedek|sinavi (?:sozlu|yazili)|sinav\s*$',before[-65:]):continue
        if not re.search('tarih|basla|saat|sona|kadar|kariyer kapisi|yapilacak',after):continue
        a,b=m.groups()
        if ' ' not in a:a+=' '+b.split(' ',1)[1]
        first,last=iso(a),iso(b)
        if first and last and 0<=(dt.date.fromisoformat(last)-dt.date.fromisoformat(first)).days<=90:
            ranges.add((first,last))
    if len(ranges)==1:
        first,last=ranges.pop()
        if not ends or ends=={last}:return first,[last]
    return '',sorted(ends)

def facts(text):
    s=norm(text)
    start,values=periods(text)
    result=dict(start=start,values=values)
    published=re.search('ilan giris ('+DATE+')',s)
    if published:result['published']=iso(published[1])
    methods=[]
    if 'kariyer kapisi' in s:methods.append('Kariyer Kapısı')
    if 'ais osym gov tr' in s:methods.append('ÖSYM AİS')
    if 'e devlet' in s:methods.append('e-Devlet')
    if methods:result['portals']=methods
    if no_kpss(text):result['noKPSS']=True
    result['exams']=sorted(set('KPSS P'+v for v in re.findall(r'kpss ?p ?(\d{1,3})\b',s)))
    return result

def attach(j,info):
    for field in ('portals','exams'):
        if info.get(field):j[field]=sorted(set(j.get(field,[])+info[field]))
    if info.get('noKPSS'):j['noKPSS']=True
    if info.get('published'):j['published']=info['published']
