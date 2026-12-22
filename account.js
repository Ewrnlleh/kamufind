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

// Tracking rows stored under any key of a card, the current key first.
function trackingRows(job) {
  return job.keys.map(key => accountRows.get(accountKey('application', key))).filter(Boolean);
}

function sameTracking(a, b) {
  return ['status', 'note', 'position', 'positionDeadline'].every(field => (a.payload[field] || '') === (b.payload[field] || ''));
}

function jobTracking(job) {
  return trackingRows(job)[0]?.payload;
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
  return job.keys.some(key => reviewUser ? accountValue('favorite', key) : saved.has(key));
}

async function toggleFavorite(job) {
  if (!reviewUser) {
    if (favorite(job)) for (const key of job.keys) saved.delete(key);
    else saved.add(job.key);
    writeLocal('kamufind',[...saved]);
    render(false);
    return;
  }
  if (!favorite(job)) return writeAccountItem('favorite', job.key, {});
  for (const key of job.keys.filter(key => accountValue('favorite', key))) await writeAccountItem('favorite', key, null);
}

function currentSearches() {
  return reviewUser ? accountEntries('search').map(item => item.payload) : followRules;
}

function searchKey(value) {
  const text = JSON.stringify(Object.fromEntries(Object.entries(value).sort(([a],[b])=>a.localeCompare(b))));
  return text;
}

