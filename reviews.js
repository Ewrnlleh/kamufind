const reviewedStorageKey = 'kamufind-reviewed';
const reviewFilterKey = 'kamufind-review-filter';
let guestReviewed = new Set();
try {
  const stored = JSON.parse(localStorage.getItem(reviewedStorageKey) || '[]');
  if (Array.isArray(stored)) guestReviewed = new Set(stored.filter(key => typeof key === 'string'));
} catch { /* A new guest list can be used when storage is unavailable. */ }

let reviewed = guestReviewed;
let reviewUser = null;
let reviewClient = null;
let reviewLoading = false;
let reviewSynced = false;
let syncGeneration = 0;
const pendingReviews = new Set();

function reviewElementsChanged() {
  const account = document.querySelector('#reviewAccount');
  account.textContent = reviewUser ? 'Hesabım' : 'Giriş yap';
  document.querySelector('#reviewState').textContent = reviewLoading
    ? 'İşaretler yükleniyor…'
    : reviewUser
      ? (reviewSynced ? 'Hesabındaki işaretler' : 'İşaretler yüklenemedi')
      : 'Bu tarayıcıdaki işaretler';
  render(false);
}

function isReviewed(job) {
  return reviewed.has(job.key);
}

async function loadReviews(user) {
  const generation = ++syncGeneration;
  reviewUser = user;
  reviewSynced = false;
  reviewed = user ? new Set() : guestReviewed;
  reviewLoading = Boolean(user);
  reviewElementsChanged();
  if (!user) return;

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
    document.querySelector('#reviewMessage').textContent = 'İşaretler alınamadı. Hesabım menüsünden tekrar dene.';
  } finally {
    if (generation === syncGeneration) {
      reviewLoading = false;
      reviewElementsChanged();
    }
  }
}

async function toggleReview(job) {
  const message = document.querySelector('#reviewMessage');
  if (reviewLoading || pendingReviews.has(job.key)) return false;
  if (reviewUser && !reviewSynced) {
    message.textContent = 'Önce Hesabım menüsünden işaretlerini yeniden yükle.';
    return false;
  }
  const mark = !isReviewed(job);
  const target = reviewed;
  const user = reviewUser;
  const generation = syncGeneration;
  pendingReviews.add(job.key);
  try {
    if (user) {
      const table = reviewClient.from('reviewed_jobs');
      const result = mark
        ? await table.upsert({ user_id: user.id, job_key: job.key }, { onConflict: 'user_id,job_key', ignoreDuplicates: true })
        : await table.delete().eq('user_id', user.id).eq('job_key', job.key);
      if (result.error) throw result.error;
    }
    if (mark) target.add(job.key);
    else target.delete(job.key);
    if (!user) localStorage.setItem(reviewedStorageKey, JSON.stringify([...target]));
    if (generation === syncGeneration) {
      message.textContent = mark ? 'İlan bakıldı olarak işaretlendi.' : 'Bakıldı işareti kaldırıldı.';
      render(false);
    }
    return true;
  } catch {
    if (!user) {
      if (mark) target.delete(job.key);
      else target.add(job.key);
    }
    message.textContent = 'İşaret kaydedilemedi. Tekrar dene.';
    return false;
  } finally {
    pendingReviews.delete(job.key);
  }
}

function openReviewAccount() {
  if (!reviewClient) {
    show('Hesap', '<p>Hesap bağlantısı henüz etkin değil. Bakıldı işaretlerini bu tarayıcıda kullanabilirsin.</p>');
    return;
  }
  if (reviewUser) {
    show('Hesabım', '<p id="reviewEmail"></p><p>Bu hesaba giriş yaptığın cihazlarda işaretlerini görebilirsin.</p><button id="reviewReload">İşaretleri yenile</button><button id="reviewLogout">Çıkış yap</button><p id="accountMessage" role="status"></p>');
    document.querySelector('#reviewEmail').textContent = reviewUser.email || '';
    document.querySelector('#reviewReload').onclick = async () => {
      await loadReviews(reviewUser);
      const status = document.querySelector('#accountMessage');
      if (status) status.textContent = reviewSynced ? 'İşaretler yenilendi.' : 'İşaretler alınamadı.';
    };
    document.querySelector('#reviewLogout').onclick = async () => {
      const { error } = await reviewClient.auth.signOut({ scope: 'local' });
      if (error) {
        document.querySelector('#accountMessage').textContent = 'Çıkış tamamlanamadı. Tekrar dene.';
        return;
      }
      document.querySelector('dialog').close();
    };
    return;
  }
  show('Giriş yap', `<form class="review-login" id="reviewLogin">
    <label>E-posta <input type="email" name="email" autocomplete="email" required></label>
    <label>Parola <input type="password" name="password" autocomplete="current-password" minlength="8" required></label>
    <div class="row"><button class="primary" value="login">Giriş yap</button><button value="signup">Hesap oluştur</button></div>
    <p id="accountMessage" role="status"></p>
  </form>`);
  const form = document.querySelector('#reviewLogin');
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
        status.textContent = signup ? 'Hesap oluşturulamadı. E-posta ve parolanı kontrol et.' : 'Giriş başarısız. Bilgilerini ve e-posta onayını kontrol et.';
      } else if (signup && !result.data.session) {
        status.textContent = 'Gelen kutunu kontrol et. Doğrulama bağlantısını açtıktan sonra giriş yap.';
        form.password.value = '';
      } else {
        document.querySelector('dialog').close();
      }
    } catch {
      status.textContent = 'Bağlantı kurulamadı. Tekrar dene.';
    } finally {
      delete form.dataset.busy;
      form.querySelectorAll('button').forEach(button => button.disabled = false);
    }
  };
}

function setupReviews() {
  const filter = document.querySelector('#reviewFilter');
  try { filter.value = localStorage.getItem(reviewFilterKey) || ''; } catch {}
  filter.onchange = () => {
    try { localStorage.setItem(reviewFilterKey, filter.value); } catch {}
    render();
  };
  document.querySelector('#reviewAccount').onclick = openReviewAccount;
  const { url, publishableKey } = window.kamuFindSupabase || {};
  if (url && publishableKey && window.supabase) {
    reviewClient = window.supabase.createClient(url, publishableKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' }
    });
    reviewClient.auth.onAuthStateChange((event, session) => {
      const user = session?.user || null;
      if (event === 'INITIAL_SESSION' || user?.id !== reviewUser?.id) {
        setTimeout(() => loadReviews(user), 0);
      }
    });
  }
  reviewElementsChanged();
}
