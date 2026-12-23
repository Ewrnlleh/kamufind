let reviewed = new Set();
let googleAvailable = false;
let reviewUser = null;
let reviewClient = null;
let reviewLoading = false;
let reviewSynced = false;
let syncGeneration = 0;
let accountExpected = false;              // this browser holds a sign-in that isn't confirmed yet
let accountSettled = Promise.resolve();   // done when it is known who is signed in and what they marked
let settleAccount = () => {};
let offerAfterLogin = false;
const pendingReviews = new Set();
const signedIn = () => Boolean(reviewUser) || accountExpected;
const scannerOwnerEmailDigest = 'ec6d32822516e8767a402b55648e4ce5ecccef0f89c445bd619afc2a6e78e892';

async function updateScannerLink(user, generation) {
  const link = document.querySelector('#refreshListings');
  if (!link) return;
  link.hidden = true;
  if (!user?.email || !window.crypto?.subtle) return;
  const email = new TextEncoder().encode(user.email.trim().toLowerCase());
  const digest = await window.crypto.subtle.digest('SHA-256', email);
  const hex = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  if (generation === syncGeneration) link.hidden = hex !== scannerOwnerEmailDigest;
}

function updateAccountRetry() {
  const retry = document.querySelector('#reviewReload');
  if (!retry) return;
  const loading = reviewLoading || accountLoading;
  const failed = Boolean(reviewUser) && !loading && (!reviewSynced || !accountReady);
  retry.disabled = loading;
  retry.hidden = !failed;
  document.querySelector('#accountLoadStatus').textContent = failed && accountReady
    ? 'İncelenen ilanlar yüklenemedi.'
    : '';
}

function reviewElementsChanged() {
  document.querySelector('#reviewAccount').textContent = signedIn() ? 'Hesabım' : 'Giriş yap';
  updateAccountRetry();
  render(false);
}

function isReviewed(job) {
  const marks = signedIn() ? reviewed : localReviews;
  return job.keys.some(key => marks.has(key));
}

// The account's marks are also kept in this browser until sign-out, so the list doesn't change after it is drawn.
function keepAccountCopy() {
  if (reviewUser && accountReady && reviewSynced)
    writeLocal('kamufindAccount', [reviewUser.id, [...reviewed], [...accountRows.values()]]);
}

function storedSession() {
  try {
    const project = new URL(window.kamuFindSupabase.url).hostname.split('.')[0];
    return Boolean(localStorage.getItem('sb-' + project + '-auth-token'));
  } catch { return false; }
}

function restoreAccount() {
  if (!storedSession()) return;
  accountExpected = true;
  accountSettled = new Promise(resolve => { settleAccount = resolve; });
  const [owner, keys = [], rows = []] = readLocal('kamufindAccount', []);
  if (!owner) return;
  accountOwner = owner;
  reviewed = new Set(keys);
  accountRows = new Map(rows.map(item => [accountKey(item.kind, item.item_key), item]));
}

async function loadReviews(user) {
  const generation = ++syncGeneration;
  if (user?.id !== accountOwner) reviewed = new Set();
  reviewUser = user;
  accountExpected = false;
  void updateScannerLink(user, generation);
  const accountLoad = loadAccountItems(user);
  reviewSynced = false;
  reviewLoading = Boolean(user);
  reviewElementsChanged();
  if (!user) {
    writeLocal('kamufindAccount', []);
    settleAccount();
    return;
  }

  const received = new Set();
  try {
    for (let offset = 0; ; offset += 500) {
      const { data, error } = await reviewClient.from('reviewed_jobs')
        .select('job_key').eq('user_id', user.id).order('job_key').range(offset, offset + 499);
      if (generation !== syncGeneration) return;
      if (error) throw error;
      for (const row of data) received.add(row.job_key);
      if (data.length < 500) break;
    }
    reviewed = received;
    reviewSynced = true;
  } catch {
    if (generation === syncGeneration) notify('İşaretler alınamadı. Hesabım menüsünden tekrar dene.');
  } finally {
    if (generation === syncGeneration) {
      reviewLoading = false;
      reviewElementsChanged();
    }
    await accountLoad;
    if (generation === syncGeneration) {
      keepAccountCopy();
      settleAccount();
      if (offerAfterLogin) offerMarks();
      offerAfterLogin = false;
    }
  }
}

