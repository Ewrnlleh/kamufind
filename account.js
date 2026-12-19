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
      render(false);
    }
  }
}

async function writeAccountItem(kind, key, payload) {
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
    localStorage.setItem('kamufind', JSON.stringify([...saved]));
    render(false);
    return;
  }
  await writeAccountItem('favorite', job.key, favorite(job) ? null : {});
}

function currentSearches() {
  return reviewUser ? accountEntries('search').map(item => item.payload) : followRules;
}

function searchKey(value) {
  const text = JSON.stringify(value);
  if (new TextEncoder().encode(text).length > 1500) throw new Error('Arama metni çok uzun.');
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
  show('Başvuru takibi', `<p>${esc(job.role)} · ${esc(pretty(job.name))}</p>
    <form class="review-login" id="taskForm">
      <label>Durum <select name="status"><option value="">Durum seç</option>
      ${Object.entries(applicationStatuses).map(([value,label])=>'<option value="'+value+'">'+label+'</option>').join('')}</select></label>
      <label>Kişisel not <textarea name="note" rows="4" maxlength="1500"></textarea></label>
      <div class="tools"><button class="primary" type="submit">Kaydet</button>
      ${accountValue('application',job.key)?'<button type="button" id="deleteApplication">Takibi kaldır</button>':''}
      <button type="button" id="backToJob">İlana dön</button></div>
      <p role="status" id="taskMessage"></p>
    </form>`);
  const form = $('#taskForm');
  form.elements.status.value = old.status || '';
  form.elements.note.value = old.note || '';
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
        status, note, title: job.role, institution: pretty(job.name), end: job.end || ''
      });
      if (form.isConnected) { $('dialog').close(); showJob(job); }
    } catch {
      if (form.isConnected) message.textContent = 'Takip kaydedilemedi. Tekrar dene.';
    } finally { delete form.dataset.busy; }
  }
  form.onsubmit = event => { event.preventDefault(); save(false); };
  if ($('#deleteApplication')) $('#deleteApplication').onclick = () => save(true);
}

function recommended(job) {
  const pref = accountValue('preferences','main');
  if (!pref || job.expired || job.notice) return false;
  return (!pref.city || job.cities.includes(pref.city))
    && (!pref.education || job.education.includes(pref.education))
    && (!pref.role || norm([job.title,...job.roles].join(' ')).includes(norm(pref.role)));
}

function dashboard() {
  if (!accountReady) return `<p>${accountLoading?'Hesap kayıtları yükleniyor…':'Hesap kayıtları şu anda alınamadı.'}</p>`;
  const applications = accountEntries('application');
  const reminders = applications.filter(item => {
    const job = jobs.find(job => job.key === item.item_key);
    return item.payload.status === 'planned' && job && closing(job);
  }).sort((a,b) => jobs.find(job=>job.key===a.item_key).end.localeCompare(jobs.find(job=>job.key===b.item_key).end));
  const entries = accountEntries('search');
  const pref = accountValue('preferences','main') || {};
  const choices = (selector) => $(selector).innerHTML;
  const list = (items, isReminder=false) => items.map((item) => {
    const job = jobs.find(job => job.key === item.item_key);
    const title = job?.role || item.payload.title || 'İlan';
    const end = job?.end || item.payload.end;
    return `<li>${job?'<button type="button" data-open-job="'+job.i+'">'+esc(title)+'</button>':esc(title)}
      <small>${esc(isReminder&&end ? date(end) : (applicationStatuses[item.payload.status] || 'Not eklendi'))}</small>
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
        <label>Kadro veya unvan <input name="role" value="${esc(pref.role||'')}" maxlength="150"></label>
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
    const rows = [
      ...[...saved].map(item_key => ({user_id:user, kind:'favorite',item_key,payload:{}})),
      ...followRules.map(payload => ({user_id:user, kind:'search',item_key:searchKey(payload),payload}))
    ];
    try {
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
