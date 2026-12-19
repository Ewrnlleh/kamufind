const applicationStatuses = {
  planned: 'Başvuracağım',
  applied: 'Başvurdum',
  waiting: 'Sonuç bekliyorum',
  finished: 'Tamamlandı'
};

let accountRows = new Map();
let accountReady = false;
let accountLoading = false;
let accountGeneration = 0;
const accountWrites = new Set();
const accountKey = (kind, key) => kind + '\n' + key;

function accountEntries(kind) {
  return [...accountRows.values()].filter(item => item.kind === kind);
}

function accountValue(kind, key) {
  return accountRows.get(accountKey(kind, key))?.payload;
}

async function loadAccountItems(user) {
  const generation = ++accountGeneration;
  accountRows = new Map();
  accountReady = false;
  accountLoading = Boolean(user);
  if (!user) { render(false); return; }
  const items = new Map();
  try {
    for (let offset = 0; ; offset += 500) {
      const {data, error} = await reviewClient.from('kamufind_account_items')
        .select('kind,item_key,payload').eq('user_id', user.id)
        .order('kind').order('item_key').range(offset, offset + 499);
      if (generation !== accountGeneration) return;
      if (error) throw error;
      for (const item of data) items.set(accountKey(item.kind, item.item_key), item);
      if (data.length < 500) break;
    }
    accountRows = items;
    accountReady = true;
  } catch {
    if (generation === accountGeneration) $('#reviewMessage').textContent = 'Hesap kayıtları alınamadı. Hesabım bölümünden yeniden dene.';
  } finally {
    if (generation === accountGeneration) {
      accountLoading = false;
      updateAccountRetry();
      render(false);
    }
  }
}

async function writeAccountItem(kind, key, payload) {
  if (new TextEncoder().encode(key).length > 1600) throw new Error('Kayıt anahtarı çok uzun.');
  if (!reviewUser || !accountReady) throw new Error('Hesap kayıtları henüz yüklenmedi.');
  const user = reviewUser.id, generation = accountGeneration;
  const id = accountKey(kind, key);
  if (accountWrites.has(id)) throw new Error('Kayıt güncelleniyor.');
  accountWrites.add(id);
  try {
    const table = reviewClient.from('kamufind_account_items');
    const item = {user_id: user, kind, item_key: key, payload};
    const {error} = payload === null
      ? await table.delete().eq('user_id', user).eq('kind', kind).eq('item_key', key)
      : await table.upsert(item, {onConflict: 'user_id,kind,item_key'});
    if (error) throw error;
    if (generation !== accountGeneration) return;
    if (payload === null) accountRows.delete(id);
    else accountRows.set(id, item);
    render(false);
  } finally {
    accountWrites.delete(id);
  }
}

function favorite(job) {
  return reviewUser ? Boolean(accountValue('favorite', job.key)) : saved.has(job.key);
}

async function toggleFavorite(job) {
  if (!reviewUser) {
    if (saved.has(job.key)) saved.delete(job.key);
    else saved.add(job.key);
    writeLocal('kamufind',[...saved]);
    render(false);
    return;
  }
  await writeAccountItem('favorite', job.key, favorite(job) ? null : {});
}

function currentSearches() {
  return reviewUser ? accountEntries('search').map(item => item.payload) : followRules;
}

function searchKey(value) {
  const text = JSON.stringify(Object.fromEntries(Object.entries(value).sort(([a],[b])=>a.localeCompare(b))));
  return text;
}

function applySavedSearch(value) {
  selectMode('all');
  for (const id of ['query','org','city','education','score','profession','src','memcat'])
    $('#'+id).value = value[id] || '';
  $('#quickType').value = value.type?.[0] || '';
  $('#noKPSS').checked = Boolean(value.noKPSS);
  $('#score').disabled = Boolean(value.noKPSS);
  for (const input of document.querySelectorAll('aside input[name=status]'))
    input.checked = value.status?.includes(input.value) || false;
  $('dialog').close();
  render();
}

function trackedDeadline(job, tracking) {
  if (!job || job.notice || job.warnings || job.expired) return '';
  const options = job.positionDeadlines || [];
  if (options.length) return options.includes(tracking.positionDeadline) ? tracking.positionDeadline : '';
  return job.end || '';
}

function applicationReminder(job, tracking) {
  if (tracking.status !== 'planned') return '';
  const end = trackedDeadline(job, tracking);
  const days = (Date.parse(end) - Date.parse(today)) / 86400000;
  return days >= 0 && days <= 3 ? end : '';
}

function applicationControls(job) {
  const current = accountValue('application', job.key);
  const status = current?.status;
  return `<div class="application-action"><button type="button" id="editApplication">Başvuru takibi</button>
    ${status && applicationStatuses[status]?'<small>'+esc(applicationStatuses[status])+'</small>':''}</div>`;
}

