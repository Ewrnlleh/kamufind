const $=s=>document.querySelector(s)
const paths={
 clock:'M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0M12 6v6l4 2',
 map:'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15',
 building:'M2 9L12 3l10 6H2M5 12v6m5-6v6m4-6v6m5-6v6M2 21h20',
 save:'M5 21V4q0-2 2-2h10q2 0 2 2v17l-7-5z',
 link:'M14 3h7v7m0-7L10 14m0-10H5q-2 0-2 2v13q0 2 2 2h13q2 0 2-2v-5',
 filter:'M3 6h4m4 0h10M3 17h10m4 0h4M7 6a2 2 0 1 0 4 0a2 2 0 1 0-4 0m6 11a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
 star:'M12 3l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.4 6.3 20.5l1.2-6.4L2.8 9.7l6.4-.8z',
 search:'M17 17l5 5M18 10a8 8 0 1 1-16 0a8 8 0 1 1 16 0',
 pin:'M12 22s7-6.6 7-12a7 7 0 1 0-14 0c0 5.4 7 12 7 12zM12 12.5a2.5 2.5 0 1 0 0-5a2.5 2.5 0 1 0 0 5',
 down:'M6 9l6 6 6-6',
 list:'M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01',
 check:'M22 11v1a10 10 0 1 1-6-9.2M22 4L12 14l-3-3',
 box:'M3 4h18v5H3zM5 9v11h14V9M10 13h4',
 fresh:'M12 3l2 6.5 6.5 2-6.5 2-2 6.5-2-6.5-6.5-2 6.5-2z',
 bell:'M6 9a6 6 0 1 1 12 0c0 6 2.5 7 2.5 7h-17S6 15 6 9M10 20a2.2 2.2 0 0 0 4 0',
 again:'M3 12a9 9 0 1 0 3-6.7M3 4v5h5',
 unticked:'M6.5 3.5h11q3 0 3 3v11q0 3-3 3h-11q-3 0-3-3v-11q0-3 3-3z',
 ticked:'M6.5 3.5h11q3 0 3 3v11q0 3-3 3h-11q-3 0-3-3v-11q0-3 3-3zM8 12.3l2.8 2.8L16.2 9.4',
 share:'M12 15V3m0 0L8 7m4-4l4 4M5 12v7q0 2 2 2h10q2 0 2-2v-7',
 copy:'M10 8h9q2 0 2 2v9q0 2-2 2h-9q-2 0-2-2v-9q0-2 2-2zM16 8V5q0-2-2-2H5Q3 3 3 5v9q0 2 2 2h3',
 next:'M9 6l6 6-6 6'
}
const icon=k=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[k]}"/></svg>`
document.querySelectorAll('[data-icon]').forEach(i=>i.outerHTML=icon(i.dataset.icon))
function readLocal(key,fallback){
 try {
  const value=JSON.parse(localStorage.getItem(key)||'null')
  return Array.isArray(value)?value:fallback
 } catch {return fallback}
}
function writeLocal(key,value){
 try {localStorage.setItem(key,JSON.stringify(value))}catch{}
}
// Large files that only some visits need are fetched when they are needed.
const scripts=new Map()
function loadScript(src){
 if(!scripts.has(src))scripts.set(src,new Promise((done,fail)=>{
  const script=document.createElement('script')
  script.src=src
  script.onload=done
  script.onerror=()=>{scripts.delete(src);script.remove();fail(new Error(src))}
  document.head.append(script)
 }))
 return scripts.get(src)
}
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const date=s=>new Date(s+'T12:00').toLocaleDateString('tr',{day:'numeric',month:'long',year:'numeric'})
const dayInIstanbul=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Istanbul'})
const today=dayInIstanbul()
const dayNumber=s=>Date.parse(s)/86400000
const daysLeft=s=>dayNumber(s)-dayNumber(today)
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
function prepare(j,i){
 const n=norm(j.name)
 j={...j,i,roles:j.roles||[],cities:j.cities?.length?j.cities:impliedCities(j.name),scores:j.scores||[],education:j.education||[]}
 j.type=typeOf(j)
 j.org=(n+' '+norm(j.title)).includes('belediye')?'Belediye':n.includes('universite')?'Üniversite':n.includes('bakanli')?'Bakanlık':'Diğer kurumlar'
 j.stated=statedTitle(j)
 j.role=headline(j)
 j.employer=employer(institutionOf(j))
 const closed=!!j.end&&j.end<today
 j.expired=!!j.cancellation||!!j.historical||!!j.removed||closed
 j.status=j.cancellation?'İptal edildi':j.historical?'Eski duyuru':j.removed&&!closed?'Kaynaktan kaldırıldı':j.expired?'Süresi doldu':j.notice?'Duyuru':j.positionDeadlines?.length?'Kadroya göre tarih':j.dateSources&&!j.end?'Tarihler farklı':j.warnings?'Duyuruyu kontrol et':!j.end?'Tarih belirsiz':j.start>today?'Yakında başlayacak':!j.start?'Başlangıç belirsiz':'Başvuruya açık'
 // The status filter asks what can be done now. A listing that only leaves out its start date counts as open.
 j.phase=j.notice?'Duyuru':!j.end?'Tarihi belirsiz':j.start>today?'Yakında başlayacak':'Başvuruya açık'
 j.publishedOn=publicationDate(j)
 j.key=identity(j)
 j.keys=[j.key,...(j.formerKeys||[])]
 j.vague=isVague(j)
 // What tells the listing apart stands first: its position, or the institution where the title names none.
 ;[j.heading,j.byline]=employerFirst(j)?[j.employer,j.role]:[j.role,j.employer]
 j.words=searchWords(j)
 return j
}
const feed=window.feed||{jobs:[],status:{}}
const jobs=feed.jobs.map(prepare)
indexListings(jobs)
const jobKeys=new Set(jobs.flatMap(j=>j.keys))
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
// The day each open listing was first seen in this browser. Listings found on the first visit have no day.
const seenDays=new Map(readLocal('kamufindSeen',null)||readLocal('seenJobs',[]).map(key=>[key,'']))
for(const j of jobs){
 if(j.expired)continue
 const known=j.keys.find(key=>seenDays.has(key))
 j.seen=known===undefined?(seenDays.size?today:''):seenDays.get(known)
 j.fresh=!j.notice&&[j.seen,j.publishedOn].some(day=>day&&daysLeft(day)>-2)
}
if(jobs.length)writeLocal('kamufindSeen',jobs.filter(j=>!j.expired).map(j=>[j.key,j.seen]))
// Most sources give no publication date. The start date stands in for it, or the usual length of an application period.
function listedOn(j){
 if(j.fresh)return dayNumber(today)
 const day=j.publishedOn||(j.start&&j.start<=today?j.start:'')
 if(day)return dayNumber(day)
 return j.end?Math.min(dayNumber(today)-1,dayNumber(j.end)-(j.sources['İŞKUR']?5:14)):0
}
for(const j of jobs)j.listed=listedOn(j)
// Only some sources give logos, so an institution's other listings share it. "BEL2" is one picture for every municipality.
const logoFile=j=>(j.logo||'').split('/').pop().replace(/^BEL2\.png$/,'')
const logoOwner=j=>norm(j.employer).replace(/ \([^)]*\)$/,'')
const logos=new Map(jobs.filter(logoFile).map(j=>[logoOwner(j),logoFile(j)]))
for(const j of jobs)j.logo=logoFile(j)||logos.get(logoOwner(j))||''

const groups={type:['Alım türü','Memur','Sözleşmeli Personel','İşçi','Akademik','Diğer','Duyuru'],status:['Başvuru durumu','Başvuruya açık','Yakında başlayacak','Tarihi belirsiz']}
// Searches saved or shared earlier carry finer names.
const formerStatus={'Başlangıç belirsiz':'Başvuruya açık','Kadroya göre tarih':'Başvuruya açık','Duyuruyu kontrol et':'Başvuruya açık','Tarih belirsiz':'Tarihi belirsiz','Tarihler farklı':'Tarihi belirsiz'}
const statusNow=values=>[...new Set((values||[]).map(value=>formerStatus[value]||value))]
function options(id,values){
 for(const o of [...new Set(values)].sort((a,b)=>a.localeCompare(b,'tr')))$(id).add(new Option(o,o))
}
for(const name of ['Bakanlık','Belediye','Üniversite','Diğer kurumlar'])$('#org').add(new Option(name.split(' ')[0],name))
options('#quickType',groups.type.slice(1))
options('#src',Object.keys(feed.status))
const memcat=$('#memcat')
for(const [name,count] of Object.entries(feed.status['Memurlar.net']?.categories||{})){
 memcat.add(new Option(name+' ('+count+')',name))
}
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
// One reliable deadline covers the whole listing.
const hasDeadline=j=>Boolean(j.end)&&!j.expired&&!j.notice&&!j.warnings&&!j.positionDeadlines?.length
const closing=j=>hasDeadline(j)&&daysLeft(j.end)<=3
// The list says how old it is, so a scan that stopped doesn't go unnoticed.
if(feed.updated){
 const at=new Date(feed.updated), timeZone='Europe/Istanbul', age=-daysLeft(at.toLocaleDateString('sv-SE',{timeZone}))
 const day=['bugün','dün'][age]||at.toLocaleDateString('tr',{day:'numeric',month:'long',timeZone})
 $('#updated').textContent='Güncelleme '+day+' '+at.toLocaleTimeString('tr',{hour:'2-digit',minute:'2-digit',timeZone})
 $('#updated').classList.toggle('stale',age>2)
}

