const applicationStatuses = {
  planned: 'Başvuracağım',
  applied: 'Başvurdum',
  waiting: 'Sonuç bekliyorum',
  finished: 'Tamamlandı'
};

let accountRows = new Map();
let accountOwner = '';
let accountReady = false;
let accountLoading = false;
let accountGeneration = 0;
const accountWrites = new Set();
const accountKey = (kind, key) => kind + '\n' + key;

// Without an account, tracking is kept in this browser in the same shape.
function accountEntries(kind) {
  if (!signedIn()) return kind === 'application' ? [...localTracking.values()] : [];
  return [...accountRows.values()].filter(item => item.kind === kind);
}

function accountValue(kind, key) {
  return accountRows.get(accountKey(kind, key))?.payload;
}

// Tracking rows stored under any key of a card, the current key first.
function trackingRows(job) {
  return job.keys.map(key => signedIn() ? accountRows.get(accountKey('application', key)) : localTracking.get(key)).filter(Boolean);
}

function sameTracking(a, b) {
  return ['status', 'note', 'position', 'positionDeadline'].every(field => (a.payload[field] || '') === (b.payload[field] || ''));
}

function jobTracking(job) {
  return trackingRows(job)[0]?.payload;
}

async function loadAccountItems(user) {
  const generation = ++accountGeneration;
  // The copy from the last visit stays on the page until the account's rows arrive.
  if (user?.id !== accountOwner) accountRows = new Map();
  accountOwner = user?.id || '';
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
    if (generation === accountGeneration) notify('Hesap kayıtları alınamadı. Hesabım bölümünden yeniden dene.');
  } finally {
    if (generation === accountGeneration) {
      accountLoading = false;
      updateAccountRetry();
      render(false);
    }
  }
}

const fitsAccount = key => new TextEncoder().encode(key).length <= 1600;

async function writeAccountItem(kind, key, payload) {
  if (!signedIn() && kind === 'application') {
    if (payload === null) localTracking.delete(key);
    else localTracking.set(key, {item_key: key, payload});
    writeLocal('kamufindTracking', [...localTracking.values()]);
    render(false);
    return;
  }
  if (!fitsAccount(key)) throw new Error('Kayıt anahtarı çok uzun.');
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
    keepAccountCopy();
    render(false);
  } finally {
    accountWrites.delete(id);
  }
}

function favorite(job) {
  return job.keys.some(key => signedIn() ? accountValue('favorite', key) : saved.has(key));
}

async function toggleFavorite(job, undone = false) {
  await accountSettled;
  const add = !favorite(job);
  try {
    if (!signedIn()) {
      if (add) saved.add(job.key);
      else for (const key of job.keys) saved.delete(key);
      writeLocal('kamufind', [...saved]);
      render(false);
    } else if (add) await writeAccountItem('favorite', job.key, {});
    else for (const key of job.keys.filter(key => accountValue('favorite', key))) await writeAccountItem('favorite', key, null);
  } catch {
    notify('Kayıt güncellenemedi. Tekrar dene.');
    return;
  }
  marksChanged();
  if (undone) notify('Geri alındı.');
  else if (add) notify('Kaydettiklerim’e eklendi.');
  else notify('Kaydettiklerim’den çıkarıldı.', 'Geri al', () => toggleFavorite(job, true));
}

function currentSearches() {
  return signedIn() ? accountEntries('search').map(item => item.payload) : followRules;
}

function searchKey(value) {
  const text = JSON.stringify(Object.fromEntries(Object.entries(value).sort(([a],[b])=>a.localeCompare(b))));
  return text;
}

function applySavedSearch(value) {
  selectMode('all',{filters:value,sort:0,push:true});
  if (dialog.open) dialog.close();
  goToResults();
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
  const days = daysLeft(end);
  return days >= 0 && days <= 3 ? end : '';
}