function editApplication(job) {
  if (!reviewUser) {
    $('dialog').close();
    openReviewAccount();
    return;
  }
  const old = accountValue('application', job.key) || {};
  $('dialog').close();
  const positions = [...new Set([...(job.roles || []), ...(job.vacancies || []).map(([role])=>role)].filter(Boolean))];
  const deadlines = job.positionDeadlines || [];
  show('Başvuru takibi', `<p>${esc(job.role)} · ${esc(pretty(job.name))}</p>
    <form class="review-login" id="taskForm">
      <label>Durum <select name="status"><option value="">Durum seç</option>
      ${Object.entries(applicationStatuses).map(([value,label])=>'<option value="'+value+'">'+label+'</option>').join('')}</select></label>
      <label>Başvuracağın kadro <input name="position" maxlength="150" list="trackingPositions" placeholder="${esc(job.role)}"></label>
      <datalist id="trackingPositions">${positions.map(title=>'<option value="'+esc(pretty(title))+'"></option>').join('')}</datalist>
      ${deadlines.length?`<label>Bu kadronun son başvuru tarihi
        <select name="positionDeadline"><option value="">Kurum ilanından doğrula ve seç</option>
        ${deadlines.map(value=>'<option value="'+esc(value)+'">'+date(value)+'</option>').join('')}</select></label>
        <p class="filter-note">Bu ilanda kadrolara göre farklı tarihler var. Tarih seçmezsen bu kayıt için hatırlatma gösterilmez.</p>`
        : !trackedDeadline(job,old)?'<p class="filter-note">Bu ilan için şu anda doğrulanmış bir hatırlatma tarihi yok.</p>':''}
      <label>Kişisel not <textarea name="note" rows="4" maxlength="1500"></textarea></label>
      <div class="tools"><button class="primary" type="submit">Kaydet</button>
      ${accountValue('application',job.key)?'<button type="button" id="deleteApplication">Takibi kaldır</button>':''}
      <button type="button" id="backToJob">İlana dön</button></div>
      <p role="status" id="taskMessage"></p>
    </form>`);
  const form = $('#taskForm');
  form.elements.status.value = old.status || '';
  form.elements.note.value = old.note || '';
  form.elements.position.value = old.position || '';
  if (form.elements.positionDeadline)
    form.elements.positionDeadline.value = deadlines.includes(old.positionDeadline) ? old.positionDeadline : '';
  $('#backToJob').onclick = () => { $('dialog').close(); showJob(job); };
  async function save(remove) {
    if (form.dataset.busy) return;
    const status = form.elements.status.value, note = form.elements.note.value.trim();
    const message = $('#taskMessage');
    if (!remove && !status && !note) {
      message.textContent = 'Bir durum seç veya not ekle.';
      return;
    }
    form.dataset.busy = '1';
    try {
      await writeAccountItem('application', job.key, remove ? null : {
        status, note, position: form.elements.position.value.trim(),
        positionDeadline: form.elements.positionDeadline?.value || '',
        title: job.role, institution: pretty(job.name), end: job.end || ''
      });
      if (form.isConnected) { $('dialog').close(); showJob(job); }
    } catch {
      if (form.isConnected) message.textContent = 'Takip kaydedilemedi. Tekrar dene.';
    } finally { delete form.dataset.busy; }
  }
  form.onsubmit = event => { event.preventDefault(); save(false); };
  if ($('#deleteApplication')) $('#deleteApplication').onclick = () => save(true);
}

function normalizeRole(value) {
  return norm(value.trim()).replace(/\bmuhendisligi\b/g, 'muhendisi');
}