// Marks of visitors without an account stay in this browser.
const isText=x=>typeof x==='string'
const saved=new Set(readLocal('kamufind',[]).filter(isText))
const localReviews=new Set(readLocal('kamufindReviewed',[]).filter(isText))
const opened=new Set(readLocal('kamufindOpened',[]).filter(isText))
const localTracking=new Map(readLocal('kamufindTracking',[]).filter(item=>isText(item?.item_key)&&item.payload).map(item=>[item.item_key,item]))
const followRules=readLocal('searchAlerts',[]).filter(rule=>rule&&typeof rule==='object'&&!Array.isArray(rule))
let lastSearch=readLocal('kamufindLastSearch',[])[0]
const pageSize=20
let mode='all',limit=pageSize
let legacyProfession=''
let words=[]
const viewSettings=new Map()
const searchParamsByField={
 query:'q',org:'kurum',city:'sehir',education:'egitim',score:'kpss',
 src:'kaynak',memcat:'kategori',deadline:'sonbasvuru'
}
const filterFields=Object.keys(searchParamsByField)
const sortParams=['en-yeni','son-tarih','kontenjan']
const defaultSort={urgent:1,saved:1}
const listingModes={'arsiv':'archive','yakinda-kapananlar':'urgent','yeni':'news','kaydettiklerim':'saved','incelenenler':'reviewedList'}
const inListings=()=>['all','news','urgent'].includes(mode)
let resultRows=[], resultParts=[], jobBrowse=null
const dialog=$('dialog'), filterSheet=$('#filterSheet')
const previousJob=$('#previousJob'), nextJob=$('#nextJob')
const smooth=()=>matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'
const cityNames=value=>String(value||'').split(',').filter(Boolean)

function selectMode(next,settings={}){
 viewSettings.set(mode,{filters:selection(),sort:$('#sort').selectedIndex})
 const previous=viewSettings.get(next)
 const filters=settings.filters??previous?.filters??{}
 const sort=settings.sort??previous?.sort??defaultSort[next]??0
 if(settings.push&&next!==mode){
  syncUrl()
  if(!openBox()&&!leaving)enter({},location.href)
 }
 mode=next
 const activeTab=inListings()?'all':mode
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
 const status=statusNow(values.status)
 $('#quickType').value=values.type?.[0]||(status.includes('Duyuru')?'Duyuru':'')
 $('#noKPSS').checked=Boolean(values.noKPSS)
 $('#showUnknown').checked=Boolean(values.unknown)
 $('#score').disabled=$('#noKPSS').checked
 for(const input of document.querySelectorAll('aside input[name=status]'))input.checked=status.includes(input.value)
}
function clearFilters(){
 rememberSearch()
 setFilters()
 render()
}
function readSearchUrl(){
 const params=new URLSearchParams(location.search)
 const filters={}
 for(const id of filterFields)filters[id]=params.get(searchParamsByField[id])||''
 filters.city=cityNames(filters.city).filter(name=>provinceList.includes(name)).join(',')
 filters.profession=params.get('meslek')||''
 filters.cityStrict=params.get('sehirkesin')==='1'
 filters.noKPSS=params.get('kpsssiz')==='1'
 filters.unknown=params.get('eksik')==='1'
 if(filters.noKPSS)filters.score=''
 filters.type=[params.get('tur')].filter(Boolean)
 filters.status=params.getAll('durum')
 const view=params.get('gorunum')
 const next=Object.hasOwn(listingModes,view)?listingModes[view]:'all'
 const sort=sortParams.indexOf(params.get('sira'))
 return {mode:next,filters,sort:sort<0?defaultSort[next]||0:sort}
}
function searchUrl(){
 const filters=selection(),sort=$('#sort').selectedIndex
 const url=new URL(location.href)
 const params=url.searchParams
 url.hash=''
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
 if(sort!==(defaultSort[mode]||0))params.set('sira',sortParams[sort])
 const view=Object.keys(listingModes).find(key=>listingModes[key]===mode)
 if(view)params.set('gorunum',view)
 return url.href
}
let urlTimer
function syncUrl(){
 clearTimeout(urlTimer)
 if(openBox()||leaving||!/^https?:$/.test(location.protocol))return
 const url=searchUrl()
 if(url!==location.href||history.state?.limit!==limit)enter({limit},url,true)
}

// Every open window is one step in the history, so a phone's Back button closes it instead of leaving the site.
const boxes=[...document.querySelectorAll('dialog')]
const openBox=()=>boxes.find(box=>box.open)
const siteTitle=document.title
let leaving=false, leaveTimer   // the step back that belongs to a window closed on the page is under way
let address=''                  // what the open window adds to the page's address
let windowBack=null             // where Back leads from a window that was opened from another one
function enter(state,url,replace){
 // A page opened from disk may not change its address, and browsers limit how often it changes.
 for(const target of [url,undefined])try{history[replace?'replaceState':'pushState'](state,'',target);return}catch{}
}
const windowUrl=()=>location.pathname+location.search+address
function openWindow(box){
 if(box.open){
  if(!leaving&&history.state?.window)enter({window:true},windowUrl(),true)
  return
 }
 syncUrl()
 box.showModal()
 toast.classList.remove('shown')
 if(leaving)return
 if(history.state?.window)enter({window:true},windowUrl(),true)
 else enterWindow()
}
function enterWindow(){
 try{history.scrollRestoration='manual'}catch{}
 enter({window:true},windowUrl())
}
for(const box of boxes){
 box.addEventListener('close',()=>{
  if(openBox())return
  document.body.append(toast)
  if(box===dialog)returnToCard()
  if(!history.state?.window||leaving)return
  leaving=true
  clearTimeout(leaveTimer)
  leaveTimer=setTimeout(()=>{leaving=false},1500)
  history.back()
 })
 box.addEventListener('cancel',e=>{
  if(!windowBack)return
  e.preventDefault()
  windowBack()
 })
 // A click beside a window closes it, unless something is being filled in.
 const outside=e=>{
  const area=box.getBoundingClientRect()
  return e.target===box&&(e.clientX<area.left||e.clientX>area.right||e.clientY<area.top||e.clientY>area.bottom)
 }
 let pressed=false
 box.addEventListener('pointerdown',e=>{pressed=outside(e)})
 box.addEventListener('click',e=>{if(pressed&&outside(e)&&!box.querySelector('form'))box.close()})
}
addEventListener('popstate',()=>{
 const expected=leaving
 leaving=false
 if(sharedKey()&&!history.state?.window){openSharedJob();return}
 if(history.state?.window){
  if(sharedKey())openSharedJob()
  return
 }
 if(openBox()&&(expected||windowBack)){
  // Another window took the closed one's place, or Back returns to the window before.
  enterWindow()
  if(!expected)windowBack()
  return
 }
 try{history.scrollRestoration='auto'}catch{}
 const box=openBox()
 if(box)box.close()
 if(box||expected){syncUrl();return}
 const view=readSearchUrl(), rows=history.state?.limit||pageSize
 selectMode(view.mode,view)
 limit=rows
 render(false)
})

const toast=$('#toast')
let toastTimer
// A short message at the bottom of the screen, with a way to undo what was done.
function notify(text,action='',run=null){
 clearTimeout(toastTimer)
 const host=openBox()||document.body
 if(toast.parentElement!==host)host.append(toast)
 $('#toastText').textContent=text
 const button=$('#toastAction')
 button.hidden=!run
 button.textContent=action
 button.onclick=()=>{toast.classList.remove('shown');run()}
 toast.classList.add('shown')
 toastTimer=setTimeout(hideToast,run?8000:4000)
}
function hideToast(){
 if(toast.matches(':hover,:focus-within')){toastTimer=setTimeout(hideToast,2000);return}
 toast.classList.remove('shown')
}

function selection(){
 const values={}
 for(const id of filterFields)values[id]=$('#'+id).value.trim()
 values.noKPSS=$('#noKPSS').checked
 values.profession=legacyProfession
 values.cityStrict=Boolean(values.city&&$('#cityStrict').checked)
 values.score=validScore(values.score)?values.score.replace(',','.'):''
 // Added only when set, so searches saved earlier keep the same key.
 if($('#showUnknown').checked&&(values.score||values.education||values.query||values.noKPSS))values.unknown=true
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
  const remaining=daysLeft(value)
  return remaining>=0&&remaining<Number(days)
 })
}
// KPSS can be ruled out with the checkbox or in the search text.
const wantsNoKpss=v=>Boolean(v.noKPSS)||asksKpssFree(v.query)
const asksKpss=j=>Boolean(j.scores.length||j.exams?.length||/kpss/.test(norm([j.title,...(j.categories||[])].join(' '))))
// What a search asks for, read once for all listings.
const readSearch=v=>({...v,words:readQuery(v.query),status:statusNow(v.status),noKPSS:wantsNoKpss(v),cities:cityNames(v.city),profession:normalizeRole(v.profession||''),score:validScore(v.score)?Number(String(v.score).replace(',','.')):null,badScore:Boolean(v.score)&&!validScore(v.score)})
const citiesIn=text=>{const known=searchTokens(text);return provinceNames.filter(([name])=>known.includes(name)).map(([,name])=>name)}
// null: the listing doesn't fit. Otherwise "missing" names what was asked but the listing doesn't state.
function fit(j,s){
 if(s.badScore||s.org&&s.org!==j.org||s.src&&!Object.hasOwn(j.sources,s.src)||s.memcat&&!j.categories?.includes(s.memcat)||s.noKPSS&&!j.noKPSS&&asksKpss(j))return null
 if(s.type?.length&&!s.type.includes(j.type)||s.status.length&&!s.status.includes(j.phase)||!matchesDeadline(j,s.deadline))return null
 if(s.profession&&![j.title,...j.roles].some(title=>normalizeRole(title).includes(s.profession)))return null
 const text=compareText(j,s.words)
 if(!text)return null
 const missing=text.stated?[]:['query']
 if(s.noKPSS&&!j.noKPSS)missing.push('kpss')
 // When the search names a position, its own cities and conditions count where the source gives them.
 const positions=s.words.filter(word=>word.position)
 const asked=role=>(positions.length||s.profession)&&(!s.profession||normalizeRole(role).includes(s.profession))&&positions.every(word=>hasWord(searchTokens(role),word.hits))
 if(s.cities.length){
  if(!j.cities.some(city=>s.cities.includes(city))){
   if(j.cities.length)return null
   missing.push('city')
  }
  const places=(j.vacancies||[]).filter(([role])=>asked(role)).map(([,place])=>citiesIn(place))
  if(places.length&&places.every(list=>list.length&&!list.some(city=>s.cities.includes(city))))return null
 }
 if(s.education){
  if(!educationFits(j,s.education)){
   // Academic posts ask for a degree even where the notice doesn't repeat it.
   if(j.education.length||j.type==='Akademik'&&s.education!=='Lisans')return null
   missing.push('education')
  }
  const rules=(j.rules||[]).filter(([role])=>asked(role))
  if(rules.length&&rules.every(([,levels])=>levels.length&&!levels.includes(s.education)))return null
 }
 if(s.score!==null&&!j.noKPSS&&!j.scores.some(score=>score<=s.score)){
  if(j.scores.length)return null
  missing.push('score')
 }
 // Only the city is left out by many notices, so those listings follow the matching ones.
 return {job:j,missing,rank:text.rank,gap:!missing.length?'':missing.length===1&&missing[0]==='city'?'city':'more'}
}
// A card that only sums up other listings gives way to them, except where the visitor's own marks are shown.
const find=v=>{const search=readSearch(v);return jobs.filter(j=>!j.parts||mode==='saved'||mode==='reviewedList').map(j=>fit(j,search)).filter(Boolean)}