function applySavedSearch(value) {
  selectMode('all',{filters:value,sort:0});
  $('dialog').close();
  $('#heading').focus();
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

function upcomingApplications() {
  if (!reviewUser || !accountReady) return [];
  return jobs.flatMap(job => {
    const rows = trackingRows(job);
    return rows.filter((row,i) => !rows.slice(0,i).some(other => sameTracking(other,row))).flatMap(({payload:tracking}) => {
      const deadline = applicationReminder(job,tracking);
      return deadline ? [{job,tracking,deadline}] : [];
    });
  }).sort((a,b) => a.deadline.localeCompare(b.deadline));
}

function openApplicationReminders() {
  const reminders = upcomingApplications();
  if (!reminders.length) return;
  show('Son başvuru hatırlatmaları',`<ul class="reminders">${reminders.map(({job,tracking,deadline}) => {
    const title = tracking.position || job.role;
    const urgent = Date.parse(deadline) - Date.parse(today) <= 86400000;
    return `<li><div class="reminder-head"><div><h4>${esc(title)}</h4><p>${esc(pretty(job.name))}</p></div>
      <div class="due ${urgent ? 'soon' : ''}"><b>${daysText(deadline)}</b><span>Son başvuru <time datetime="${esc(deadline)}">${esc(date(deadline))}</time></span></div></div>
      <div class="reminder-actions">${officialLink(job.sources).official}
      <button type="button" data-reminder-job="${job.i}" aria-label="${esc('İlan ayrıntıları · '+title+' · '+pretty(job.name))}">İlan ayrıntıları</button></div></li>`;
  }).join('')}</ul>`);
  for (const button of document.querySelectorAll('#detail [data-reminder-job]')) {
    button.onclick = () => showJob(jobs[Number(button.dataset.reminderJob)]);
  }
}

function applicationSummary(job, tracking) {
  if (!tracking) return '';
  const end = trackedDeadline(job, tracking) || (!job && (tracking.positionDeadline || tracking.end));
  return `<div class="saved-application">
    <span class="badge">${esc(applicationStatuses[tracking.status] || 'Başvuru takibinde')}</span>
    ${tracking.position ? '<span>'+esc(tracking.position)+'</span>' : ''}
    ${end && (!job || job.positionDeadlines?.length) ? '<span>Son başvuru '+esc(date(end))+'</span>' : ''}
    ${tracking.note ? '<p class="private-note">'+esc(tracking.note)+'</p>' : ''}
  </div>`;
}

function renderUnavailableApplications() {
  const section = $('#unavailableApplications');
  // A joined card shows one tracking row; differing rows of the cards it replaced stay listed here.
  const shown = new Set(), joined = new Set();
  for (const job of jobs) {
    const rows = trackingRows(job);
    for (const row of rows) (sameTracking(row, rows[0]) ? shown : joined).add(row.item_key);
  }
  const items = mode === 'saved' ? accountEntries('application').filter(item => !shown.has(item.item_key)) : [];
  section.hidden = !items.length;
  section.innerHTML = items.length ? '<h3>Listede bulunmayan ilanlar</h3><ul class="account-list">'+items.map(item =>
    `<li><strong>${esc(item.payload.title || 'İlan')}</strong>
      ${item.payload.institution ? '<span> · '+esc(item.payload.institution)+'</span>' : ''}
      ${joined.has(item.item_key) ? '<small>Bu ilan başka bir kartla birleşti. Bu, ayrı tuttuğun takip kaydı.</small>' : ''}
      ${applicationSummary(null,item.payload)}
      <button type="button" data-remove-application="${esc(item.item_key)}">Takibi kaldır</button></li>`
  ).join('')+'</ul>' : '';
  return items.length;
}

async function removeUnavailableApplication(event) {
  const button = event.target.closest('[data-remove-application]');
  if (!button) return;
  button.disabled = true;
  try {
    await writeAccountItem('application',button.dataset.removeApplication,null);
  } catch {
    $('#reviewMessage').textContent = 'Takip kaldırılamadı. Tekrar dene.';
  } finally {
    button.disabled = false;
  }
}

function applicationControls(job) {
  const current = jobTracking(job);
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
  const rows = trackingRows(job), old = rows[0]?.payload || {};
  $('dialog').close();
  const positions = [...new Set([...(job.roles || []), ...(job.vacancies || []).map(([role])=>role)].filter(Boolean))];
  const deadlines = job.positionDeadlines || [];
  show('Başvuru takibi', `<p>${esc(job.role)} · ${esc(pretty(job.name))}</p>
    <form class="review-login" id="taskForm">
      <label>Durum <select name="status"><option value="">Durum seç</option>
      ${Object.entries(applicationStatuses).map(([value,label])=>'<option value="'+value+'">'+label+'</option>').join('')}</select></label>
      <label>Kadro <input name="position" maxlength="150" list="trackingPositions" placeholder="${esc(job.role)}"></label>
      <datalist id="trackingPositions">${positions.map(title=>'<option value="'+esc(pretty(title))+'"></option>').join('')}</datalist>
      ${deadlines.length?`<label>Bu kadronun son başvuru tarihi
        <select name="positionDeadline"><option value="">Tarih seç</option>
        ${deadlines.map(value=>'<option value="'+esc(value)+'">'+date(value)+'</option>').join('')}</select></label>
        <p class="filter-note">Hatırlatma için kadronun son başvuru tarihini kurumun duyurusundan doğrulayıp seç.</p>`
        : !trackedDeadline(job,old)?'<p class="filter-note">Bu ilan için doğrulanmış bir hatırlatma tarihi yok.</p>':''}
      <label>Kişisel not <textarea name="note" rows="4" maxlength="1500"></textarea></label>
      <div class="tools"><button class="primary" type="submit">Kaydet</button>
      ${rows.length?'<button type="button" id="deleteApplication">Takibi kaldır</button>':''}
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
      const payload = remove ? null : {
        status, note, position: form.elements.position.value.trim(),
        positionDeadline: form.elements.positionDeadline?.value || '',
        title: job.role, institution: pretty(job.name), end: job.end || ''
      };
      // Keep the row where it is stored; identical copies under other old keys go away.
      for (const copy of rows.slice(1).filter(row => sameTracking(row, rows[0])))
        await writeAccountItem('application', copy.item_key, null);
      await writeAccountItem('application', rows[0]?.item_key || job.key, payload);
      if (form.isConnected && $('dialog').open) { $('dialog').close(); showJob(job); }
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

function dashboard() {
  if (!accountReady) return `<p>${accountLoading?'Hesap kayıtları yükleniyor…':'Hesap kayıtları şu anda alınamadı.'}</p>`;
  const links = [['saved','Kaydettiklerim',jobs.filter(job => favorite(job) || jobTracking(job)).length],
    ['reviewedList','İncelenenler',jobs.filter(isReviewed).length],['searches','Kayıtlı aramalar',currentSearches().length]];
  const list = `<div class="account-sections">${links.map(([id,label,count]) =>
    `<button type="button" class="account-link" data-account-link="${id}"><span>${label}</span><b>${count}</b></button>`).join('')}</div>`;
  if (!saved.size && !followRules.length) return list;
  return `${list}<div class="account-sections">
    <button type="button" id="importLocalAccount">Bu tarayıcıdaki ilanları ve aramaları hesaba taşı</button>
    <p id="accountActionMessage" role="status"></p>
  </div>`;
}

function setupAccountDashboard() {
  if (!accountReady) return;
  for (const button of document.querySelectorAll('[data-account-link]')) button.onclick = () => {
    if (button.dataset.accountLink === 'searches') { openSavedSearches(); return; }
    $('dialog').close();
    selectMode(button.dataset.accountLink);
    $('#heading').focus();
  };
  const message = $('#accountActionMessage');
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