async function toggleReview(job, undone = false) {
  if (pendingReviews.has(job.key)) return;
  pendingReviews.add(job.key);
  try {
    await accountSettled;
    const mark = !isReviewed(job);
    if (!signedIn()) {
      if (mark) localReviews.add(job.key);
      else for (const key of job.keys) localReviews.delete(key);
      writeLocal('kamufindReviewed', [...localReviews]);
    } else {
      if (!reviewUser || !reviewSynced) throw new Error('İşaretler yüklenmedi.');
      const target = reviewed, user = reviewUser;
      // Unmarking also clears marks stored under the keys of joined cards.
      for (const key of mark ? [job.key] : job.keys.filter(key => target.has(key))) {
        const table = reviewClient.from('reviewed_jobs');
        const result = mark
          ? await table.upsert({ user_id: user.id, job_key: key }, { onConflict: 'user_id,job_key', ignoreDuplicates: true })
          : await table.delete().eq('user_id', user.id).eq('job_key', key);
        if (result.error) throw result.error;
        if (mark) target.add(key);
        else target.delete(key);
      }
      if (reviewUser?.id !== user.id) return;
      keepAccountCopy();
    }
    render(false);
    marksChanged();
    if (undone) notify('Geri alındı.');
    else notify(mark ? 'İncelenenler’e taşındı.' : 'Listeye geri alındı.', 'Geri al', () => toggleReview(job, true));
  } catch {
    notify(signedIn() && !reviewSynced ? 'Hesabına ulaşılamadı. Biraz sonra tekrar dene.' : 'İşaret kaydedilemedi. Tekrar dene.');
  } finally {
    pendingReviews.delete(job.key);
  }
}

async function openReviewAccount() {
  if (!reviewClient || accountExpected) {
    show('Hesap', '<p id="accountWait" role="status">Bağlanıyor…</p>');
    const waiting = document.querySelector('#accountWait');
    const connected = await connectAccount();
    if (connected) await accountSettled;
    if (!waiting.isConnected || !dialog.open) return;
    if (!connected || accountExpected) {
      waiting.textContent = 'Hesap bağlantısı kurulamadı. İnternetini kontrol edip tekrar dene.';
      return;
    }
  }
  if (reviewUser) {
    show('Hesabım', `<p id="reviewEmail"></p>
      <a id="refreshListings" href="https://github.com/Ewrnlleh/kamufind-scanner/actions/workflows/scan.yml" hidden>İlanları güncelle</a>
      ${dashboard()}<p id="accountLoadStatus" role="status"></p>
      <div class="tools"><button type="button" id="reviewReload" hidden>Tekrar dene</button><button id="reviewLogout">Çıkış yap</button></div>
      <p id="accountMessage" role="status"></p>`);
    void updateScannerLink(reviewUser, syncGeneration);
    updateAccountRetry();
    setupAccountDashboard();
    document.querySelector('#reviewEmail').textContent = reviewUser.email || '';
    const retry = document.querySelector('#reviewReload');
    retry.onclick = async () => {
      await loadReviews(reviewUser);
      if (!retry.isConnected || !dialog.open || !reviewUser) return;
      openReviewAccount();
    };
    const logout = document.querySelector('#reviewLogout');
    logout.onclick = async () => {
      logout.disabled = true;
      const { error } = await reviewClient.auth.signOut({ scope: 'local' });
      logout.disabled = false;
      if (!logout.isConnected || !dialog.open) return;
      if (error) {
        document.querySelector('#accountMessage').textContent = 'Çıkış tamamlanamadı. Tekrar dene.';
        return;
      }
      dialog.close();
      notify('Çıkış yapıldı.');
    };
    return;
  }
  show('Giriş yap', `<p>Giriş yapınca kaydettiğin ve incelediğin ilanlar, başvuru takibin ve aramaların her cihazında görünür.</p><form class="review-login" id="reviewLogin">
    <label>E-posta <input type="email" name="email" autocomplete="email" required></label>
    <label>Şifre <input type="password" name="password" autocomplete="current-password" minlength="8" aria-describedby="passwordHelp" required></label>
    <label class="check"><input type="checkbox" data-show-password>Şifreyi göster</label>
    <p class="filter-note" id="passwordHelp">Yeni hesap için en az 8 karakterlik bir şifre seç.</p>
    <div class="row"><button class="primary" value="login">Giriş yap</button><button value="signup">Hesap oluştur</button></div>
    <button type="button" id="forgotPassword">Şifremi unuttum</button>
    <p id="accountMessage" role="status"></p>
  </form><button type="button" id="googleLogin" ${googleAvailable?'':'hidden'}>Google ile giriş yap</button><p id="googleMessage" role="status"></p>`);
  const google = document.querySelector('#googleLogin');
  google.onclick = async () => {
    google.disabled = true;
    try {
      const { error } = await reviewClient.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: location.origin + location.pathname }
      });
      if (error) throw error;
    } catch {
      const message = document.querySelector('#googleMessage');
      if (message) message.textContent = 'Google ile giriş başlatılamadı. Tekrar dene.';
    } finally {
      google.disabled = false;
    }
  };
  const form = document.querySelector('#reviewLogin');
  setupPasswordToggle(form);
  form.querySelector('#forgotPassword').onclick = () => {
    if (!form.dataset.busy) openPasswordRequest(form.email.value.trim());
  };
  form.onsubmit = async event => {
    event.preventDefault();
    const status = form.querySelector('#accountMessage');
    if (form.dataset.busy) return;
    const credentials = { email: form.email.value.trim(), password: form.password.value };
    const signup = event.submitter?.value === 'signup';
    form.dataset.busy = '1';
    form.querySelectorAll('button').forEach(button => button.disabled = true);
    status.textContent = 'İşlem sürüyor…';
    try {
      const result = signup
        ? await reviewClient.auth.signUp({
            ...credentials,
            options: { emailRedirectTo: location.origin + location.pathname }
          })
        : await reviewClient.auth.signInWithPassword(credentials);
      if (result.error) {
        status.textContent = signup ? 'Hesap oluşturulamadı. E-postanı ve şifreni kontrol et. Şifre en az 8 karakter olmalı.' : 'Giriş başarısız. E-postanı ve şifreni kontrol et. Hesabı yeni açtıysan önce gelen kutundaki doğrulama bağlantısını aç.';
      } else if (signup && !result.data.session) {
        status.textContent = 'Gelen kutunu kontrol et. Doğrulama bağlantısını açtıktan sonra giriş yap. E-posta gelmezse bu adresle zaten bir hesabın olabilir, giriş yapmayı veya şifreni yenilemeyi dene.';
        form.password.value = '';
      } else {
        offerAfterLogin = true;
        if (form.isConnected && dialog.open) dialog.close();
        notify('Giriş yapıldı.');
      }
    } catch {
      status.textContent = 'Bağlantı kurulamadı. Tekrar dene.';
    } finally {
      delete form.dataset.busy;
      form.querySelectorAll('button').forEach(button => button.disabled = false);
    }
  };
}

