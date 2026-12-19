from pathlib import Path
p=Path('index.html')
s=p.read_text(encoding='utf8').replace('</style>','''@media(max-width:760px){
 main{display:grid;grid-template-columns:1fr;gap:0}main>div{min-width:0}
 #toggle{float:none;width:100%;justify-content:center;margin:0 0 8px}
 .notice{display:grid;grid-template-columns:1fr 1fr;gap:7px}
 .notice button{justify-content:center}.notice svg{display:block}
 #heading{font-size:18px}.bar select{max-width:42%}
}
#detail .municipal{background:#e5f6f0;color:#006d60;border-radius:8px;font-size:14px;margin:12px 0}
#detail .noticeText{color:#8e500e;background:#fff5e8;padding:12px;border-radius:8px}
</style>''').replace('<button id="notify">','<button id="town">Belediyeler</button><button id="notify">')
p.write_text(s,encoding='utf8')
p=Path('app.js')
s=p.read_text(encoding='utf8').replace("const org=n.includes('belediye')?", "const org=(n+' '+t).includes('belediye')?").replace("$('#mapOpen').innerHTML=", """$('#town').innerHTML=icon('building')+'Belediyeler'
function municipal(){
 if($('dialog').open)$('dialog').close()
 selectMode('all')
 $('#org').value='Belediye'
 render()
}
$('#town').onclick=municipal
$('#mapOpen').innerHTML=""")
s=s.replace("$('#sources').onclick=()=>show('İlan kaynakları',","""$('#sources').onclick=()=>show('İlan kaynakları',
 (feed.status['Yerel Yönetimler']?.failed?'<p class="noticeText">Yerel Yönetimler sayfası son kontrolde yanıt vermedi. Önceki liste korunuyor. Diğer kaynaklardaki belediye ilanlarını da görebilirsin.</p><button class="municipal" onclick="municipal()">Belediye ilanlarını göster →</button>':'')+""")
s=s.replace(" (v.failed?'Son otomatik", """ (v.partial?esc(String(v.partial))+' kayıt için ayrıntılar yenilenemedi. ':'')+
 (v.failed?'Son otomatik""").replace('filter(k=>feed.status[k].failed)','filter(k=>feed.status[k].failed||feed.status[k].partial)')
s=s.replace("$('#heading').innerHTML=", "$('#heading').innerHTML=")
s=s.replace("!j.expired&&j.end","!j.expired&&j.end")
s=s.replace("const status= j","const status= j")
p.write_text(s,encoding='utf8')
p=Path('.scanner/.github/workflows/scan.yml')
s=p.read_text().replace('actions/checkout@v4','actions/checkout@v5').replace('actions/setup-python@v5','actions/setup-python@v6').replace('      - name: Gereksinimler','''      - uses: actions/cache@v4
        id: tools
        with:
          path: |
            .venv
            ~/.cache/ms-playwright
          key: scanner-${{ runner.os }}-py313-${{ hashFiles('requirements.txt') }}
      - name: Gereksinimler''').replace('          pip install -r requirements.txt\n          python -m playwright install chromium --with-deps',"""          python -m venv .venv
          source .venv/bin/activate
          pip install -r requirements.txt
          python -m playwright install chromium --only-shell
          echo "$PWD/.venv/bin" >> "$GITHUB_PATH"""").replace('          git add -- cache.json dates.json',"""          git add -- cache.json dates.json .gazette/v3/*.json""")
p.write_text(s,encoding='utf8')
p=Path('.scanner/prepare.py')
s=p.read_text(encoding='utf8').replace("    summary.append(f", """    if s.get('partial'):result=f"Ayrıntıları eksik {s['partial']} kayıt"
    summary.append(f""")
p.write_text(s,encoding='utf8')
