// Turns the scanned records into listings that are easy to read, filter and search.
const norm=s=>String(s??'').toLocaleLowerCase('tr').normalize('NFD').replace(/\p{M}/gu,'').replaceAll('ı','i')
const searchTokens=s=>norm(s).replace(/\b4\s*[/-]\s*([a-d])\b/g,'4$1').match(/[a-z0-9]+/g)||[]
const provinceList=['Adana','Adıyaman','Afyonkarahisar','Ağrı','Aksaray','Amasya','Ankara','Antalya','Ardahan','Artvin','Aydın','Balıkesir','Bartın','Batman','Bayburt','Bilecik','Bingöl','Bitlis','Bolu','Burdur','Bursa','Çanakkale','Çankırı','Çorum','Denizli','Diyarbakır','Düzce','Edirne','Elazığ','Erzincan','Erzurum','Eskişehir','Gaziantep','Giresun','Gümüşhane','Hakkari','Hatay','Iğdır','Isparta','İstanbul','İzmir','Kahramanmaraş','Karabük','Karaman','Kars','Kastamonu','Kayseri','Kırıkkale','Kırklareli','Kırşehir','Kilis','Kocaeli','Konya','Kütahya','Malatya','Manisa','Mardin','Mersin','Muğla','Muş','Nevşehir','Niğde','Ordu','Osmaniye','Rize','Sakarya','Samsun','Siirt','Sinop','Sivas','Şanlıurfa','Şırnak','Tekirdağ','Tokat','Trabzon','Tunceli','Uşak','Van','Yalova','Yozgat','Zonguldak']
const provinceNames=provinceList.map(name=>[norm(name),name])
// Universities named after something other than their province. Those with campuses in several provinces are left out.
const universityCities={
 Adana:['cukurova'],
 Afyonkarahisar:['afyon kocatepe'],
 Ankara:['atilim','baskent','bilkent','cankaya','gazi','hacettepe','ihsan dogramaci bilkent','lokman hekim','orta dogu teknik','ostim teknik','ted','tobb ekonomi','turk hava kurumu','ufuk','yuksek ihtisas'],
 Antalya:['akdeniz','alanya'],
 'Balıkesir':['bandirma onyedi eylul'],
 Bursa:['mudanya'],
 'Çorum':['hitit'],
 Denizli:['pamukkale'],
 'Diyarbakır':['dicle'],
 Edirne:['trakya'],
 'Elazığ':['firat'],
 Erzurum:['ataturk'],
 'Eskişehir':['anadolu'],
 Gaziantep:['hasan kalyoncu','sanko'],
 Hatay:['iskenderun teknik'],
 Isparta:['suleyman demirel'],
 'İstanbul':['acibadem','altinbas','bahcesehir','beykoz','bezm','biruni','bogazici','demiroglu bilim','dogus','fatih sultan mehmet','fenerbahce','galatasaray','halic','ibn haldun','isik','istinye','kadir has','koc','maltepe','marmara','mef','mimar sinan','nisantasi','ozyegin','piri reis','sabanci','turk alman','turkiye uluslararasi islam','uskudar','yeditepe','yildiz teknik'],
 'İzmir':['dokuz eylul','ege','yasar'],
 Karaman:['karamanoglu mehmetbey'],
 Kars:['kafkas'],
 Kayseri:['abdullah gul','erciyes','nuh naci yazgan'],
 Kocaeli:['gebze teknik'],
 Konya:['kto karatay','necmettin erbakan','selcuk'],
 Malatya:['inonu'],
 Mersin:['cag','tarsus','toros'],
 'Nevşehir':['kapadokya'],
 Rize:['recep tayyip erdogan'],
 Samsun:['ondokuz mayis'],
 'Şanlıurfa':['harran'],
 Trabzon:['avrasya','karadeniz teknik'],
 Tunceli:['munzur']
}
// Many records name no city although the institution's name does: Bursa Teknik Üniversitesi, Sivas Gölova SYDV.
function impliedCities(name){
 const n=searchTokens(name).join(' ').replace(/^t c /,'')+' '
 // Ordu Yardımlaşma Kurumu belongs to the army, not to the province.
 if(n.startsWith('ordu yardimlasma'))return []
 const inside=norm(name).match(/\(([^)]+)\)/)?.[1]
 const own=provinceNames.filter(([province])=>n.startsWith(province+' ')||inside===province).map(([,province])=>province)
 if(own.length||!n.includes('universite'))return own
 return Object.keys(universityCities).filter(city=>universityCities[city].some(start=>n.startsWith(start+' ')))
}