function setupPasswordToggle(form) {
  form.querySelector('[data-show-password]').onchange = event => {
    for (const field of form.querySelectorAll('[autocomplete$=password]')) field.type = event.target.checked ? 'text' : 'password';
  };
}

// Recovery links use the implicit flow, so a link requested on one device also opens on another.
function recoveryClient() {
  const { url, publishableKey } = window.kamuFindSupabase;
  return window.supabase.createClient(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, flowType: 'implicit', storageKey: 'kamufind-recovery' }
  });
}

function openPasswordRequest(email = '', notice = '') {
  show('Şifremi unuttum', `<p>E-posta adresini yaz. Sana yeni şifre belirleyebileceğin bir bağlantı gönderelim.</p>
    <form class="review-login" id="passwordRequest">
      <label>E-posta <input type="email" name="email" autocomplete="email" required></label>
      <div class="row"><button class="primary" type="submit">Bağlantı gönder</button><button type="button" id="backToLogin">Girişe dön</button></div>
      <p id="accountMessage" role="status"></p>
    </form>`, {back: openReviewAccount});
  const form = document.querySelector('#passwordRequest');
  const status = form.querySelector('#accountMessage');
  const submit = form.querySelector('[type=submit]');
  form.email.value = email;
  status.textContent = notice;
  form.querySelector('#backToLogin').onclick = openReviewAccount;
  form.onsubmit = async event => {
    event.preventDefault();
    if (submit.disabled) return;
    submit.disabled = true;
    status.textContent = 'Gönderiliyor…';
    try {
      if (!await connectAccount()) throw new Error('Bağlantı kurulamadı.');
      const { error } = await recoveryClient().auth.resetPasswordForEmail(form.email.value.trim(), {
        redirectTo: location.origin + location.pathname
      });
      if (error) throw error;
      status.textContent = 'Bu adresle bir hesap varsa bağlantı birazdan gelir. Gelen kutunu ve istenmeyen postaları kontrol et.';
    } catch (error) {
      status.textContent = error?.status === 429
        ? 'Çok sık istek gönderildi. Biraz bekleyip tekrar dene.'
        : 'Bağlantı gönderilemedi. Biraz sonra tekrar dene.';
    } finally {
      submit.disabled = false;
    }
  };
}