function setupRoleSuggestions(form) {
  const input=form.elements.role;
  const list=form.querySelector('#roleOptions');
  const feedback=form.querySelector('#roleFeedback');
  const options=[...new Set(jobs.filter(job=>!job.expired && !job.notice)
    .flatMap(job=>job.roles.length?job.roles.map(pretty):[job.role]))];
  let active=-1;
  function close() {
    list.hidden=true;
    input.setAttribute('aria-expanded','false');
    input.removeAttribute('aria-activedescendant');
  }
  function pick(text) {
    input.value=text;
    feedback.textContent='Seçilen kadro: '+text;
    close();
    input.focus();
    close();
  }
  function refresh() {
    const query=normalizeRole(input.value);
    active=-1;
    close();
    list.replaceChildren();
    feedback.textContent='';
    if(query.length<2)return;
    const matches=options.filter(text=>normalizeRole(text).includes(query))
      .sort((a,b)=>Number(!normalizeRole(a).startsWith(query))-Number(!normalizeRole(b).startsWith(query))||a.localeCompare(b,'tr'))
      .slice(0,8);
    for(const [index,text] of matches.entries()){
      const option=document.createElement('li');
      option.id='roleOption'+index;
      option.setAttribute('role','option');
      option.setAttribute('aria-selected','false');
      option.textContent=text;
      option.onmousedown=event=>event.preventDefault();
      option.onclick=()=>pick(text);
      list.append(option);
    }
    if(!matches.length)feedback.textContent='Güncel ilanlarda eşleşen kadro yok. Aramayı yine de kaydedebilirsin.';
    else feedback.textContent='Güncel ilanlarda eşleşen kadrolar';
    list.hidden=!matches.length;
    input.setAttribute('aria-expanded',String(Boolean(matches.length)));
  }
  input.oninput=refresh;
  input.onfocus=refresh;
  input.onblur=()=>setTimeout(close,120);
  input.onkeydown=event=>{
    if(list.hidden)return;
    const items=[...list.children];
    if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close();return;}
    if(event.key==='Enter'&&active>=0){event.preventDefault();pick(items[active].textContent);return;}
    if(!['ArrowDown','ArrowUp'].includes(event.key))return;
    event.preventDefault();
    active=(active+(event.key==='ArrowDown'?1:active<0?items.length:-1)+items.length)%items.length;
    items.forEach((option,index)=>option.setAttribute('aria-selected',String(index===active)));
    input.setAttribute('aria-activedescendant',items[active].id);
    items[active].scrollIntoView({block:'nearest'});
  };
}

function recommended(job) {
  const pref = accountValue('preferences','main');
  if (!pref || job.expired || job.notice) return false;
  return (!pref.city || job.cities.includes(pref.city))
    && (!pref.education || job.education.includes(pref.education))
    && (!pref.role || [job.title,...job.roles].some(role=>normalizeRole(role).includes(normalizeRole(pref.role))));
}

function dashboard() {
  if (!accountReady) return `<p>${accountLoading?'Hesap kayıtları yükleniyor…':'Hesap kayıtları şu anda alınamadı.'}</p>`;
  const applications = accountEntries('application');
  const jobByKey = new Map(jobs.map(job=>[job.key,job]));
  const deadlineFor = item => applicationReminder(jobByKey.get(item.item_key),item.payload);
  const reminders = applications.filter(deadlineFor).sort((a,b)=>deadlineFor(a).localeCompare(deadlineFor(b)));
  const entries = accountEntries('search');
  const pref = accountValue('preferences','main') || {};
  const choices = (selector) => $(selector).innerHTML;
  const list = (items, isReminder=false) => items.map((item) => {
    const job = jobByKey.get(item.item_key);
    const title = item.payload.position || job?.role || item.payload.title || 'İlan';
    const end = isReminder ? deadlineFor(item) : trackedDeadline(job,item.payload);
    return `<li>${job?'<button type="button" data-open-job="'+job.i+'">'+esc(title)+'</button>':esc(title)}
      <small>${esc(isReminder&&end ? date(end) : (applicationStatuses[item.payload.status] || 'Not eklendi'))}</small>
      ${!isReminder&&end?'<small>Son başvuru '+esc(date(end))+'</small>':''}
      ${!isReminder&&item.payload.note?'<p class="private-note">'+esc(item.payload.note)+'</p>':''}
      ${!job?'<small>İlan güncel listede bulunmuyor.</small><button type="button" data-remove-task="'+applications.indexOf(item)+'">Takibi kaldır</button>':''}</li>`;
  }).join('');
  return `<div class="account-sections">
    <button type="button" id="accountFavorites">Favorilerim (${accountEntries('favorite').length})</button>
    <details ${reminders.length?'open':''}><summary>Son başvuru hatırlatmaları (${reminders.length})</summary>
      ${reminders.length?'<ul class="account-list">'+list(reminders,true)+'</ul>':'<p>Önümüzdeki 3 gün içinde kapanan planlı başvurun yok.</p>'}</details>
    <details><summary>Başvurularım (${applications.length})</summary>
      ${applications.length?'<ul class="account-list">'+list(applications)+'</ul>':'<p>Bir ilanda Başvuru takibi düğmesini kullan.</p>'}</details>
    <details><summary>Kayıtlı aramalar (${entries.length})</summary>
      ${entries.length?'<ul class="account-list">'+entries.map((item,i)=>'<li><button type="button" data-open-search="'+i+'">'+esc(ruleName(item.payload))+'</button> <button type="button" data-delete-search="'+i+'">Kaldır</button></li>').join('')+'</ul>':'<p>Filtreleri seçtikten sonra Bu aramayı takip et düğmesini kullan.</p>'}</details>
    <details><summary>İlan önerileri</summary>
      <form class="review-login" id="recommendationForm">
        <label>Şehir <select name="city">${choices('#city')}</select></label>
        <label>Eğitim <select name="education">${choices('#education')}</select></label>
        <label for="recommendedRole">Bölüm, kadro veya unvan</label><input id="recommendedRole" name="role" value="${esc(pref.role||'')}" maxlength="150" autocomplete="off" placeholder="Örn. Bilgisayar Mühendisliği" role="combobox" aria-autocomplete="list" aria-controls="roleOptions" aria-expanded="false"><ul class="role-options" id="roleOptions" role="listbox" aria-label="Eşleşen kadrolar" hidden></ul><small id="roleFeedback" role="status"></small>
        <div class="tools"><button class="primary" type="submit">Tercihleri kaydet</button>
        ${accountValue('preferences','main')?'<button type="button" id="accountRecommendations">Önerileri gör</button>':''}</div>
      </form></details>
    ${saved.size||followRules.length?'<button type="button" id="importLocalAccount">Bu tarayıcıdaki favori ve aramaları hesaba taşı</button>':''}
    <p id="accountActionMessage" role="status"></p>
  </div>`;
}