// Planned applications and saved listings with at most three days left.
function upcomingApplications() {
  if (signedIn() && !accountReady) return [];
  return jobs.flatMap(job => {
    const rows = trackingRows(job);
    if (!rows.length) return favorite(job) && closing(job) ? [{job,tracking:{},deadline:job.end}] : [];
    return rows.filter((row,i) => !rows.slice(0,i).some(other => sameTracking(other,row))).flatMap(row => {
      const deadline = applicationReminder(job,row.payload);
      return deadline ? [{job,row,tracking:row.payload,deadline}] : [];
    });
  }).sort((a,b) => a.deadline.localeCompare(b.deadline));
}

const trackingPayload = (job, values) => ({status:'', note:'', position:'', positionDeadline:'', ...values,
  title: job.role, institution: job.employer, end: job.end || ''});

function openApplicationReminders() {
  const reminders = upcomingApplications();
  if (!reminders.length) return;
  show('Son başvuru hatırlatmaları',`<ul class="reminders">${reminders.map(({job,tracking,deadline},i) => {
    const [title, line] = tracking.position ? [tracking.position, job.employer] : [job.heading, job.byline];
    return `<li><div class="reminder-head"><div><h4>${esc(title)}</h4><p>${esc(line)}</p></div>
      <div class="due ${daysLeft(deadline) <= 1 ? 'soon' : ''}"><b>${daysText(deadline)}</b><span>Son başvuru <time datetime="${esc(deadline)}">${esc(date(deadline))}</time></span></div></div>
      <div class="reminder-actions">${officialLink(job.sources).official}
      <button type="button" data-reminder="${i}" aria-label="${esc('İlan ayrıntıları · '+title+' · '+line)}">İlan ayrıntıları</button>
      <button type="button" data-applied="${i}" aria-label="${esc('Başvurdum · '+title+' · '+line)}">Başvurdum</button></div></li>`;
  }).join('')}</ul>`);
  const reopen = () => {
    if (!dialog.open) return;
    if (upcomingApplications().length) { openApplicationReminders(); $('#closeDialog').focus(); }
    else dialog.close();
  };
  for (const button of document.querySelectorAll('#detail [data-reminder]')) {
    button.onclick = () => showJob(reminders[button.dataset.reminder].job, openApplicationReminders);
  }
  for (const button of document.querySelectorAll('#detail [data-applied]')) button.onclick = async () => {
    const {job, row, tracking} = reminders[button.dataset.applied];
    const key = row?.item_key || job.key;
    button.disabled = true;
    try {
      await writeAccountItem('application', key, trackingPayload(job, {...tracking, status: 'applied'}));
      reopen();
      notify('Başvurdum olarak işaretlendi.', 'Geri al', () => restoreTracking(key, row ? tracking : null));
    } catch {
      button.disabled = false;
      notify('Takip güncellenemedi. Tekrar dene.');
    }
  };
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

// Tracked listings that no longer have a card of their own.
function unavailableApplications() {
  // A joined card shows one tracking row; differing rows of the cards it replaced stay listed here.
  const shown = new Set(), joined = new Set();
  for (const job of jobs) {
    const rows = trackingRows(job);
    for (const row of rows) (sameTracking(row, rows[0]) ? shown : joined).add(row.item_key);
  }
  return accountEntries('application').filter(item => !shown.has(item.item_key)).map(item => ({...item, joined: joined.has(item.item_key)}));
}

const savedCount = () => jobs.filter(job => favorite(job) || jobTracking(job)).length + unavailableApplications().length;

function renderUnavailableApplications() {
  const section = $('#unavailableApplications');
  const items = mode === 'saved' ? unavailableApplications() : [];
  section.hidden = !items.length;
  section.innerHTML = items.length ? '<h3>Listede bulunmayan ilanlar</h3><ul class="account-list">'+items.map(item =>
    `<li><strong>${esc(item.payload.title || 'İlan')}</strong>
      ${item.payload.institution ? '<span> · '+esc(item.payload.institution)+'</span>' : ''}
      ${item.joined ? '<small>Bu ilan başka bir kartla birleşti. Bu, ayrı tuttuğun takip kaydı.</small>' : ''}
      ${applicationSummary(null,item.payload)}
      <button type="button" data-remove-application="${esc(item.item_key)}">Takibi kaldır</button></li>`
  ).join('')+'</ul>' : '';
  return items.length;
}

async function restoreTracking(key, tracking) {
  try {
    await writeAccountItem('application', key, tracking);
    marksChanged();
    notify('Geri alındı.');
  } catch { notify('Takip güncellenemedi. Tekrar dene.'); }
}

async function removeUnavailableApplication(event) {
  const button = event.target.closest('[data-remove-application]');
  if (!button) return;
  const key = button.dataset.removeApplication;
  const tracking = accountEntries('application').find(item => item.item_key === key)?.payload;
  button.disabled = true;
  try {
    await writeAccountItem('application',key,null);
    notify('Takip kaldırıldı.', 'Geri al', () => restoreTracking(key, tracking));
  } catch {
    notify('Takip kaldırılamadı. Tekrar dene.');
  } finally {
    button.disabled = false;
  }
}

function applicationControls(job) {
  const current = jobTracking(job);
  const label = current ? applicationStatuses[current.status] || 'Takip notu var' : '';
  return `<button type="button" id="editApplication" ${label ? 'class="active" aria-label="Başvuru takibi · '+esc(label)+'"' : ''}>${icon('bell')}${esc(label || 'Başvuru takibi')}</button>`;
}

// What was typed and not saved yet, in case the form is closed by mistake.
const trackingDrafts = new Map();

function editApplication(job, back) {
  const returnToJob = () => showJob(job, back);
  const rows = trackingRows(job), old = rows[0]?.payload || {};
  const positions = [...new Set([...(job.roles || []), ...(job.vacancies || []).map(([role])=>role)].filter(Boolean))];
  const deadlines = job.positionDeadlines || [];
  show('Başvuru takibi', `<p>${esc(job.heading)} · ${esc(job.byline)}</p>
    <form class="review-login" id="taskForm">
      <label>Durum <select name="status"><option value="">Durum seç</option>
      ${Object.entries(applicationStatuses).map(([value,label])=>'<option value="'+value+'">'+label+'</option>').join('')}</select></label>
      <label>Kadro <input name="position" maxlength="150" list="trackingPositions" placeholder="${esc(job.role)}"></label>
      <datalist id="trackingPositions">${positions.map(title=>'<option value="'+esc(tidy(title))+'"></option>').join('')}</datalist>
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
      ${signedIn() ? '' : '<p class="filter-note">Takip bu tarayıcıda saklanır. Giriş yaparsan her cihazında görünür.</p>'}
    </form>`, {back: returnToJob});
  const form = $('#taskForm');
  const start = {...old, ...trackingDrafts.get(job.key)};
  form.elements.status.value = start.status || '';
  form.elements.note.value = start.note || '';
  form.elements.position.value = start.position || '';
  if (form.elements.positionDeadline)
    form.elements.positionDeadline.value = deadlines.includes(start.positionDeadline) ? start.positionDeadline : '';
  form.oninput = () => trackingDrafts.set(job.key, Object.fromEntries(new FormData(form)));
  $('#backToJob').onclick = returnToJob;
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
      const payload = remove ? null : trackingPayload(job, {
        status, note, position: form.elements.position.value.trim(),
        positionDeadline: form.elements.positionDeadline?.value || ''
      });
      // Keep the row where it is stored; identical copies under other old keys go away.
      for (const copy of rows.slice(1).filter(row => sameTracking(row, rows[0])))
        await writeAccountItem('application', copy.item_key, null);
      await writeAccountItem('application', rows[0]?.item_key || job.key, payload);
      trackingDrafts.delete(job.key);
      if (form.isConnected && dialog.open) returnToJob();
      if (remove) notify('Takip kaldırıldı.', 'Geri al', () => restoreTracking(rows[0].item_key, old));
      else notify('Takip kaydedildi.');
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

// Marks made in this browser that the account doesn't have yet.
function localMarks() {
  const searches = accountEntries('search').map(item => searchKey(item.payload));
  return {
    favorite: [...saved].filter(key => fitsAccount(key) && !accountValue('favorite', key)),
    search: followRules.filter(rule => fitsAccount(searchKey(rule)) && !searches.includes(searchKey(rule))),
    application: [...localTracking.values()].filter(item => fitsAccount(item.item_key) && !accountValue('application', item.item_key)),
    review: [...localReviews].filter(key => fitsAccount(key) && !reviewed.has(key))
  };
}

const markCount = () => accountReady && reviewSynced ? Object.values(localMarks()).flat().length : 0;

async function moveMarksToAccount() {
  const user = reviewUser, marks = localMarks();
  async function store(table, rows, onConflict) {
    for (let offset = 0; offset < rows.length; offset += 100) {
      const {error} = await reviewClient.from(table).upsert(rows.slice(offset, offset + 100), {onConflict, ignoreDuplicates: true});
      if (error) throw error;
      if (reviewUser?.id !== user.id) throw new Error('Hesap değişti.');
    }
  }
  await store('kamufind_account_items', [
    ...marks.favorite.map(item_key => ({user_id: user.id, kind: 'favorite', item_key, payload: {}})),
    ...marks.search.map(payload => ({user_id: user.id, kind: 'search', item_key: searchKey(payload), payload})),
    ...marks.application.map(({item_key, payload}) => ({user_id: user.id, kind: 'application', item_key, payload}))
  ], 'user_id,kind,item_key');
  await store('reviewed_jobs', marks.review.map(job_key => ({user_id: user.id, job_key})), 'user_id,job_key');
  await loadReviews(user);
  // The browser's copies go only after the account has shown that it holds them all.
  if (!accountReady || !reviewSynced || markCount()) throw new Error('Taşıma tamamlanamadı.');
  saved.clear();
  localReviews.clear();
  localTracking.clear();
  followRules.length = 0;
  for (const key of ['kamufind', 'kamufindReviewed', 'kamufindTracking', 'searchAlerts']) writeLocal(key, []);
}

function offerMarks() {
  const count = markCount();
  if (count) notify('Bu tarayıcıda giriş yapmadan önceki '+count+' kaydın var.', 'Hesabıma taşı', async () => {
    try { await moveMarksToAccount(); notify('Kayıtların hesabına taşındı.'); }
    catch { notify('Taşıma tamamlanamadı. Hesabım bölümünden tekrar dene.'); }
  });
}

function dashboard() {
  if (!accountReady) return `<p>${accountLoading?'Hesap kayıtları yükleniyor…':'Hesap kayıtları şu anda alınamadı.'}</p>`;
  const links = [['saved','Kaydettiklerim',savedCount()],
    ['reviewedList','İncelenenler',jobs.filter(isReviewed).length],['searches','Kayıtlı aramalar',currentSearches().length]];
  const list = `<div class="account-sections">${links.map(([id,label,count]) =>
    `<button type="button" class="account-link" data-account-link="${id}"><span>${label}</span><b>${count}</b></button>`).join('')}</div>`;
  const count = markCount();
  if (!count) return list;
  return `${list}<div class="account-sections">
    <button type="button" id="importLocalAccount">Bu tarayıcıdaki ${count} kaydı hesabıma taşı</button>
    <p id="accountActionMessage" role="status"></p>
  </div>`;
}

function setupAccountDashboard() {
  if (!accountReady) return;
  for (const button of document.querySelectorAll('[data-account-link]')) button.onclick = () => {
    if (button.dataset.accountLink === 'searches') { openSavedSearches(openReviewAccount); return; }
    selectMode(button.dataset.accountLink, {push: true});
    dialog.close();
    goToResults();
  };
  const importButton = $('#importLocalAccount');
  if (importButton) importButton.onclick = async () => {
    importButton.disabled = true;
    try {
      await moveMarksToAccount();
      if (importButton.isConnected) openReviewAccount();
      notify('Kayıtların hesabına taşındı.');
    } catch {
      if (importButton.isConnected) $('#accountActionMessage').textContent = 'Taşıma tamamlanamadı. Tekrar deneyebilirsin.';
    } finally { importButton.disabled = false; }
  };
}