function inMode(j){
 if(mode==='reviewedList')return isReviewed(j)
 if(mode==='saved')return favorite(j)||Boolean(jobTracking(j))
 if(isReviewed(j))return false
 return mode==='urgent'?closing(j):mode==='archive'?j.expired:mode==='news'?j.fresh&&!j.expired:!j.expired
}
function sortRows(rows,sort,ranked){
 const end=j=>j.end||'9999'
 const by={
  0:mode==='archive'?(a,b)=>(b.job.end||b.job.publishedOn).localeCompare(a.job.end||a.job.publishedOn)
   :(a,b)=>(ranked?b.rank-a.rank:0)||b.job.listed-a.job.listed||end(a.job).localeCompare(end(b.job)),
  1:(a,b)=>end(a.job).localeCompare(end(b.job)),
  2:(a,b)=>(b.job.count||0)-(a.job.count||0)
 }[sort]
 return rows.sort((a,b)=>Number(a.job.expired)-Number(b.job.expired)||by(a,b))
}
function render(reset=true){
 if(reset)limit=pageSize
 const source=$('#src').value
 memcat.hidden=source!=='Memurlar.net'
 if(memcat.hidden)memcat.value=''
 const criterion=selection(), sort=$('#sort').selectedIndex
 $('#deadlineFilter').hidden=mode==='archive'
 const scoreError=$('#scoreError')
 const invalidScore=!$('#score').disabled&&$('#score').value.trim()!==''&&!validScore($('#score').value)
 scoreError.hidden=!invalidScore
 scoreError.textContent=invalidScore?'0 ile 100 arasında bir puan gir. Örnek: 82,5. Puan filtresi şu anda uygulanmıyor.':''
 $('#score').setAttribute('aria-invalid',String(invalidScore))
 words=readQuery(criterion.query)
 // The recruitment kind is applied afterwards, so the tabs can count the other kinds too.
 const everything=find({...criterion,type:[]}), found=everything.filter(({job})=>inMode(job))
 const ofType=({job})=>!criterion.type.length||criterion.type.includes(job.type)
 const apart=inListings()&&!criterion.type.length
 // Notices have a tab of their own. Among the listings they only answer a search.
 const chosen=found.filter(row=>ofType(row)&&(!row.job.notice||!apart||criterion.query))
 const part=(gap,notice)=>sortRows(chosen.filter(row=>row.gap===gap&&(!apart||gap||Boolean(row.job.notice)===notice)),sort,Boolean(criterion.query))
 const exact=part('',false), notices=apart?part('',true):[], cityless=part('city'), partial=part('more')
 const shownCityless=criterion.cityStrict?[]:cityless, shownPartial=criterion.unknown?partial:[]
 const rows=[...exact,...notices,...shownCityless,...shownPartial]
 resultRows=rows.map(row=>row.job)
 resultParts=[exact,notices,shownCityless,shownPartial].map(list=>list.length)
 // Headings between the parts, by the position of the card they stand above.
 const headings=new Map()
 const heading=(at,list,text,button='',tone='')=>{if(list.length)headings.set(at,`<h3 class="group ${tone}"><span>${text} <small>${list.length}</small></span>${button}</h3>`)}
 // Sorted by deadline, the list reads like a calendar.
 const calendar=sort===1&&mode!=='archive', days=new Map()
 if(calendar)for(const row of exact){const day=deadlineGroup(row.job);days.set(day,[...(days.get(day)||[]),row])}
 let place=0
 for(const [day,list] of days){heading(place,list,day,'',onDay(list[0].job)&&daysLeft(list[0].job.end)<2?'late':'');place+=list.length}
 const cityFrom=exact.length+notices.length, cityTo=cityFrom+shownCityless.length
 heading(exact.length,notices,'İptal ve düzeltme duyuruları')
 heading(cityFrom,shownCityless,'Şehri belirtilmeyen ilanlar','<button type="button" data-strict="1">Gizle</button>')
 heading(rows.length-shownPartial.length,shownPartial,'Bilgisi eksik ilanlar','<button type="button" data-unknown="">Gizle</button>')
 renderTypeTabs(criterion,found)
 renderQuick(criterion,everything.filter(row=>!row.gap&&ofType(row)&&!isReviewed(row.job)&&!row.job.expired).map(row=>row.job))
 const unavailable=renderUnavailableApplications()
 const count=exact.length+unavailable
 renderFilterState(criterion,count||notices.length,criterion.unknown?[]:partial)
 renderChoices(criterion)
 const title=({all:'Güncel ilanlar',archive:'Arşiv',urgent:'Yakında kapananlar',saved:'Kaydettiklerim',news:'Yeni ilanlar',reviewedList:'İncelenenler'})[mode]+' <small>'+(count||!notices.length?count+(criterion.type[0]==='Duyuru'?' duyuru':' ilan'):notices.length+' duyuru')+'</small>'
 // Screen readers announce the heading when it changes.
 if($('#heading').innerHTML!==title)$('#heading').innerHTML=title
 renderReminders()
 renderChips(criterion,rows.length+unavailable)
 // What the heading above says already isn't repeated on every card.
 const told=(j,n)=>calendar&&n<exact.length&&onDay(j)?'day':n>=cityFrom&&n<cityTo?'city':''
 $('#list').innerHTML=resultRows.slice(0,limit).map((j,n)=>(headings.get(n)||'')+jobCard(j,criterion,source,sort,told(j,n))).join('')
  +(limit>=rows.length&&criterion.cityStrict&&cityless.length?`<h3 class="group"><span>Şehri belirtilmeyen ${cityless.length} ilan gizli</span><button type="button" data-strict="">Göster</button></h3>`:'')
 const left=rows.length-limit
 $('.rest').hidden=left<=0
 $('#more').textContent='Sonraki '+Math.min(left,pageSize*2)+' ilanı göster'
 $('#shown').textContent=rows.length+' ilanın '+limit+' tanesi gösteriliyor'
 renderEmptyResults(criterion,rows.length+unavailable,partial.length)
 clearTimeout(urlTimer)
 urlTimer=setTimeout(syncUrl,300)
}
// The next two weeks are told day by day. Later deadlines are few and far between.
const onDay=j=>Boolean(j.end)&&!j.expired&&daysLeft(j.end)<=14
const dayName=s=>new Date(s+'T12:00').toLocaleDateString('tr',{day:'numeric',month:'long',weekday:'long'})
const deadlineGroup=j=>j.expired?'Başvurusu kapananlar':!j.end?'Son tarihi belirtilmeyenler':onDay(j)?(['Bugün, ','Yarın, '][daysLeft(j.end)]||'')+dayName(j.end):'Daha sonra'
const tabLabels={'Sözleşmeli Personel':'Sözleşmeli',Duyuru:'Duyurular'}
function renderTypeTabs(criterion,found){
 const pool=found.filter(row=>!row.gap).map(row=>row.job)
 const selected=criterion.type[0]||''
 $('#typeTabs').innerHTML=['',...groups.type.slice(1)].map(type=>{
  const count=pool.filter(j=>type?j.type===type:!j.notice||!inListings()).length
  if(type&&!count&&type!==selected)return ''
  return `<button type="button" data-type="${type}" aria-pressed="${type===selected}">${type?tabLabels[type]||type:'Tümü'} <small>${count}</small></button>`
 }).join('')
}
const cityLabel=cities=>!cities.length?'Tüm şehirler':cities.length>2?cities.length+' şehir':cities.join(', ')
function renderQuick(criterion,open){
 const cities=cityNames(criterion.city)
 $('#cityOpen').innerHTML=icon('pin')+'<span>'+esc(cityLabel(cities))+'</span>'+icon('down')
 $('#cityOpen').classList.toggle('chosen',cities.length>0)
 for(const [id,label,sign,count] of [['news','Yeni','fresh',open.filter(j=>j.fresh).length],['urgent','Yakında kapananlar','clock',open.filter(closing).length]]){
  const button=$('#'+id)
  button.hidden=!inListings()||!count&&mode!==id
  button.innerHTML=icon(sign)+'<span>'+label+' <small>'+count+'</small></span>'
  button.setAttribute('aria-pressed',String(mode===id))
 }
 $('#savedCount').textContent=savedCount()||''
 renderFollow(criterion)
}
// The filters used most show all their choices, each with the number of listings it leads to. The hidden fields keep the value.
const choices=['education','deadline','org'].map(id=>{
 const field=$('#'+id)
 return [id,[...field.options].slice(1).map(option=>{
  const button=document.createElement('button')
  button.type='button'
  button.innerHTML=esc(option.text)+' <small></small>'
  button.onclick=()=>{
   field.value=field.value===option.value?'':option.value
   field.dispatchEvent(new Event(id==='deadline'?'change':'input',{bubbles:true}))
  }
  $('#'+id+'Choices').append(button)
  return [option.value,button]
 })]
})
function renderChoices(criterion){
 // Counting is worth its time only while the filters are in sight.
 if(!wide.matches&&!filterSheet.open)return
 for(const [id,buttons] of choices){
  // Choosing a deadline leaves the view of the last days.
  const shown=j=>id==='deadline'&&mode==='urgent'?!j.expired&&!isReviewed(j):inMode(j)
  const pool=find({...criterion,[id]:''}).map(({job})=>job).filter(j=>shown(j)&&(!j.notice||criterion.type.length||!inListings()))
  for(const [value,button] of buttons){
   const search=readSearch({...criterion,[id]:value}), pressed=criterion[id]===value
   const count=pool.filter(j=>fit(j,search)?.gap==='').length
   button.setAttribute('aria-pressed',String(pressed))
   button.disabled=!count&&!pressed
   button.lastElementChild.textContent=count
  }
 }
}
const missingNames={score:'KPSS puanı',kpss:'KPSS',education:'eğitim',query:'kadro'}
function renderFilterState(criterion,count,partial){
 const active=[criterion.education,criterion.score,criterion.noKPSS,criterion.org,criterion.deadline,criterion.src,criterion.memcat,...criterion.status].filter(Boolean).length
 $('#toggle').innerHTML=icon('filter')+'<span>Filtreler</span>'+(active?' <span class="count">'+active+'</span>':'')
 $('#showResults').textContent=count?count+' ilanı göster':'Sonuçlara dön'
 $('#clear').hidden=!criterionTerms(criterion).length
 $('#scoreHelp').hidden=!criterion.score
 $('#positionsHelp').hidden=!(criterion.score||criterion.education)
 $('#unknownOption').hidden=!(criterion.score||criterion.education||wantsNoKpss(criterion))
 const notice=$('#unknownNotice')
 notice.hidden=!partial.length
 if(!partial.length)return
 const fields=['score','kpss','education','query'].filter(name=>partial.some(row=>row.missing.includes(name)))
 const onlyText=fields.join()==='query'
 $('#unknownText').textContent=onlyText
  ?partial.length+' ilanda kadro adları yazmıyor. Aradığın kadro bunlarda da olabilir.'
  :partial.length+' ilan '+fields.map(name=>missingNames[name]).join(' veya ')+' bilgisi yazmadığı için gizlendi. Sana uygun olabilir.'
 // Next to a text search this is an extra hint, so it follows the results.
 if(onlyText)$('.rest').after(notice)
 else $('#list').before(notice)
}
const criterionLabel=(id,value)=>({noKPSS:'KPSS’siz',unknown:'Bilgisi eksik olanlar dahil',cityStrict:'Şehri belirtilmeyenler hariç',deadline:{1:'Son başvuru bugün',7:'Son başvuru 7 gün içinde',30:'Son başvuru 30 gün içinde'}[value],score:'KPSS '+String(value).replace('.',','),type:tabLabels[value]||value,query:'“'+value+'”'})[id]||value
// A criterion without one of its values, to remove a filter or to try the search without it.
function without(criterion,id,term){
 const next={...criterion}
 if(id==='city'){next.city=cityNames(next.city).filter(city=>city!==term).join(',');if(!next.city)next.cityStrict=false}
 else next[id]=Array.isArray(next[id])?next[id].filter(value=>value!==term):typeof next[id]==='boolean'?false:''
 return next
}
const criterionTerms=criterion=>Object.entries(criterion).flatMap(([id,value])=>(id==='city'?cityNames(value):[value].flat().filter(Boolean)).map(term=>[id,term]))
function renderChips(criterion,count){
 const chips=$('#chips')
 chips.replaceChildren()
 const terms=criterionTerms(criterion)
 // The search field and the tabs already show the text and the kind.
 for(const [id,term] of terms.filter(([id])=>id!=='query'&&id!=='type')){
  const label=criterionLabel(id,term)
  const chip=document.createElement('button')
  chip.className='filter-chip'
  chip.type='button'
  chip.textContent=label+' ×'
  chip.setAttribute('aria-label',label+' filtresini kaldır')
  chip.onclick=()=>{
   const index=[...chips.children].indexOf(chip)
   const restoreFocus=document.activeElement===chip
   setFilters(without(criterion,id,term))
   render()
   if(!restoreFocus)return
   const target=chips.children[Math.min(index,chips.children.length-1)]
   if(target)target.focus({preventScroll:true})
   else $('#query').focus()
  }
  chips.append(chip)
 }
 if(terms.length>1&&count){
  const clear=document.createElement('button')
  clear.type='button'
  clear.className='clear-filters'
  clear.textContent='Filtreleri temizle'
  clear.onclick=()=>{clearFilters();$('#heading').focus({preventScroll:true})}
  chips.append(clear)
 }
 if(!terms.length&&mode==='all'&&lastSearch&&ruleName(lastSearch)){
  const again=document.createElement('button')
  again.type='button'
  again.className='last-search'
  again.innerHTML=icon('again')+'<span>'+esc('Son araman · '+ruleName(lastSearch))+'</span>'
  again.onclick=()=>{setFilters(lastSearch);render();$('#heading').focus({preventScroll:true})}
  chips.append(again)
 }
}
// Kept when a search was really used, so it is one tap away on the next visit or after clearing the filters.
function rememberSearch(){
 const criterion=selection()
 if(!inListings()||!ruleName(criterion)||!resultRows.length)return
 lastSearch=criterion
 writeLocal('kamufindLastSearch',[criterion])
}
// A countdown is shown only when one reliable deadline covers the whole listing.
const countdown=j=>hasDeadline(j)?daysText(j.end):''
const daysText=end=>{
 const days=daysLeft(end)
 return days===0?'Bugün son gün':days===1?'Yarın son gün':days+' gün kaldı'
}
const shortDate=s=>new Date(s+'T12:00').toLocaleDateString('tr',{day:'numeric',month:'short',...(s.slice(0,4)===today.slice(0,4)?{}:{year:'numeric'})})
// Stands beside a countdown, which already tells the year.
const dayAndMonth=s=>new Date(s+'T12:00').toLocaleDateString('tr',{day:'numeric',month:'long'})
// Marks the searched words inside a text.
const marked=text=>words.length?text.replace(/[\p{L}\d]+|[^\p{L}\d]+/gu,part=>{
 const found=/[\p{L}\d]/u.test(part)&&words.some(({hits})=>hasWord(searchTokens(part),hits))
 return found?'<mark>'+esc(part)+'</mark>':esc(part)
}):esc(text)
const askedFirst=(names,name=x=>x)=>{
 const score=text=>words.filter(({hits})=>hasWord(searchTokens(text),hits)).length
 return words.length?[...names].sort((a,b)=>score(name(b))-score(name(a))):names
}
function roleSummary(j){
 const words=text=>' '+searchTokens(text).join(' ')+' ', shown=words(j.role)
 const names=askedFirst(positionNames(j).filter(name=>!shown.includes(words(name))))
 return names.length?names.slice(0,3).join(', ')+(names.length>3?' ve '+(names.length-3)+' kadro daha':''):''
}
const cityNotStated=(j,criterion)=>criterion.city&&!j.cities.length
function cardCities(j,criterion){
 const wanted=cityNames(criterion.city)
 const cities=[...j.cities].sort((a,b)=>Number(wanted.includes(b))-Number(wanted.includes(a)))
 return cities.length>2?(wanted.includes(cities[0])?cities[0]+' ve '+(cities.length-1)+' şehir daha':cities.length+' şehir'):cities.join(', ')
}
// An institution without a logo shows its first letter, always in the same colour.
function emblem(j){
 const name=j.employer.replace(/^(?:T\.C\.|Türkiye Cumhuriyeti) /,'')
 const tone=[...norm(name)].reduce((sum,letter)=>(sum*31+letter.codePointAt(0))%997,0)%8
 return `<span class="emblem tone${tone}" aria-hidden="true" ${j.logo?'hidden':''}>${esc(name.match(/[\p{L}\d]/u)?.[0]||'')}</span>`
}
// The dates or the title already say these.
const plainStatus=['Başlangıç belirsiz','Tarih belirsiz','Duyuru']
const reviewLabel=checked=>icon(checked?'ticked':'unticked')+'İnceledim'
function jobCard(j,criterion,source,sort,told){
 const checked=isReviewed(j), left=countdown(j), stored=favorite(j)
 const roles=roleSummary(j), tracking=jobTracking(j)
 const type=j.type==='Sözleşmeli Personel'?'Sözleşmeli':['Diğer','Duyuru'].includes(j.type)?'':j.type
 const tone=j.warnings?'alertDate':j.start>today?'infoDate':'inactive'
 const badge=j.status==='Başvuruya açık'||plainStatus.includes(j.status)?'':j.status
 const place=cardCities(j,criterion)
 const facts=[
  j.count?j.count.toLocaleString('tr')+' kişi':'',
  criterion.type.length||norm(j.role).includes(norm(type))?'':type,
  j.noKPSS?'KPSS muafiyeti':'',
  j.start>today?'Başlangıç '+shortDate(j.start):'',
  sort===0&&mode==='all'&&j.publishedOn?'Yayın '+shortDate(j.publishedOn):'',
  source
 ].filter(Boolean)
 const unknown=[
  told!=='city'&&cityNotStated(j,criterion)?'Şehir belirtilmemiş':'',
  criterion.score&&!j.noKPSS&&!j.scores.length?'KPSS puanı belirtilmemiş':wantsNoKpss(criterion)&&!j.noKPSS?'KPSS koşulu belirtilmemiş':'',
  criterion.education&&!j.education.length?'Eğitim belirtilmemiş':criterion.education&&!j.education.includes(criterion.education)?'En az '+lower(lowestEducation(j)):''
 ].filter(Boolean)
 return `<article class="${checked?'reviewed ':''}${j.keys.some(key=>opened.has(key))?'opened':''}" data-id="${j.i}">
 <div class="logo">${j.logo?`<img src="logos/${esc(j.logo)}" alt="" width="40" height="40" loading="lazy" decoding="async" onerror="this.hidden=true;this.nextElementSibling.hidden=false">`:''}${emblem(j)}</div>
 <div class="info"><h3><a class="open-job" href="#ilan=${jobId(j.key)}">${marked(j.heading)}</a>${j.fresh&&mode!=='news'?'&nbsp;<span class="badge fresh">Yeni</span>':''}</h3><p>${marked(j.byline)}</p>${roles?'<p class="roles">'+marked(roles)+'</p>':''}
 <div class="meta">${place?'<span class="place">'+icon('pin')+esc(place)+'</span>':''}${facts.map(f=>'<span>'+esc(f)+'</span>').join('')}${badge?`<span class="badge ${tone}">${badge}</span>`:''}${unknown.map(u=>'<span class="badge inactive">'+u+'</span>').join('')}${tracking&&mode!=='saved'?'<span class="badge openDate">'+esc(applicationStatuses[tracking.status]||'Takipte')+'</span>':''}</div>
 ${mode==='saved'?applicationSummary(j,tracking):''}</div>
 <div class="due ${closing(j)?'soon':''}">${left?'<b>'+left+'</b>':''}${told==='day'&&left?'':j.end?`<span>${left?'':j.positionDeadlines?.length?'En geç ':'Son '}<time datetime="${esc(j.end)}">${left?dayAndMonth(j.end):shortDate(j.end)}</time></span>`:j.notice?'':'<span>Son tarih belirtilmemiş</span>'}</div>
 <div class="actions"><button type="button" class="review-toggle" aria-pressed="${checked}" title="${checked?'İşareti kaldır, ilan listeye dönsün':'İşaretle, ilan İncelenenler’e taşınsın'}">${reviewLabel(checked)}</button><button type="button" class="save ${stored?'active':''}" aria-label="İlanı kaydet" title="${stored?'Kaydedilenlerden çıkar':'İlanı kaydet'}" aria-pressed="${stored}">${icon('save')}</button></div></article>`
}
// Ways out of an empty result, each with the number of listings it leads to.
function renderEmptyResults(criterion,count,partial){
 const empty=$('#emptyResults')
 empty.hidden=count>0
 empty.replaceChildren()
 if(count)return
 const title=document.createElement('h3'), message=document.createElement('p'), actions=document.createElement('div')
 actions.className='tools'
 const offer=(text,run,main)=>{
  const button=document.createElement('button')
  button.type='button'
  button.textContent=text
  if(main)button.className='primary'
  button.onclick=()=>{run();$('#heading').focus({preventScroll:true})}
  actions.append(button)
 }
 const terms=criterionTerms(criterion)
 if(!jobs.length){
  title.textContent='İlan listesi yüklenemedi'
  message.textContent='Bağlantını kontrol edip sayfayı yenile.'
  offer('Sayfayı yenile',()=>location.reload(),true)
 }else if(mode==='saved'&&signedIn()&&!accountReady&&!accountRows.size){
  title.textContent=accountLoading||!reviewUser?'Kaydedilenler yükleniyor…':'Kaydedilenler yüklenemedi'
  if(reviewUser&&!accountLoading)offer('Hesabımı aç',openReviewAccount)
 }else if(!jobs.some(inMode)&&!inListings()){
  title.textContent={saved:'Henüz kaydedilmiş ilan yok',reviewedList:'Henüz incelenmiş ilan yok',archive:'Arşivde ilan yok'}[mode]
  message.textContent={saved:'Bir ilanı saklamak için yer imi düğmesine dokun. Başvurularını da ilanın içinden takip edebilirsin.',reviewedList:'Bakıp geçtiğin ilanlarda “İnceledim” düğmesine dokun. İlan listeden çıkar ve burada durur.'}[mode]||''
  offer('İlanlara dön',()=>selectMode('all'))
 }else{
  title.textContent=criterion.query?'“'+criterion.query+'” için ilan yok':'Bu filtrelerle eşleşen ilan yok'
  if(!terms.length)title.textContent='Gösterilecek ilan yok'
  // Hardly any notice says that KPSS isn't needed. The hidden listings are offered right above.
  if(partial&&wantsNoKpss(criterion))title.textContent='KPSS istemediğini açıkça yazan ilan yok'
  const wrong=words.filter(({word,hits,position})=>!hits.size&&!position).map(({word})=>[word,correction(word)]).filter(([,right])=>right)
  if(wrong.length){
   const query=criterion.query.split(/\s+/).map(part=>wrong.find(([word])=>searchTokens(part).includes(word))?.[1]||part).join(' ')
   offer('Bunu mu arıyordun: '+query,()=>{$('#query').value=query;render()},true)
  }
  const ruled=v=>find(v).filter(({job,gap})=>!gap&&inMode(job)).length
  const parts=criterion.query.split(/\s+/).filter(Boolean)
  const easier=[
   ...terms.filter(([id])=>id!=='query'&&id!=='unknown').map(([id,term])=>[criterionLabel(id,term),without(criterion,id,term)]),
   ...(parts.length>1?parts.map(part=>['“'+part+'”',{...criterion,query:parts.filter(other=>other!==part).join(' ')}]):[])
  ].map(([label,next])=>[label,next,ruled(next)]).filter(([,,number])=>number).sort((a,b)=>b[2]-a[2]).slice(0,3)
  for(const [label,next,number] of easier)offer(label+' olmadan '+number+' ilan',()=>{setFilters(next);render()})
  if(inListings()&&terms.length){
   const others=find(criterion).filter(({gap})=>!gap).map(({job})=>job)
   const looked=others.filter(j=>isReviewed(j)&&!j.expired).length, old=others.filter(j=>j.expired&&!isReviewed(j)).length
   if(looked)offer('İncelenenler’de '+looked+' ilan',()=>selectMode('reviewedList',{filters:criterion,push:true}))
   if(old)offer('Arşivde '+old+' ilan',()=>selectMode('archive',{filters:criterion,push:true}))
  }
  if(inListings()&&mode!=='all')offer('Tüm ilanlara dön',()=>selectMode('all',{filters:criterion}))
  if(terms.length>1||terms.length&&!actions.childElementCount)offer(terms.some(([id])=>id!=='query')?'Filtreleri temizle':'Aramayı temizle',clearFilters)
  if(!easier.length&&!wrong.length&&!partial&&criterion.query)message.textContent='Daha kısa bir kelime ya da kurumun adını deneyebilirsin.'
 }
 empty.append(title)
 if(message.textContent)empty.append(message)
 if(actions.childElementCount)empty.append(actions)
}

