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
  const short=word===big&&word.length<7&&all[at-1]==='('&&all[at+word.length]===')'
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
 text=only(text,/^(.*?(?:a\.?ş\.?|şti\.?|şirketi|vakfı|başkanlığı|gözlemevleri|işletmesi)\s*)[(/](?!\d+\))/)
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
function headline(j){
 let title=j.title.replace(/\s+/g,' ').trim()
 // The same official sentence every year; the exam's name says it all.
 const placement=title.match(/^(.*?):\s*Bazı Kamu Kurum/i)
 if(placement)return tidy(placement[1])+' tercihleri'
 if(norm(title)==='kurum disi kamu isci alimi')return 'İşçi Alımı'
 title=before(before(title,/\s*[-–]\s*ıln\d+$/),/\s*\(işçi alımı\)$/).replace(/^(.{8,}) \1$/,'$1')
 // "İptal İlanı (… Üniversitesi Rektörlüğü)" and "… Üniversitesi (İptal İlanı)"
 const remark=lower(title).match(/(?:^|\(\s*)(iptal|düzeltme|süre uzatım) ilanı\s*(?:\(|\)|$)/)
 if(remark)return tidy(remark[1]+' ilanı')
 title=after(withoutEmployer(title,institutionOf(j)),/^\d[\d.]*(?![\d/])\s*(?:\([^)]*\)\s*)?(?:kişilik\s+|adet\s+)?/)
 const more=title.match(/ ve \d+ kadro daha$/)?.[0]
 if(more)return tidy(title.slice(0,-more.length))+more
 const plain=before(title,/(?:^|\s+)(?:alacak|alıcak|alınacak)(?:tır)?\.?$|\s+alımı?\s+ilanı(?:\s*-\s*\d+)?$|\s+alımı$/)
 return plain===title?tidy(title):tidy(plain||'Personel')+' Alımı'
}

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
 const roles=[j.role,j.memTitle||'',...j.roles,...(j.rules||[]).map(([role])=>role),...(j.vacancies||[]).map(([role])=>role)]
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
 bakici:['bakim'],asker:['er','erbas','subay','astsubay'],akademisyen:['akademik'],
 urfa:['sanliurfa'],antep:['gaziantep'],maras:['kahramanmaras'],izmit:['kocaeli'],adapazari:['sakarya'],antakya:['hatay'],icel:['mersin']
}
const professions='anestezi arşivci aşçı astsubay avukat bahçıvan bakıcı bekçi bilgisayar biyolog boyacı büro diyetisyen doktor ebe eczacı elektrikçi fizyoterapist garson gardiyan güvenlik harita hemşire hizmetli imam inşaat itfaiye kaloriferci kasiyer kaynakçı kimyager kütüphaneci laborant makinist marangoz mimar muhasebeci mühendis müezzin operatör öğretmen paramedik polis programcı psikolog röntgen sekreter sosyolog subay şoför teknisyen tekniker temizlik tercüman tesisatçı uzman vaiz veteriner zabıta ziraat'.split(' ')
// Kinds of recruitment, which every listing states.
const kinds=/^(?:memur|isci|sozlesmeli|akadem|ogretim|arastirma|kpss|osym|tercih|personel|belediye|universite|bakanlik|sydv|asker|subay|astsubay|mufettis|lise|lisans|onlisans|ilkogretim|ilkokul)/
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
const vocabulary=new Map(), spelling=new Map(professions.map(word=>[norm(word),word])), queryWords=new Map()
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
const readQuery=text=>searchTokens(String(text||'').replace(/(\p{L})[’']\p{L}+/gu,'$1')).filter(word=>!noise.test(word)).map(queryWord)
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
const vagueTitle=/^(?:(?:surekli|gecici|daimi|sozlesmeli|4b|proje|bazli|lisans|onlisans|mezunu)\s)*(?:personel|isci|memur) alimi$|merkezi yerlestirme|tercihleri$/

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
 let best='',closest=word.length<6?1.5:2.5
 for(const known of spelling.keys()){
  if(known.length<4||Math.abs(known.length-word.length)>2)continue
  const far=distance(word,known)+(known[0]===word[0]?0:.6)-Math.min(vocabulary.get(known)||0,400)/1000
  if(far<closest){closest=far;best=known}
 }
 return best&&spelling.get(best)
}