// Capital letters that belong to an abbreviation, not to a shouted title.
const abbreviations=new Set('AKN ASO AŞ BDDK BOTAŞ DHMİ DSİ EKPSS EPDK IT İPA İŞKUR KOSGEB KPSS KTO KVKK MEB MEF MSB MTA MYO ODTÜ OGM OSTİM ÖSYM PTT RTÜK SBB SGK SPK SYDV TCDD TED TEDAŞ TEİAŞ TMO TOBB TOKİ TSE TÜBİTAK TÜİK TÜRASAŞ II III IV'.split(' '))
const smallWords=new Set(['ve','ile','veya','için'])
const upper=s=>s.toLocaleUpperCase('tr'), lower=s=>s.toLocaleLowerCase('tr')
function tidy(text){
 const letters=text.replace(/[^\p{L}]/gu,'')
 const shouted=letters.replace(/\p{Ll}/gu,'').length>letters.length*.7
 return text.replace(/\s+/g,' ').replace(/ (?=[),.])/g,'').trim().replace(/[\p{L}\d’']+/gu,(word,at,all)=>{
  const big=upper(word)
  const short=word===big&&word.length<7&&all[at-1]==='('&&all[at+word.length]===')'&&!provinceNames.some(([name])=>name===norm(word))
  if(abbreviations.has(big)||short)return big
  if(!shouted&&word===big&&/\p{L}{2}/u.test(word))return word
  if(at&&smallWords.has(lower(word)))return lower(word)
  return upper(word[0])+lower(word.slice(1))
 })
}
// Patterns are written in lower case, because "İ" and "I" don't match "i" and "ı" by themselves.
const before=(text,pattern)=>{const found=lower(text).match(pattern);return found?text.slice(0,found.index):text}
const after=(text,pattern)=>{const found=lower(text).match(pattern);return found?text.slice(found[0].length):text}
const only=(text,pattern)=>{const found=lower(text).match(pattern);return found?text.slice(0,found[1].length):text}
// İŞKUR's civil servant list names the office that posted the advert; the institution is in the title.
const officeName=/ • işkur$/, body=/^.*(?:belediyesi|bakanlığı|başkanlığı|müdürlüğü|üniversitesi|kurumu|ajansı|valiliği|kaymakamlığı)(?= )/
const institutionOf=j=>officeName.test(lower(j.name))&&lower(j.title).match(body)?j.title.slice(0,lower(j.title).match(body)[0].length):j.name
// Names from İŞKUR often end with the closing date, the position or a remark.
function employer(name){
 let text=name.trim()
 if(!/^t\.?\s*c\.?\s*devlet demir/.test(lower(text)))text=after(text,/^t\.\s*c\.\s*(?=\S)/)
 text=before(text,/[\s(-]*\d{1,2}[./]\d{1,2}[./]\d{2,4}(?!\d).*$/)
 text=only(text,/^(.*?(?:[\s.]a\.?ş\.?|şti\.?|şirketi|vakfı|başkanlığı|gözlemevleri|işletmesi)\s*)[(/](?!\d+\))/)
 text=only(text,/^(.*?(?:[\s.]a\.?ş\.?|şti\.?|şirketi|vakfı)\s*)-\s*\p{L}/u)
 text=only(text,/^(.*?sosyal (?:yardımlaşma ve dayanışma|dayanışma ve yardımlaşma) vakfı) (?!\()/)
 text=before(text,/ (?:ilanı|rektörlüğü)$/)
 if(/ belediye (?:başkanlığı|bşk\.?)$/.test(lower(text)))text=before(text,/ (?:başkanlığı|bşk\.?)$/)+'si'
 return tidy(text.replace(/ (?:Rektörlüğü|REKTÖRLÜĞÜ)(?= \()/,'').replace(/^T\.C\.(?=\p{L})/u,'T.C. '))
}
// The words that end an institution's name inside a title: "… Üniversitesi Rektörlüğünden Öğretim Üyesi Alım İlanı".
const bodyWord=/^(?:bakanligi|baskanligi|mudurlugu|belediyesi|universitesi|rektorlugu|kurumu|kurulu|vakfi|sydv|odasi|ajansi|enstitusu|komutanligi|yuksekokulu|birligi|sirketi|as|sti|s|mud|ist)(?:n?[dt][ea]n?)?$/
const filler=new Set(['t','c','ve','genel','ili','ilcesi','myo','cumhurbaskanligi','belediye',...provinceNames.map(([name])=>name)])
function withoutEmployer(title,name){
 const parts=[...title.matchAll(/[\p{L}\d]+/gu)].map(m=>({word:norm(m[0]),end:m.index+m[0].length}))
 const known=searchTokens(name)
 let cut=known.every((word,i)=>word===parts[i]?.word)?parts[known.length-1]?.end||0:0
 let named=false
 for(const {word,end} of parts){
  const own=known.some(k=>k===word||k.length>3&&word.startsWith(k)&&bodyWord.test(word))
  if(!own&&!filler.has(word)&&!bodyWord.test(word))break
  named=named||own
  if(named&&bodyWord.test(word))cut=Math.max(cut,end)
 }
 const rest=title.slice(cut).replace(/^[\s.,:;–-]+/,'')
 return /\p{L}{3}/u.test(rest)?rest:title
}
// Forms read from a scan leave marks on the names: "Meslek.: Beden İşçisi", "Eğitmen L", "Loder (Bir) Operatörü", "Veteriner Heklm".
const tradeWords=['Hekim','Ustası','Görevlisi','Personeli','İşçisi','Elemanı','Operatörü','Mühendisi','Teknikeri','Teknisyeni','Uzmanı','Sorumlusu','Yardımcısı']
// Only letters that look alike count as misread, so "Hakim" stays a judge.
const thin=/^[ıiltIİ1]$/
const misread=(word,known)=>word.length===known.length&&[...word].every((letter,i)=>letter===known[i]||thin.test(letter)&&thin.test(known[i]))
const positions=new Map()
function position(name){
 if(positions.has(name))return positions.get(name)
 const text=name.replace(/^\s*Meslek\s*[.:]+\s*/,'').replace(/\s+Açık İş(?!\p{L}).*$/u,'').replace(/\s*\(Bir\)/g,'').replace(/\s+\p{Lu}$/u,'')
 positions.set(name,tidy(text).replace(/^(Destek|Büro) Personel$/,'$1 Personeli').replace(/\p{L}+/gu,word=>tradeWords.find(known=>misread(word,known))||word))
 return positions.get(name)
}
// Every position of a listing once. Those with the most vacancies come first, then the one its title names.
function positionNames(j){
 const people=new Map(), names=new Map((j.roles||[]).map(role=>[norm(position(role)),position(role)])), title=norm(position(j.title))
 for(const [role,,count] of j.vacancies||[]){
  const key=norm(position(role))
  people.set(key,(people.get(key)||0)+(Number(count)||0))
 }
 const weight=key=>(people.get(key)||0)+(title.startsWith(key)?.5:0)
 return [...names.keys()].sort((a,b)=>weight(b)-weight(a)).map(key=>names.get(key))
}
// "Psikolog ve Destek Personeli", "Teknisyen, Destek Personeli ve 4 kadro daha"
function nameList(names,total=names.length){
 const shown=names.slice(0,1)
 for(const name of names.slice(1,total>3?2:3)){
  if([...shown,name].join(', ').length>60)break
  shown.push(name)
 }
 if(total>shown.length)return shown.join(', ')+' ve '+(total-shown.length)+' kadro daha'
 const pair=shown.length===2&&shown.some(name=>name.includes(' ve '))
 return shown.length<2||pair?shown.join(', '):shown.slice(0,-1).join(', ')+' ve '+shown[shown.length-1]
}
function recruiting(names){
 const list=nameList(names)||'Personel'
 return / kadro daha$/.test(list)?list:list+' Alımı'
}
// What a source's title says, without the institution and the number of people.
function statedTitle(j){
 let title=j.title.replace(/\s+/g,' ').trim()
 // The same official sentence every year; the exam's name says it all.
 const placement=title.match(/^(.*?):\s*Bazı Kamu Kurum/i)
 if(placement)return tidy(placement[1])+' tercihleri'
 if(norm(title)==='kurum disi kamu isci alimi')return 'İşçi Alımı'
 title=before(before(title,/\s*[-–]\s*ıln\d+$/),/\s*\(işçi alımı\)$/).replace(/^(.{8,}) \1$/,'$1')
 title=only(title,/^(.*merkezi yerleştirme) duyurusu(?:\s*\(\D*\))?$/)
 // "İptal İlanı (… Üniversitesi Rektörlüğü)" and "… Üniversitesi (İptal İlanı)"
 const remark=lower(title).match(/(?:^|\(\s*)(iptal|düzeltme|süre uzatım) ilanı\s*(?:\(|\)|$)/)
 if(remark)return tidy(remark[1]+' ilanı')
 const own=withoutEmployer(title,institutionOf(j))
 title=after(own,/^\d[\d.]*(?![\d/])\s*(?:\([^)]*\)\s*)?(?:kişilik\s+|adet\s+)?/)
 const more=title.match(/ ve \d+ kadro daha$/)?.[0]
 if(more)return position(title.slice(0,-more.length))+more
 const plain=before(title,/(?:^|\s+)(?:alacak|alıcak|alınacak)(?:tır)?\.?$|\s+alımı?\s+ilanı(?:\s*-\s*\d+)?$|\s+alımı$/)
 if(plain===title)return position(title)
 // "2 mühendis, 1 mimar", "geçici 3 işçi"
 const parts=title===own?[plain]:plain.split(/(?:,| ve)\s*\d+\s+/)
 return recruiting(parts.filter(Boolean).map(part=>position(part.replace(/^(\p{L}+) \d[\d.]* (?=\p{L})/u,(all,word)=>namesPosition(word)?all:word+' '))))
}
// Titles that name no position. Most institutions use them.
const plainTitle=/^(?:(?:surekli|gecici|daimi|sozlesmeli|4b|proje|bazli|lisans|onlisans|mezunu|engelli|akademik)\s?)*(?:personel|isci|memur)?(?: alimi)?$/
const namesPosition=title=>!plainTitle.test(searchTokens(title).join(' '))
// Where the title names no position, another part of the record may: its list of positions,
// "… Belediyesi 1 şehir plancısı alacak" or an institution written as "… Ltd.Şti.-Beden İşçisi".
function headline(j){
 const title=j.stated, more=Number(title.match(/ ve (\d+) kadro daha$/)?.[1]||0)
 if(!more&&namesPosition(title))return title
 const names=positionNames(j)
 if(more)return names.length?nameList(names,Math.max(names.length,more+1)):title
 if(names.length)return recruiting(names)
 const told=(lower(j.memTitle||'').match(/^\D+ \d[\d.]* (.+) alacak$/)
  ||lower(j.name).trim().match(/(?:[\s.]a\.?ş|şti|şirketi|vakfı|gözlemevleri|işletmesi)\.?\s*[(/-]\s*([\p{L}, ]{4,})\)?$/u))?.[1]||''
 return namesPosition(told)?recruiting(told.split(/(?:,| ve(?= \d))\s*(?:\d+\s+)?/).filter(Boolean).map(position)):title
}
const titleHas=(j,pattern)=>pattern.test(searchTokens(j.role).join(' '))
// A bulk advert that lists no positions. A search for a position mentions it, because it may be among them.
const isVague=j=>!j.roles.length&&!j.notice&&j.type!=='Akademik'&&(!namesPosition(j.role)||titleHas(j,/merkezi yerlestirme|tercihleri$/))
// Many institutions share these titles, so the institution's name comes first on the listing.
const employerFirst=j=>j.type==='Akademik'||!namesPosition(j.role)||titleHas(j,/merkezi yerlestirme|(?:iptal|duzeltme|uzatim) ilani$|duzeltme duyurusu$/)

function typeOf(j){
 const title=norm(j.title), categories=(j.categories||[]).join(' ')
 if(j.notice)return 'Duyuru'
 if(/ogretim|arastirma gorevlisi|akademik/.test(title))return 'Akademik'
 if(title.includes('isci'))return 'İşçi'
 if(title.includes('sozlesmeli'))return 'Sözleşmeli Personel'
 if(/memur|itfaiye|uzman yardimci|mufettis|komiser|kontrolor/.test(title))return 'Memur'
 if(j.kind)return j.kind
 // Titles like "Sivas Gölova SYDV 2 Personel Alacak" don't say it, but the source's own category does.
 if(categories.includes('Akademik'))return 'Akademik'
 if(categories.includes('4/B'))return 'Sözleşmeli Personel'
 if(/İşçi|SYDV|Hükümlü/.test(categories)||/sydv|sosyal yardimlasma/.test(norm(j.name)))return 'İşçi'
 if(/KPSS|Mahalli/.test(categories))return 'Memur'
 return 'Diğer'
}

// Search. Words are compared from their beginning, so "van" doesn't find "Eldivan".
// "=" marks a source's name, which has to match as a whole, and "#" an institution's initials.
const plainSources=new Set(['Memurlar.net','İlan.gov.tr','Yerel Yönetimler'])
function searchWords(j){
 const roles=[j.role,j.stated,j.memTitle||'',...j.roles,...(j.rules||[]).map(([role])=>role),...(j.vacancies||[]).map(([role])=>role)]
 const foundation=/sydv|sosyal yardimlasma/.test(norm(j.name))?'SYDV sosyal yardımlaşma ve dayanışma vakfı':''
 const initials=searchTokens(j.employer).filter(word=>word!=='ve'&&word!=='ile').map(word=>word[0]).join('')
 return {
  role:[...new Set(searchTokens(roles.join(' ')))],
  place:[...new Set([...searchTokens([j.name,j.title,foundation,...j.cities].join(' ')),'#'+initials])],
  other:[...new Set([
   ...searchTokens([j.type,j.type==='Sözleşmeli Personel'?'4b':'',...(j.categories||[]),...(j.exams||[]),...j.education].join(' ')),
   ...Object.keys(j.sources).filter(name=>!plainSources.has(name)).flatMap(searchTokens).map(word=>'='+word)
  ])]
 }
}
// Words every listing could carry.
const noise=/^(?:ilan\w*|alim\w*|alinacak|alacak|is|kamu|guncel|son|yeni|ve|ile|icin|mezun\w*|20\d\d)$/
const synonyms={
 doktor:['tabip','hekim'],tabip:['doktor','hekim'],hekim:['doktor','tabip'],sofor:['surucu'],surucu:['sofor'],
 bakici:['bakim'],asker:['er','erbas','subay','astsubay'],cavus:['erbas'],polis:['komiser','emniyet'],
 akademisyen:['akademik'],docent:['uyesi'],profesor:['uyesi'],ilkokul:['ilkogretim'],ortaokul:['ilkogretim'],
 urfa:['sanliurfa'],antep:['gaziantep'],maras:['kahramanmaras'],izmit:['kocaeli'],adapazari:['sakarya'],antakya:['hatay'],icel:['mersin']
}
const professions='anestezi arşivci aşçı astsubay avukat bahçıvan bakıcı bekçi bilgisayar biyolog boyacı büro diyetisyen doktor ebe eczacı elektrikçi fizyoterapist garson gardiyan güvenlik harita hemşire hizmetli imam inşaat itfaiye kaloriferci kasiyer kaynakçı kimyager kütüphaneci laborant makinist marangoz mimar muhasebeci mühendis müezzin operatör öğretmen paramedik polis programcı psikolog röntgen sekreter sosyolog subay şoför teknisyen tekniker temizlik tercüman tesisatçı uzman vaiz veteriner zabıta ziraat'.split(' ')
// Correct words that a list may lack. They help a misspelled search and are never "corrected" themselves.
const everyday='adliye atölye bakanlık bankası başkanlık belediye depo ehliyet emniyet gassal grafik hastane hukuk jandarma katip kreş kurye laboratuvar lojistik mağaza merkez müdürlük müze okul özel park sağlık tarım tasarım üniversite yurt'.split(' ')
// Kinds of recruitment, which every listing states.
const kinds=/^(?:memur|isci|sozlesmeli|akadem|ogretim|arastirma|kpss|osym|tercih|personel|belediye|universite|bakanlik|sydv|asker|subay|astsubay|mufettis|lise|lisans|onlisans|ilkogretim|ilkokul|ortaokul|docent|profesor)/
const endings=/(?:lari|leri|lar|ler|ligi|lugu|lik|luk|si|su|i|u)$/
// The same word as a listing may write it: hemşireler, mühendisliği, sağlığı, Ankara’da.
function wordForms(word){
 const place=word.replace(/[dt][ae]n?$/,'')
 const forms=new Set([word])
 if(provinceNames.some(([name])=>name===place))forms.add(place)
 for(let short=word;endings.test(short);){
  short=short.replace(endings,'')
  if(short.length<3)break
  forms.add(short)
 }
 for(const form of [...forms])if(/k$/.test(form))forms.add(form.slice(0,-1)+'g');else if(/g[iu]$/.test(form))forms.add(form.slice(0,-2)+'k')
 return [...forms]
}
let searched=[]
const vocabulary=new Map(), spelling=new Map([...professions,...everyday,...[...abbreviations].map(lower)].map(word=>[norm(word),word])), queryWords=new Map()
function indexListings(list){
 searched=list
 for(const j of list){
  for(const word of new Set(Object.values(j.words).flat()))vocabulary.set(word,(vocabulary.get(word)||0)+1)
  for(const word of [j.role,j.employer,...j.roles].join(' ').match(/[\p{L}\d]+/gu)||[])if(!spelling.has(norm(word)))spelling.set(norm(word),lower(word))
 }
 for(const [word,name] of provinceNames)spelling.set(word,name)
}
function queryWord(word){
 if(queryWords.has(word))return queryWords.get(word)
 const hits=new Set()
 // Short or numbered words are codes: "er", "4b", and "p3", which must not find "p30".
 if((word.length<3||/\d/.test(word))&&vocabulary.has(word))hits.add(word)
 else{
  const forms=wordForms(word).flatMap(form=>[form,...(synonyms[form]||[])])
  const trades=forms.map(form=>form.replace(/c[iu]$/,''))   // temizlikçi, güvenlikçi
  for(const known of vocabulary.keys()){
   if(forms.some(form=>form===word||form.length>3?known.startsWith(form):known===form)||trades.includes(known))hits.add(known)
   else if(known==='='+word||word.length>2&&known.startsWith('#'+word))hits.add(known)
  }
 }
 const uses=field=>searched.filter(j=>j.words[field].some(known=>hits.has(known))).length
 const forms=wordForms(word).filter(form=>form===word||form.length>3)
 const named=professions.some(name=>forms.some(form=>norm(name)===form||form.length>3&&norm(name).startsWith(form)))
 const place=provinceNames.some(([name])=>wordForms(word).includes(name))||[...hits].some(known=>known[0]==='#')
 // Whether the word names a position. A bulk advert that lists no positions may still include it.
 const position=!kinds.test(word)&&(named||!place&&word.length>2&&!/\d/.test(word)&&uses('role')>0&&uses('role')>=uses('place')/2)
 const result={word,hits,position}
 queryWords.set(word,result)
 return result
}
// Everyday wording, turned into the words the adverts use. "KPSS'siz" is a condition of its own, not a word to look for.
const wordings=[[/\bkpss\W*siz\w*/g,' '],[/\bozel guvenlik/g,'guvenlik'],[/\buniversite mezun\w*/g,'lisans'],[/\b(?:dr|doktor)\W+ogretim/g,'ogretim']]
const asksKpssFree=text=>/\bkpss\W*siz/.test(norm(text))
const readQuery=text=>searchTokens(wordings.reduce((plain,[said,meant])=>plain.replace(said,meant),norm(text)).replace(/(\p{L})[’']\p{L}+/gu,'$1')).filter(word=>!noise.test(word)).map(queryWord)
const hasWord=(words,hits)=>words.some(word=>hits.has(word))
// stated: the listing has every word. Otherwise it is a bulk advert that doesn't list its positions. null: no match.
function compareText(j,words){
 let rank=0,stated=true
 for(const {word,hits,position} of words){
  const weight=hasWord(j.words.role,hits)?3:hasWord(j.words.place,hits)?2:hasWord(j.words.other,hits)?1:0
  if(!weight&&!(position&&j.vague))return null
  if(!weight)stated=false
  // "Gazi" is a better match for Gazi Üniversitesi than for Gaziantep.
  rank+=weight+(j.words.role.includes(word)||j.words.place.includes(word)?.5:0)
 }
 return {rank,stated}
}

// Small spelling mistakes: "hemşre", "muhendsi".
function distance(a,b){
 const rows=[Array.from({length:b.length+1},(_,i)=>i)]
 for(let i=1;i<=a.length;i++){
  rows[i]=[i]
  for(let k=1;k<=b.length;k++){
   rows[i][k]=Math.min(rows[i-1][k]+1,rows[i][k-1]+1,rows[i-1][k-1]+(a[i-1]===b[k-1]?0:1))
   if(i>1&&k>1&&a[i-1]===b[k-2]&&a[i-2]===b[k-1])rows[i][k]=Math.min(rows[i][k],rows[i-2][k-2]+1)
  }
 }
 return rows[a.length][b.length]
}
function correction(word){
 if(word.length<4||/\d/.test(word))return ''
 let best='',closest=word.length<8?1.5:2.5
 for(const known of spelling.keys()){
  if(known.length<4||Math.abs(known.length-word.length)>2)continue
  const far=distance(word,known)+(known[0]===word[0]?0:.6)-Math.min(vocabulary.get(known)||0,400)/1000
  if(far<closest){closest=far;best=known}
 }
 return best&&best!==word?spelling.get(best):''
}