function show(title,body,{job=null,back=null,wide=false}={}){
 $('#title').textContent=title
 $('#detail').innerHTML=body
 dialog.classList.toggle('job-detail',Boolean(job))
 dialog.classList.toggle('wide',wide)
 $('#jobNavigation').hidden=!job||!jobBrowse
 $('#windowBack').hidden=!back
 windowBack=back
 address=job?'#ilan='+jobId(job.key):''
 openWindow(dialog)
 // Set after the window's own step in the history, or the list would keep the listing's name in the browser tab.
 document.title=job?job.heading+' · '+job.byline+' | KamuFind':siteTitle
 $('#detail').scrollTop=0
 // A screen reader starts from what was opened, not from the close button.
 $('#title').focus({preventScroll:true})
}
$('#closeDialog').onclick=()=>dialog.close()
$('#windowBack').onclick=()=>windowBack?.()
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
// Heard on the whole page: a button that is locked while it saves, or that disappears, takes the focus out of the window.
document.addEventListener('keydown',e=>{
 if(!dialog.open||$('#jobNavigation').hidden||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.target.closest('input,select,textarea,[contenteditable]'))return
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
   e.preventDefault()
   moveJob(e.key==='ArrowLeft'?-1:1)
 }
})
// After reading listings one by one, the list continues from the last one that was open.
function returnToCard(){
 document.title=siteTitle
 windowBack=null
 if(!jobBrowse)return
 const {rows,index}=jobBrowse
 jobBrowse=null
 const currentIndex=resultRows.indexOf(rows[index])
 const returnIndex=currentIndex<0?Math.min(index,resultRows.length-1):currentIndex
 if(returnIndex>=limit){
   limit=Math.ceil((returnIndex+1)/pageSize)*pageSize
   render(false)
 }
 const target=$(`article[data-id="${resultRows[returnIndex]?.i}"] .open-job`)||$('#heading')
 target.focus({preventScroll:true})
 ;(target.closest('article')||target).scrollIntoView({block:'nearest'})
}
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
// Kariyer Kapısı comes first because the application itself is made there.
const officialSources=['Kariyer Kapısı','Resmî Gazete','SBB','İŞKUR','İlan.gov.tr','Yerel Yönetimler','MSB','ÖSYM']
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
 // Listings known only from other sites still get one clear way to the full text.
 if(!official){
   [officialName]=Object.keys(sources)
   official=link('İlanı aç · '+officialName,sources[officialName])
 }
 return {official,officialName}
}
function jobSourceLinks(sources,evidence){
 const {official,officialName}=officialLink(sources)
 const others=Object.entries(sources)
   .filter(([name])=>name!==officialName)
   .map(([name,url])=>name==='SBB'?link('SBB ilan listesi','https://kamuilan.sbb.gov.tr/'):link(name,url)).join('')
   +(evidence&&!Object.values(sources).includes(evidence)?link('Son tarihin kaynağı',evidence):'')
 return {official:official?'<div class="job-sources"><div class="official-source">'+official+'</div></div>':'',
  others:others?'<div class="job-sources" aria-label="Diğer kaynaklar">'+others+'</div>':''}
}
// A short, fixed name for a listing's address. Links shared earlier carry the whole key and still work.
function jobId(key){
 let a=0xdeadbeef,b=0x41c6ce57
 for(let i=0;i<key.length;i++){
  const code=key.charCodeAt(i)
  a=Math.imul(a^code,2654435761)
  b=Math.imul(b^code,1597334677)
 }
 a=Math.imul(a^a>>>16,2246822507)^Math.imul(b^b>>>13,3266489909)
 b=Math.imul(b^b>>>16,2246822507)^Math.imul(a^a>>>13,3266489909)
 return (4294967296*(2097151&b)+(a>>>0)).toString(36)
}
const sharedKey=()=>new URLSearchParams(location.hash.slice(1)).get('ilan')
function openSharedJob(){
 const key=sharedKey()
 if(!key)return
 const job=jobs.find(j=>j.keys.includes(key))||jobs.find(j=>j.keys.some(old=>jobId(old)===key))
 // The list itself becomes the step before the listing, so closing it leads to the list.
 if(!history.state?.window)enter({limit},location.pathname+location.search,true)
 jobBrowse=null
 if(job)showJob(job)
 else show('İlan bulunamadı','<p>Bu bağlantıdaki ilan mevcut listede bulunmuyor. İlanları aramaya devam edebilirsin.</p>')
}
$('#unavailableApplications').onclick=removeUnavailableApplication
$('#list').onclick=async e=>{
 const group=e.target.closest('.group button')
 if(group){
  if('strict' in group.dataset)$('#cityStrict').checked=Boolean(group.dataset.strict)
  else $('#showUnknown').checked=false
  render(false)
  return
 }
 const card=e.target.closest('article')
 if(!card)return
 const j=jobs[card.dataset.id]
 const button=e.target.closest('.review-toggle,.save')
 if(button){
   const kind=button.classList.contains('save')?'.save':'.review-toggle'
   const restoreFocus=document.activeElement===button
   const view=mode
   const nextCard=nextArticle(card,'nextElementSibling')||nextArticle(card,'previousElementSibling')
   button.disabled=true
   await (kind==='.save'?toggleFavorite(j):toggleReview(j))
   button.disabled=false
   if(restoreFocus&&mode===view&&!dialog.open&&(document.activeElement===document.body||document.activeElement===button)){
     const target=$(`article[data-id="${j.i}"] ${kind}`)||$(`article[data-id="${nextCard?.dataset.id}"] ${kind}`)||$('#heading')
     target.focus({preventScroll:true})
   }
   return
 }
 // The title is a real link, so it can also be opened in a new tab.
 if(e.target.closest('.open-job')){
  if(e.ctrlKey||e.metaKey||e.shiftKey)return
  e.preventDefault()
 }else if(String(getSelection()))return
 rememberSearch()
 jobBrowse={rows:resultRows,parts:resultParts,index:resultRows.indexOf(j)}
 showJob(j)
}
function nextArticle(card,direction){
 let next=card[direction]
 while(next&&next.tagName!=='ARTICLE')next=next[direction]
 return next
}
// One entry per position, from the sources that list places and numbers and those that list conditions.
function positionList(j){
 const list=new Map()
 const entry=role=>{
  const key=norm(position(role))
  if(!list.has(key))list.set(key,{name:position(role||'Diğer kadrolar'),count:0,places:new Set(),levels:new Set(),exams:new Set()})
  return list.get(key)
 }
 for(const [role,place,count] of j.vacancies||[]){
  const item=entry(role)
  item.count+=Number(count)||0
  if(place.trim())item.places.add([...new Set(place.split('/').map(tidy))].join(' / '))
 }
 for(const [role,education,tests] of j.rules||[]){
  const item=entry(role)
  for(const level of education)item.levels.add(level)
  for(const test of tests)item.exams.add(test)
 }
 for(const role of j.roles)entry(role)
 return askedFirst([...list.values()],item=>item.name)
}
function positionsHtml(j){
 const list=positionList(j)
 // A single position that the title already names adds nothing.
 if(!list.length||list.length===1&&norm(j.role).includes(norm(list[0].name))&&[...list[0].places].every(place=>j.cities.includes(place))&&!list[0].levels.size&&!list[0].exams.size)return ''
 const order=level=>educationLevels.indexOf(level)
 const item=({name,count,places,levels,exams})=>{
  const facts=[places.size>4?places.size+' farklı yer':[...places].join(', '),[...levels].sort((a,b)=>order(a)-order(b)).join(', '),[...exams].join(', ')].filter(Boolean)
  return `<li><b>${marked(name)}</b>${count?` <span>${count.toLocaleString('tr')} kişi</span>`:''}${facts.length?'<small>'+esc(facts.join(' · '))+'</small>':''}</li>`
 }
 const rest=list.slice(8)
 return '<h4>Kadrolar'+(list.length>1?' <small>'+list.length+'</small>':'')+'</h4><ul class="positions">'+list.slice(0,8).map(item).join('')+'</ul>'
  +(rest.length?'<details class="more-positions"><summary>'+rest.length+' kadro daha</summary><ul class="positions">'+rest.map(item).join('')+'</ul></details>':'')
}
const portalAddresses={'Kariyer Kapısı':'https://kariyerkapisi.gov.tr/isealim','e-Devlet':'https://www.turkiye.gov.tr/','ÖSYM AİS':'https://ais.osym.gov.tr/'}
const touch=matchMedia('(pointer:coarse)')
function showJob(j,back=null){
 // Listings that were opened before look lighter in the list. Those that left it are forgotten.
 if(!opened.has(j.key)){
  opened.add(j.key)
  writeLocal('kamufindOpened',[...opened].filter(key=>jobKeys.has(key)))
  $(`article[data-id="${j.i}"]`)?.classList.add('opened')
 }
 if(jobBrowse?.rows[jobBrowse.index]!==j)jobBrowse=null
 if(jobBrowse){
   previousJob.disabled=jobBrowse.index===0
   nextJob.disabled=jobBrowse.index===jobBrowse.rows.length-1
   // Counted within its part of the list, as the headings count it.
   let place=jobBrowse.index, part=0
   while(place>=jobBrowse.parts[part])place-=jobBrowse.parts[part++]
   $('#jobPosition').textContent=(place+1)+' / '+jobBrowse.parts[part]
 }
 const portals=(j.portals||[]).map(name=>portalAddresses[name]?link(name,portalAddresses[name]):esc(name)).join(', ')
 // What an open listing leaves out is said as well. Academic posts have conditions of their own.
 const open=!j.expired&&!j.notice, usual=open&&j.type!=='Akademik'
 const fields=[
  ['Şehir',j.cities,open],
  ['Eğitim',educationLevels.filter(level=>j.education.includes(level)),usual],
  ['KPSS puan türü',j.exams||[]],
  ['En düşük KPSS puanı',j.scores],
  ['KPSS',[],usual&&!j.noKPSS&&!j.scores.length&&!j.exams?.length]
 ].filter(([,values,always])=>values.length||always).map(([name,values])=>[name,values.length?esc(values.join(', ')):'<span class="unstated">Belirtilmemiş</span>'])
 if(portals)fields.push(['Başvuru yeri',portals])
 const links=jobSourceLinks(j.sources,j.deadlineEvidence)
 const left=countdown(j), canShare=touch.matches&&Boolean(navigator.share)
 const badges=[
  j.fresh?'<span class="badge fresh">Yeni</span>':'',
  j.type==='Diğer'||j.type==='Duyuru'?'':`<span class="badge">${esc(j.type)}</span>`,
  plainStatus.includes(j.status)?'':`<span class="badge ${j.status==='Başvuruya açık'?'openDate':j.warnings?'alertDate':'inactive'}">${esc(j.status)}</span>`,
  j.count?`<span class="badge">${j.count.toLocaleString('tr')} kişi</span>`:''
 ].join('')
 // SBB's own links to an advert stop working at once, so the visitor has to look it up there.
 const onlySBB=Object.keys(j.sources).join()==='SBB'
 const sbbHelp=j.sources.SBB?'<p class="filter-note">SBB tek bir ilana bağlantı vermiyor. Açılan sayfadaki “Kurum / Kuruluş Adı” kutusunda <b>'+esc(j.name.trim())+'</b> ara, listeden şunu seç: '+esc(j.title.trim())+'</p>':''
 show(j.heading,`<p class="job-employer">${esc(j.byline)}</p>
 <div class="badges">${badges}</div>
 ${j.cancellation?'<p class="noticeText">Bu ilan iptal edildi.</p>'+link('Resmî iptal duyurusunu aç',j.cancellation):''}
 ${j.warnings?'<p class="noticeText">Bu kurum için iptal veya düzeltme duyurusu var. Hangi kadroyu kapsadığını kontrol et.</p>'+Object.entries(j.warnings).map(([name,url])=>link(name,url)).join(''):''}
 ${j.status==='Kaynaktan kaldırıldı'?'<p class="noticeText">Kaynak bu ilanı listesinden kaldırdı. Nedeni belirtilmemiş. Başvurmadan önce kuruma sor.</p>':''}
 <div class="dates"><div class="${j.expired?'':'deadline'} ${closing(j)?'soon':''}">Son başvuru<b class="${j.end?'':'unstated'}">${j.end?date(j.end):'Belirtilmemiş'}</b>${left?'<span>'+left+'</span>':''}</div><div>Başvuru başlangıcı<b class="${j.start?'':'unstated'}">${j.start?date(j.start):'Belirtilmemiş'}</b></div></div>
 ${j.positionDeadlines?.length?'<p><b>Kadroya göre son başvuru tarihleri</b><br>'+j.positionDeadlines.map(date).join(' · ')+'</p>':''}
 ${fields.length?'<dl class="job-facts">'+fields.map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('')+'</dl>':''}
 ${j.noKPSS?'<div class="facts">İlanda en az bir kadro veya aday grubu için KPSS muafiyeti belirtiliyor.</div>':''}
 ${links.official}
 ${onlySBB?sbbHelp:''}
 <div class="detail-actions">
  <button type="button" id="detailSave"></button>
  <button type="button" class="review-toggle" id="detailReview"></button>
  ${applicationControls(j)}
  <button type="button" id="shareJob">${icon(canShare?'share':'copy')}${canShare?'Paylaş':'Bağlantıyı kopyala'}</button>
 </div>
 <input type="text" id="jobShareUrl" aria-label="İlan bağlantısı" readonly hidden>
 ${j.historical?'<p>Bu duyuru '+date(j.published)+' tarihinde yayımlandı. Son tarih doğrulanamadığı ve yayın üzerinden bir yıldan fazla geçtiği için arşivde.</p>':''}
 ${positionsHtml(j)}
 ${j.applicationNote?'<p>'+esc(j.applicationNote)+'</p>':''}
 ${j.dateSources?'<p><b>'+(j.end?'Tarih kaynağı':'Tarihler farklı. Kurumdan doğrula.')+'</b><br>'+Object.entries(j.dateSources).map(([k,v])=>esc(k)+' · '+v.map(date).join(', ')).join('<br>')+'</p>':''}
 ${links.others?'<h4>'+(links.official?'Diğer kaynaklar':'Kaynaklar')+'</h4>'+links.others:''}
 ${j.sources.SBB&&!onlySBB?sbbHelp:''}
 <p class="filter-note">Başvuru tarihini ve koşullarını kurumun duyurusundan doğrula.</p>`,{job:j,back})
 const saveButton=$('#detailSave'), reviewButton=$('#detailReview')
 const showMarks=()=>{
  const stored=favorite(j)
  saveButton.className=stored?'save active':'save'
  saveButton.setAttribute('aria-pressed',String(stored))
  saveButton.innerHTML=icon('save')+(stored?'Kaydedildi':'Kaydet')
  reviewButton.setAttribute('aria-pressed',String(isReviewed(j)))
  reviewButton.innerHTML=reviewLabel(isReviewed(j))
  $('#editApplication').outerHTML=applicationControls(j)
  $('#editApplication').onclick=()=>editApplication(j,back)
 }
 showMarks()
 // Undo works from the message too, so the buttons follow every change.
 marksChanged=()=>{if(saveButton.isConnected)showMarks()}
 for(const [button,toggle] of [[saveButton,toggleFavorite],[reviewButton,toggleReview]])button.onclick=async()=>{
  button.disabled=true
  await toggle(j)
  button.disabled=false
 }
 $('#shareJob').onclick=()=>shareJob(j,canShare)
}
let marksChanged=()=>{}
async function shareJob(j,canShare){
 const url=new URL('./',location.href)
 url.hash='ilan='+jobId(j.key)
 if(canShare){
  try{await navigator.share({title:j.heading+' · '+j.byline,url:url.href})}catch{}
  return
 }
 const field=$('#jobShareUrl')
 try{
  await navigator.clipboard.writeText(url.href)
  notify('Bağlantı kopyalandı.')
 }catch{
  if(!field.isConnected)return
  notify('Bağlantıyı alandan kopyalayabilirsin.')
  field.value=url.href
  field.hidden=false
  field.focus()
  field.select()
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
 const entries=jobs.filter(j=>j.sources[k]&&!j.parts)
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
const failures=Object.keys(feed.status).filter(k=>feed.status[k].failed||feed.status[k].partial||feed.status[k].unreadDocuments)
if(failures.length)$('#sources').textContent='Kaynaklar ('+failures.length+' uyarı)'

// On wide screens the filters are a permanent column, on others a window of their own.
const wide=matchMedia('(min-width:900px)'), roomy=matchMedia('(min-width:1180px)'), phone=matchMedia('(max-width:760px)')
function placeFilters(){
 if(filterSheet.open)filterSheet.close()
 if(wide.matches)$('.layout').prepend($('#advanced'))
 else filterSheet.append($('#advanced'))
}
// The city stands in the search field where it has room, otherwise among the quick filters.
function placeQuick(){
 if(phone.matches)$('.quick').prepend($('#cityOpen'))
 else $('#searchForm .primary').before($('#cityOpen'))
 if(roomy.matches)$('.views').append($('.quick'))
 else $('.views').prepend($('.quick'))
}
wide.onchange=()=>{placeFilters();renderChoices(selection())}
roomy.onchange=phone.onchange=placeQuick
placeFilters()
placeQuick()
$('#toggle').onclick=()=>{
 address=''
 openWindow(filterSheet)
 renderChoices(selection())
 $('#advanced').scrollTop=0
 $('#advanced h2').focus({preventScroll:true})
}
$('#closeFilters').onclick=()=>filterSheet.close()
function goToResults(){
 const heading=$('#heading'), top=heading.getBoundingClientRect().top
 heading.focus({preventScroll:true})
 // Nothing moves when the start of the list is in sight already.
 if(top<$('.top').getBoundingClientRect().bottom||top>innerHeight/3)heading.scrollIntoView({block:'start',behavior:smooth()})
}
$('#showResults').onclick=()=>{filterSheet.close();goToResults()}
$('#skip').onclick=goToResults
$('#typeTabs').onclick=e=>{
 const tab=e.target.closest('button')
 if(!tab)return
 $('#quickType').value=tab.dataset.type
 render()
 const chosen=$(`#typeTabs [data-type="${tab.dataset.type}"]`)
 chosen.focus({preventScroll:true})
 chosen.scrollIntoView({block:'nearest',inline:'nearest'})
}
$('#unknownShow').onclick=()=>{
 $('#showUnknown').checked=true
 render()
 const first=resultRows.findIndex(j=>fit(j,readSearch(selection()))?.gap==='more')
 if(first>=limit){limit=Math.ceil((first+1)/pageSize)*pageSize;render(false)}
 const card=$(`article[data-id="${resultRows[first]?.i}"]`)
 card?.querySelector('.open-job').focus({preventScroll:true})
 ;(card?.previousElementSibling||card)?.scrollIntoView({block:'start',behavior:smooth()})
}
$('#more').onclick=()=>{
 const firstNewRow=limit
 limit+=pageSize*2
 render(false)
 document.querySelectorAll('#list article')[firstNewRow]?.querySelector('.open-job').focus({preventScroll:true})
}
$('#clear').onclick=()=>{clearFilters();showStart();$('#advanced h2').focus({preventScroll:true})}
for(const b of document.querySelectorAll('nav button'))b.onclick=()=>{
 // The tab that is already open leads back to its start.
 if(b.id===mode)scrollTo({top:0,behavior:smooth()})
 else{selectMode(b.id,{push:true});scrollTo(0,0)}
}
for(const id of ['news','urgent'])$('#'+id).onclick=()=>{
 const filters=selection()
 filters.deadline=''
 const next=mode===id?'all':id
 selectMode(next,{filters,sort:defaultSort[next]||0})
 $('#'+id).focus({preventScroll:true})
}
// Results that change under a list that was scrolled down are shown from the start.
function showStart(){
 const top=$('.results').getBoundingClientRect().top, under=$('.top').getBoundingClientRect().bottom+12
 if(top<under)scrollBy(0,top-under)
}
$('#query').oninput=()=>{render();showStart()}
$('#queryClear').onclick=()=>{
 $('#query').value=''
 $('#query').focus()
 $('#query').oninput()
}
$('#quickType').onchange=$('#sort').onchange=()=>render()
$('#deadline').onchange=()=>{
 if(mode==='urgent')selectMode('all',{filters:selection(),sort:0})
 else render()
 showStart()
}
$('#advanced').oninput=e=>{
 if(e.target.id==='deadline')return
 if(e.target.id==='noKPSS'){
  const score=$('#score')
  score.disabled=e.target.checked
  if(score.disabled)score.value=''
 }
 render()
 showStart()
}
$('#searchForm').onsubmit=e=>{
 e.preventDefault()
 render()
 // Puts a phone's keyboard away.
 $('#query').blur()
 goToResults()
}
$('.brand').onclick=e=>{
 if(e.ctrlKey||e.metaKey||e.shiftKey)return
 e.preventDefault()
 rememberSearch()
 selectMode('all',{filters:{},sort:0,push:true})
 scrollTo(0,0)
}

$('#cityOpen').onclick=()=>{
 const pool=find({...selection(),city:'',cityStrict:false}).filter(({job,gap})=>!gap&&inMode(job)&&!job.notice).map(({job})=>job)
 const counts=new Map(provinceList.map(city=>[city,0]))
 for(const job of pool)for(const city of job.cities)if(counts.has(city))counts.set(city,counts.get(city)+1)
 const chosen=new Set(cityNames($('#city').value))
 const order=[...provinceList].sort((a,b)=>Number(chosen.has(b))-Number(chosen.has(a))||a.localeCompare(b,'tr'))
 show('Şehir seç',`<div class="city-window"><div class="city-pick">
  <input type="search" id="citySearch" aria-label="Şehir ara" placeholder="Şehir ara" autocomplete="off">
  <ul id="cityList">${order.map(city=>`<li><label class="${counts.get(city)?'':'none'}"><input type="checkbox" value="${city}" ${chosen.has(city)?'checked':''}><span>${city}</span><small>${counts.get(city)||''}</small></label></li>`).join('')}</ul>
  <p id="cityNone" class="filter-note" hidden>Bu adla şehir bulunamadı.</p></div>
  <div class="city-map"><button type="button" id="mapOpen">${icon('map')}Haritadan seç</button><div id="atlasPlace"></div></div></div>
  <div class="window-foot"><button type="button" id="cityClear">Temizle</button><button type="button" class="primary" id="cityDone"></button></div>`,{wide:wide.matches})
 const checks=[...document.querySelectorAll('#cityList input')]
 function apply(){
  const cities=checks.filter(box=>box.checked).map(box=>box.value).sort((a,b)=>a.localeCompare(b,'tr'))
  if(cities.join()!==$('#city').value){
   $('#city').value=cities.join()
   if(!cities.length)$('#cityStrict').checked=false
   render()
   showStart()
  }
  const count=find(selection()).filter(({job,gap})=>!gap&&inMode(job)&&(!inListings()||!job.notice)).length
  $('#cityDone').textContent=count+' ilanı göster'
  $('#cityClear').hidden=!cities.length
  for(const path of document.querySelectorAll('#atlas path'))path.classList.toggle('chosen',cities.includes(path.dataset.city))
 }
 $('#cityList').onchange=apply
 $('#citySearch').oninput=()=>{
  const text=norm($('#citySearch').value.trim())
  for(const box of checks){
   const name=norm(box.value)
   box.closest('li').hidden=!(name.startsWith(text)||text.length>2&&name.includes(text))
  }
  $('#cityNone').hidden=checks.some(box=>!box.closest('li').hidden)
 }
 $('#citySearch').onkeydown=e=>{
  if(e.key!=='Enter')return
  e.preventDefault()
  const first=$('#citySearch').value.trim()&&checks.find(box=>!box.closest('li').hidden)
  if(!first){dialog.close();goToResults();return}
  first.checked=!first.checked
  $('#citySearch').value=''
  $('#citySearch').oninput()
  first.scrollIntoView({block:'nearest'})
  apply()
 }
 $('#cityClear').onclick=()=>{for(const box of checks)box.checked=false;apply();$('#citySearch').focus({preventScroll:true})}
 $('#cityDone').onclick=()=>{dialog.close();goToResults()}
 $('#mapOpen').onclick=async()=>{
  const place=$('#atlasPlace')
  $('#mapOpen').disabled=true
  try{await loadScript('map.js')}catch{
   if(!place.isConnected)return
   $('#mapOpen').disabled=false
   notify('Harita yüklenemedi. Tekrar dene.')
   return
  }
  if(!place.isConnected)return
  $('#mapOpen').hidden=true
  // The list beside it has the same choices for keyboards and screen readers.
  place.innerHTML='<svg id="atlas" viewBox="0 0 1008 480" aria-hidden="true">'+provinceList.map(city=>`<path data-city="${city}" class="${counts.get(city)?'has':''}" d="${provinces[city].join(' ')}"><title>${city} · ${counts.get(city)} ilan</title></path>`).join('')+'</svg><p class="filter-note" id="mapHint">Yeşil illerde aramana uyan ilan var.</p>'
  $('#atlas').onclick=e=>{
   const box=checks.find(box=>box.value===e.target.dataset?.city)
   if(!box)return
   box.checked=!box.checked
   $('#mapHint').textContent=box.value+' · '+counts.get(box.value)+' ilan'
   apply()
  }
  $('#atlas').onpointerover=e=>{const city=e.target.dataset?.city;if(city)$('#mapHint').textContent=city+' · '+counts.get(city)+' ilan'}
  apply()
 }
 apply()
 if(!wide.matches)return
 $('#mapOpen').click()
 $('#citySearch').focus()
}

function ruleName(v){
 return criterionTerms({query:'',org:'',city:'',cityStrict:false,src:'',memcat:'',profession:'',education:'',score:'',noKPSS:false,unknown:false,deadline:'',type:[],status:[],...v})
  .map(([id,term])=>id==='query'?term:criterionLabel(id,term)).join(' · ')
}
async function changeSearch(rule,remove){
 try{
  await accountSettled
  const key=searchKey(rule)
  if(signedIn()){
   const stored=accountEntries('search').find(item=>searchKey(item.payload)===key)
   await writeAccountItem('search',stored?.item_key||key,remove?null:rule)
  }else{
   const at=followRules.findIndex(other=>searchKey(other)===key)
   if(remove&&at>=0)followRules.splice(at,1)
   if(!remove&&at<0)followRules.push(rule)
   writeLocal('searchAlerts',followRules)
   render(false)
  }
  return true
 }catch{
  notify('Arama güncellenemedi. Tekrar dene.')
  return false
 }
}
function renderFollow(criterion){
 const rules=currentSearches(), button=$('#follow')
 const unsaved=inListings()&&ruleName(criterion)&&!rules.some(rule=>searchKey(rule)===searchKey(criterion))
 button.hidden=!unsaved&&!rules.length
 button.classList.toggle('unsaved',Boolean(unsaved))
 const fresh=unsaved?0:newInSearches(rules)
 button.innerHTML=icon('star')+'<span>'+(unsaved?'Aramayı kaydet':'Kayıtlı aramalar'+(fresh?'':' <small>'+rules.length+'</small>'))+'</span>'+(fresh?'<span class="count">'+fresh+' yeni</span>':'')
 button.onclick=!unsaved?()=>openSavedSearches():async()=>{
  button.disabled=true
  if(await changeSearch(criterion,false))notify('Arama kaydedildi. Yeni ilanlarını buradan görebilirsin.','Aramalarım',openSavedSearches)
  button.disabled=false
 }
}
function newInSearches(rules){
 const searches=rules.map(readSearch)
 return jobs.filter(j=>j.fresh&&!j.parts&&!j.expired&&!isReviewed(j)&&searches.some(search=>fit(j,search)?.gap==='')).length
}
function openSavedSearches(back=null){
 const rules=currentSearches()
 show('Kayıtlı aramalar',(rules.length?'<ul class="saved-searches">'+rules.map((rule,i)=>{
  const found=find(rule).filter(({job,gap})=>!gap&&!job.parts&&!job.expired&&!job.notice&&!isReviewed(job))
  const fresh=found.filter(({job})=>job.fresh).length
  const label=esc(ruleName(rule)||'Kayıtlı arama')
  return `<li><button type="button" data-open-rule="${i}"><b>${label}</b><small>${found.length} ilan${fresh?' · <span class="new-count">'+fresh+' yeni</span>':''}</small></button><button type="button" data-remove="${i}" aria-label="Kaldır · ${label}">Kaldır</button></li>`
 }).join('')+'</ul>':'<p>Bir arama yap veya filtre seç, sonra “Aramayı kaydet” düğmesine dokun. O aramaya uyan yeni ilanları burada görürsün.</p>')+
 (!signedIn()?'<p class="filter-note">Aramalar bu tarayıcıda saklanır. Giriş yaparsan her cihazında görünür.</p>':''),{back})
 document.querySelectorAll('[data-open-rule]').forEach(b=>b.onclick=()=>applySavedSearch(rules[+b.dataset.openRule]))
 document.querySelectorAll('[data-remove]').forEach(b=>b.onclick=async()=>{
  const rule=rules[+b.dataset.remove]
  b.disabled=true
  if(!await changeSearch(rule,true)){b.disabled=false;return}
  const reopen=()=>{if(dialog.open&&$('#title').textContent==='Kayıtlı aramalar')openSavedSearches(back)}
  reopen()
  ;($('[data-open-rule]')||$('#closeDialog')).focus()
  notify('Arama kaldırıldı.','Geri al',async()=>{if(await changeSearch(rule,false))reopen()})
 })
}
function renderReminders(){
 const button=$('#applicationReminders'), reminders=upcomingApplications()
 button.hidden=!reminders.length||!['all','saved'].includes(mode)
 if(button.hidden)return
 button.innerHTML=icon('bell')+'<span>'+(reminders.length>1
  ?'Takip ettiğin '+reminders.length+' ilanın son başvuru günü yaklaşıyor'
  :'Takip ettiğin bir ilan için '+lower(daysText(reminders[0].deadline)))+'</span>'+icon('next')
}
$('#applicationReminders').onclick=()=>openApplicationReminders()

// The first step of the history is the list, then the listing a shared link names.
restoreAccount()
const initialSearch=readSearchUrl()
const initialRows=history.state?.limit||pageSize
selectMode(initialSearch.mode,initialSearch)
if(initialRows>limit){limit=initialRows;render(false)}
if(history.state?.window&&!sharedKey())enter({limit},location.href,true)
setupReviews()
openSharedJob()

// A tab that was left open asks for a newer list when the visitor returns to it.
let lastCheck=Date.now()
document.addEventListener('visibilitychange',async()=>{
 if(document.hidden){rememberSearch();return}
 if(!/^https?:$/.test(location.protocol)||Date.now()-lastCheck<30*60000)return
 lastCheck=Date.now()
 try{
  const response=await fetch('./data.js',{cache:'no-cache'})
  if(!response.ok)return
  const data=JSON.parse((await response.text()).replace(/^window.feed=/,''))
  $('#refreshList').hidden=data.updated===feed.updated&&dayInIstanbul()===today
 }catch(err){console.warn(err)}
})
$('#refreshList').innerHTML=icon('again')+'<span>İlan listesi güncellendi. Yenile</span>'
$('#refreshList').onclick=()=>location.reload()
