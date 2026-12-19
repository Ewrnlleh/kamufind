from pathlib import Path
p=Path('index.html')
s=p.read_text(encoding='utf8')
s=s.replace('<main><button','<div id="summary"><span id="summaryCount"></span><button id="checkTime"></button></div><main><button').replace('<div id="list">','<div id="chips"></div><div id="list">')
s=s.replace('</style>','''
body{background:#f5f8fa;-webkit-font-smoothing:antialiased}
.hero{margin-bottom:52px}
#summary{display:flex;width:min(1160px,92%);margin:0 auto 19px;align-items:center;justify-content:space-between;font-size:13px;color:#546c77;gap:6px}
#summaryCount{display:flex;align-items:center;gap:9px}#summaryCount:before{content:"";height:8px;width:8px;border-radius:100%;background:#079681;box-shadow:0 0 0 4px #def3ed;margin-left:5px}
#checkTime{font-weight:500;font-size:13px;color:#48616f;padding:5px}
aside,article{border-color:#dfe8ec;box-shadow:0 2px 5px #15364d03}
article{padding:23px;gap:18px;position:relative}article img,.emblem{width:56px;height:56px}article h3{line-height:1.35;margin:4px 0 13px;font-size:20px;letter-spacing:-.35px}
article .save{padding:8px;border-radius:10px;background:#f4f7f9}article .save.active{background:#e1f6ee}
article .origin{margin-top:16px;padding-top:11px;border-top:1px solid #eff2f4;font-size:13px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;color:#586d7c}
.origin strong{color:#017a6e;font-size:13px}.meta{gap:10px 15px}.badge,.tag{font-size:12px;padding:5px 9px}
.badge.infoDate{background:#ecf3fb;color:#3d6087}.badge.inactive{background:#f1f3f5;color:#596975}.badge.alertDate{background:#fff0dc;color:#904408}
.notice{gap:8px;margin-bottom:18px}.notice button{background:white;border:1px solid #dbe5e8;border-radius:10px;height:37px;color:#345160;gap:6px;padding:7px 12px}
#urgent{border-color:#ffdfb3}.notice button:hover{border-color:#008372}.notice svg,#checkTime svg,#mapOpen svg{width:16px;height:16px}
#criteria input:focus,select:focus,button:focus-visible,article:focus-visible{outline:2px solid #168b81;outline-offset:3px}
#chips{display:flex;flex-wrap:wrap;gap:7px}#chips button{background:#def3ed;color:#006b5e;font-size:13px;border-radius:18px;padding:6px 12px;margin-bottom:12px}
dialog:not(:has(#atlas)){width:min(650px,94%)}dialog{padding:26px;border-radius:20px;box-shadow:0 24px 90px #05233438}
dialog>.row{align-items:flex-start}#title{line-height:1.4;font-size:20px;letter-spacing:-.3px}
#detail .dates{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:18px}
.dates div{background:#f2f6fa;border-radius:10px;padding:12px;font-size:13px;color:#536777}.dates b{display:block;color:#15344a;font-size:15px;margin-top:4px}
#detail .facts{margin-top:14px;line-height:1.6;padding:14px;color:#28594f;font-size:14px}
#detail .rules{padding:0;list-style:none;max-height:235px;overflow:auto}#detail .rules li{padding:10px 12px;background:#f6f8fa;border-radius:10px;font-size:14px}
#detail .rules b{display:block;color:#214052}#detail .rules span{display:block;margin-top:5px;color:#516c79}
#detail a{padding:10px 0;margin-top:8px;border-bottom:1px solid #e6edef}
@media(max-width:760px){
 .hero{margin-bottom:80px}#summary{font-size:11px;margin-bottom:9px;flex-wrap:wrap}#checkTime{font-size:11px}#summaryCount{gap:6px}#summaryCount:before{width:6px;height:6px}#toggle{float:left;height:35px;font-size:13px;background:white;border:1px solid #dbe5e8;border-radius:9px;margin:0 7px 8px 0}aside.open{clear:both;margin-top:12px}.notice{margin:0 0 12px;display:flex;gap:6px;overflow:visible}.notice button{font-size:12px;height:35px;padding:6px 8px}.notice svg{display:none}.bar{clear:both;gap:8px}
 article{padding:14px;gap:10px}article img,.emblem{width:39px;height:39px}article h3{font-size:16px;margin:5px 0 16px}article .save{padding:5px}.origin strong{font-size:12px}article .origin{margin:12px -28px 0 -49px;font-size:12px}.meta{margin-left:-49px;margin-right:-30px;gap:8px}.badge,.tag{font-size:11px}dialog{padding:18px}
}
</style>''')
p.write_text(s,encoding='utf8')
p=Path('app.js')
s=p.read_text(encoding='utf8')
s=s.replace('const paths={',"""const paths={
 bell:'M6 9a6 6 0 0 1 12 0q0 6 3 8H3q3-2 3-8m4 11q2 2 4 0',
 clock:'M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0M12 6v6l4 2',
 map:'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15',""")
