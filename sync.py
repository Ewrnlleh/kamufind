import re, html, json, datetime as dt, urllib.request, pathlib, concurrent.futures, sys, os
from urllib.parse import urljoin
root=pathlib.Path(__file__).parent
base='https://kamuilan.sbb.gov.tr/'
months='Ocak Şubat Mart Nisan Mayıs Haziran Temmuz Ağustos Eylül Ekim Kasım Aralık'.split()
def get(url):
    with urllib.request.urlopen(url,timeout=20) as r:
        return r.read()
def clean(s):
    return ' '.join(html.unescape(s).split())
def parse(source):
    today=dt.date.today()
    data=[]
    rows=source.split('id="nav2"')[1].split('</ul>')[0]
    for link,logo,name,title,dates in re.findall(r"href='(ilanDetay[^']+)'[^>]*><div><img[^>]*src='([^'#]+)[^']*'/><p class='alt_p1'>(.*?)</p><p class='alt_p2'>(.*?)<em[^>]*>(.*?)</em>",rows,re.S):
        if 'İPTAL' in title or '<' in title: continue
        dates=re.findall(r'(\d+)\s+([^\W\d]+)',clean(dates))
        if len(dates)!=2: continue
        (a,b),(c,d)=dates
        m,n=months.index(b)+1,months.index(d)+1
        y=today.year+(today.month-m>6)-(m-today.month>6)
        start=dt.date(y,m,int(a))
        end=dt.date(y+(n<m),n,int(c))
        if end<today: continue
        data.append(dict(name=clean(name),title=clean(title),start=str(start),end=str(end),url=urljoin(base,link),logo=urljoin(base,logo)))
    if not data: raise ValueError('İlanlar okunamadı')
    return data
def download(url):
    path=root/'logos'/url.split('/')[-1]
    if path.exists(): return
    try:
        raw=get(url)
        if raw.startswith((b'\x89PNG',b'\xff\xd8',b'GIF')): path.write_bytes(raw)
    except OSError: print('Logo yok',url)
if __name__=='__main__':
    from aggregate import refresh
    refresh()