function setupAccountDashboard() {
  if (!accountReady) return;
  const message = $('#accountActionMessage');
  const entries = accountEntries('search');
  const applications = accountEntries('application');
  const pref = accountValue('preferences','main') || {};
  function navigate(mode) { $('dialog').close(); selectMode(mode); }
  $('#accountFavorites').onclick = () => navigate('saved');
  if ($('#accountRecommendations')) $('#accountRecommendations').onclick = () => navigate('recommended');
  for (const button of document.querySelectorAll('[data-open-job]'))
    button.onclick = () => { $('dialog').close(); showJob(jobs[Number(button.dataset.openJob)]); };
  for (const button of document.querySelectorAll('[data-open-search]'))
    button.onclick = () => applySavedSearch(entries[Number(button.dataset.openSearch)].payload);
  async function remove(button, item) {
    button.disabled = true;
    try {
      await writeAccountItem(item.kind,item.item_key,null);
      if (button.isConnected) {
        $('dialog').close();
        openReviewAccount();
      }
    } catch {
      message.textContent = 'Kayıt kaldırılamadı.';
      button.disabled = false;
    }
  }
  for (const button of document.querySelectorAll('[data-delete-search]'))
    button.onclick = () => remove(button,entries[Number(button.dataset.deleteSearch)]);
  for (const button of document.querySelectorAll('[data-remove-task]'))
    button.onclick = () => remove(button,applications[Number(button.dataset.removeTask)]);
  const form = $('#recommendationForm');
  setupRoleSuggestions(form);
  form.elements.city.value = pref.city || '';
  form.elements.education.value = pref.education || '';
  form.onsubmit = async event => {
    event.preventDefault();
    const button = form.querySelector('button[type=submit]');
    button.disabled = true;
    const value = {city: form.elements.city.value, education: form.elements.education.value, role: form.elements.role.value.trim()};
    try {
      if (!Object.values(value).some(Boolean)) {
        await writeAccountItem('preferences','main',null);
        $('dialog').close();
        openReviewAccount();
      } else {
        await writeAccountItem('preferences','main',value);
        navigate('recommended');
      }
    } catch { message.textContent = 'Tercihler kaydedilemedi.'; }
    finally { button.disabled = false; }
  };
  const importButton = $('#importLocalAccount');
  if (importButton) importButton.onclick = async () => {
    importButton.disabled = true;
    const user = reviewUser?.id, generation = accountGeneration;
    try {
    const rows = [
      ...[...saved].map(item_key => ({user_id:user, kind:'favorite',item_key,payload:{}})),
      ...followRules.filter(payload=>!accountEntries('search').some(item=>searchKey(item.payload)===searchKey(payload)))
        .map(payload => ({user_id:user, kind:'search',item_key:searchKey(payload),payload}))
    ].filter(row=>new TextEncoder().encode(row.item_key).length<=1600);
      for (let offset=0; offset<rows.length; offset+=100) {
        const batch = rows.slice(offset,offset+100).filter(row => !accountValue(row.kind,row.item_key));
        const unique = [...new Map(batch.map(row=>[accountKey(row.kind,row.item_key),row])).values()];
        if (!unique.length) continue;
        const {error} = await reviewClient.from('kamufind_account_items')
          .upsert(unique,{onConflict:'user_id,kind,item_key',ignoreDuplicates:true});
        if (error) throw error;
        if (generation !== accountGeneration) return;
      }
      await loadAccountItems(reviewUser);
      if (importButton.isConnected) {
        $('dialog').close();
        openReviewAccount();
      }
    } catch { message.textContent = 'Taşıma tamamlanamadı. Tekrar deneyebilirsin.'; }
    finally { importButton.disabled = false; }
  };
}