s=s.replace("const expired=!!j.end&&j.end<today","const expired=!!j.historical||!!j.end&&j.end<today").replace("const status=expired?", "const status=j.historical?'Eski duyuru':expired?")
s=s.replace("...j.roles,...j.cities","...j.roles,...(j.exams||[]),...j.cities")
s=s.replace("$('#urgent').textContent=", """$('#summaryCount').textContent=Object.keys(feed.status).length+' kaynak · '+jobs.filter(j=>!j.expired).length+' kayıt'
$('#checkTime').innerHTML=icon('clock')+'Son tarama · '+new Date(feed.updated).toLocaleString('tr',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'Europe/Istanbul'})
$('#checkTime').onclick=()=>$('#sources').click()
$('#mapOpen').innerHTML=icon('map')+'Haritadan şehir seç'
$('#follow').innerHTML=icon('save')+'Aramayı takip et'
$('#urgent').innerHTML=icon('clock')+""")
s=s.replace(" if(criterion.city)$('#heading').append(' · '+criterion.city)", """ $('#chips').replaceChildren()
 for(const [id,value] of Object.entries(criterion)){
  for(const term of [value].flat().filter(Boolean)){
   const chip=document.createElement('button')
   chip.textContent=(id==='noKPSS'?'KPSS’siz':id==='score'?'KPSS '+term:term)+' ×'
   chip.onclick=()=>{
    if(groups[id])document.querySelectorAll('aside input[name='+id+']').forEach(x=>{if(x.value===term)x.checked=false})
    else if(id==='noKPSS'){$('#noKPSS').checked=false;$('#score').disabled=false}
    else $('#'+id).value=''
    render()
   }
   $('#chips').append(chip)
  }
 }""")
s=s.replace(" const sources=Object.keys(j.sources)", """ const days=j.end?(Date.parse(j.end)-Date.parse(today))/86400000:null
 const badge=closing(j)?(days===0?'Bugün son gün':days===1?'Yarın son gün':days+' gün kaldı'):j.status
 const tone=closing(j)||j.warnings?'alertDate':j.start>today?'infoDate':j.status!=='Başvuruya açık'?'inactive':''
 const sources=Object.keys(j.sources)""")
s=s.replace("${j.status==='Başvuruya açık'?'':'soon'}\">${j.status}","${tone}\">${badge}")
s=s.replace('<p class="origin">${esc(sources[0])}','<p class="origin"><span>${esc(sources[0])}').replace("j.cities.join(', ')):''}</p></div>","j.cities.join(', ')):''}</span><strong>İlanı incele →</strong></p></div>")
s=s.replace("const fields=[","const fields=[['Başvuru metninde geçen portallar',j.portals||[]],['KPSS puan türleri',j.exams||[]],")
a=s.index('<p>Başvuru başlangıcı')
b=s.index(' ${j.dateSources?',a)
s=s[:a]+"""<div class="dates"><div>Başvuru başlangıcı<b>${j.start?date(j.start):'Belirtilmemiş'}</b></div><div>Son başvuru<b>${j.end?date(j.end):'Belirtilmemiş'}</b></div></div>
 ${j.historical?'<p>Bu duyuru '+date(j.published)+' tarihinde yayımlandı. Son tarih doğrulanamadığı ve yayın üzerinden bir yıldan fazla geçtiği için arşivde.</p>':''}
 ${j.rules?.length?'<h4>Kadrolara göre koşullar</h4><ul class="rules">'+j.rules.map(([role,education,tests])=>'<li><b>'+esc(role)+'</b><span>'+esc([...education,...tests].join(' · '))+'</span></li>').join('')+'</ul>':''}
"""+s[b:]
s=s.replace("$('#notify').textContent=enabled?'Bildirimler açık · Kapat':'Bildirimleri aç'","$('#notify').innerHTML=icon('bell')+(enabled?'Bildirimleri kapat':'Bildirimleri aç')").replace("j=>(!j.end||j.end>=today)","j=>!j.historical&&(!j.end||j.end>=today)")
p.write_text(s,encoding='utf8')