function openNewPassword(tokens) {
  show('Yeni şifre belirle', `<form class="review-login" id="newPassword">
      <label>Yeni şifre <input type="password" name="password" autocomplete="new-password" minlength="8" required></label>
      <label>Yeni şifre (tekrar) <input type="password" name="repeat" autocomplete="new-password" minlength="8" required></label>
      <label class="check"><input type="checkbox" data-show-password>Şifreyi göster</label>
      <p class="filter-note">En az 8 karakter.</p>
      <button class="primary" type="submit">Şifreyi kaydet</button>
      <p id="accountMessage" role="status"></p>
    </form>`);
  const form = document.querySelector('#newPassword');
  const status = form.querySelector('#accountMessage');
  const submit = form.querySelector('[type=submit]');
  setupPasswordToggle(form);
  let client = null;
  let verified = false;
  form.onsubmit = async event => {
    event.preventDefault();
    if (submit.disabled) return;
    if (form.password.value !== form.repeat.value) {
      status.textContent = 'İki şifre aynı değil.';
      return;
    }
    submit.disabled = true;
    status.textContent = 'Kaydediliyor…';
    try {
      if (!verified) {
        if (!await connectAccount()) throw new Error('Bağlantı kurulamadı.');
        client ||= recoveryClient();
        const { error } = await client.auth.setSession(tokens);
        if (error) throw error;
        verified = true;
      }
      const { error } = await client.auth.updateUser({ password: form.password.value });
      if (error) throw error;
    } catch (error) {
      submit.disabled = false;
      if (error?.code === 'same_password') status.textContent = 'Yeni şifren eskisinden farklı olmalı.';
      else if (error?.code === 'weak_password') status.textContent = 'Bu şifre yeterince güçlü değil. Daha uzun bir şifre dene.';
      else if (error?.status >= 400 && error.status < 500 && error.status !== 429 && form.isConnected && dialog.open)
        openPasswordRequest('', 'Bağlantının süresi dolmuş. Yeni bir bağlantı iste.');
      else status.textContent = 'Şifre kaydedilemedi. Tekrar dene.';
      return;
    }
    // The password is saved; now sign in with the same session.
    let signedIn = false;
    try {
      const { data } = await client.auth.getSession();
      const { access_token, refresh_token } = data.session;
      signedIn = !(await reviewClient.auth.setSession({ access_token, refresh_token })).error;
    } catch {}
    if (!form.isConnected || !dialog.open) return;
    show('Şifren yenilendi', signedIn ? '<p>Yeni şifren kaydedildi ve giriş yapıldı.</p>' : '<p>Yeni şifren kaydedildi. Yeni şifrenle giriş yapabilirsin.</p>');
  };
}

// Reads a recovery link's result from the address and clears it from the address bar.
function takeRecoveryLink() {
  const params = new URLSearchParams(location.hash.slice(1));
  const recovery = params.get('type') === 'recovery' && params.get('access_token') && params.get('refresh_token');
  const expired = params.get('error_code') === 'otp_expired';
  if (!recovery && !expired) return null;
  const url = new URL(location.href);
  url.hash = '';
  for (const key of ['error', 'error_code', 'error_description']) url.searchParams.delete(key);
  history.replaceState(history.state, '', url);
  return recovery ? { access_token: params.get('access_token'), refresh_token: params.get('refresh_token') } : 'expired';
}

// The account library is large, so it is fetched only for visitors who are signed in or about to be.
let connecting = null;
function connectAccount() {
  connecting ||= (async () => {
    const { url, publishableKey, allowGoogle = false } = window.kamuFindSupabase || {};
    if (!url || !publishableKey) return false;
    try { await loadScript('supabase-client.js'); } catch { connecting = null; return false; }
    reviewClient = window.supabase.createClient(url, publishableKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' }
    });
    if (allowGoogle) fetch(url + '/auth/v1/settings', { headers: { apikey: publishableKey } })
      .then(response => response.ok ? response.json() : null)
      .then(settings => {
        googleAvailable = settings?.external?.google === true;
        const google = document.querySelector('#googleLogin');
        if (google) google.hidden = !googleAvailable;
      }).catch(() => {});
    reviewClient.auth.onAuthStateChange((event, session) => {
      const user = session?.user || null;
      // Without a connection the stored sign-in can't be confirmed. Its marks stay visible until it can.
      if (event === 'INITIAL_SESSION' && !user && accountExpected && storedSession()) { settleAccount(); return; }
      if (event === 'INITIAL_SESSION' || user?.id !== reviewUser?.id || user?.email !== reviewUser?.email) {
        setTimeout(() => loadReviews(user), 0);
      }
    });
    return true;
  })();
  return connecting;
}

function setupReviews() {
  document.querySelector('#reviewAccount').onclick = openReviewAccount;
  const link = takeRecoveryLink();
  if (link || accountExpected || new URLSearchParams(location.search).has('code'))
    connectAccount().then(connected => { if (!connected) settleAccount(); });
  if (link === 'expired') openPasswordRequest('', 'Bağlantının süresi dolmuş veya bağlantı daha önce kullanılmış. Şifreni yenilemek istiyorsan yeni bir bağlantı iste.');
  else if (link) openNewPassword(link);
  reviewElementsChanged();
}
