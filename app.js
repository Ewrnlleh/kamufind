const $=s=>document.querySelector(s)
const paths={
 clock:'M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0M12 6v6l4 2',
 map:'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15',
 building:'M2 9L12 3l10 6H2M5 12v6m5-6v6m4-6v6m5-6v6M2 21h20',
 save:'M5 21V4q0-2 2-2h10q2 0 2 2v17l-7-5z',
 link:'M14 3h7v7m0-7L10 14m0-10H5q-2 0-2 2v13q0 2 2 2h13q2 0 2-2v-5',
 filter:'M3 6h4m4 0h10M3 17h10m4 0h4M7 6a2 2 0 1 0 4 0a2 2 0 1 0-4 0m6 11a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
 star:'M12 3l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.4 6.3 20.5l1.2-6.4L2.8 9.7l6.4-.8z',
 search:'M17 17l5 5M18 10a8 8 0 1 1-16 0a8 8 0 1 1 16 0'
}
const icon=k=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[k]}"/></svg>`
document.querySelectorAll('[data-icon]').forEach(i=>i.outerHTML=icon(i.dataset.icon))
const norm=s=>String(s??'').toLocaleLowerCase('tr').normalize('NFD').replace(/\p{M}/gu,'').replaceAll('ı','i')
const searchTokens=s=>norm(s).match(/[a-z0-9]+/g)||[]
function readLocal(key,fallback){
 try {
  const value=JSON.parse(localStorage.getItem(key)||'null')
  return Array.isArray(value)?value:fallback
 } catch {return fallback}
}
function writeLocal(key,value){
 try {localStorage.setItem(key,JSON.stringify(value))}catch{}
}
const pretty=s=>s.toLocaleLowerCase('tr').replace(/(^|[ (/.-])\p{L}/gu,x=>x.toLocaleUpperCase('tr')).replaceAll(' Ve ',' ve ')
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const date=s=>new Date(s+'T12:00').toLocaleDateString('tr',{day:'numeric',month:'long',year:'numeric'})
const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Istanbul'})
const identity=j=>j.sources.SBB?[j.name,j.title,j.end].join('|'):j.url.replace(/^https:\/\/www\.memurlar\.net\/ilan\/(?=\d+\/)/,'https://ilan.memurlar.net/ilan/')+(j.sources.MSB?j.title:'')
function publicationDate(job){
 const gazette=(job.sources['Resmî Gazete']||'').match(/^https:\/\/(?:www\.)?resmigazete\.gov\.tr\/ilanlar\/eskiilanlar\/(\d{4})\/(\d{2})\/\1\2(\d{2})-\d+(?:-\d+)*\.(?:pdf|htm)(?:[?#]|$)/i)
 for(const value of [job.published,gazette?.slice(1).join('-')]){
   if(!/^\d{4}-\d{2}-\d{2}$/.test(value||''))continue
   const stamp=new Date(value+'T00:00:00Z')
   if(Number.isFinite(stamp.getTime())&&stamp.toISOString().slice(0,10)===value)return value
 }
 return ''
}
// A university or municipality named after a province is in that province.
const provinceNames=Object.keys(window.provinces).map(name=>[norm(name),name])
function localCity(name){
 const n=norm(name)
 if(!/universite|belediye/.test(n))return []
 return provinceNames.filter(([p])=>n.startsWith(p+' ')).map(([,name])=>name)
}
function prepare(j,i){
 const t=norm(j.title),n=norm(j.name)
 j={...j,roles:j.roles||[],cities:j.cities?.length?j.cities:localCity(j.name),scores:j.scores||[],education:j.education||[]}
 const type=/ogretim|arastirma gorevlisi/.test(t)?'Akademik':t.includes('isci')?'İşçi':t.includes('sozlesmeli')?'Sözleşmeli Personel':/memur|itfaiye|uzman yardimci|mufettis/.test(t)?'Memur':j.kind||'Diğer'
 const org=(n+' '+t).includes('belediye')?'Belediye':n.includes('universite')?'Üniversite':n.includes('bakanli')?'Bakanlık':'Diğer kurumlar'
 const short=j.title.replace(j.name,'').trim().replace(/^\d+\s*(?:KİŞİLİK\s+)?/,'').replace(/\s*(?:ALACAK|ALICAK|ALINACAK)(?:TIR)?\.?$/i,'').trim()
 const role=j.sources.SBB?pretty(short||'Personel')+(/alimi|temini|ilani/.test(norm(short))?'':' Alımı'):j.title
 const expired=!!j.cancellation||!!j.historical||!!j.end&&j.end<today
 const status=j.cancellation?'İptal edildi':j.historical?'Eski duyuru':expired?'Süresi doldu':j.notice?'Duyuru':j.positionDeadlines?.length?'Kadroya göre tarih':j.dateSources&&!j.end?'Tarihler farklı':j.warnings?'Duyuruyu kontrol et':!j.end?'Tarih belirsiz':j.start>today?'Yakında başlayacak':!j.start?'Başlangıç belirsiz':'Başvuruya açık'
 return {...j,i,type,org,role,status,expired,publishedOn:publicationDate(j),key:identity(j),keys:[identity(j),...(j.formerKeys||[])],search:searchTokens([n,t,type,j.memTitle||'',...(j.categories||[]),...j.roles,...(j.exams||[]),...j.cities,...Object.keys(j.sources)].join(' ')).join(' ')}
}
const jobs=feed.jobs.map(prepare)
const jobKeys=new Set(jobs.map(j=>j.key))
// A joined card also answers to the keys of the cards it replaced: its source addresses.
// An address used by several cards is ambiguous and never resolves, unless only one is still open.
const addressKey=url=>identity({url,sources:{}})
const addressKeys=j=>Object.entries(j.sources).filter(([name])=>name!=='SBB'&&name!=='MSB').map(([,url])=>addressKey(url))
const addressOwners=new Map()
for(const j of jobs)for(const key of new Set(addressKeys(j)))addressOwners.set(key,[...(addressOwners.get(key)||[]),j])
for(const [key,cards] of addressOwners){
 const open=cards.filter(j=>!j.expired),owner=cards.length===1?cards[0]:open.length===1?open[0]:null
 if(owner&&!jobKeys.has(key))owner.keys.push(key)
}
const groups={type:['Alım türü','Memur','Sözleşmeli Personel','İşçi','Akademik','Diğer'],status:['Başvuru durumu','Başvuruya açık','Yakında başlayacak','Başlangıç belirsiz','Tarih belirsiz','Duyuruyu kontrol et','Duyuru','Tarihler farklı','Kadroya göre tarih']}
function options(id,values){
 for(const o of [...new Set(values)].sort((a,b)=>a.localeCompare(b,'tr')))$(id).add(new Option(o,o))
}
options('#org',jobs.map(j=>j.org))
options('#quickType',groups.type.slice(1))
options('#src',Object.keys(feed.status))
const memcat=$('#memcat')
for(const [name,count] of Object.entries(feed.status['Memurlar.net']?.categories||{})){
 memcat.add(new Option(name+' ('+count+')',name))
}
options('#city',Object.keys(window.provinces))
const educationLevels=['İlköğretim','Lise','Ön lisans','Lisans']
const usedLevels=new Set(jobs.flatMap(j=>j.education))
for(const level of [...educationLevels,...[...usedLevels].filter(x=>!educationLevels.includes(x))])if(usedLevels.has(level))$('#education').add(new Option(level,level))
// İŞKUR worker forms state the lowest level accepted. Other sources name the exact level of a position.
const lowestEducation=j=>j.sources['İŞKUR']&&j.type==='İşçi'&&!j.rules?.length?educationLevels.find(level=>j.education.includes(level)):''
const educationFits=(j,wanted)=>{
 if(j.education.includes(wanted))return true
 const lowest=lowestEducation(j)
 return Boolean(lowest)&&educationLevels.indexOf(lowest)<educationLevels.indexOf(wanted)
}
const closing=j=>!j.expired&&!j.notice&&!j.warnings&&!j.positionDeadlines?.length&&j.end&&Date.parse(j.end)-Date.parse(today)<=3*86400000
$('#checkTime').textContent='Liste güncellemesi '+new Date(feed.updated).toLocaleString('tr',{day:'numeric',month:'long',hour:'2-digit',minute:'2-digit',timeZone:'Europe/Istanbul'})
$('#mapOpen').innerHTML=icon('map')+'<span>Harita</span>'
$('#urgent').onclick=()=>{
 const filters=selection(),sort=$('#sort').selectedIndex
 filters.deadline=''
 if(mode==='urgent')selectMode(urgentReturnMode,{filters,sort})
 else{
   urgentReturnMode=mode
   selectMode('urgent',{filters,sort})
 }
}
$('#applicationReminders').onclick=openApplicationReminders
const saved=new Set(readLocal('kamufind',[]).filter(x=>typeof x==='string'))
const pageSize=20
let mode='all',limit=pageSize
let urgentReturnMode='all'
let legacyProfession=''
const viewSettings=new Map()
const searchParamsByField={
 query:'q',org:'kurum',city:'sehir',education:'egitim',score:'kpss',
 src:'kaynak',memcat:'kategori',deadline:'sonbasvuru'
}
const filterFields=Object.keys(searchParamsByField)
const sortParams=['','son-tarih','kontenjan','en-yeni']
const listingModes={'arsiv':'archive','yakinda-kapananlar':'urgent'}
let resultRows=[], jobBrowse=null
const dialog=$('dialog')
const previousJob=$('#previousJob'), nextJob=$('#nextJob')
function selectMode(next,settings={}){
 viewSettings.set(mode,{filters:selection(),sort:$('#sort').selectedIndex})
 const previous=viewSettings.get(next)
 const filters=settings.filters??previous?.filters??{}
 const sort=settings.sort??previous?.sort??0
 mode=next
 $('#urgent').setAttribute('aria-pressed',String(mode==='urgent'))
 const activeTab=['urgent','news'].includes(mode)?'all':mode
 for(const b of document.querySelectorAll('nav button')){
  b.classList.toggle('active',b.id===activeTab)
  if(b.id===activeTab)b.setAttribute('aria-current','true')
  else b.removeAttribute('aria-current')
 }
 $('#filters').innerHTML=Object.entries(groups).map(([k,[label,...values]])=>{
  if(k==='type'||(k==='status'&&mode==='archive'))return ''
  return '<fieldset><legend>'+label+'</legend>'+values.map(v=>`<label><input type="checkbox" name="${k}" value="${v}">${v}</label>`).join('')+'</fieldset>'
 }).join('')
 setFilters(filters)
 $('#sort').selectedIndex=sort
 render()
}
function setFilters(values={}){
 for(const id of filterFields)$('#'+id).value=values[id]??''
 if(mode==='archive')$('#deadline').value=''
 legacyProfession=values.profession||''
 $('#cityStrict').checked=Boolean(values.city&&values.cityStrict)
 $('#quickType').value=values.type?.[0]||''
 $('#noKPSS').checked=Boolean(values.noKPSS)
 $('#showUnknown').checked=Boolean(values.unknown)
 $('#score').disabled=$('#noKPSS').checked
 for(const input of document.querySelectorAll('aside input[name=status]'))input.checked=Boolean(values.status?.includes(input.value))
}
function clearFilters(){
 setFilters()
 render()
}
function readSearchUrl(){
 const params=new URLSearchParams(location.search)
 const filters={}
 for(const id of filterFields)filters[id]=params.get(searchParamsByField[id])||''
 filters.profession=params.get('meslek')||''
 filters.cityStrict=params.get('sehirkesin')==='1'
 filters.noKPSS=params.get('kpsssiz')==='1'
 filters.unknown=params.get('eksik')==='1'
 if(filters.noKPSS)filters.score=''
 filters.type=[params.get('tur')].filter(Boolean)
 filters.status=params.getAll('durum')
 const view=params.get('gorunum')
 return {
   mode:Object.hasOwn(listingModes,view)?listingModes[view]:'all',
   filters,
   sort:Math.max(0,sortParams.indexOf(params.get('sira')))
 }
}
function updateSearchUrl(filters,sort){
 if(!/^https?:$/.test(location.protocol))return
 const url=new URL(location.href)
 const params=url.searchParams
 for(const id of filterFields){
   const key=searchParamsByField[id]
   if(filters[id])params.set(key,filters[id])
   else params.delete(key)
 }
 for(const key of ['meslek','sehirkesin','kpsssiz','eksik','tur','durum','sira','gorunum'])params.delete(key)
 if(filters.cityStrict)params.set('sehirkesin','1')
 if(filters.profession)params.set('meslek',filters.profession)
 if(filters.noKPSS)params.set('kpsssiz','1')
 if(filters.unknown)params.set('eksik','1')
 if(filters.type.length)params.set('tur',filters.type[0])
 for(const value of filters.status)params.append('durum',value)
 if(sortParams[sort])params.set('sira',sortParams[sort])
 const view=Object.keys(listingModes).find(key=>listingModes[key]===mode)
 if(view)params.set('gorunum',view)
 if(url.href!==location.href)history.replaceState(history.state,'',url)
}
function inMode(j){
 if(mode==='reviewedList')return isReviewed(j)
 if(mode==='saved')return favorite(j)||Boolean(jobTracking(j))
 if(isReviewed(j))return false
 return mode==='urgent'?closing(j):mode==='archive'?j.expired:mode==='news'?fresh.includes(j.key):!j.expired
}
function render(reset=true){
 if(reset)limit=pageSize
 const source=$('#src').value
 memcat.hidden=source!=='Memurlar.net'
 if(memcat.hidden)memcat.value=''
 const criterion=selection()
 $('#deadlineFilter').hidden=mode==='archive'
 $('#cityOptions').hidden=!criterion.city
 const scoreError=$('#scoreError')
 const invalidScore=!$('#score').disabled&&$('#score').value.trim()!==''&&!validScore($('#score').value)
 scoreError.hidden=!invalidScore
 scoreError.textContent=invalidScore?'0 ile 100 arasında bir puan gir. Örnek: 82,5. Puan filtresi şu anda uygulanmıyor.':''
 $('#score').setAttribute('aria-invalid',String(invalidScore))
 $('#urgent').hidden=!['all','urgent'].includes(mode)
 const matching=jobs.filter(j=>matches(j,criterion))
 const rows=matching.filter(inMode)
 renderTypeTabs(criterion)
 renderFilterState(criterion,rows.length)
 const sort=$('#sort').selectedIndex
 updateSearchUrl(criterion,sort)
 if(sort===1||(sort===0&&mode==='urgent'))rows.sort((a,b)=>(a.end||'9999').localeCompare(b.end||'9999'))
 if(sort===2)rows.sort((a,b)=>b.count-a.count)
 if(sort===3)rows.sort((a,b)=>b.publishedOn.localeCompare(a.publishedOn))
 if(sort===0&&mode==='archive')rows.sort((a,b)=>(b.end||b.publishedOn).localeCompare(a.end||a.publishedOn))
 if(sort===0&&mode==='saved')rows.sort((a,b)=>Number(a.expired)-Number(b.expired)||(a.end||'9999').localeCompare(b.end||'9999'))
 const cityUnknown=criterion.city?rows.filter(j=>!j.cities.length).length:0
 if(cityUnknown)rows.sort((a,b)=>Number(!a.cities.length)-Number(!b.cities.length))
 $('#cityNote').textContent=cityUnknown?(rows.length-cityUnknown?'Önce '+criterion.city+' için '+(rows.length-cityUnknown)+' ilan, ardından':criterion.city+' için eşleşen ilan yok,')+' şehri belirtilmeyen '+cityUnknown+' ilan gösteriliyor.':''
 $('#urgent').innerHTML=icon('clock')+'<span>Son 3 gün · '+matching.filter(j=>!isReviewed(j)&&closing(j)).length+'</span>'
 resultRows=rows
 const reminderCount=upcomingApplications().length
 const reminderButton=$('#applicationReminders')
 reminderButton.hidden=!reminderCount
 reminderButton.textContent='Son başvuru hatırlatmaları · '+reminderCount
 const unavailable=renderUnavailableApplications()
 $('#heading').innerHTML=({all:'Güncel ilanlar',archive:'Arşiv',urgent:'3 gün içinde kapanan ilanlar',saved:'Kaydettiklerim',news:'Yeni ilanlar',reviewedList:'İncelenenler'})[mode]+' <small>'+(rows.length+unavailable)+' ilan</small>'
 $('#chips').replaceChildren()
 for(const [id,value] of Object.entries(criterion)){
  for(const term of [value].flat().filter(Boolean)){
   const chip=document.createElement('button')
   chip.className='filter-chip'
   chip.type='button'
   const label=id==='noKPSS'?'KPSS’siz':id==='unknown'?'Bilgisi eksik olanlar dahil':id==='cityStrict'?'Şehir bilgisi olanlar':id==='deadline'?$('#deadline').selectedOptions[0].textContent:id==='score'?'KPSS '+term:term
   chip.textContent=label+' ×'
   chip.setAttribute('aria-label',label+' filtresini kaldır')
   chip.onclick=()=>{
    const index=[...$('#chips').children].indexOf(chip)
    const restoreFocus=document.activeElement===chip
    if(id==='type')$('#quickType').value=''
    else if(groups[id])document.querySelectorAll('aside input[name='+id+']').forEach(x=>{if(x.value===term)x.checked=false})
    else if(id==='noKPSS'){$('#noKPSS').checked=false;$('#score').disabled=false}
    else if(id==='unknown')$('#showUnknown').checked=false
    else if(id==='cityStrict')$('#cityStrict').checked=false
    else if(id==='profession')legacyProfession=''
    else $('#'+id).value=''
    render()
    if(restoreFocus){
      const next=$('#chips').children
      const target=next[Math.min(index,next.length-1)]
      if(target)target.focus({preventScroll:true})
      else $('#query').focus()
    }
   }
   $('#chips').append(chip)
  }
 }
 if(rows.length+unavailable>0&&$('#chips').childElementCount){
   const clear=document.createElement('button')
   clear.className='clear-filters'
   clear.textContent='Filtreleri temizle'
   clear.onclick=()=>{clearFilters();$('#query').focus()}
   $('#chips').append(clear)
 }
 $('#more').hidden=limit>=rows.length
 const firstUnknown=cityUnknown?rows.length-cityUnknown:-1
 $('#list').innerHTML=rows.slice(0,limit).map((j,n)=>(n===firstUnknown?'<h3 class="group">Şehri belirtilmeyen ilanlar <small>'+cityUnknown+'</small></h3>':'')+jobCard(j,criterion,source,sort)).join('')
 renderFollow(criterion)
 renderEmptyResults(rows.length+unavailable)
}
function renderTypeTabs(criterion){
 const pool=jobs.filter(j=>inMode(j)&&matches(j,{...criterion,type:[]}))
 const selected=criterion.type[0]||''
 $('#typeTabs').innerHTML=['',...groups.type.slice(1)].map(type=>{
  const count=type?pool.filter(j=>j.type===type).length:pool.length
  return `<button type="button" data-type="${type}" aria-pressed="${type===selected}">${type?typeLabels[type]||type:'Tümü'} <small>${count}</small></button>`
 }).join('')
}
const typeLabels={'Sözleşmeli Personel':'Sözleşmeli'}
function renderFilterState(criterion,count){
 const active=[criterion.education,criterion.score,criterion.noKPSS,criterion.org,criterion.deadline,criterion.src,criterion.memcat,...criterion.status].filter(Boolean).length
 $('#toggle').innerHTML=icon('filter')+'Filtreler'+(active?' <span class="count">'+active+'</span>':'')
 $('#showResults').textContent=count?count+' ilanı göster':'Sonuçlara dön'
 const fields=[criterion.score&&'KPSS puanı',criterion.education&&'eğitim'].filter(Boolean)
 $('#unknownOption').hidden=!fields.length
 const missing=fields.length&&!criterion.unknown?jobs.filter(j=>inMode(j)&&matches(j,{...criterion,unknown:true})).length-count:0
 $('#unknownNotice').hidden=!missing
 if(missing)$('#unknownText').textContent=missing+' ilanda '+fields.join(' veya ')+' bilgisi yok, bu yüzden gizlendi. Bu ilanlar sana uygun olabilir.'
}
// A countdown is shown only when one reliable deadline covers the whole listing.
const countdown=j=>{
 if(!j.end||j.expired||j.notice||j.warnings||j.positionDeadlines?.length)return ''
 return daysText(j.end)
}
function renderFollow(criterion){
 const rules=currentSearches()
 const unsaved=ruleName(criterion)&&!rules.some(rule=>searchKey(rule)===searchKey(criterion))
 $('#follow').innerHTML=icon('star')+'<span>'+(unsaved?'Aramayı kaydet':'Kayıtlı aramalar'+(rules.length?' <span class="follow-count">· '+rules.length+'</span>':''))+'</span>'
}
const daysText=end=>{
 const days=(Date.parse(end)-Date.parse(today))/86400000
 return days===0?'Bugün son gün':days===1?'Yarın son gün':days+' gün kaldı'
}
const shortDate=s=>new Date(s+'T12:00').toLocaleDateString('tr',{day:'numeric',month:'short',...(s.slice(0,4)===today.slice(0,4)?{}:{year:'numeric'})})
function cardTitle(j,source){
 // İŞKUR gives every listing the same title, so the employer is what tells them apart.
 if(norm(j.title)==='kurum disi kamu isci alimi')return [pretty(j.name.replace(/\s*\(İşçi\)\s*$/i,'')),'İşçi alımı']
 return [(source==='Memurlar.net'&&j.memTitle?j.memTitle:j.role).replace(/\s*\(İşçi Alımı\)$/,''),institution(j)]
}
// Some names carry the advert's date at the end.
const institution=j=>pretty(j.name.replace(/[\s.-]*\d{1,2}\.\d{1,2}\.\d{2,4}\s*$/,''))
function roleSummary(j,title){
 const shown=norm(title)
 const names=[...new Map(j.roles.map(role=>[norm(role).trim(),pretty(role.trim())])).values()].filter(role=>!shown.includes(norm(role)))
 return names.length?names.slice(0,3).join(', ')+(names.length>3?' ve '+(names.length-3)+' kadro daha':''):''
}
function jobCard(j,criterion,source,sort){
 const checked=isReviewed(j), left=countdown(j)
 const [title,subtitle]=cardTitle(j,source)
 const roles=roleSummary(j,title)
 const tone=j.warnings?'alertDate':j.start>today?'infoDate':j.status==='Başvuruya açık'?'openDate':'inactive'
 const badge=['Başlangıç belirsiz','Tarih belirsiz'].includes(j.status)?'':j.status
 const facts=[
  typeLabels[j.type]||j.type,
  j.count?j.count.toLocaleString('tr')+' kişi':'',
  j.cities.length?(j.cities.length>2?j.cities.length+' şehir':j.cities.join(', ')):'',
  j.noKPSS?'KPSS muafiyeti':'',
  j.start>today?'Başlangıç '+shortDate(j.start):'',
  sort===3&&j.publishedOn?'Yayın '+shortDate(j.publishedOn):''
 ].filter(Boolean)
 const unknown=[
  criterion.city&&!j.cities.length?'Şehir belirtilmemiş':'',
  criterion.score&&!j.noKPSS&&!j.scores.length?'KPSS puanı belirtilmemiş':'',
  criterion.education&&!j.education.length?'Eğitim belirtilmemiş':criterion.education&&!j.education.includes(criterion.education)?'En az '+lowestEducation(j).toLocaleLowerCase('tr'):''
 ].filter(Boolean)
 return `<article class="${checked?'reviewed':''}" data-id="${j.i}">
 <div class="logo">${j.logo?`<img src="logos/${esc(j.logo.split('/').pop())}" alt="" onerror="this.hidden=true;this.nextElementSibling.hidden=false">`:''}<span class="emblem" ${j.logo?'hidden':''}>${icon('building')}</span></div>
 <div class="info"><h3><button type="button" class="open-job" aria-haspopup="dialog">${esc(title)}</button></h3><p>${esc(subtitle)}</p>${roles?'<p class="roles">'+esc(roles)+'</p>':''}
 <div class="meta">${facts.map(f=>'<span class="fact">'+esc(f)+'</span>').join('')}${source?`<span class="fact">${esc(source)}</span>`:''}${badge?`<span class="badge ${tone}">${badge}</span>`:''}${unknown.map(u=>'<span class="badge inactive">'+u+'</span>').join('')}</div>
 ${mode==='saved'?applicationSummary(j,jobTracking(j)):''}</div>
 <div class="due ${closing(j)?'soon':''}">${left?'<b>'+left+'</b>':''}${j.end?`<span>${j.positionDeadlines?.length?'En geç':'Son'} <time datetime="${esc(j.end)}">${shortDate(j.end)}</time></span>`:'<span>Son tarih belirtilmemiş</span>'}</div>
 <div class="actions"><button type="button" class="review-toggle" aria-pressed="${checked}" title="İncelediğin ilanı listeden ayır">İncelendi</button><button type="button" class="save ${favorite(j)?'active':''}" aria-label="İlanı kaydet" title="İlanı kaydet" aria-pressed="${favorite(j)}">${icon('save')}</button></div></article>`
}
function renderEmptyResults(count){
 const empty=$('#emptyResults')
 empty.hidden=count>0
 empty.replaceChildren()
 if(count)return
 const title=document.createElement('h3')
 const message=document.createElement('p')
 const action=document.createElement('button')
 action.type='button'
 if(mode==='saved'&&reviewUser&&!accountReady){
   title.textContent=accountLoading?'Kaydedilenler yükleniyor…':'Kaydedilenler yüklenemedi'
   action.textContent='Hesabımı aç'
   action.hidden=accountLoading
   action.onclick=openReviewAccount
 }else if(mode==='saved'&&!jobs.some(inMode)){
   title.textContent='Henüz kaydedilmiş ilan yok'
   message.textContent='İlanları yer imi düğmesiyle kaydedebilirsin.'
   action.textContent='İlanlara dön'
   action.onclick=()=>{selectMode('all');$('#heading').focus()}
 }else if($('#chips').childElementCount){
   title.textContent='Bu aramayla eşleşen ilan yok'
   message.textContent='Daha kısa bir kelime dene, bir filtreyi kaldır veya hepsini temizle.'
   action.textContent='Filtreleri temizle'
   action.onclick=()=>{clearFilters();$('#heading').focus()}
 }else{
   title.textContent='Gösterilecek ilan yok'
   action.textContent='İlanlara dön'
   action.onclick=()=>{selectMode('all');$('#heading').focus()}
   if(mode==='all')action.hidden=true
 }
 empty.append(title)
 if(message.textContent)empty.append(message)
 if(!action.hidden)empty.append(action)
}
function show(title,body,jobDetail=false){
 $('#title').textContent=title
 $('#detail').innerHTML=body
 dialog.classList.toggle('job-detail',jobDetail)
 $('#jobNavigation').hidden=!jobDetail||!jobBrowse
 if(!dialog.open)dialog.showModal()
 dialog.scrollTop=0
 $('#detail').scrollTop=0
}
$('#closeDialog').onclick=()=>dialog.close()
function moveJob(step){
 const index=jobBrowse.index+step
 const job=jobBrowse.rows[index]
 if(!job)return
 jobBrowse.index=index
 showJob(job)
 const direction=step<0?previousJob:nextJob
 const other=step<0?nextJob:previousJob
 const focusButton=direction.disabled?other:direction
 focusButton.focus()
}
previousJob.onclick=()=>moveJob(-1)
nextJob.onclick=()=>moveJob(1)
dialog.addEventListener('keydown',e=>{
 if($('#jobNavigation').hidden||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.target.closest('input,select,textarea,[contenteditable]'))return
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
   e.preventDefault()
   moveJob(e.key==='ArrowLeft'?-1:1)
 }
})
dialog.addEventListener('close',()=>{
 if(dialog.open||!jobBrowse)return
 const {rows,index}=jobBrowse
 jobBrowse=null
 if(!dialog.classList.contains('job-detail'))return
 const currentIndex=resultRows.indexOf(rows[index])
 const returnIndex=currentIndex<0?Math.min(index,resultRows.length-1):currentIndex
 if(returnIndex>=limit){
   limit=Math.ceil((returnIndex+1)/pageSize)*pageSize
   render(false)
 }
 const cardButton=$(`article[data-id="${resultRows[returnIndex]?.i}"] .open-job`)
 const target=cardButton||$('#query')
 target.focus({preventScroll:true})
 target.scrollIntoView({block:'nearest'})
})
const link=(name,url)=>{
 let target
 try { target=new URL(url) }catch{return ''}
 if(target.protocol!=='https:')return ''
 if(target.hostname==='ilan.memurlar.net'){
   target.hostname='www.memurlar.net'
   if(target.pathname==='/')target.pathname='/ilan/'
   else if(target.pathname.startsWith('/kategori/'))target.pathname='/ilankategori/'+target.pathname.slice('/kategori/'.length).replace(/\/$/,'')
 }
 url=target.href
 return `<a target="_blank" rel="noopener noreferrer" href="${esc(url)}">${esc(name)} ${icon('link')}</a>`
}
const officialSources=['Resmî Gazete','Kariyer Kapısı','SBB','İŞKUR','İlan.gov.tr','Yerel Yönetimler','MSB','ÖSYM']
function officialLink(sources){
 let official=''
 let officialName=''
 for(const name of officialSources){
   if(name==='SBB')continue
   official=link('Resmî ilanı aç · '+name,sources[name])
   if(official){officialName=name;break}
 }
 if(!official&&sources.SBB){
   official=link('SBB ilan listesini aç','https://kamuilan.sbb.gov.tr/')
   officialName='SBB'
 }
 return {official,officialName}
}
function jobSourceLinks(sources){
 const {official,officialName}=officialLink(sources)
 const others=Object.entries(sources)
   .filter(([name])=>name!==officialName)
   .map(([name,url])=>name==='SBB'?link('SBB ilan listesi','https://kamuilan.sbb.gov.tr/'):link(name,url)).join('')
 return {official:official?'<div class="job-sources"><div class="official-source">'+official+'</div></div>':'',
  others:others?'<div class="job-sources" aria-label="Diğer kaynaklar">'+others+'</div>':''}
}
function openSharedJob(){
 const key=new URLSearchParams(location.hash.slice(1)).get('ilan')
 if(!key)return
 const job=jobs.find(j=>j.keys.includes(key))
 jobBrowse=null
 if(job)showJob(job)
 else show('İlan bulunamadı','<p>Bu bağlantıdaki ilan mevcut listede bulunmuyor. İlanları aramaya devam edebilirsin.</p>')
}
$('#unavailableApplications').onclick=removeUnavailableApplication
$('#list').onclick=async e=>{
 const card=e.target.closest('article')
 if(!card)return
 const j=jobs[card.dataset.id]
 const reviewButton=e.target.closest('.review-toggle')
 if(reviewButton){
   const restoreFocus=document.activeElement===reviewButton
   const view=mode
   const nextCard=card.nextElementSibling||card.previousElementSibling
   reviewButton.disabled=true
   await toggleReview(j)
   reviewButton.disabled=false
   const focusButton=document.querySelector(`article[data-id="${j.i}"] .review-toggle`)
    ||document.querySelector(`article[data-id="${nextCard?.dataset.id}"] .review-toggle`)
   if(restoreFocus&&mode===view&&!dialog.open&&(document.activeElement===document.body||document.activeElement===reviewButton)){
     (focusButton||$('#heading')).focus({preventScroll:true})
   }
   return
 }
 const saveButton=e.target.closest('.save')
 if(saveButton){
   const restoreFocus=document.activeElement===saveButton
   const view=mode
   const nextCard=card.nextElementSibling||card.previousElementSibling
   saveButton.disabled=true
   try { await toggleFavorite(j) }
   catch { $('#reviewMessage').textContent='Kayıt güncellenemedi. Tekrar dene.' }
   finally { saveButton.disabled=false }
   if(restoreFocus&&mode===view&&!dialog.open&&(document.activeElement===document.body||document.activeElement===saveButton)){
     const fallback=$('#emptyResults').hidden?$('#heading'):$('#emptyResults button:not([hidden])')||$('#heading')
     const target=$(`article[data-id="${j.i}"] .save`)||$(`article[data-id="${nextCard?.dataset.id}"] .save`)||fallback
     target.focus({preventScroll:true})
   }
   return
 }
 jobBrowse={rows:resultRows,index:resultRows.indexOf(j)}
 showJob(j)
}
function jobDetailList(title,className,items,renderItem){
 if(!items?.length)return ''
 const list=`<ul class="${className}">${items.map(renderItem).join('')}</ul>`
 if(items.length<=6)return `<h4>${title}</h4>${list}`
 return `<details class="job-detail-list"><summary>${title} <small>${items.length} kayıt</small></summary>${list}</details>`
}
function showJob(j){
 if(jobBrowse?.rows[jobBrowse.index]!==j)jobBrowse=null
 if(jobBrowse){
   previousJob.disabled=jobBrowse.index===0
   nextJob.disabled=jobBrowse.index===jobBrowse.rows.length-1
   $('#jobPosition').textContent=(jobBrowse.index+1)+' / '+jobBrowse.rows.length
 }
 const fields=[['Şehir',j.cities],['Eğitim',educationLevels.filter(level=>j.education.includes(level))],['KPSS puan türü',j.exams||[]],['En düşük KPSS puanı',j.scores],['Başvuru yeri',j.portals||[]],['Kadrolar',j.vacancies?.length||j.rules?.length?[]:j.roles.map(pretty)]]
 const links=jobSourceLinks(j.sources)
 const left=countdown(j)
 show(pretty(j.name),`<p class="job-title">${esc(j.title)}</p>
 <div class="badges"><span class="badge">${esc(j.type)}</span><span class="badge ${j.status==='Başvuruya açık'?'openDate':'inactive'}">${esc(j.status)}</span>${j.count?`<span class="badge">${j.count.toLocaleString('tr')} kişi</span>`:''}${left?`<span class="badge ${closing(j)?'alertDate':''}">${left}</span>`:''}</div>
 <div class="dates"><div>Başvuru başlangıcı<b>${j.start?date(j.start):'Belirtilmemiş'}</b></div><div>Son başvuru<b>${j.end?date(j.end):'Belirtilmemiş'}</b></div></div>
 ${links.official}
 <div class="tools detail-actions">
  <button type="button" id="detailSave"></button>
  <button type="button" class="review-toggle" id="detailReview" aria-pressed="${isReviewed(j)}">İncelendi</button>
  ${applicationControls(j)}
  <button type="button" id="copyJobLink">Bağlantıyı kopyala</button>
 </div>
 <p id="jobLinkStatus" role="status"></p>
 <input type="text" id="jobShareUrl" aria-label="İlan bağlantısı" readonly hidden>
 <p id="detailReviewMessage" role="status"></p>
 ${j.cancellation?link('Resmî iptal duyurusunu aç',j.cancellation):''}
 ${j.historical?'<p>Bu duyuru '+date(j.published)+' tarihinde yayımlandı. Son tarih doğrulanamadığı ve yayın üzerinden bir yıldan fazla geçtiği için arşivde.</p>':''}
 ${fields.some(([,v])=>v.length)?'<dl class="job-facts">'+fields.filter(([,v])=>v.length).map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+esc(v.join(', '))+'</dd></div>').join('')+'</dl>':''}
 ${jobDetailList('Kadro koşulları','rules',j.rules,([role,education,tests])=>'<li><b>'+esc(pretty(role))+'</b><span>'+esc([...education,...tests].join(' · '))+'</span></li>')}
 ${j.positionDeadlines?.length?'<p><b>Kadroya göre son başvuru tarihleri</b><br>'+j.positionDeadlines.map(date).join(' · ')+'</p>':''}
 ${j.applicationNote?'<p>'+esc(j.applicationNote)+'</p>':''}
 ${j.deadlineEvidence?link('Tarih kaynağı',j.deadlineEvidence):''}
 ${j.dateSources?'<p><b>'+(j.end?'Tarih kaynağı':'Tarihler farklı. Kurumdan doğrula.')+'</b><br>'+Object.entries(j.dateSources).map(([k,v])=>esc(k)+' · '+v.map(date).join(', ')).join('<br>')+'</p>':''}
 ${j.noKPSS?'<div class="facts">İlanda en az bir kadro veya aday grubu için KPSS muafiyeti belirtiliyor.</div>':''}
 ${jobDetailList('Kadro ve kontenjanlar','vacancies',j.vacancies,([role,city,count])=>'<li>'+esc([role&&pretty(role),city].filter(Boolean).join(' · '))+' <b>'+esc(String(count))+' kişi</b></li>')}
 ${j.warnings?'<p>Bu kurum için iptal veya düzeltme duyurusu var. Hangi kadroyu kapsadığını kontrol et.</p>'+Object.entries(j.warnings).map(([name,url])=>link(name,url)).join(''):''}
 ${links.others?'<h4>'+(links.official?'Diğer kaynaklar':'Kaynaklar')+'</h4>'+links.others:''}
 ${j.sources.SBB?'<p class="filter-note">SBB detayları kendi sayfasından açılıyor. SBB listesinde kurum adıyla ilanı bulabilirsin.</p>':''}
 <p class="filter-note">Başvuru tarihini ve koşullarını kurumun duyurusundan doğrula.</p>`,true)
 const saveButton=$('#detailSave')
 const showSaved=()=>{
  saveButton.className=favorite(j)?'save active':'save'
  saveButton.setAttribute('aria-pressed',String(favorite(j)))
  saveButton.innerHTML=icon('save')+(favorite(j)?'Kaydedildi':'Kaydet')
 }
 showSaved()
 saveButton.onclick=async()=>{
  saveButton.disabled=true
  try{await toggleFavorite(j)}
  catch{if(saveButton.isConnected)$('#detailReviewMessage').textContent='Kayıt güncellenemedi. Tekrar dene.'}
  finally{saveButton.disabled=false;showSaved()}
 }
 $('#editApplication').onclick=()=>editApplication(j)
 const share=$('#copyJobLink'), shareStatus=$('#jobLinkStatus'), shareField=$('#jobShareUrl')
 share.onclick=async()=>{
   const url=new URL('./',location.href)
   url.hash=new URLSearchParams({ilan:j.key}).toString()
   try{
     await navigator.clipboard.writeText(url.href)
     if(!share.isConnected)return
     shareField.hidden=true
     shareStatus.textContent='Bağlantı kopyalandı.'
   }catch{
     if(!share.isConnected)return
     shareStatus.textContent='Bağlantıyı aşağıdaki alandan kopyalayabilirsin.'
     shareField.value=url.href
     shareField.hidden=false
     shareField.focus()
     shareField.select()
   }
 }
 const button=$('#detailReview')
 button.onclick=async()=>{
   button.disabled=true
   const changed=await toggleReview(j)
   const checked=isReviewed(j)
   button.setAttribute('aria-pressed',String(checked))
   if(button.isConnected)$('#detailReviewMessage').textContent=changed?'İşaret güncellendi.':$('#reviewMessage').textContent
   button.disabled=false
 }
}
const scope={
 'SBB':'Güncel ilan akışı. İptal kayıtları alım sayılmaz.',
 'Kariyer Kapısı':'RSS ilanları ve yayımlanan alt kadrolar.',
 'İŞKUR':'81 ilde kurum dışı kamu işçisi ve kamu memuru listeleri.',
 'ÖSYM':'Duyurular dizinindeki tarihleri belirlenebilen KPSS ve EKPSS tercih dönemleri.',
 'Yerel Yönetimler':'Belediye alımları, düzeltmeler ve iptaller. Son 60 günü kapsayan sayfalar hedeflenir.',
 'MSB':'Güncel temin takvimi ve eşleşen duyuru bağlantıları.',
 'İlan.gov.tr':'Kamu personeli ve akademik personel kategorilerinin tüm sonuç sayfaları.',
 'Memurlar.net':'Son 90 günü kapsayan kategori taraması. Sınav Sonuçları kapsam dışı.',
 'Resmî Gazete':'Son 7 günün çeşitli ilanlar bölümündeki metin içeren PDF belgeleri. Taranmış sayfalarda OCR kullanılır. Okuma hataları olabilir.'
}
const sourceTime=value=>value?new Date(value).toLocaleString('tr',{day:'numeric',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Europe/Istanbul'}):'Bilinmiyor'
const sourceErrors={access_denied:'Erişim reddedildi',timeout:'Bağlantı zaman aşımına uğradı',unavailable:'Kaynağa erişilemedi'}
$('#sources').onclick=()=>show('İlan kaynakları',
 '<p>KamuFind bağımsız bir takip sitesidir.</p>'+
 Object.entries(feed.status).map(([k,v])=>{
 const entries=jobs.filter(j=>j.sources[k])
 const archived=entries.filter(j=>j.expired).length
 const time=v.lastSuccess||(!v.partial&&!v.unreadDocuments?v.updated:null)
 const warning=v.failed||v.partial||v.unreadDocuments
 const alternatives=v.failed&&['SBB','Yerel Yönetimler'].includes(k)?entries.filter(j=>
  Object.keys(j.sources).some(source=>source!==k&&officialSources.includes(source))).length:0
 return '<section class="source-card"><h4>'+link(k,v.url)+'</h4><p>'+esc(scope[k]||'')+'</p><p><b>'+(entries.length-archived)+' listede · '+archived+' arşivde</b><br>'+
 (v.excludedCategories?.length?esc(String(Object.keys(v.categories||{}).length))+' ilan kategorisi taranıyor. ':'')+
 (v.partial?esc(String(v.partial))+' kayıt için ayrıntılar yenilenemedi. ':'')+
 (v.unreadDocuments?esc(String(v.unreadDocuments))+' belge okunamadı. ':'')+
 'Son başarılı tarama · '+esc(sourceTime(time))+'</p>'+
 (warning?'<p class="noticeText">'+esc(v.failed?(sourceErrors[v.errorKind]||'Son tarama başarısız')+'. Önceki liste korunuyor.':'Tarama eksik tamamlandı.')+
 (v.lastAttempt?'<br>Son deneme · '+esc(sourceTime(v.lastAttempt)):'')+
 (alternatives?'<br>'+alternatives+' kayıtta başka resmî kaynak bağlantısı da var.':'')+'</p>':'')+'</section>'
 }).join(''))
const wide=matchMedia('(min-width:900px)')
function showAdvanced(open){
 // On wide screens the filters are a permanent column.
 open=open||wide.matches
 $('#advanced').hidden=!open
 $('#toggle').setAttribute('aria-expanded',String(open))
}
const toSearch=$('#toSearch')
toSearch.innerHTML=icon('search')+'Ara ve filtrele'
new IntersectionObserver(([entry])=>{toSearch.hidden=entry.isIntersecting||entry.boundingClientRect.top>0}).observe($('.search-panel'))
toSearch.onclick=()=>{
 $('#query').focus({preventScroll:true})
 scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
}
$('#toggle').onclick=()=>showAdvanced($('#advanced').hidden)
wide.onchange=()=>showAdvanced(false)
showAdvanced(false)
$('#showResults').onclick=()=>{
 showAdvanced(false)
 $('#heading').focus({preventScroll:true})
 $('#heading').scrollIntoView({block:'start'})
}
$('#typeTabs').onclick=e=>{
 const tab=e.target.closest('button')
 if(!tab)return
 $('#quickType').value=tab.dataset.type
 render()
 $(`#typeTabs [data-type="${tab.dataset.type}"]`).focus({preventScroll:true})
}
$('#unknownShow').onclick=()=>{
 $('#showUnknown').checked=true
 render()
 $('#heading').focus({preventScroll:true})
}
$('#more').onclick=()=>{
 const firstNewRow=limit
 limit+=pageSize
 render(false)
 document.querySelectorAll('#list article')[firstNewRow]?.querySelector('.open-job').focus()
}
$('#clear').onclick=clearFilters
for(const b of document.querySelectorAll('nav button'))b.onclick=()=>selectMode(b.id)
$('#query').oninput=render
$('#city').onchange=()=>{if(!$('#city').value)$('#cityStrict').checked=false;render()}
$('#cityStrict').onchange=$('#quickType').onchange=$('#sort').onchange=render
$('#deadline').onchange=()=>{
 if(mode==='urgent')selectMode('all',{filters:selection(),sort:$('#sort').selectedIndex})
 else render()
}
$('#advanced').oninput=e=>{
 if(e.target.id==='noKPSS'){
  const score=$('#score')
  score.disabled=e.target.checked
  if(score.disabled)score.value=''
 }
 render()
}
$('#searchForm').onsubmit=e=>{
 e.preventDefault()
 render()
 const heading=$('#heading')
 heading.focus({preventScroll:true})
 heading.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
}
function selection(){
 const values={}
 for(const id of filterFields)values[id]=$('#'+id).value.trim()
 values.noKPSS=$('#noKPSS').checked
 values.profession=legacyProfession
 values.cityStrict=Boolean(values.city&&$('#cityStrict').checked)
 values.score=validScore(values.score)?values.score.replace(',','.'):''
 // Added only when set, so searches saved earlier keep the same key.
 if($('#showUnknown').checked&&(values.score||values.education))values.unknown=true
 for(const k of Object.keys(groups))values[k]=Array.from(document.querySelectorAll('input[name='+k+']:checked'),x=>x.value)
 values.type=$('#quickType').value?[$('#quickType').value]:[]
 return values
}
function validScore(value){
 const text=String(value??'').trim()
 return /^\d+(?:[.,]\d+)?$/.test(text)&&Number(text.replace(',','.'))<=100
}
function matchesDeadline(job,days){
 if(!days)return true
 if(job.expired||job.notice||job.warnings)return false
 const dates=job.positionDeadlines?.length?job.positionDeadlines:[job.end]
 return dates.some(value=>{
  if(!value)return false
  const remaining=(Date.parse(value)-Date.parse(today))/86400000
  return remaining>=0&&remaining<Number(days)
 })
}
function matches(j,v,skipCity=false){
 const query=searchTokens(v.query)
 const role=normalizeRole(v.profession||'')
 const score=Number(String(v.score||'').replace(',','.'))
 if(v.score && !validScore(v.score))return false
 if(role&&![j.title,...j.roles].some(title=>normalizeRole(title).includes(role)))return false
 // Use role-specific data where the source supplies it.
 const roles=(j.rules||[]).filter(([title])=>role&&normalizeRole(title).includes(role))
 if(v.education&&roles.length&&roles.every(([,education])=>education.length)&&
    !roles.some(([,education])=>education.includes(v.education)))return false
 const slots=(j.vacancies||[]).filter(([title])=>role&&normalizeRole(title).includes(role))
 if(!skipCity&&v.city&&slots.length&&slots.every(([,city])=>city)&&
    !slots.some(([,city])=>searchTokens(city).includes(norm(v.city))))return false
 return matchesDeadline(j,v.deadline)&&(!v.org||v.org===j.org)&&query.every(w=>j.search.includes(w))
 &&Object.keys(groups).every(k=>!v[k]?.length||v[k].includes(j[k]))
 &&(!v.src||Object.hasOwn(j.sources,v.src))&&(!v.memcat||j.categories?.includes(v.memcat))
 &&(skipCity||!v.city||j.cities.includes(v.city)||(!v.cityStrict&&!j.cities.length))&&(!v.education||educationFits(j,v.education)||(v.unknown&&!j.education.length))
 &&(!v.noKPSS||j.noKPSS)&&(!v.score||j.noKPSS||j.scores.some(s=>s<=score)||(v.unknown&&!j.scores.length))
}
const followRules=readLocal('searchAlerts',[]).filter(rule=>rule&&typeof rule==='object'&&!Array.isArray(rule))
const interested=j=>{const rules=currentSearches();return !rules.length||rules.some(v=>matches(j,v))}
function ruleName(v){
 const deadlines={'1':'Son başvuru bugün','7':'Son başvuru 7 gün içinde','30':'Son başvuru 30 gün içinde'}
 return [v.query,v.org,v.city,v.cityStrict&&'Şehir bilgisi olanlar',v.src,v.memcat,v.profession,v.education,v.score&&'KPSS '+v.score,v.noKPSS&&'KPSS’siz',v.unknown&&'Bilgisi eksik olanlar dahil',deadlines[v.deadline],...(v.type||[]),...(v.status||[])].filter(Boolean).join(' · ')
}
function openSavedSearches(){
 const v=selection(),name=ruleName(v)
 const rules=currentSearches()
 const exists=rules.some(x=>searchKey(x)===searchKey(v))
 show('Kayıtlı aramalar',
 (!reviewUser?'<p class="filter-note">Aramalar bu tarayıcıda saklanır.</p>':'')+
 (name&&!exists?'<p>'+esc(name)+'</p><button class="primary" id="addRule">Bu aramayı kaydet</button>':'')+
 (!name&&!rules.length?'<p>Kaydetmek için bir arama yap veya filtre seç.</p>':'')+
 (rules.length?'<ul class="saved-searches">'+rules.map((rule,i)=>{
  const label=esc(ruleName(rule)||'Kayıtlı arama')
  return `<li><button type="button" data-open-rule="${i}">${label}</button> <button type="button" data-remove="${i}" aria-label="Kaldır · ${label}">Kaldır</button></li>`
 }).join('')+'</ul>':'')+
 '<p id="ruleMessage" role="status"></p>')
 async function update(button, rule, remove){
  button.disabled=true
  try {
   if(reviewUser) {
    const stored=accountEntries('search').find(item=>item.payload===rule)
    await writeAccountItem('search',stored?.item_key||searchKey(rule),remove?null:rule)
   }
   else {
    if(remove)followRules.splice(followRules.indexOf(rule),1)
    else followRules.push(rule)
    writeLocal('searchAlerts',followRules)
   }
   renderFollow(selection())
   if(dialog.open&&button.isConnected){
    openSavedSearches()
    $('#ruleMessage').textContent=remove?'Arama kaldırıldı.':'Arama kaydedildi.'
    const nextRule=$(`[data-open-rule="${button.dataset.remove}"]`)||$('[data-open-rule]')
    const target=$('#addRule')||nextRule||$('#closeDialog')
    target.focus()
   }
  }catch {
   if(button.isConnected)$('#ruleMessage').textContent='Arama güncellenemedi. Tekrar dene.'
  }finally {button.disabled=false}
 }
 if($('#addRule'))$('#addRule').onclick=()=>update($('#addRule'),v,false)
 document.querySelectorAll('[data-open-rule]').forEach(b=>b.onclick=()=>applySavedSearch(rules[+b.dataset.openRule]))
 document.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>update(b,rules[+b.dataset.remove],true))
}
$('#follow').onclick=openSavedSearches
$('#mapOpen').onclick=()=>{
 const v=selection()
 const filtered=jobs.filter(j=>inMode(j)&&matches(j,v,true))
 const cities=Object.keys(provinces).sort((a,b)=>a.localeCompare(b,'tr'))
 const label=c=>c+' · '+filtered.filter(j=>j.cities.includes(c)).length+' ilan'
 const paths=cities.map(c=>{
  const has=filtered.some(j=>j.cities.includes(c))
  return '<path tabindex="0" role="button" data-city="'+c+'" aria-label="'+label(c)+'" class="'+(has?'has ':'')+(c===v.city?'chosen':'')+'" d="'+provinces[c].join(' ')+'"><title>'+label(c)+'</title></path>'
 }).join('')
 show('Haritadan şehir seç','<p>Yeşil illerde şehir bilgisi eşleşen ilan var.</p><svg id="atlas" viewBox="0 0 1008 480">'+paths+'</svg><p id="mapHint" class="filter-note"></p><div class="tools map-controls"><select id="mapChoice" aria-label="Haritadan il seç"><option value="">Tüm şehirler</option>'+cities.map(c=>'<option value="'+c+'">'+label(c)+'</option>').join('')+'</select><button id="applyCity" class="primary">Şehri uygula</button></div>')
 function pick(c){
  $('#city').value=c
  $('dialog').close()
  showAdvanced(false)
  render()
  $('#heading').focus({preventScroll:true})
  $('#heading').scrollIntoView({block:'nearest'})
 }
 $('#mapChoice').value=v.city
 $('#applyCity').onclick=()=>pick($('#mapChoice').value)
 document.querySelectorAll('#atlas path').forEach(p=>{
  const c=p.dataset.city
  p.onmouseenter=p.onfocus=()=>$('#mapHint').textContent=label(c)
  p.onclick=()=>pick(c)
  p.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pick(c)}}
 })
}

const current=jobs.filter(j=>!j.expired).map(j=>j.key)
const failures=Object.keys(feed.status).filter(k=>feed.status[k].failed||feed.status[k].partial||feed.status[k].unreadDocuments)
if(failures.length)$('#sources').textContent='Kaynaklar ('+failures.length+' uyarı)'
const seen=readLocal('seenJobs',null)
const fresh=seen?jobs.filter(j=>!j.expired&&!j.keys.some(key=>seen.includes(key))&&interested(j)).map(j=>j.key):[]
writeLocal('seenJobs',current)
if(fresh.length){
 $('#news').hidden=false
 $('#news').textContent=fresh.length+' yeni ilan'
 $('#news').onclick=()=>selectMode('news')
}
const initialSearch=readSearchUrl()
selectMode(initialSearch.mode,initialSearch)
let last=feed.updated
const announced=new Set(jobs.filter(j=>!j.expired).flatMap(j=>j.keys))
if(location.protocol!=='file:')setInterval(async()=>{
 try{
 const response=await fetch('./data.js',{cache:'no-store'})
 if(!response.ok)return
 const data=JSON.parse((await response.text()).replace(/^window.feed=/,''))
 if(data.updated===last)return
 last=data.updated
 const added=data.jobs.filter(j=>!j.cancellation&&!j.historical&&(!j.end||j.end>=today)&&![identity(j),...addressKeys(j)].some(key=>announced.has(key))&&interested(prepare(j,0)))
 for(const job of added)announced.add(identity(job))
 $('#news').hidden=false
 $('#news').textContent=added.length?added.length+' yeni ilan · Yenile':'Liste güncellendi · Yenile'
 $('#news').onclick=()=>location.reload()
 }catch(err){console.warn(err)}
},300000)


setupReviews()
openSharedJob()
window.addEventListener('hashchange',openSharedJob)

