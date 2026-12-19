/* ═══════ مِداد — واجهة المكتبة ═══════ */
const Library = (() => {
  const CATEGORIES = ['رواية', 'دين', 'تاريخ', 'علوم', 'تطوير ذات', 'أدب وشعر', 'أطفال', 'أخرى'];
  // خطوط الكتاب (تُطبَّق في المحرّر والمعاينة وتصدير PDF) — متوافقة مع خطوط القارئ
  const BOOK_FONTS = [
    { css: "'Noto Naskh Arabic', serif", label: 'نسخ' },
    { css: "'Amiri', serif", label: 'أميري' },
    { css: "'Scheherazade New', serif", label: 'شهرزاد' },
    { css: "'Markazi Text', serif", label: 'مركزي' },
    { css: "'Lateef', serif", label: 'لطيف' },
    { css: "'El Messiri', sans-serif", label: 'المسيري' },
    { css: "'IBM Plex Sans Arabic', sans-serif", label: 'IBM بلكس' },
    { css: "'Tajawal', sans-serif", label: 'تجوّل' },
    { css: "'Cairo', sans-serif", label: 'القاهرة' },
    { css: "'Almarai', sans-serif", label: 'المراعي' },
    { css: "'Reem Kufi', sans-serif", label: 'ريم كوفي' },
    { css: "'Aref Ruqaa', serif", label: 'رقعة' },
  ];
  const FONT_LINK = 'https://fonts.googleapis.com/css2?family=Almarai:wght@400;700;800&family=Amiri:ital,wght@0,400;0,700;1,400&family=Aref+Ruqaa:wght@400;700&family=Cairo:wght@400;600;700&family=El+Messiri:wght@400;600;700&family=IBM+Plex+Sans+Arabic:wght@400;600;700&family=Lateef:wght@400;700&family=Markazi+Text:wght@400;600;700&family=Noto+Naskh+Arabic:wght@400;600;700&family=Reem+Kufi:wght@400;600;700&family=Scheherazade+New:wght@400;700&family=Tajawal:wght@400;500;700&display=swap';
  // ألوان الورق الفاتحة لتصدير PDF (تطابق سمات القارئ) — [ورق، حبر]
  const PAPER_THEMES = {
    white: ['#fbfaf6', '#22201c'], cream: ['#f9f0dc', '#3c2f1d'], sepia: ['#f4e4c9', '#43301a'],
    aged: ['#ece0c2', '#3d2c15'], rose: ['#f6e6e0', '#4a2f2a'], mint: ['#e3efe6', '#26382e'],
    kraft: ['#e6d3b0', '#3a2a15'], azure: ['#e9eef4', '#26333f'],
  };
  const COVER_PALETTES = [
    ['#3b2a5e', '#1d1436', '#c9a35f'], ['#5e2a3b', '#361420', '#e0b070'],
    ['#1e4a4a', '#0e2626', '#8fd0c0'], ['#5e4a1e', '#33280d', '#f0d78c'],
    ['#2a3b5e', '#141d36', '#9fb8e8'], ['#4a1e5e', '#280d33', '#d79ce8'],
    ['#1e5e35', '#0d331c', '#9ce8b4'], ['#5e351e', '#33200d', '#e8b89c'],
  ];
  const ORNAMENTS = ['❁', '✦', '☙', '❖', '✤', '𓂃', '⁂', '✾'];

  let books = [];
  let states = {};
  let activeCat = 'الكل';
  let query = '';
  const SORTS = ['recent', 'read', 'added', 'oldest', 'title', 'author', 'progress'];
  const savedSort = () => { try { const v = localStorage.getItem('midad-lib-sort'); return SORTS.includes(v) ? v : 'recent'; } catch { return 'recent'; } };
  let sort = savedSort(); // آخر ترتيب اختاره القارئ (يُزامَن مع أجهزته)
  let viewMode = (() => { try { return localStorage.getItem('midad-view') || 'grid'; } catch { return 'grid'; } })();
  let pairView = (() => { try { return localStorage.getItem('midad-pairview') || 'both'; } catch { return 'both'; } })(); // both | pdf | text
  const CHUNK = 40;           // عدد الكتب في كل دفعة عرض (تحميل تدريجي)
  let curList = [], renderCursor = 0, gridSentinel = null, gridObserver = null;
  let pendingFile = null;   // {kind:'pdf'|'text', blob?, text?, cover?}
  let pendingCover = null;  // غلاف مخصص اختاره المستخدم (dataURL)
  let editingId = null;
  let origText = null;      // النص الأصلي عند تحرير كتاب نصي (لكشف التغيير)
  const STATUS_FAV = '⭐ المفضلة', STATUS_READING = '📖 قيد القراءة', STATUS_DONE = '✅ مكتملة', STATUS_UNREAD = '🆕 لم تبدأ';
  const SHELF_PREFIX = 'shelf:'; // قيمة data-cat للرفوف المخصصة
  const SERIES_PREFIX = 'series:'; // قيمة activeCat لعرض أجزاء سلسلة واحدة

  /* ─── السلاسل: أجزاء الكتاب الواحد (مثل «الغدير» بأجزائه الـ11) تُعامَل ككتاب واحد ───
     مصدر الانتماء: meta.series (يُكتب عند الاستيراد من «شبكة الفكر»)، أو — للأجزاء المستوردة
     قبل ذلك — صيغة العنوان «الأصل — الجزء 3». لا تُعدّ سلسلةً إلا مجموعةٌ من جزأين فأكثر. */
  let seriesMap = new Map(); // key → { key, title, parts: [كتب مرتّبة] }
  let seriesOfBook = {};     // bookId → key
  const normKey = (x) => String(x || '').replace(/ـ/g, '').replace(/\s+/g, ' ').trim();
  const PART_TITLE_RE = /^(.+?)\s+—\s+((?:الجزء|الجزآن|الأجزاء)\s+\d{1,3}(?:\s*[–-]\s*\d{1,3})?(?:\s*·\s*القسم\s+\d{1,2})?)\s*$/;
  // ترتيب الجزء من تسميته: «الجزء 3 · القسم 2» ⇒ 302 ، «الجزآن 9–10» ⇒ 900
  const orderOfLabel = (label) => {
    const m = String(label || '').match(/(?:الجزء|الجزآن|الأجزاء)\s+(\d{1,3})(?:\s*[–-]\s*\d{1,3})?(?:\s*·\s*القسم\s+(\d{1,2}))?/);
    return m ? (+m[1]) * 100 + (m[2] ? +m[2] : 0) : -1;
  };
  function partOf(b) {
    if (b.series && b.series.none) return null; // أُخرج يدوياً من السلسلة
    if (b.series && b.series.key) {
      const o = orderOfLabel(b.series.label);
      return { key: normKey(b.series.key), title: b.series.title || '', label: b.series.label || '', order: o >= 0 ? o : (+b.series.order || 0) * 100 };
    }
    const m = String(b.title || '').match(PART_TITLE_RE);
    if (!m) return null;
    return { key: normKey(m[1]), title: m[1].trim(), label: m[2], order: orderOfLabel(m[2]) };
  }
  function buildSeries() {
    const groups = new Map();
    for (const b of books) {
      const pt = partOf(b); if (!pt) continue;
      if (!groups.has(pt.key)) groups.set(pt.key, { key: pt.key, title: pt.title, parts: [] });
      groups.get(pt.key).parts.push(b);
    }
    seriesMap = new Map(); seriesOfBook = {};
    for (const [k, g] of groups) {
      if (g.parts.length < 2) continue; // جزء وحيد ⇒ يبقى كتاباً عادياً
      g.parts.sort((a, b) => (partOf(a).order - partOf(b).order) || a.title.localeCompare(b.title, 'ar'));
      seriesMap.set(k, g);
      for (const b of g.parts) seriesOfBook[b.id] = k;
    }
  }
  // تقدّم السلسلة: متوسط تقدّم أجزائها (المكتمل = 1)
  function seriesStats(sr) {
    let sum = 0, done = 0, lastRead = 0, seconds = 0;
    for (const b of sr.parts) {
      const st = states[b.id] || {};
      sum += st.finished ? 1 : (st.pct || 0);
      if (st.finished) done++;
      lastRead = Math.max(lastRead, st.lastRead || 0);
      seconds += st.seconds || 0;
    }
    const total = sr.parts.length;
    return { pct: sum / total, done, total, lastRead, seconds, finished: done === total, started: lastRead > 0 || sum > 0 };
  }
  // الجزء الذي يُواصَل منه: آخر جزء قُرئ إن لم يكتمل، وإلا أول جزء غير مكتمل بعده
  function currentPart(sr) {
    const read = sr.parts.filter((b) => (states[b.id] || {}).lastRead).sort((a, b) => states[b.id].lastRead - states[a.id].lastRead);
    const unfinished = (b) => !(states[b.id] || {}).finished;
    if (!read.length) return sr.parts.find(unfinished) || sr.parts[0];
    const last = read[0];
    if (unfinished(last)) return last;
    const i = sr.parts.indexOf(last);
    return sr.parts.slice(i + 1).find(unfinished) || sr.parts.find(unfinished) || null;
  }
  const partLabelOf = (b) => { const pt = partOf(b); return (pt && pt.label) || b.title; };
  const partsWord = (n) => (n === 2 ? 'جزآن' : n <= 10 ? `${n} أجزاء` : `${n} جزءاً`);
  // للقارئ: معلومات الجزء والجزء التالي
  function partInfo(bookId) {
    const k = seriesOfBook[bookId]; if (!k) return null;
    const sr = seriesMap.get(k); const i = sr.parts.findIndex((b) => b.id === bookId);
    return { key: k, title: sr.title, label: partLabelOf(sr.parts[i]), index: i + 1, total: sr.parts.length };
  }
  function nextPartOf(bookId) {
    const k = seriesOfBook[bookId]; if (!k) return null;
    const sr = seriesMap.get(k); const i = sr.parts.findIndex((b) => b.id === bookId);
    const nx = sr.parts[i + 1]; if (!nx) return null;
    return { id: nx.id, label: partLabelOf(nx), title: sr.title, index: i + 2, total: sr.parts.length };
  }
  // عنصر الشبكة الممثّل للسلسلة كلها
  function seriesItem(sr) {
    const first = sr.parts[0];
    return { id: SERIES_PREFIX + sr.key, __series: sr.key, title: sr.title, author: first.author, category: first.category,
      type: first.type, cover: first.cover, fav: sr.parts.some((b) => b.fav), addedAt: Math.max(...sr.parts.map((b) => b.addedAt || 0)) };
  }
  function collapseSeries(list) {
    const out = [], seen = new Set();
    for (const b of list) {
      const k = seriesOfBook[b.id];
      if (!k) { out.push(b); continue; }
      if (seen.has(k)) continue;
      seen.add(k); out.push(seriesItem(seriesMap.get(k)));
    }
    return out;
  }

  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ─── نافذة تأكيد أنيقة (بديل confirm) — تُعيد Promise<boolean> ─── */
  function uiConfirm(message, opts = {}) {
    return new Promise((resolve) => {
      document.querySelectorAll('.ui-dialog').forEach((m) => m.remove());
      const { title = 'تأكيد', okText = 'متابعة', cancelText = 'إلغاء', danger = false, icon = '' } = opts;
      const overlay = document.createElement('div');
      overlay.className = 'ui-dialog';
      overlay.innerHTML = `
        <div class="ud-box" role="dialog" aria-modal="true">
          <div class="ud-icon${danger ? ' danger' : ''}">${icon || (danger ? '🗑' : '❔')}</div>
          <h3>${esc(title)}</h3>
          <p>${esc(message).replace(/\n/g, '<br>')}</p>
          <div class="ud-actions">
            <button class="ud-cancel">${esc(cancelText)}</button>
            <button class="ud-ok ${danger ? 'danger' : 'btn-gold'}">${esc(okText)}</button>
          </div>
        </div>`;
      document.body.appendChild(overlay);
      const onKey = (e) => { if (e.key === 'Escape') done(false); else if (e.key === 'Enter') done(true); };
      const done = (v) => { overlay.remove(); document.removeEventListener('keydown', onKey); resolve(v); };
      overlay.querySelector('.ud-ok').onclick = () => done(true);
      overlay.querySelector('.ud-cancel').onclick = () => done(false);
      overlay.onclick = (e) => { if (e.target === overlay) done(false); };
      document.addEventListener('keydown', onKey);
      setTimeout(() => overlay.querySelector('.ud-ok').focus(), 60);
    });
  }

  /* ─── تهيئة ─── */
  async function init() {
    fillCategorySelect();
    wireTopbar();
    wireAddModal();
    wireLibMenu();
    wireGlobalDrop();
    wireCloud();
    wireLibBar();
    await refresh();
    maybeAutoDock();
    setTimeout(maybeWelcome, 1200);
    renderAnnouncement();
    setTimeout(checkStorage, 6000);
  }

  /* ─── واجهة المزامنة السحابية ─── */
  function wireCloud() {
    if (!window.Cloud) return;
    const modal = $('#cloud-modal');
    $('#btn-cloud').onclick = openCloudModal;
    modal.querySelectorAll('[data-close]').forEach((b) => (b.onclick = () => (modal.hidden = true)));
    modal.onclick = (e) => { if (e.target === modal) modal.hidden = true; };

    fillCloudSteps();

    Cloud.onStatus((state, msg) => {
      $('#cloud-dot').className = 'cloud-dot ' + state;
      const line = $('#cloud-status-line');
      if (line) line.textContent = msg;
      // اجعل الحالة مقروءة دون فتح النافذة (تلميح زر السحابة)
      const cb = $('#btn-cloud'); if (cb) cb.title = msg;
      // إظهار الشاشة المناسبة
      const configured = Cloud.isConfigured();
      const signedIn = Cloud.isSignedIn();
      $('#cloud-setup').hidden = configured;
      $('#cloud-auth').hidden = !configured || signedIn;
      $('#cloud-account').hidden = !signedIn;
      // عند وجود إعداد مضمّن في التطبيق، لا حاجة لرابط «تغيير المشروع»
      if (Cloud.hasBuiltin && Cloud.hasBuiltin()) $('#cloud-reconfig').hidden = true;
      $('#cloud-google-wrap').hidden = signedIn || !googleOk;
      // لوحة التحكم: حساب بانتظار الموافقة/موقوف ⇒ رسالة بدل أزرار المزامنة
      {
        const gate = state === 'pending' || state === 'blocked';
        $('#cloud-gate').hidden = !gate; $('#cloud-acc-btns').hidden = gate;
        if (gate) {
          $('#cloud-gate-ic').textContent = state === 'pending' ? '⏳' : '⛔';
          $('#cloud-gate-title').textContent = state === 'pending' ? 'حسابك بانتظار موافقة المسؤول' : 'تم إيقاف هذا الحساب';
          $('#cloud-gate-text').textContent = state === 'pending'
            ? 'ستعمل المزامنة تلقائياً فور الموافقة. يمكنك استعمال التطبيق على هذا الجهاز كالمعتاد في الأثناء.'
            : 'المزامنة موقوفة لهذا الحساب. كتبك على هذا الجهاز باقية وتعمل كالمعتاد.';
          $('#cloud-gate').classList.toggle('blocked', state === 'blocked');
        }
        const admin = signedIn && Cloud.isAdmin && Cloud.isAdmin();
        $('#cloud-admin-link').hidden = !admin;
        if (admin) refreshAdminBadge();
        const signupBtn = $('#cloud-signup');
        if (signupBtn) signupBtn.hidden = ((Cloud.siteConfig && Cloud.siteConfig().registration) === 'closed');
      }
      $('#cloud-setup-intro').hidden = googleOk;
      if (signedIn) {
        $('#cloud-user-email').textContent = Cloud.getUserEmail() || '';
        const drive = Cloud.provider && Cloud.provider() === 'drive';
        const info = $('#cloud-sync-info');
        if (info) info.textContent = drive ? 'Google Drive · مكتبتك متزامنة مع كل أجهزتك' : 'مكتبتك متزامنة مع كل أجهزتك';
        const av = document.querySelector('.cloud-avatar'); if (av) av.textContent = drive ? 'G' : '☁️';
      }
      { const td = $('#cloud-to-drive'); if (td) td.hidden = !(signedIn && googleOk && Cloud.provider && Cloud.provider() === 'supabase'); }
    });

    // زر «المزامنة بحساب Google» يظهر حين يكون مُفعّلاً في خادم التطبيق
    const gBtn = $('#cloud-google');
    showGoogle = async (fresh) => {
      googleOk = Cloud.googleAvailable ? await Cloud.googleAvailable(fresh) : false;
      gBtn.hidden = !googleOk; $('#cloud-google-note').hidden = !googleOk;
      $('#cloud-google-wrap').hidden = Cloud.isSignedIn() || !googleOk;
      $('#cloud-setup-intro').hidden = googleOk;
      { const td = $('#cloud-to-drive'); if (td) td.hidden = !(Cloud.isSignedIn() && googleOk && Cloud.provider() === 'supabase'); }
    };
    showGoogle();
    { const td = $('#cloud-to-drive'); if (td) td.onclick = () => { modal.hidden = true; openDriveMigration(); }; }
    gBtn.onclick = () => googleSignIn(gBtn);
    // من شاشة البريد/كلمة المرور: عُد إلى شاشة الخيارات (يُلغي ربط هذا الجهاز بمشروع التطبيق)
    $('#cloud-back').onclick = () => { Cloud.disconnect(); showGoogle(true); };
    $('#cloud-report').onclick = () => { modal.hidden = true; openCloudReport(); };
    $('#cloud-gate-check').onclick = async (e) => {
      const b = e.currentTarget; b.disabled = true;
      try { const p = await Cloud.refreshProfile(); toast(p && p.status === 'approved' ? '✓ تمت الموافقة على حسابك — بدأت المزامنة' : 'ما زال حسابك بانتظار الموافقة', p && p.status === 'approved' ? 'gold' : ''); }
      finally { b.disabled = false; }
    };

    $('#cloud-connect').onclick = async () => {
      const url = $('#cloud-url').value, key = $('#cloud-key').value;
      try {
        $('#cloud-connect').textContent = 'جارٍ الربط…';
        await Cloud.configure(url, key);
        toast('تم ربط المشروع ✓ — الآن سجّل الدخول', 'gold');
      } catch (e) { toast(e.message || 'تعذّر الربط'); }
      finally { $('#cloud-connect').textContent = 'ربط المشروع'; }
    };
    $('#cloud-reconfig').onclick = () => { Cloud.disconnect(); };
    // صاحب التطبيق ومن يدعوهم: تسجيل الدخول بالمشروع المضمّن على جهاز جديد
    { const ub = $('#cloud-use-builtin'); if (ub) { ub.hidden = !(Cloud.hasBuiltin && Cloud.hasBuiltin()); ub.onclick = () => Cloud.useBuiltin(); } }

    $('#cloud-signin').onclick = () => doAuth('signin');
    $('#cloud-signup').onclick = () => doAuth('signup');
    $('#cloud-password').onkeydown = (e) => { if (e.key === 'Enter') doAuth('signin'); };
    $('#cloud-signout').onclick = async () => { await Cloud.signOut(); toast('سُجّل الخروج من هذا الجهاز'); };
    $('#cloud-syncnow').onclick = async () => { toast('جارٍ المزامنة…'); await Cloud.syncAll(); };
  }

  async function doAuth(kind) {
    const email = $('#cloud-email').value.trim();
    const pass = $('#cloud-password').value;
    if (!email || !pass) return toast('أدخل البريد وكلمة المرور');
    const btn = kind === 'signin' ? $('#cloud-signin') : $('#cloud-signup');
    const orig = btn.textContent;
    btn.textContent = '…';
    try {
      if (kind === 'signup') {
        const r = await Cloud.signUp(email, pass);
        if (r === 'confirm') toast('أُرسل رابط تأكيد إلى بريدك — افتحه ثم سجّل الدخول', 'gold');
        else if (r === 'pending') toast('✓ أُنشئ حسابك — بانتظار موافقة المسؤول، وستعمل المزامنة فور الموافقة', 'gold');
        else if (r === 'confirm-pending') toast('✓ أُنشئ حسابك — أكّد بريدك من الرسالة المرسلة، ثم تنتظر موافقة المسؤول', 'gold');
        else toast('أُنشئ حسابك وسُجّل دخولك ✓', 'gold');
      } else {
        await Cloud.signIn(email, pass);
        toast('أهلاً بك 👋 — جارٍ مزامنة مكتبتك', 'gold');
      }
    } catch (e) { toast(e.message || 'تعذّر الدخول'); }
    finally { btn.textContent = orig; }
  }

  let googleOk = false, showGoogle = () => {};
  // نعيد السؤال عند كل فتح ما دام غير مفعّل (يظهر الزر فور تفعيله في الخادم)
  function openCloudModal() { $('#cloud-modal').hidden = false; if (!googleOk) showGoogle(true); }

  /* ─── مساحة الجهاز: تنبيه قبل الامتلاء (لا بعده) ─── */
  async function checkStorage(force) {
    try {
      if (!navigator.storage || !navigator.storage.estimate) return;
      const { usage = 0, quota = 0 } = await navigator.storage.estimate();
      if (!quota || usage / quota < 0.85) return;
      const day = new Date().toDateString();
      if (!force && localStorage.getItem('midad-storage-warned') === day) return;
      localStorage.setItem('midad-storage-warned', day);
      const cloud = window.Cloud && Cloud.isSignedIn && Cloud.isSignedIn();
      toast(`مساحة التخزين على هذا الجهاز توشك على الامتلاء (${Math.round(usage * 100 / quota)}٪) — ` +
        (cloud ? 'افتح ☁️ ← «📊 حالة السحابة» ← «أفرغ مساحة»' : 'احذف كتباً لا تحتاجها، أو فعّل المزامنة لتُحفظ في السحابة'));
    } catch {}
  }

  /* ─── لوحة التحكم: عدد الطلبات المعلّقة للمسؤول ─── */
  let adminPending = 0, adminBadgeAt = 0, adminPoll = null;
  async function refreshAdminBadge() {
    if (!adminPoll) adminPoll = setInterval(() => { if (!document.hidden && Cloud.isAdmin && Cloud.isAdmin()) refreshAdminBadge(); }, 120000);
    if (Date.now() - adminBadgeAt < 60000) return;
    adminBadgeAt = Date.now();
    try {
      const d = await Cloud.adminCall('pending_count');
      const prev = adminPending;
      adminPending = d.count || 0;
      const b = $('#cloud-admin-badge'); if (b) { b.hidden = !adminPending; b.textContent = adminPending; }
      // على زرّ السحابة في الشريط العلوي: لا يحتاج المسؤول فتح أي قائمة ليعرف أن هناك طلبات
      const btn = $('#btn-cloud');
      let pill = btn && btn.querySelector('.admin-pill');
      if (btn && adminPending && !pill) { pill = document.createElement('i'); pill.className = 'admin-pill'; btn.appendChild(pill); }
      if (pill) { pill.hidden = !adminPending; pill.textContent = adminPending > 99 ? '99+' : adminPending; btn.title = adminPending ? `المزامنة السحابية — ${adminPending} طلب تسجيل بانتظار موافقتك` : 'المزامنة السحابية'; }
      // إشعار المتصفح (إن فعّله المسؤول من لوحة التحكم) عند وصول طلب جديد
      let seen = 0; try { seen = +(localStorage.getItem('midad-admin-pending-seen') || 0); } catch {}
      if (adminPending > seen && adminPending > prev && 'Notification' in window && Notification.permission === 'granted') {
        try { const n = new Notification('مِداد — طلب تسجيل جديد', { body: `${adminPending} حساب بانتظار موافقتك`, icon: 'icon-192.png', tag: 'midad-pending' }); n.onclick = () => { window.focus(); location.href = 'admin.html#pending'; }; } catch {}
      }
      try { localStorage.setItem('midad-admin-pending-seen', String(adminPending)); } catch {}
    } catch {}
  }

  /* ─── إعلان من المسؤول أعلى المكتبة (يُخفى حتى يتغيّر نصّه) ─── */
  function renderAnnouncement() {
    const a = (window.Cloud && Cloud.siteConfig && Cloud.siteConfig().announcement) || {};
    let el = $('#site-announce');
    const sig = String(a.at || '') + '|' + (a.text || '');
    let dismissed = ''; try { dismissed = localStorage.getItem('midad-announce-dismissed') || ''; } catch {}
    if (!a.active || !String(a.text || '').trim() || dismissed === sig) { if (el) el.remove(); return; }
    if (!el) {
      el = document.createElement('div'); el.id = 'site-announce'; el.setAttribute('role', 'status');
      const lv = $('#library-view'); lv.insertBefore(el, lv.firstChild.nextSibling);
    }
    el.className = 'site-announce ' + (a.kind || 'info');
    el.innerHTML = `<span class="sa-ic">${a.kind === 'warn' ? '⚠️' : a.kind === 'success' ? '✅' : '📢'}</span><p>${esc(a.text)}</p><button class="sa-x" aria-label="إخفاء الإعلان">✕</button>`;
    el.querySelector('.sa-x').onclick = () => { try { localStorage.setItem('midad-announce-dismissed', sig); } catch {} el.remove(); };
  }
  window.addEventListener('midad-site-config', renderAnnouncement);

  async function googleSignIn(btn) {
    if (btn) btn.disabled = true;
    try {
      await Cloud.signInGoogle();
      toast('أهلاً بك 👋 — تُزامَن مكتبتك الآن مع Google Drive', 'gold');
      $('#cloud-modal').hidden = true;
    } catch (e) { toast(e.message || 'تعذّر الدخول بحساب Google'); }
    finally { if (btn) btn.disabled = false; }
  }

  /* ─── الترحيب: أول تشغيل لمن لم يختر طريقة حفظ بعد ───
     خيار واحد واضح للمستخدم البسيط (حساب Google)، والبقاء محلياً، دون أي مصطلح تقني. */
  async function maybeWelcome() {
    try { if (localStorage.getItem('midad-welcomed')) return; } catch { return; }
    if (!window.Cloud || Cloud.isConfigured()) { try { localStorage.setItem('midad-welcomed', '1'); } catch {} return; }
    if (document.querySelector('.ui-dialog') || !$('#reader').hidden) return setTimeout(maybeWelcome, 4000);
    const google = Cloud.googleAvailable ? await Cloud.googleAvailable(true) : false;
    const done = () => { try { localStorage.setItem('midad-welcomed', '1'); } catch {} overlay.remove(); };
    const overlay = document.createElement('div');
    overlay.className = 'ui-dialog';
    overlay.innerHTML = `
      <div class="ud-box wl-box" role="dialog" aria-modal="true" aria-labelledby="wl-title">
        <div class="ud-icon">📚</div>
        <h3 id="wl-title">أهلاً بك في مِداد</h3>
        <p>أين تريد أن تُحفظ مكتبتك؟</p>
        <div class="ud-choices">
          ${google ? `<button class="ud-choice rec" data-c="google"><b>🔵 بحساب Google (مُوصى)</b><span>كتبك وتقدّمك في Google Drive الخاص بك، وتتزامن تلقائياً بين هاتفك وحاسبك.</span></button>` : ''}
          <button class="ud-choice${google ? '' : ' rec'}" data-c="local"><b>📱 على هذا الجهاز فقط</b><span>بلا حساب. يمكنك تفعيل المزامنة لاحقاً من زر السحابة ☁️ أعلى المكتبة.</span></button>
        </div>
        <p class="wl-ai">💡 المساعد الذكي واستخراج النص من الصفحات المصوّرة يحتاجان مفتاح Gemini مجانياً — من القائمة ⋮ ← «🤖 الذكاء الاصطناعي» متى شئت.</p>
        ${Cloud.hasBuiltin && Cloud.hasBuiltin() ? '<button class="cloud-link" data-c="builtin">لديّ حساب في مشروع التطبيق</button>' : ''}
      </div>`;
    document.body.appendChild(overlay);
    overlay.onclick = (e) => { if (e.target === overlay) done(); };
    overlay.querySelectorAll('[data-c]').forEach((b) => (b.onclick = async () => {
      const c = b.dataset.c;
      done();
      if (c === 'google') googleSignIn();
      else if (c === 'builtin') { await Cloud.useBuiltin(); openCloudModal(); }
      else toast('مكتبتك محفوظة على هذا الجهاز ✓');
    }));
  }

  /* ─── لوحة «حالة السحابة»: ما المرفوع، وما على هذا الجهاز، وما يحتاج تدخّلاً ─── */
  const fmtBytes = (n) => {
    if (!n) return '0';
    if (n < 1048576) return Math.max(1, Math.round(n / 1024)) + ' ك.ب';
    if (n < 1073741824) return (n / 1048576).toFixed(n < 10485760 ? 1 : 0) + ' م.ب';
    return (n / 1073741824).toFixed(2) + ' غ.ب';
  };
  /* ── أداة «انقل مكتبتي إلى Google Drive» (لحسابات البريد في Supabase) ── */
  async function openDriveMigration() {
    document.querySelectorAll('.ui-dialog').forEach((m) => m.remove());
    const overlay = document.createElement('div');
    overlay.className = 'ui-dialog';
    overlay.innerHTML = `<div class="ud-box mig-box" role="dialog" aria-modal="true" aria-labelledby="mig-title">
      <div class="ud-icon">🚚</div><h3 id="mig-title">انقل مكتبتي إلى Google Drive</h3><div class="mig-body"></div></div>`;
    document.body.appendChild(overlay);
    const body = overlay.querySelector('.mig-body');
    let running = false, stop = false, lock = null;
    const close = () => { if (running) return toast('النقل جارٍ — أوقفه أولاً'); overlay.remove(); };
    overlay.onclick = (e) => { if (e.target === overlay) close(); };
    const admin = Cloud.isAdmin && Cloud.isAdmin();

    async function intro() {
      let acct = null; try { acct = await Cloud.migrateAccount(); } catch {}
      body.innerHTML = `
        <ul class="mig-points">
          <li>📚 تُنسخ كتبك وملفاتها ونصوصها، وتظليلاتك وملاحظاتك وبطاقاتك، وسجلّ قراءتك وإعداداتك إلى مجلد خاص بالتطبيق في Drive حسابك (لا يظهر بين ملفاتك).</li>
          <li>💾 مساحتك المجانية في Google (١٥ غ.ب) بدل المساحة المشتركة في خادم التطبيق.</li>
          <li>🛟 لا يُحذف شيء من حسابك الحالي: يبقى نسخةً احتياطية، والنقل يُستأنف من حيث توقّف إن انقطع.</li>
          <li>📱 بعد النقل: سجّل الدخول بـ«المزامنة بحساب Google» على أجهزتك الأخرى.</li>
          <li class="warn">🤖 المساعد الذكي مع Drive يعمل بمفتاح Gemini الخاص بك (لا بمفتاح الخادم).${admin ? '<br>🛡 أنت المسؤول: لوحة التحكم تحتاج حساب البريد — يمكنك العودة إليه متى شئت بتسجيل الخروج من Google.' : ''}</li>
        </ul>
        ${acct != null ? `<div class="mig-acct">حساب Google: <b dir="ltr">${esc(acct || '—')}</b> <button class="cloud-link mig-other">حساب آخر</button></div>` : ''}
        <div class="ud-actions"><button class="ud-cancel">إغلاق</button>
          <button class="btn-gold mig-go">${acct != null ? 'ابدأ النقل' : 'اربط حساب Google'}</button></div>`;
      body.querySelector('.ud-cancel').onclick = close;
      const link = async (btn) => {
        btn.disabled = true;
        try { await Cloud.migrateSignIn(); await intro(); }
        catch (e) { toast(e.message || 'تعذّر الدخول بحساب Google'); btn.disabled = false; }
      };
      body.querySelector('.mig-go').onclick = (e) => (acct != null ? run() : link(e.currentTarget));
      const other = body.querySelector('.mig-other'); if (other) other.onclick = (e) => link(e.currentTarget);
    }

    function progressView() {
      body.innerHTML = `<p class="mig-phase">⏳ يجري التحضير…</p>
        <div class="cr-bar mig-bar"><i style="width:0%"></i></div><p class="mig-sub"></p>
        <p class="mig-note">أبقِ التطبيق مفتوحاً حتى ينتهي. يمكنك الإيقاف والمتابعة لاحقاً دون إعادة ما نُقل.</p>
        <div class="ud-actions"><button class="ud-cancel mig-stop">⏸ أوقف</button></div>`;
      body.querySelector('.mig-stop').onclick = (e) => { stop = true; e.currentTarget.disabled = true; e.currentTarget.textContent = 'يتوقّف بعد الكتاب الحالي…'; };
    }
    const PH = { scan: 'يجري فحص مكتبتك…', download: 'تنزيل من السحابة الحالية', upload: 'رفع إلى Drive', books: 'نقل', extras: 'نقل سجلّ القراءة والإعدادات…', verify: 'التحقّق من وصول كل شيء…' };
    function onProg(p) {
      const ph = body.querySelector('.mig-phase'); if (!ph) return;
      const n = p.total || 0, d = p.done || 0;
      const frac = n ? (d + (p.frac || 0)) / n : 0;
      body.querySelector('.mig-bar i').style.width = (p.phase === 'verify' ? 100 : Math.min(100, frac * 100)).toFixed(1) + '%';
      if (p.title) ph.textContent = `${PH[p.phase] || 'نقل'} «${p.title.slice(0, 40)}»${p.phase === 'upload' && p.frac ? ` — ${Math.round(p.frac * 100)}٪` : ''}`;
      else ph.textContent = PH[p.phase] || '…';
      body.querySelector('.mig-sub').textContent = n ? `${Math.min(d + 1, n)} من ${n}` : '';
    }

    async function run() {
      running = true; stop = false; progressView();
      try { lock = navigator.wakeLock ? await navigator.wakeLock.request('screen') : null; } catch {}
      let res = null, err = null;
      try { res = await Cloud.migrateRun(onProg, () => stop); } catch (e) { err = e; }
      running = false;
      try { if (lock) await lock.release(); } catch {} lock = null;
      if (err) return result(null, err);
      result(res);
    }

    function result(res, err) {
      if (err) {
        body.innerHTML = `<p>⚠️ توقّف النقل: ${esc(err.message || String(err))}</p>
          <div class="ud-actions"><button class="ud-cancel">إغلاق</button><button class="btn-gold mig-retry">↻ تابع النقل</button></div>`;
      } else if (res.ok) {
        body.innerHTML = `<p class="mig-done">✅ وصلت مكتبتك كاملة إلى Google Drive<br>
          <b>${res.live}</b> كتاباً، منها <b>${res.files}</b> بملفاتها${res.bytes ? ` (رُفع ${fmtBytes(res.bytes)} الآن)` : ''}.</p>
          <p>الخطوة الأخيرة: اجعل هذا الجهاز يعمل على Drive. حسابك الحالي يبقى كما هو نسخةً احتياطية.</p>
          <div class="ud-actions"><button class="ud-cancel">لاحقاً</button><button class="btn-gold mig-switch">انتقل إلى Drive الآن</button></div>`;
      } else {
        const bad = [...res.failed, ...res.missing.filter((m) => !res.failed.some((f) => f.id === m.id))];
        body.innerHTML = `<p>${res.stopped ? '⏸ أوقفتَ النقل' : '⚠️ انتهت الجولة وبقيت كتب لم تصل'} — ما نُقل محفوظ ولن يُعاد.</p>
          ${bad.length ? `<ul class="mig-fails">${bad.slice(0, 30).map((f) => `<li>«${esc(f.title)}»${f.msg ? ` — <small>${esc(f.msg)}</small>` : ''}</li>`).join('')}${bad.length > 30 ? `<li>… و${bad.length - 30} غيرها</li>` : ''}</ul>` : ''}
          <div class="ud-actions"><button class="ud-cancel">إغلاق</button><button class="btn-gold mig-retry">↻ تابع النقل</button></div>`;
      }
      body.querySelector('.ud-cancel').onclick = close;
      const rt = body.querySelector('.mig-retry'); if (rt) rt.onclick = run;
      const sw = body.querySelector('.mig-switch'); if (sw) sw.onclick = () => { sw.disabled = true; Cloud.migrateFinish(); };
    }

    intro();
  }

  async function openCloudReport() {
    document.querySelectorAll('.ui-dialog').forEach((m) => m.remove());
    const overlay = document.createElement('div');
    overlay.className = 'ui-dialog';
    overlay.innerHTML = `<div class="ud-box cr-box" role="dialog" aria-modal="true" aria-labelledby="cr-title">
      <h3 id="cr-title">📊 حالة السحابة</h3><div class="cr-body"><p class="cr-empty">⏳ جارٍ فحص السحابة…</p></div>
      <div class="ud-actions"><button class="ud-cancel">إغلاق</button></div></div>`;
    document.body.appendChild(overlay);
    const close = () => overlay.remove();
    overlay.querySelector('.ud-cancel').onclick = close;
    overlay.onclick = (e) => { if (e.target === overlay) close(); };
    const body = overlay.querySelector('.cr-body');
    let filter = 'issues', busy = false, rep, oldSrv = false;

    const LBL = { ok: 'في السحابة', pending: 'لم يُرفع بعد', missing: 'على جهاز آخر فقط', toobig: 'أكبر من حدّ المخزن', text: 'نصّي — مُزامَن' };
    const meter = (label, used, limit) => {
      const pct = limit ? Math.min(100, used * 100 / limit) : 0;
      return `<div class="cr-meter"><div class="cr-lbl"><span>${label}</span><span>${fmtBytes(used)}${limit ? ' من ' + fmtBytes(limit) : ''}</span></div>
        ${limit ? `<div class="cr-bar"><i class="${pct > 85 ? 'warn' : ''}" style="width:${pct.toFixed(1)}%"></i></div>` : ''}</div>`;
    };

    async function load() {
      try { rep = await Cloud.storageReport(); }
      catch (e) { body.innerHTML = `<p class="cr-empty">${esc(e.message || 'تعذّر الفحص')}</p>`; return; }
      if (rep.provider === 'drive' && oldSrv !== null && Cloud.oldServerAvailable) { try { oldSrv = await Cloud.oldServerAvailable(); } catch { oldSrv = false; } }
      draw();
    }
    function draw(msg) {
      const bk = rep.books;
      const n = (f) => bk.filter(f).length;
      const pending = bk.filter((b) => b.cloud === 'pending');
      const notLocal = bk.filter((b) => !b.local && (b.cloud === 'ok' || b.cloud === 'text'));
      // يمكن إفراغها: ملفات PDF على الجهاز ومحفوظة في السحابة، غير مثبّتة، ومنتهية أو مهجورة ٩٠ يوماً
      const now = Date.now(), OLD = 90 * 864e5;
      const freeable = bk.filter((b) => {
        if (!b.local || b.type !== 'pdf' || b.cloud !== 'ok' || b.pinned) return false;
        const st = states[b.id] || {}; const bookRec = books.find((x) => x.id === b.id) || {};
        return st.finished || (st.lastRead ? now - st.lastRead > OLD : now - (bookRec.addedAt || now) > OLD);
      });
      const freeBytes = freeable.reduce((t, b) => t + (b.localSize || 0), 0);
      const dlBytes = notLocal.reduce((t, b) => t + (b.cloudSize || 0), 0);
      const issues = (b) => b.cloud === 'pending' || b.cloud === 'missing' || b.cloud === 'toobig';
      const shown = bk.filter(filter === 'issues' ? issues : filter === 'local' ? (b) => b.local : filter === 'remote' ? (b) => !b.local : () => true);
      const drive = rep.provider === 'drive';
      body.innerHTML = `
        <p class="cloud-intro" style="text-align:center;margin-bottom:10px">${drive ? 'مكتبتك في <b>Google Drive</b> الخاص بك' : 'مكتبتك في مشروع <b>Supabase</b>'}</p>
        ${drive && rep.quota ? meter('مساحة حسابك في Google (كل خدماته)', rep.quota.used, rep.quota.limit) : ''}
        ${drive ? meter('ما تشغله كتب مِداد', rep.cloudBytes, 0)
          : rep.accountQuota ? meter('المساحة المخصّصة لحسابك', rep.cloudBytes, rep.accountQuota)
          : meter('مساحة المخزن (الخطة المجانية ١ غ.ب)', rep.cloudBytes, rep.supabaseLimit)}
        ${meter('على هذا الجهاز', rep.localBytes, rep.localQuota)}
        <div class="cr-sum">
          <div><b>${n((b) => b.cloud === 'ok' || b.cloud === 'text')}</b><span>في السحابة</span></div>
          <div><b>${n((b) => b.local)}</b><span>على هذا الجهاز</span></div>
          <div class="${pending.length ? 'bad' : ''}"><b>${pending.length}</b><span>لم تُرفع بعد</span></div>
          <div class="${n((b) => b.cloud === 'missing' || b.cloud === 'toobig') ? 'bad' : ''}"><b>${n((b) => b.cloud === 'missing' || b.cloud === 'toobig')}</b><span>على جهاز آخر فقط</span></div>
        </div>
        <div class="cr-msg" role="status">${msg || ''}</div>
        <div class="cr-actions">
          ${pending.length ? `<button class="gold" data-a="up">⬆️ ارفع الآن ما لم يُرفع (${pending.length})</button>` : ''}
          ${notLocal.length ? `<button data-a="down">⬇️ نزّل الكل لهذا الجهاز (${notLocal.length}${dlBytes ? ' · ' + fmtBytes(dlBytes) : ''})</button>` : ''}
          ${freeable.length ? `<button data-a="free" title="ملفات الكتب المنتهية أو التي لم تُفتح منذ ٩٠ يوماً — تبقى في السحابة وتُنزَّل تلقائياً عند فتحها">🧹 أفرغ ${fmtBytes(freeBytes)} من هذا الجهاز (${freeable.length})</button>` : ''}
        </div>
        <label class="cr-toggle"><input type="checkbox" data-a="all" ${rep.offline.all ? 'checked' : ''}> أبقِ كل الكتب متاحة دون اتصال على هذا الجهاز (تُنزَّل تدريجياً في الخلفية)</label>
        <div class="cr-filter" role="tablist">
          ${[['issues', 'تحتاج انتباهاً'], ['remote', 'ليست على الجهاز'], ['local', 'على الجهاز'], ['all', 'الكل']].map(([k, t]) => `<button data-f="${k}" class="${filter === k ? 'on' : ''}" role="tab" aria-selected="${filter === k}">${t}</button>`).join('')}
        </div>
        ${shown.length ? `<ul class="cr-list">${shown.map((b) => `<li>
          <span class="t" title="${esc(b.title)}">${esc(b.title)}</span>
          <span class="s">${(b.local ? b.localSize : b.cloudSize) ? fmtBytes(b.local ? b.localSize : b.cloudSize) : '—'}</span>
          <span class="st ${b.cloud}">${LBL[b.cloud] || ''}</span>
          ${!b.local && b.cloud === 'ok' ? `<button data-b="down" data-id="${esc(b.id)}">تنزيل</button>`
            : b.cloud === 'pending' ? `<button data-b="up" data-id="${esc(b.id)}">رفع</button>`
            : b.local && b.type === 'pdf' && b.cloud === 'ok' ? `<button data-b="pin" data-id="${esc(b.id)}" aria-pressed="${b.pinned}" title="أبقِه على هذا الجهاز دائماً">${b.pinned ? '📌 مثبّت' : '📌'}</button>` : ''}
        </li>`).join('')}</ul>` : `<p class="cr-empty">${filter === 'issues' ? '✓ لا شيء يحتاج انتباهاً — كل كتبك في السحابة' : 'لا كتب هنا'}</p>`}
        ${n((b) => b.cloud === 'missing') ? '<p class="cloud-google-note" style="margin-top:10px">«على جهاز آخر فقط»: ملفه لم يصل السحابة بعد. افتح التطبيق على الجهاز الذي أضفته منه وسيُرفع تلقائياً في الخلفية.</p>' : ''}
        ${n((b) => b.cloud === 'toobig') ? '<p class="cloud-google-note">«أكبر من حدّ المخزن»: أعد فتح التطبيق على الجهاز الذي فيه الكتاب — الإصدار الحالي يرفع الملفات الكبيرة مقسّمةً.</p>' : ''}
        ${drive && oldSrv ? `<div class="cr-old"><p class="cloud-google-note">نسختك القديمة على خادم التطبيق (حساب البريد) ما زالت محفوظة بعد النقل إلى Drive.</p>
          <button data-a="oldsrv">🧹 احذف من الخادم ما وصل إلى Drive</button></div>` : ''}`;

      body.querySelectorAll('[data-f]').forEach((b) => (b.onclick = () => { filter = b.dataset.f; draw(); }));
      const setMsg = (t) => { const m = body.querySelector('.cr-msg'); if (m) m.textContent = t; };
      const lock = (on) => { busy = on; body.querySelectorAll('button[data-a],button[data-b]').forEach((x) => (x.disabled = on)); };
      const run = async (fn) => { if (busy) return; lock(true); try { await fn(); } catch (e) { toast(e.message || 'تعذّر التنفيذ'); } finally { lock(false); } await load(); refresh(); };
      const up = body.querySelector('[data-a="up"]');
      if (up) up.onclick = () => run(() => Cloud.uploadPending(pending.map((b) => b.id), (d, t) => setMsg(`⏳ جارٍ الرفع… ${d}/${t}`)));
      const down = body.querySelector('[data-a="down"]');
      if (down) down.onclick = () => run(async () => {
        const r = await Cloud.downloadBooks(notLocal.map((b) => b.id), (d, t) => setMsg(`⏳ جارٍ التنزيل… ${d}/${t}`));
        toast(r.failed ? `نُزّل ${r.done} وتعذّر ${r.failed}` : `✓ نُزّلت ${r.done} كتب — متاحة دون اتصال`, r.failed ? '' : 'gold');
      });
      const os = body.querySelector('[data-a="oldsrv"]');
      if (os) os.onclick = () => run(async () => {
        setMsg('⏳ جارٍ مقارنة ملفات الخادم بما في Drive…');
        const r = await Cloud.oldServerScan((d, t) => setMsg(`⏳ فحص صور الكتب… ${d}/${t}`));
        if (!r.safe.length) { setMsg(r.keep.length ? `لا شيء آمن للحذف: ${r.keep.length} ملف (${fmtBytes(r.keepBytes)}) غير موجود في Drive بالحجم نفسه.` : '✓ لا ملفات لك على الخادم.'); return; }
        const ok = await uiConfirm(`وُجد على الخادم ${r.safe.length} ملفاً (${fmtBytes(r.safeBytes)}) موجودة كلها في Drive بالحجم نفسه. ستُحذف من الخادم نهائياً، ولا يمكن التراجع عن ذلك، لكن نسختها في Drive تبقى ولا تتأثر كتبك ولا تقدّمك.${r.keep.length ? `\n\nلن يُحذف ${r.keep.length} ملفاً (${fmtBytes(r.keepBytes)}) لأنها ليست في Drive بالحجم نفسه.` : ''}`, { title: 'حذف النسخة القديمة من الخادم؟', okText: 'احذف من الخادم', icon: '🧹', danger: true });
        if (!ok) return openCloudReport(); // نافذة التأكيد تغلق هذه النافذة
        toast('⏳ جارٍ الحذف من الخادم…');
        const n2 = await Cloud.oldServerFree(r.safe);
        toast(`✓ حُذف ${n2} ملفاً من الخادم — تحرّر ${fmtBytes(r.safeBytes)}`, 'gold');
        openCloudReport();
      });
      const free = body.querySelector('[data-a="free"]');
      if (free) free.onclick = async () => {
        const ok = await uiConfirm(`سيُحذف من هذا الجهاز ملف ${freeable.length} كتاب (${fmtBytes(freeBytes)}) — المنتهية أو التي لم تُفتح منذ ٩٠ يوماً. تبقى الكتب في مكتبتك بتقدّمك وتظليلاتك، وملفاتها في السحابة، وتُنزَّل تلقائياً متى فتحتها.`, { title: 'إفراغ مساحة؟', okText: 'أفرغ', icon: '🧹' });
        if (!ok) return;
        run(async () => {
          for (const b of freeable) { try { await Store.deletePayload(b.id); } catch {} }
          toast(`✓ أُفرغ ${fmtBytes(freeBytes)} من هذا الجهاز`, 'gold');
        });
      };
      body.querySelector('[data-a="all"]').onchange = (e) => {
        Cloud.setOffline({ all: e.target.checked });
        toast(e.target.checked ? 'ستُنزَّل كل الكتب تدريجياً في الخلفية' : 'تُنزَّل الكتب عند فتحها فقط');
      };
      body.querySelectorAll('[data-b]').forEach((x) => (x.onclick = () => {
        const id = x.dataset.id, k = x.dataset.b;
        if (k === 'pin') {
          const o = Cloud.offlinePrefs(); const ids = new Set(o.ids);
          if (ids.has(id)) ids.delete(id); else ids.add(id);
          Cloud.setOffline({ ids: [...ids] });
          const b = rep.books.find((y) => y.id === id); if (b) b.pinned = ids.has(id) || o.all;
          return draw();
        }
        run(async () => {
          if (k === 'up') await Cloud.uploadPending([id]);
          else { const r = await Cloud.downloadBooks([id]); if (r.failed) toast('تعذّر تنزيل الكتاب — أعد المحاولة'); }
        });
      }));
    }
    load();
  }

  function fillCloudSteps() {
    const rls = `-- انسخ هذا كاملاً في SQL Editor واضغط Run
-- (أسماء خاصة بمِداد؛ آمن مع أي تطبيق آخر في نفس المشروع)
create table if not exists midad_books (
  id text primary key,
  owner uuid references auth.users not null default auth.uid(),
  meta jsonb, state jsonb, content text,
  has_file boolean default false,
  deleted boolean default false,
  updated_at timestamptz default now()
);
alter table midad_books add column if not exists deleted boolean default false;
alter table midad_books enable row level security;
drop policy if exists "midad_own_books" on midad_books;
create policy "midad_own_books" on midad_books for all
  using (auth.uid() = owner) with check (auth.uid() = owner);
do $$ begin
  alter publication supabase_realtime add table midad_books;
exception when others then null; end $$;
-- سجلّ القراءة اليومي: صفّ لكل جهاز (الجمع بين الأجهزة يتم عند العرض)
create table if not exists midad_stats (
  owner uuid references auth.users not null default auth.uid(),
  device text not null,
  log jsonb default '{}'::jsonb,
  goal int, goal_at bigint default 0,
  updated_at timestamptz default now(),
  primary key (owner, device)
);
alter table midad_stats enable row level security;
drop policy if exists "midad_own_stats" on midad_stats;
create policy "midad_own_stats" on midad_stats for all
  using (auth.uid() = owner) with check (auth.uid() = owner);
insert into storage.buckets (id, name) values ('midad-files','midad-files')
  on conflict do nothing;
drop policy if exists "midad_own_files" on storage.objects;
create policy "midad_own_files" on storage.objects for all
  using (bucket_id='midad-files' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id='midad-files' and (storage.foldername(name))[1] = auth.uid()::text);`;
    $('#cloud-steps').innerHTML = `
      <li>افتح <a href="https://supabase.com" target="_blank" rel="noopener">supabase.com</a> وسجّل دخولاً مجانياً، ثم <b>New project</b> (اختر أي اسم وكلمة مرور لقاعدة البيانات، وانتظر دقيقة حتى يجهز).</li>
      <li>من القائمة الجانبية: <b>Project Settings → API</b>. انسخ <code>Project URL</code> و<code>anon public</code> والصقهما في الحقلين أدناه.</li>
      <li>من <b>SQL Editor → New query</b>، الصق الكود التالي واضغط <b>Run</b>:
        <button class="cloud-copy" id="cloud-copy-sql">📋 نسخ الكود</button>
        <pre id="cloud-sql-block">${esc(rls)}</pre>
      </li>
      <li>من <b>Authentication → Sign In / Providers → Email</b>: أبقِ <b>Email</b> مفعّلاً، ويُستحسن إيقاف <b>Confirm email</b> لتسجيل دخول فوري بلا بريد تأكيد.</li>
      <li>ارجع هنا، الصق الرابط والمفتاح، اضغط «ربط المشروع»، ثم أنشئ حساباً بالبريد نفسه على كل أجهزتك.</li>`;
    setTimeout(() => {
      const cp = $('#cloud-copy-sql');
      if (cp) cp.onclick = () => { navigator.clipboard.writeText(rls).then(() => toast('نُسخ الكود ✓')); };
    }, 50);
  }

  async function refresh() {
    books = await Store.getBooks();
    lastDeep = null; // تغيّرت المكتبة ⇒ لا تُضيّق البحث بنتائج قديمة
    states = {};
    if (Store.getAllStates) {
      // جولة واحدة على مخزن الحالات ثم حالة فارغة لما لم يُقرأ بعد (بلا أي قراءة إضافية)
      for (const st of await Store.getAllStates()) states[st.bookId] = st;
      for (const b of books) if (!states[b.id]) states[b.id] = Store.blankState(b.id);
    } else {
      for (const b of books) states[b.id] = await Store.getState(b.id);
    }
    buildSeries();
    // سلسلة معروضة حُذفت أجزاؤها ⇒ عُد للمكتبة كلها
    if (activeCat.startsWith(SERIES_PREFIX) && !seriesMap.has(activeCat.slice(SERIES_PREFIX.length))) activeCat = 'الكل';
    // ثبّت أسماء الرفوف المكتشفة من الكتب محلياً (تدعم استمرارها والمزامنة عبر الأجهزة)
    if (Store.saveShelves) Store.saveShelves(allShelves());
    // احسب عدد بطاقات المراجعة المستحقّة (لشارة القائمة)
    try {
      const now = Date.now();
      const decks = Store.getAllDecks ? await Store.getAllDecks() : [];
      reviewDueCount = decks.reduce((n, d) => n + (d.cards || []).filter((c) => !c.del && (c.due || 0) <= now).length, 0);
    } catch { reviewDueCount = 0; }
    render();
  }

  /* ─── العرض ─── */
  function render() {
    renderStats();
    renderHero();
    renderChips();
    renderGrid();
    syncBookPage();
  }

  function renderStats() {
    const reading = books.filter((b) => states[b.id].pct > 0 && !states[b.id].finished).length;
    const done = books.filter((b) => states[b.id].finished).length;
    const titles = collapseSeries(books).length;
    $('#lib-stats').innerHTML = `
      ${titles < books.length
        ? `<span title="السلسلة متعددة الأجزاء تُعدّ عنواناً واحداً"><b>${titles}</b>عنواناً · <b>${books.length}</b>مجلداً</span>`
        : `<span><b>${books.length}</b>كتاب</span>`}
      <span><b>${reading}</b>قيد القراءة</span>
      <span><b>${done}</b>مكتمل</span>`;
    const streak = Store.getStreak ? Store.getStreak() : 0;
    const chip = $('#streak-chip');
    if (chip) {
      chip.hidden = false;
      chip.className = 'streak-chip' + (streak > 0 ? '' : ' zero');
      chip.innerHTML = `🔥 ${streak}`;
      chip.onclick = () => openStats();
    }
  }

  // اقتراح كتاب لم يُبدأ بعد، مع تفضيل تصنيف آخر ما قرأه المستخدم
  function pickSuggestion(excludeId) {
    const exKey = excludeId && seriesOfBook[excludeId];
    const eligible = (b) => {
      const k = seriesOfBook[b.id]; if (!k) return true;
      const sr = seriesMap.get(k);
      return k !== exKey && sr.parts[0].id === b.id && !seriesStats(sr).started; // أول جزء من سلسلة لم تُبدأ
    };
    const unread = books.filter((b) => b.id !== excludeId && eligible(b) && !states[b.id].finished && !(states[b.id].pct > 0));
    if (!unread.length) return null;
    const readBooks = books.filter((b) => states[b.id].lastRead).sort((a, b) => states[b.id].lastRead - states[a.id].lastRead);
    const favCat = readBooks[0] && readBooks[0].category;
    const sameCat = unread.filter((b) => b.category === favCat);
    return (sameCat.length ? sameCat : unread).sort((a, b) => b.addedAt - a.addedAt)[0];
  }

  function renderHero() {
    const hero = $('#hero-continue');
    // المرشّحون: كتب مفردة قيد القراءة + سلاسل بجزئها الحالي (ولو لم يُبدأ بعد: «الجزء التالي»)
    const cands = [];
    for (const b of books) {
      if (seriesOfBook[b.id]) continue;
      const st = states[b.id];
      if (st.lastRead && !st.finished && st.pct > 0) cands.push({ book: b, t: st.lastRead });
    }
    for (const sr of seriesMap.values()) {
      const ss = seriesStats(sr);
      if (!ss.lastRead || ss.finished) continue;
      const cur = currentPart(sr);
      if (cur) cands.push({ book: cur, t: ss.lastRead, sr, ss });
    }
    cands.sort((a, b) => b.t - a.t);
    const top = cands[0];
    const last = top ? top.book : null;
    const sug = pickSuggestion(last ? last.id : null);
    if (!last && !sug) { hero.hidden = true; return; }
    hero.hidden = false;
    let html = '';
    if (last && top.sr) {
      // سلسلة: الجزء الحالي + تقدّم السلسلة كلها
      const ss = top.ss, pct = Math.round(ss.pct * 100), pi = partInfo(last.id);
      const started = (states[last.id].pct || 0) > 0;
      html += `
      <div class="continue-card" data-id="${last.id}">
        ${coverHTML(last, 'cc-cover')}
        <div class="cc-info">
          <div class="cc-label">✦ ${started ? 'واصل القراءة' : 'الجزء التالي'} · ${esc(pi.label)}</div>
          <h3>${esc(top.sr.title)}</h3>
          <div class="cc-author">${esc(last.author || '')}</div>
          <div class="cc-bar"><i style="width:${pct}%"></i></div>
          <div class="cc-pct">${pct}٪ من السلسلة · ${ss.done}/${ss.total} مكتمل${ss.seconds ? ' · ' + fmtDuration(ss.seconds) : ''}</div>
        </div>
        <button class="btn-gold cc-btn">${started ? 'استئناف القراءة' : 'ابدأ ' + esc(pi.label)} ←</button>
      </div>`;
    } else if (last) {
      const st = states[last.id], pct = Math.round(st.pct * 100);
      html += `
      <div class="continue-card" data-id="${last.id}">
        ${coverHTML(last, 'cc-cover')}
        <div class="cc-info">
          <div class="cc-label">✦ واصل القراءة</div>
          <h3>${esc(last.title)}</h3>
          <div class="cc-author">${esc(last.author || '')}</div>
          <div class="cc-bar"><i style="width:${pct}%"></i></div>
          <div class="cc-pct">${pct}٪ ${st.seconds ? '· ' + fmtDuration(st.seconds) + ' قراءة' : ''}</div>
        </div>
        <button class="btn-gold cc-btn">استئناف القراءة ←</button>
      </div>`;
    }
    const qd = quoteOfDay();
    if (qd) {
      html += `
      <button class="quote-card" data-qid="${esc(qd.id)}" title="مقتبس اليوم — اضغط لكل مقتبساتك" style="--qc:${esc(qd.color || '#d9a94f')}">
        <span class="qc-label">✍️ مقتبس اليوم</span>
        <span class="qc-text">«${esc(qd.text)}»</span>
        <span class="qc-src">— ${esc(qd.book.title)}</span>
      </button>`;
    }
    if (sug) {
      html += `
      <div class="suggest-card" data-id="${sug.id}">
        ${coverHTML(sug, 'sc-cover')}
        <div class="sc-info">
          <div class="sc-label">💡 اقرأ التالي</div>
          <h4>${esc(sug.title)}</h4>
          <div class="sc-author">${esc(sug.author || sug.category || '')}</div>
        </div>
      </div>`;
    }
    hero.innerHTML = html;
    const asButton = (el, fn, label) => {
      if (!el) return;
      el.setAttribute('role', 'button'); el.tabIndex = 0; el.setAttribute('aria-label', label);
      el.onclick = fn;
      el.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); } };
    };
    if (last) asButton(hero.querySelector('.continue-card'), () => openBook(last.id), `واصل قراءة «${last.title}»`);
    if (sug) asButton(hero.querySelector('.suggest-card'), () => openBook(sug.id), `اقرأ التالي: «${sug.title}»`);
    { const qc = hero.querySelector('.quote-card'); if (qc) qc.onclick = () => openQuotes(qc.dataset.qid); }
  }

  // فتح آمن: أي خطأ يُغلق القارئ ويُظهر رسالة بدل ترك شاشة فارغة فوق المكتبة
  async function openBook(id, target) {
    lastOpenedId = id;
    // كتاب ورقي: نصّه يُبنى من مقتبساته (التي تُزامَن مع البيانات الوصفية) فيبقى محدّثاً على كل جهاز
    try { const b = await Store.getBook(id); if (b && b.paper) await Store.updatePayload(id, paperText(b)); } catch {}
    try { await Reader.open(id, target); }
    catch (e) {
      console.error('فتح الكتاب', e);
      if (window.Telemetry) Telemetry.report('open', (e && e.message) || String(e), { at: e && e.stack ? String(e.stack).split('\n')[1] : null });
      try { Reader.close(); } catch {}
      toast('تعذّر فتح الكتاب: ' + ((e && e.message) || 'خطأ غير معروف'));
    }
  }

  // اتحاد أسماء الرفوف: المحفوظة محلياً + المكتشفة من عضوية الكتب (تدعم المزامنة عبر الأجهزة)
  function allShelves() {
    const set = new Set(Store.getShelves ? Store.getShelves() : []);
    for (const b of books) for (const s of (b.shelves || [])) set.add(s);
    return [...set];
  }

  function renderChips() {
    // ── تبويبات رئيسية بارزة: حالة القراءة ──
    const tabs = ['الكل'];
    const items = collapseSeries(books);
    if (items.some(itReading)) tabs.push(STATUS_READING);
    if (items.some((it) => it.fav)) tabs.push(STATUS_FAV);
    if (items.some(itDone)) tabs.push(STATUS_DONE);
    if (items.some(itUnread)) tabs.push(STATUS_UNREAD);
    $('#status-tabs').innerHTML = tabs.map((c) => {
      const n = countFor(c);
      return `<button class="stab ${c === activeCat ? 'active' : ''}" data-cat="${esc(c)}">${esc(c)}${n ? ` <i>${n}</i>` : ''}</button>`;
    }).join('');

    // ── تصنيفات الأنواع + الرفوف (تصفية ثانوية) ──
    const used = new Set(books.map((b) => b.category).filter(Boolean));
    let html = CATEGORIES.filter((c) => used.has(c))
      .map((c) => { const n = countFor(c); return `<button class="${c === activeCat ? 'active' : ''}" data-cat="${esc(c)}">${esc(c)}${n ? ` <i>${n}</i>` : ''}</button>`; })
      .join('');
    const shelves = allShelves();
    if (shelves.length) {
      if (html) html += '<span class="chip-sep"></span>';
      html += shelves.map((s) => {
        const val = SHELF_PREFIX + s;
        const n = books.filter((b) => (b.shelves || []).includes(s)).length;
        return `<button class="shelf-chip ${val === activeCat ? 'active' : ''}" data-cat="${esc(val)}">📚 ${esc(s)}${n ? ` <i>${n}</i>` : ''}</button>`;
      }).join('');
    }
    $('#cat-chips').innerHTML = html;
    $('#cat-chips').hidden = !html;
    { const sc = $('#chips-scroller'); if (sc) sc.hidden = !html; }
    setTimeout(updateChipArrows, 0);

    [...$('#status-tabs').querySelectorAll('button'), ...$('#cat-chips').querySelectorAll('button')]
      .forEach((btn) => { btn.onclick = () => setCat(btn.dataset.cat); });
  }

  /* صفّ التصنيفات منزلق أفقياً: أسهم تظهر فقط حين يوجد ما يُمرَّر إليه (والعجلة تمرّره أفقياً) */
  function updateChipArrows() {
    const nav = $('#cat-chips'), sc = $('#chips-scroller');
    if (!nav || !sc) return;
    const max = nav.scrollWidth - nav.clientWidth;
    const pos = Math.abs(nav.scrollLeft); // RTL: scrollLeft سالب في أغلب المتصفحات
    sc.classList.toggle('can-start', max > 2 && pos > 2);
    sc.classList.toggle('can-end', max > 2 && pos < max - 2);
  }
  /* ═══ التحديد المتعدد: عمليات على عدة كتب دفعةً واحدة ═══
     زرّ «تحديد» في شريط التصفية، أو ضغطة مطوّلة على أي كتاب. بطاقة السلسلة تحدّد كل أجزائها. */
  let selectMode = false;
  const selected = new Set();
  const cardIds = (card) => (card.dataset.series ? ((seriesMap.get(card.dataset.series) || {}).parts || []).map((b) => b.id) : [card.dataset.id]);
  function markSelected(nodes) {
    (nodes || document.querySelectorAll('#book-grid [data-id], #book-grid [data-series]')).forEach((c) => {
      if (!c.dataset || (!c.dataset.id && !c.dataset.series)) return;
      const ids = cardIds(c), on = ids.length && ids.every((id) => selected.has(id));
      c.classList.toggle('sel', !!on);
      c.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }
  function setSelectMode(on, firstIds) {
    selectMode = on;
    selected.clear();
    if (on && firstIds) firstIds.forEach((id) => selected.add(id));
    document.body.classList.toggle('select-mode', on);
    const b = $('#btn-select'); if (b) b.setAttribute('aria-pressed', on ? 'true' : 'false');
    markSelected();
    drawSelBar();
  }
  function toggleCard(card) {
    const ids = cardIds(card);
    const all = ids.every((id) => selected.has(id));
    ids.forEach((id) => (all ? selected.delete(id) : selected.add(id)));
    markSelected([card]);
    drawSelBar();
  }
  function drawSelBar() {
    let bar = $('#sel-bar');
    if (!selectMode) { if (bar) bar.remove(); return; }
    if (!bar) {
      bar = document.createElement('div'); bar.id = 'sel-bar'; bar.className = 'sel-bar'; bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', 'عمليات على الكتب المحدّدة');
      document.body.appendChild(bar);
    }
    const n = selected.size, dis = n ? '' : 'disabled';
    const allFav = n && [...selected].every((id) => (books.find((b) => b.id === id) || {}).fav);
    bar.innerHTML = `<span class="sb-count" aria-live="polite"><b>${n}</b> محدّد</span>
      <button data-s="all">تحديد الكل</button>
      <span class="sb-sep"></span>
      <button data-s="fav" ${dis}>${allFav ? '☆ إزالة من المفضلة' : '⭐ المفضلة'}</button>
      <button data-s="shelf" ${dis}>🗂 إلى رفّ</button>
      <button data-s="cat" ${dis}>🏷 التصنيف</button>
      <button data-s="done" ${dis}>✅ مكتمل</button>
      <button data-s="unread" ${dis}>↺ لم أبدأ</button>
      <button data-s="del" class="danger" ${dis}>🗑 حذف</button>
      <button data-s="close" class="sb-x" aria-label="إنهاء التحديد">✕</button>`;
    bar.querySelectorAll('[data-s]').forEach((x) => (x.onclick = () => selAction(x.dataset.s)));
  }
  async function selAction(a) {
    const ids = [...selected].filter((id) => books.some((b) => b.id === id));
    if (a === 'close') return setSelectMode(false);
    if (a === 'all') {
      const vis = []; curList.forEach((it) => { if (it.__series) (seriesMap.get(it.__series) || { parts: [] }).parts.forEach((b) => vis.push(b.id)); else vis.push(it.id); });
      const allOn = vis.length && vis.every((id) => selected.has(id));
      vis.forEach((id) => (allOn ? selected.delete(id) : selected.add(id)));
      markSelected(); return drawSelBar();
    }
    if (!ids.length) return;
    const done = async (msg) => { setSelectMode(false); await refresh(); toast(msg, 'gold'); };
    if (a === 'fav') {
      const on = !ids.every((id) => books.find((b) => b.id === id).fav);
      for (const id of ids) { await Store.updateBook(id, { fav: on }); pushMetaOf(id); }
      return done(on ? `⭐ أُضيف ${ids.length} إلى المفضلة` : `أُزيل ${ids.length} من المفضلة`);
    }
    if (a === 'shelf') {
      const shelves = allShelves();
      const ch = await uiChoose(`${ids.length} كتاب`, [...shelves.map((s) => ({ label: '🗂 ' + s, value: s })), { label: '➕ رفّ جديد…', value: '\u0000new' }], { title: 'أضف إلى رفّ', icon: '🗂' });
      if (ch == null) return;
      let name = ch;
      if (ch === '\u0000new') { name = (prompt('اسم الرفّ الجديد:') || '').trim(); if (!name) return; Store.saveShelves([...Store.getShelves(), name]); }
      for (const id of ids) {
        const b = books.find((x) => x.id === id);
        const sh = [...new Set([...(b.shelves || []), name])];
        await Store.updateBook(id, { shelves: sh }); pushMetaOf(id);
      }
      return done(`🗂 أُضيف ${ids.length} إلى «${name}»`);
    }
    if (a === 'cat') {
      const ch = await uiChoose(`${ids.length} كتاب`, CATEGORIES.map((c) => ({ label: c, value: c })), { title: 'غيّر التصنيف', icon: '🏷' });
      if (ch == null) return;
      for (const id of ids) { await Store.updateBook(id, { category: ch }); pushMetaOf(id); }
      return done(`🏷 صار تصنيف ${ids.length} كتاب «${ch}»`);
    }
    if (a === 'done' || a === 'unread') {
      for (const id of ids) {
        const st = await Store.getState(id);
        if (a === 'done') Object.assign(st, { finished: true, finishedAt: st.finishedAt || Date.now(), pct: 1, lastRead: st.lastRead || Date.now() });
        else Object.assign(st, { finished: false, finishedAt: undefined, pct: 0, page: 0, scrollTop: 0 });
        await Store.saveState(st); if (window.Cloud) Cloud.pushState(id);
      }
      return done(a === 'done' ? `✅ عُلّم ${ids.length} كتاب مكتملاً` : `↺ أُعيد ${ids.length} كتاب إلى «لم تبدأ»`);
    }
    if (a === 'del') {
      const notes = ids.reduce((n, id) => n + ((states[id] && (states[id].highlights || []).length + (states[id].pdfHighlights || []).length) || 0), 0);
      if (!(await uiConfirm(`سيُحذف ${ids.length} كتاب نهائياً من مكتبتك ومن السحابة${notes ? `، ومعها ${notes} تظليل` : ''}. لا يمكن التراجع.`, { title: `حذف ${ids.length} كتاب؟`, okText: 'احذف', cancelText: 'إلغاء', danger: true }))) return;
      for (const id of ids) { await Store.deleteBook(id); if (window.Cloud) Cloud.deleteBook(id); }
      return done(`🗑 حُذف ${ids.length} كتاب`);
    }
  }
  function wireSelect() {
    const btn = $('#btn-select'), grid = $('#book-grid');
    if (btn) btn.onclick = () => setSelectMode(!selectMode);
    if (!grid) return;
    const cardOf = (t) => t.closest && t.closest('#book-grid [data-id], #book-grid [data-series]');
    // في وضع التحديد: الضغط على البطاقة يحدّدها بدل فتحها (يُلتقط قبل معالجات البطاقة)
    grid.addEventListener('click', (e) => {
      // النقرة التي تلي الضغطة المطوّلة لا تُلغي التحديد الذي بدأته
      if (longPressed) { e.preventDefault(); e.stopPropagation(); longPressed = false; return; }
      if (!selectMode) return;
      const c = cardOf(e.target); if (!c) return;
      e.preventDefault(); e.stopPropagation();
      toggleCard(c);
    }, true);
    grid.addEventListener('keydown', (e) => {
      if (!selectMode || (e.key !== 'Enter' && e.key !== ' ')) return;
      const c = cardOf(e.target); if (!c) return;
      e.preventDefault(); e.stopPropagation(); toggleCard(c);
    }, true);
    // ضغطة مطوّلة (لمس أو فأرة) ⇒ يبدأ التحديد بهذا الكتاب
    let lpTimer = null, lpStart = null, longPressed = false;
    grid.addEventListener('pointerdown', (e) => {
      if (selectMode || e.button > 0) return;
      const c = cardOf(e.target); if (!c) return;
      lpStart = { x: e.clientX, y: e.clientY };
      clearTimeout(lpTimer);
      lpTimer = setTimeout(() => { longPressed = true; setSelectMode(true, cardIds(c)); try { navigator.vibrate && navigator.vibrate(18); } catch {} }, 520);
    });
    const cancel = () => clearTimeout(lpTimer);
    grid.addEventListener('pointerup', cancel); grid.addEventListener('pointercancel', cancel);
    grid.addEventListener('pointermove', (e) => { if (lpStart && Math.hypot(e.clientX - lpStart.x, e.clientY - lpStart.y) > 10) cancel(); });
    grid.addEventListener('contextmenu', (e) => { if (longPressed || selectMode) { e.preventDefault(); e.stopPropagation(); } }, true);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && selectMode && !document.querySelector('.ui-dialog')) setSelectMode(false); });
  }

  /* ═══ كشف الكتب المكرّرة ═══
     العنوان يُطبَّع (بلا تشكيل، والهمزات والتاء المربوطة موحّدة، وبلا علامات ترقيم) ويُقارن مع المؤلف.
     نسختا الكتاب الواحد (PDF + نص) ليستا تكراراً — فالنوع جزء من المقارنة. */
  const normTitle = (t) => String(t || '').replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
  // للمقارنة: بلا مسافات («البيان و التبيين» = «البيان والتبيين»)
  const dupKey = (t) => normTitle(t).replace(/ /g, '');
  function findDuplicate({ title, author, type }, exceptId) {
    const t = dupKey(title), a = dupKey(author);
    if (!t) return null;
    return books.find((b) => b.id !== exceptId && !b.guide && (!type || b.type === type) && dupKey(b.title) === t && (!a || !dupKey(b.author) || dupKey(b.author) === a)) || null;
  }
  async function confirmIfDuplicate(meta) {
    const d = findDuplicate(meta);
    if (!d) return true;
    const st = states[d.id] || {};
    const prog = st.finished ? 'أنهيته' : st.pct > 0 ? `قرأت ${Math.round(st.pct * 100)}٪ منه` : 'لم تبدأه بعد';
    return uiConfirm(`في مكتبتك كتاب بالعنوان نفسه: «${d.title}»${d.author ? ' — ' + d.author : ''} (${d.type === 'pdf' ? 'PDF' : 'نص'}، ${prog}). هل تضيف نسخة أخرى؟`, { title: 'الكتاب موجود مسبقاً', okText: 'أضفه مع ذلك', cancelText: 'لا، إلغاء', icon: '📚' });
  }
  function openDuplicates() {
    document.querySelectorAll('.ui-dialog').forEach((m) => m.remove());
    const groups = new Map();
    for (const b of books) {
      if (b.guide) continue;
      const k = b.type + '|' + dupKey(b.title);
      if (!dupKey(b.title)) continue;
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(b);
    }
    // داخل المجموعة: من اختلف مؤلفاهما (وكلاهما مذكور) ليسا تكراراً
    const dups = [];
    for (const g of groups.values()) {
      if (g.length < 2) continue;
      const byAuthor = new Map();
      for (const b of g) { const a = dupKey(b.author); const key = a || '*'; if (!byAuthor.has(key)) byAuthor.set(key, []); byAuthor.get(key).push(b); }
      const anon = byAuthor.get('*') || [];
      byAuthor.delete('*');
      if (!byAuthor.size) { if (anon.length > 1) dups.push(anon); continue; }
      let first = true;
      for (const list of byAuthor.values()) { const all = first ? list.concat(anon) : list; first = false; if (all.length > 1) dups.push(all); }
    }
    const o = document.createElement('div'); o.className = 'ui-dialog';
    const info = (b) => { const st = states[b.id] || {}; const hl = (st.highlights || []).length + (st.pdfHighlights || []).length; return `${b.type === 'pdf' ? 'PDF' : 'نص'} · ${st.finished ? '✓ مكتمل' : st.pct > 0 ? Math.round(st.pct * 100) + '٪' : 'لم يبدأ'}${hl ? ` · ${hl} تظليل` : ''} · أُضيف ${new Date(b.addedAt || 0).toLocaleDateString('ar')}`; };
    o.innerHTML = `<div class="ud-box cr-box" role="dialog" aria-modal="true" aria-labelledby="dup-t"><h3 id="dup-t">🔁 الكتب المكرّرة</h3>
      ${dups.length ? `<p class="cloud-intro" style="text-align:center">${dups.length} كتاب له أكثر من نسخة. احذف ما لا تحتاجه — النسخة ذات التقدّم والتظليلات معلَّمة بـ ★.</p>
        ${dups.map((g, gi) => { const keep = g.slice().sort((x, y) => ((states[y.id] || {}).pct || 0) - ((states[x.id] || {}).pct || 0) || (((states[y.id] || {}).highlights || []).length - ((states[x.id] || {}).highlights || []).length))[0];
          return `<div class="dup-g"><b>${esc(g[0].title)}</b>${g.map((b) => `<div class="dup-row"><span>${b.id === keep.id ? '★ ' : ''}${esc(b.author || '—')}<small>${info(b)}</small></span><button data-open="${esc(b.id)}">فتح</button><button class="danger" data-del="${esc(b.id)}" data-g="${gi}">حذف</button></div>`).join('')}</div>`; }).join('')}`
        : '<p class="cr-empty">✓ لا كتب مكرّرة في مكتبتك</p>'}
      <div class="ud-actions"><button class="ud-cancel">إغلاق</button></div></div>`;
    document.body.appendChild(o);
    const close = () => o.remove();
    o.querySelector('.ud-cancel').onclick = close;
    o.onclick = (e) => { if (e.target === o) close(); };
    o.querySelectorAll('[data-open]').forEach((x) => (x.onclick = () => { close(); openBook(x.dataset.open); }));
    o.querySelectorAll('[data-del]').forEach((x) => (x.onclick = async () => {
      const b = books.find((y) => y.id === x.dataset.del); if (!b) return;
      if (!(await uiConfirm(`حذف هذه النسخة من «${b.title}» (${info(b)})؟`, { title: 'حذف النسخة؟', okText: 'احذف', danger: true }))) return openDuplicates();
      await Store.deleteBook(b.id); if (window.Cloud) Cloud.deleteBook(b.id); await refresh(); toast('حُذفت النسخة'); openDuplicates();
    }));
  }

  /* ═══ إكمال بيانات الكتب: المؤلف والغلاف والتصنيف من Google Books ═══
     للكتب بلا مؤلف أو بلا غلاف حقيقي. لا يُطبَّق شيء دون موافقتك: تُعرض الاقتراحات وتختار ما تريد. */
  const CAT_MAP = [[/fiction|novel|رواي|قص/i, 'رواية'], [/relig|islam|quran|hadith|theolog|فقه|دين|عقيد|تفسير|حديث/i, 'دين'], [/histor|biograph|تاريخ|سير/i, 'تاريخ'],
    [/science|math|medic|physic|chem|tech|computer|علوم|طب/i, 'علوم'], [/self-help|psycholog|success|business|تطوير|نفس/i, 'تطوير ذات'], [/poetry|literary|literature|شعر|أدب/i, 'أدب وشعر'], [/juvenile|child|أطفال/i, 'أطفال']];
  const mapCategory = (cats) => { const s = (cats || []).join(' '); for (const [re, c] of CAT_MAP) if (re.test(s)) return c; return ''; };
  function titleSim(a, b) {
    const A = new Set(normTitle(a).split(' ').filter((w) => w.length > 1)), B = new Set(normTitle(b).split(' ').filter((w) => w.length > 1));
    if (!A.size || !B.size) return 0;
    let n = 0; for (const w of A) if (B.has(w)) n++;
    return n / Math.max(A.size, B.size);
  }
  // المصدر الأول Google Books (أغلفة وتصنيفات)، والاحتياطي Open Library (يغطّي المؤلفين العرب جيداً).
  // حصّة Google المجانية بلا مفتاح مشتركة بين الجميع فقد تنفد — لذلك لا نعتمد عليها وحدها.
  const AR_RE = /[\u0600-\u06FF]/;
  const FA_RE = /[پچژگیک]/; // حروف فارسية/أردية: طبعة غير عربية
  // درجة المطابقة: نسبة الكلمات المشتركة، مع تفضيل التطابق التامّ واستبعاد الطبعات الفارسية
  const matchScore = (base, t) => titleSim(base, t) + (dupKey(base) === dupKey(t) ? 0.1 : 0) + (String(t).trim() === base ? 0.02 : 0) - (FA_RE.test(t) && !FA_RE.test(base) ? 1 : 0);
  async function lookupGoogle(base, author) {
    const q = 'intitle:' + base + (author ? ' inauthor:' + author : '');
    const r = await fetch('https://www.googleapis.com/books/v1/volumes?maxResults=5&printType=books&q=' + encodeURIComponent(q));
    if (!r.ok) return null;
    const d = await r.json();
    let best = null, score = 0;
    for (const it of d.items || []) {
      const v = it.volumeInfo || {};
      const s = Math.max(matchScore(base, v.title || ''), matchScore(base, (v.title || '') + ' ' + (v.subtitle || '')));
      if (s > score) { score = s; best = v; }
    }
    if (!best || score < 0.8) return null;
    const img = best.imageLinks && (best.imageLinks.thumbnail || best.imageLinks.smallThumbnail);
    return {
      author: (best.authors || []).join('، '),
      cover: img ? img.replace(/^http:/, 'https:').replace(/&edge=curl/, '') : '',
      category: mapCategory(best.categories),
      year: (best.publishedDate || '').slice(0, 4),
      title: best.title || '',
    };
  }
  async function lookupOpenLibrary(base, author) {
    const r = await fetch('https://openlibrary.org/search.json?limit=8&fields=title,author_name,cover_i,subject,first_publish_year&title=' + encodeURIComponent(base) + (author ? '&author=' + encodeURIComponent(author) : ''));
    if (!r.ok) return null;
    const d = await r.json();
    let best = null, score = 0;
    for (const x of d.docs || []) {
      // الأفضل: عنوان مطابق ومؤلف بالحروف العربية وغلاف
      const names = (x.author_name || []).filter((n) => AR_RE.test(n) && !FA_RE.test(n) && !/\.\.\.|,/.test(n));
      const s = matchScore(base, x.title || '') + (names.length ? 0.05 : 0) + (x.cover_i ? 0.03 : 0);
      if (s > score) { score = s; best = x; }
    }
    if (!best || score < 0.8) return null;
    // الاسم الأول فقط (المحقّقون والمترجمون بعده)، وبالحروف العربية لكتاب عربي العنوان
    const names = (best.author_name || []).map((n) => String(n).replace(/[،,\s]+$/, '').trim()).filter((n) => n && !/\.\.\.|,/.test(n));
    const ar = names.filter((n) => AR_RE.test(n) && !FA_RE.test(n));
    const who = ar[0] || (AR_RE.test(base) ? '' : names[0] || '');
    return {
      author: who,
      cover: best.cover_i ? `https://covers.openlibrary.org/b/id/${best.cover_i}-M.jpg` : '',
      category: '', // مواضيع Open Library غير منضبطة — التصنيف من Google وحده
      year: best.first_publish_year ? String(best.first_publish_year) : '',
      title: best.title || '',
    };
  }
  async function lookupBook(b) {
    const base = String(b.series || b.title || '').replace(PART_TITLE_RE, '$1').replace(/\s*—\s*(الجزء|المجلد).*$/, '').trim();
    let g = null, o = null;
    try { g = await lookupGoogle(base, b.author); } catch {}
    if (!g || !g.author || !g.cover) { try { o = await lookupOpenLibrary(base, b.author); } catch {} }
    if (!g && !o) return null;
    if (!g) return o;
    if (!o) return g;
    return { ...g, author: g.author || o.author, cover: g.cover || o.cover, category: g.category || o.category, year: g.year || o.year };
  }
  async function openEnrich() {
    document.querySelectorAll('.ui-dialog').forEach((m) => m.remove());
    const cands = books.filter((b) => !b.guide && (!String(b.author || '').trim() || !b.cover)).slice(0, 60);
    const o = document.createElement('div'); o.className = 'ui-dialog';
    o.innerHTML = `<div class="ud-box cr-box" role="dialog" aria-modal="true" aria-labelledby="en-t"><h3 id="en-t">✨ إكمال بيانات الكتب</h3>
      <div class="en-body"><p class="cr-empty">${cands.length ? `⏳ أبحث عن بيانات ${cands.length} كتاب ناقص البيانات…<span class="en-prog"></span>` : '✓ كل كتبك لها مؤلف وغلاف'}</p></div>
      <div class="ud-actions"><button class="gold en-apply" hidden>طبّق المحدَّد</button><button class="ud-cancel">إغلاق</button></div></div>`;
    document.body.appendChild(o);
    let stop = false;
    const close = () => { stop = true; o.remove(); };
    o.querySelector('.ud-cancel').onclick = close;
    o.onclick = (e) => { if (e.target === o) close(); };
    if (!cands.length) return;
    const found = [];
    let failed = 0;
    for (let i = 0; i < cands.length && !stop; i++) {
      const p = o.querySelector('.en-prog'); if (p) p.textContent = ` ${i + 1}/${cands.length}`;
      try {
        const m = await lookupBook(cands[i]);
        if (m) {
          const b = cands[i], s = {};
          if (!String(b.author || '').trim() && m.author) s.author = m.author;
          if (!b.cover && m.cover) s.cover = m.cover;
          if ((!b.category || b.category === 'أخرى') && m.category) s.category = m.category;
          if (Object.keys(s).length) found.push({ b, s, m });
        }
      } catch { failed++; }
      await new Promise((r) => setTimeout(r, 250)); // لطفاً بالخدمة المجانية
    }
    if (stop) return;
    const body = o.querySelector('.en-body');
    if (!found.length) { body.innerHTML = `<p class="cr-empty">لم أجد بيانات موثوقة لهذه الكتب${failed ? ' (تعذّر الوصول للخدمة أحياناً — أعد المحاولة لاحقاً)' : ''}. يمكنك تعديل أي كتاب يدوياً من «⋯ ← تعديل البيانات».</p>`; return; }
    body.innerHTML = `<p class="cloud-intro" style="text-align:center">وجدتُ بيانات لـ ${found.length} من ${cands.length} كتاب. راجعها واترك ما تريد تطبيقه محدّداً:</p>
      ${found.map((f, i) => `<div class="en-row">
        ${f.s.cover ? `<img src="${esc(f.s.cover)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : '<span class="en-noimg"></span>'}
        <div><b>${esc(f.b.title)}</b><small>مطابقة: «${esc(f.m.title)}»${f.m.year ? ' · ' + esc(f.m.year) : ''}</small>
          ${f.s.author ? `<label><input type="checkbox" data-i="${i}" data-k="author" checked> المؤلف: ${esc(f.s.author)}</label>` : ''}
          ${f.s.cover ? `<label><input type="checkbox" data-i="${i}" data-k="cover" checked> الغلاف</label>` : ''}
          ${f.s.category ? `<label><input type="checkbox" data-i="${i}" data-k="category" checked> التصنيف: ${esc(f.s.category)}</label>` : ''}</div></div>`).join('')}`;
    const ap = o.querySelector('.en-apply'); ap.hidden = false;
    ap.onclick = async () => {
      ap.disabled = true; ap.textContent = '⏳ جارٍ التطبيق…';
      let n = 0, coverFail = 0;
      for (let i = 0; i < found.length; i++) {
        const f = found[i], patch = {};
        o.querySelectorAll(`input[data-i="${i}"]:checked`).forEach((c) => { patch[c.dataset.k] = f.s[c.dataset.k]; });
        if (patch.cover) { const c = await coverFromUrl(patch.cover); if (c) patch.cover = c; else { delete patch.cover; coverFail++; } }
        if (Object.keys(patch).length) { await Store.updateBook(f.b.id, patch); pushMetaOf(f.b.id); n++; }
      }
      close(); await refresh();
      toast(`✨ حُدّثت بيانات ${n} كتاب${coverFail ? ` (تعذّر جلب ${coverFail} غلاف)` : ''}`, 'gold');
    };
  }

  function wireLibBar() {
    const nav = $('#cat-chips'), sc = $('#chips-scroller');
    if (nav && sc) {
      nav.addEventListener('scroll', updateChipArrows, { passive: true });
      window.addEventListener('resize', updateChipArrows);
      const step = () => Math.max(160, nav.clientWidth * 0.7);
      sc.querySelector('.cs-start').onclick = () => nav.scrollBy({ left: step(), behavior: 'smooth' });   // RTL: البداية يميناً
      sc.querySelector('.cs-end').onclick = () => nav.scrollBy({ left: -step(), behavior: 'smooth' });
      nav.addEventListener('wheel', (e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && nav.scrollWidth > nav.clientWidth) { nav.scrollLeft -= e.deltaY; e.preventDefault(); } }, { passive: false });
    }
    wireSelect();
    // ظلّ وتصغير حين يلتصق الشريط أعلى الشاشة
    const bar = $('#lib-bar'), sentinel = $('#lib-sentinel');
    if (bar && sentinel && 'IntersectionObserver' in window) {
      new IntersectionObserver(([e]) => bar.classList.toggle('stuck', !e.isIntersecting), { threshold: 0 }).observe(sentinel);
    }
  }

  // تغيير العرض (تصنيف/رفّ/سلسلة) مع إعادة البحث داخل النطاق الجديد إن كان هناك بحث
  function setCat(cat) {
    activeCat = cat;
    render();
    if (query.length >= 2) { clearTimeout(deepTimer); deepSearch(query); notesSearch(query); }
  }

  // «قيد القراءة» = كتاب فُتِح لمتابعته (له موضع محفوظ أو تاريخ فتح) ولم يكتمل
  const isReading = (b) => { const s = states[b.id]; return !s.finished && (s.pct > 0 || !!s.lastRead); };
  const isUnread = (b) => { const s = states[b.id]; return !s.finished && !(s.pct > 0) && !s.lastRead; };

  // حالة العنصر (كتاب أو سلسلة) — السلسلة: قيد القراءة إن بدأت ولم تكتمل كلها
  const stOf = (it) => (it.__series ? seriesStats(seriesMap.get(it.__series)) : states[it.id]);
  const itReading = (it) => (it.__series ? (() => { const x = stOf(it); return x.started && !x.finished; })() : isReading(it));
  const itUnread = (it) => (it.__series ? !stOf(it).started : isUnread(it));
  const itDone = (it) => !!stOf(it).finished;
  const isStatusTab = (c) => c === STATUS_FAV || c === STATUS_READING || c === STATUS_DONE || c === STATUS_UNREAD;

  // عدد العناصر ضمن تصنيف/حالة (السلسلة تُعدّ عنصراً واحداً كما تظهر في الشبكة)
  function countFor(cat) {
    const items = collapseSeries(books);
    if (cat === 'الكل') return items.length;
    if (cat === STATUS_FAV) return items.filter((it) => it.fav).length;
    if (cat === STATUS_READING) return items.filter(itReading).length;
    if (cat === STATUS_UNREAD) return items.filter(itUnread).length;
    if (cat === STATUS_DONE) return items.filter(itDone).length;
    return items.filter((it) => it.category === cat).length;
  }

  // يربط كل نسخة نصّية مُستخرَجة (OCR) بأصلها PDF: بالمرجع sourceId أو بلاحقة «— نص» عند غيابه
  function twinMaps() {
    const textTwinOf = {}; // pdfId -> textId (لهذا الـPDF نسخة نصية)
    const pdfOf = {};      // textId -> pdfId (هذه النسخة النصية مشتقّة من PDF)
    const pdfIds = new Set(books.filter((b) => b.type === 'pdf').map((b) => b.id));
    const pdfByTitle = {}; books.forEach((b) => { if (b.type === 'pdf') pdfByTitle[b.title] = b.id; });
    for (const b of books) {
      if (b.type !== 'text') continue;
      let src = (b.sourceId && pdfIds.has(b.sourceId)) ? b.sourceId : null;
      if (!src && /\s*—\s*نص\s*$/.test(b.title)) { const base = b.title.replace(/\s*—\s*نص\s*$/, ''); if (pdfByTitle[base]) src = pdfByTitle[base]; }
      if (src) { pdfOf[b.id] = src; textTwinOf[src] = b.id; }
    }
    return { textTwinOf, pdfOf };
  }
  const hasPairs = () => { const m = twinMaps(); return Object.keys(m.pdfOf).length > 0; };

  function visibleBooks() {
    let list = books.slice();
    // فلتر PDF/نص: يخفي أحد طرفَي الكتاب المزدوج (الأصل PDF ونسخته النصية)
    if (pairView !== 'both') {
      const { textTwinOf, pdfOf } = twinMaps();
      if (pairView === 'pdf') list = list.filter((b) => !pdfOf[b.id]);        // أخفِ النسخ النصية المشتقّة
      else if (pairView === 'text') list = list.filter((b) => !textTwinOf[b.id]); // أخفِ الأصل PDF الذي له نسخة نصية
    }
    const matchQ = (b) => !query || ArSearch.test(b.title + ' ' + (b.author || '') + ' ' + (b.series || ''), query);
    // داخل سلسلة: أجزاؤها بترتيبها الطبيعي
    if (activeCat.startsWith(SERIES_PREFIX)) {
      const sr = seriesMap.get(activeCat.slice(SERIES_PREFIX.length));
      return sr ? sr.parts.filter((b) => list.includes(b) && matchQ(b)) : [];
    }
    const inShelf = activeCat.startsWith(SHELF_PREFIX);
    if (inShelf) { const sh = activeCat.slice(SHELF_PREFIX.length); list = list.filter((b) => (b.shelves || []).includes(sh)); }
    else if (!isStatusTab(activeCat) && activeCat !== 'الكل') list = list.filter((b) => b.category === activeCat);
    list = list.filter(matchQ);
    // داخل رفّ تظهر الأجزاء منفردة؛ وفي غيره تُطوى كل سلسلة في بطاقة واحدة
    let items = inShelf ? list : collapseSeries(list);
    if (activeCat === STATUS_FAV) items = items.filter((it) => it.fav);
    else if (activeCat === STATUS_READING) items = items.filter(itReading);
    else if (activeCat === STATUS_DONE) items = items.filter(itDone);
    else if (activeCat === STATUS_UNREAD) items = items.filter(itUnread);
    // رفّ يضمّ سلسلة واحدة فقط ⇒ ترتيب الأجزاء أوضح من أي فرز
    if (inShelf && items.length > 1) {
      const k = seriesOfBook[items[0].id];
      if (k && items.every((b) => seriesOfBook[b.id] === k)) return seriesMap.get(k).parts.filter((b) => items.includes(b));
    }
    const st = stOf;
    // «الأحدث نشاطاً»: آخر قراءة أو تاريخ الإضافة أيّهما أحدث — فالكتاب المضاف للتوّ يظهر أولاً
    // (كان يُدفن بعد كل الكتب المقروءة، وراء دفعة العرض الأولى في المكتبات الكبيرة)
    if (sort === 'recent') { const act = (b) => Math.max(st(b).lastRead || 0, b.addedAt || 0); items.sort((a, b) => act(b) - act(a)); }
    // «الأحدث قراءة» فقط: بتاريخ آخر قراءة، وما لم يُفتح بعدُ يأتي آخراً (الأحدث إضافةً أولاً بينها)
    else if (sort === 'read') items.sort((a, b) => (st(b).lastRead || 0) - (st(a).lastRead || 0) || b.addedAt - a.addedAt);
    else if (sort === 'added') items.sort((a, b) => b.addedAt - a.addedAt);
    else if (sort === 'oldest') items.sort((a, b) => a.addedAt - b.addedAt);
    else if (sort === 'title') items.sort((a, b) => a.title.localeCompare(b.title, 'ar'));
    else if (sort === 'author') items.sort((a, b) => (a.author || 'ﻯ').localeCompare(b.author || 'ﻯ', 'ar') || a.title.localeCompare(b.title, 'ar'));
    else if (sort === 'progress') items.sort((a, b) => st(b).pct - st(a).pct);
    return items;
  }

  // بطاقة كتاب واحدة (تصلح للشبكة والمضغوط والقائمة — التخطيط عبر CSS)
  function bookCardHTML(b) {
    const st = states[b.id];
    const pct = Math.round(st.pct * 100);
    return `
      <article class="book-card" data-id="${b.id}">
        <div class="bk" data-label="افتح «${esc(b.title)}»${st.finished ? ' — مكتمل' : pct > 0 ? ' — ' + pct + '٪' : ''}">
          ${coverHTML(b)}
          <button class="bc-fav ${b.fav ? 'on' : ''}" title="${b.fav ? 'إزالة من المفضلة' : 'أضف إلى المفضلة'}">${b.fav ? '★' : '☆'}</button>
          ${st.finished ? '<span class="done-badge">✓ مكتمل</span>' : ''}
          <span class="type-badge">${b.type === 'pdf' ? 'PDF' : b.paper ? '📷 ورقي' : 'نص'}</span>
          ${pct > 0 && !st.finished ? `<div class="prog-ring" title="${pct}٪">
            <svg viewBox="0 0 36 36"><circle class="pr-bg" cx="18" cy="18" r="15.5"/><circle class="pr-fg" cx="18" cy="18" r="15.5" stroke-dasharray="${(pct * 0.974).toFixed(1)} 100"/></svg>
            <span>${pct}<i>٪</i></span>
          </div>` : ''}
        </div>
        <i class="bk-shelf" aria-hidden="true"></i>
        <div class="bc-meta">
          <b>${esc(b.title)}</b>
          <span class="bc-author">${esc(b.author || '—')}</span>
          <span class="bc-extra">${esc(b.category || '')}${st.finished ? ' · ✓ مكتمل' : pct > 0 ? ' · ' + pct + '٪' : ' · لم تبدأ'}</span>
          <button class="bc-menu-btn" title="خيارات">⋯</button>
        </div>
      </article>`;
  }

  // بطاقة سلسلة: غلاف مكدّس + عدد الأجزاء + تقدّم السلسلة + زرّ «واصل» للجزء الحالي
  function seriesCardHTML(it) {
    const sr = seriesMap.get(it.__series);
    const ss = seriesStats(sr), cur = currentPart(sr);
    const pct = Math.round(ss.pct * 100);
    const curLbl = cur ? partLabelOf(cur) : '';
    const extra = ss.finished ? '✓ أنهيت كل الأجزاء'
      : ss.started ? `${esc(curLbl)} · ${ss.done} من ${ss.total} مكتمل` : `${partsWord(ss.total)} · لم تبدأ`;
    return `
      <article class="book-card series-card" data-series="${esc(sr.key)}">
        <div class="bk" data-label="${esc(sr.title)} — ${partsWord(ss.total)}، اعرض الأجزاء">
          ${coverHTML({ ...sr.parts[0], title: sr.title })}
          <span class="series-badge">📚 ${partsWord(ss.total)}</span>
          ${ss.finished ? '<span class="done-badge">✓ مكتملة</span>' : ''}
          ${pct > 0 && !ss.finished ? `<div class="prog-ring" title="${pct}٪ من السلسلة">
            <svg viewBox="0 0 36 36"><circle class="pr-bg" cx="18" cy="18" r="15.5"/><circle class="pr-fg" cx="18" cy="18" r="15.5" stroke-dasharray="${(pct * 0.974).toFixed(1)} 100"/></svg>
            <span>${pct}<i>٪</i></span>
          </div>` : ''}
          ${cur && !ss.finished ? `<button class="series-go" title="${ss.started ? 'واصل' : 'ابدأ'}: ${esc(curLbl)}" aria-label="${ss.started ? 'واصل' : 'ابدأ'} ${esc(curLbl)}">▶</button>` : ''}
        </div>
        <i class="bk-shelf" aria-hidden="true"></i>
        <div class="bc-meta">
          <b>${esc(sr.title)}</b>
          <span class="bc-author">${esc(it.author || '—')}</span>
          <span class="bc-extra">${extra}</span>
          <button class="bc-menu-btn" title="خيارات السلسلة" aria-label="خيارات السلسلة">⋯</button>
        </div>
      </article>`;
  }
  const itemCardHTML = (it) => (it.__series ? seriesCardHTML(it) : bookCardHTML(it));

  function openSeriesView(key) {
    setCat(SERIES_PREFIX + key);
    const gh = document.querySelector('.grid-head');
    if (gh) window.scrollTo({ top: gh.getBoundingClientRect().top + window.scrollY - 70, behavior: 'smooth' });
  }
  function continueSeries(key) {
    const sr = seriesMap.get(key); if (!sr) return;
    const cur = currentPart(sr) || sr.parts[0];
    openBook(cur.id);
  }
  function openSeriesMenu(x, y, key) {
    closeCardMenu();
    const sr = seriesMap.get(key); if (!sr) return;
    const ss = seriesStats(sr), cur = currentPart(sr);
    const menu = document.createElement('div');
    menu.className = 'bc-menu';
    menu.innerHTML = `
      ${cur ? `<button data-act="go">▶ ${ss.started ? 'واصل' : 'ابدأ'}: ${esc(partLabelOf(cur))}</button>` : ''}
      <button data-act="view">📚 اعرض الأجزاء (${ss.total})</button>
      <button data-act="first">↺ من الجزء الأول</button>
      <button data-act="edit">✏️ تعديل السلسلة…</button>
      <button data-act="dissolve" class="danger">↩ فكّ السلسلة</button>`;
    document.body.appendChild(menu);
    menu.style.top = Math.min(y, innerHeight - menu.offsetHeight - 12) + 'px';
    menu.style.left = Math.min(Math.max(10, x - menu.offsetWidth + 30), innerWidth - menu.offsetWidth - 10) + 'px';
    menu.onclick = (e) => {
      const act = e.target.dataset.act; if (!act) return;
      closeCardMenu();
      if (act === 'go') continueSeries(key);
      else if (act === 'view') openSeriesView(key);
      else if (act === 'first') openBook(sr.parts[0].id);
      else if (act === 'edit') openSeriesEditor({ seriesKey: key });
      else if (act === 'dissolve') dissolveSeries(key);
    };
    setTimeout(() => document.addEventListener('pointerdown', (ev) => { if (!menu.contains(ev.target)) closeCardMenu(); }, { once: true }));
  }
  function wireSeriesCard(card) {
    const key = card.dataset.series;
    const bk = card.querySelector('.bk');
    bk.onclick = () => openSeriesView(key);
    coverAsButton(bk, () => openSeriesView(key));
    const go = card.querySelector('.series-go');
    if (go) go.onclick = (e) => { e.stopPropagation(); continueSeries(key); };
    card.querySelector('.bc-menu-btn').onclick = (e) => {
      e.stopPropagation();
      const r = e.currentTarget.getBoundingClientRect();
      openSeriesMenu(r.left, r.bottom + 6, key);
    };
    card.oncontextmenu = (e) => { e.preventDefault(); openSeriesMenu(e.clientX, e.clientY, key); };
  }

  // الغلاف زرٌّ للوحة المفاتيح وقارئ الشاشة. (لا نضع الدور على الحاوية .bk لأنها تضمّ
  // أزراراً أخرى — المفضّلة و▶ — وأبناء role="button" يُعامَلون زخرفةً فيختفون عن قارئ الشاشة.)
  function coverAsButton(bk, fn) {
    const cov = bk.querySelector('img, .gen-cover');
    if (!cov) return;
    cov.setAttribute('role', 'button');
    cov.tabIndex = 0;
    cov.setAttribute('aria-label', bk.dataset.label || '');
    if (cov.tagName === 'IMG') cov.alt = '';
    cov.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); } };
  }

  function wireCards(cards) {
    cards.forEach((card) => {
      if (card.dataset.series) { wireSeriesCard(card); return; }
      const id = card.dataset.id;
      const bk = card.querySelector('.bk');
      const tap = () => libStyle() === 'shelf' ? openBookPage(id, coverElOf(bk)) : openBookFx(id, coverElOf(bk));
      bk.onclick = tap;
      coverAsButton(bk, tap);
      card.querySelector('.bc-menu-btn').onclick = (e) => {
        e.stopPropagation();
        const r = e.currentTarget.getBoundingClientRect();
        openCardMenu(r.left, r.bottom + 6, id);
      };
      card.querySelector('.bc-fav').onclick = async (e) => {
        e.stopPropagation();
        const b = books.find((x) => x.id === id);
        await Store.updateBook(id, { fav: !b.fav });
        b.fav = !b.fav;
        render();
      };
      card.oncontextmenu = (e) => { e.preventDefault(); openCardMenu(e.clientX, e.clientY, id); };
    });
  }

  // يعرض الدفعة التالية من الكتب (تحميل تدريجي)
  function renderChunk() {
    const grid = $('#book-grid');
    const slice = curList.slice(renderCursor, renderCursor + CHUNK);
    const tmp = document.createElement('div');
    tmp.innerHTML = slice.map((b) => itemCardHTML(b)).join('');
    const nodes = [...tmp.children];
    nodes.forEach((n) => grid.appendChild(n));
    wireCards(nodes);
    if (selectMode) markSelected(nodes);
    renderCursor += slice.length;
    // حرّك الحارس إلى نهاية الشبكة أو أزله عند اكتمال العرض
    if (renderCursor < curList.length) { grid.appendChild(gridSentinel); gridSentinel.hidden = false; }
    else if (gridSentinel) gridSentinel.hidden = true;
  }

  function renderGrid() {
    curList = visibleBooks();
    renderCursor = 0;
    const grid = $('#book-grid');
    grid.className = 'book-grid view-' + viewMode;
    $('#empty-state').hidden = books.length > 0;
    const inSeries = activeCat.startsWith(SERIES_PREFIX);
    const sr = inSeries ? seriesMap.get(activeCat.slice(SERIES_PREFIX.length)) : null;
    $('#grid-title').textContent = activeCat === 'الكل' ? 'كل الكتب'
      : sr ? '📚 ' + sr.title
      : activeCat.startsWith(SHELF_PREFIX) ? '📚 ' + activeCat.slice(SHELF_PREFIX.length) : activeCat;
    { const gc = $('#grid-count'); if (gc) gc.textContent = !curList.length ? '' : sr ? partsWord(curList.length) : curList.length + ' كتاب'; }
    renderSeriesBar(sr);
    renderSeriesSuggestion();
    { const pf = $('#pair-filter'); if (pf) pf.hidden = !hasPairs(); }
    grid.innerHTML = '';
    // وضع القائمة: مجموعات قابلة للطي (بلا تحميل تدريجي — صفوف خفيفة)
    if (viewMode === 'list') { renderListGrouped(); return; }
    // حارس التحميل التدريجي: مراقب تقاطع (الأجهزة الحقيقية) + احتياطي بالتمرير
    if (!gridSentinel) { gridSentinel = document.createElement('div'); gridSentinel.id = 'grid-sentinel'; }
    if (!gridObserver) {
      gridObserver = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) maybeLoadMore();
      }, { rootMargin: '800px 0px' });
      gridObserver.observe(gridSentinel);
      window.addEventListener('scroll', maybeLoadMore, { passive: true });
    }
    renderChunk();
  }

  /* ─── جمع كتب في سلسلة يدوياً ───
     للكتب المضافة قبل دعم السلاسل أو بعناوين حرّة: رقم الجزء يُستخرج من العنوان إن أمكن
     («ج7»، «الجزء 7»، «٧»، «الجزء السابع»، «(7)»)، والباقي يكتبه المستخدم. */
  const pushMetaOf = (id) => { if (window.Cloud) (Cloud.pushMeta || Cloud.pushBook)(id); };
  const toLatinDigits = (x) => String(x || '')
    .replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
  // الأعداد الترتيبية: المركّبة قبل المفردة («الثاني عشر» قبل «الثاني»)
  const ORD_UNITS = ['(?:الأول|الاول|الأولى|الاولى)', '(?:الثاني|الثانية)', '(?:الثالث|الثالثة)', '(?:الرابع|الرابعة)',
    '(?:الخامس|الخامسة)', '(?:السادس|السادسة)', '(?:السابع|السابعة)', '(?:الثامن|الثامنة)', '(?:التاسع|التاسعة)', '(?:العاشر|العاشرة)'];
  const ORD_LIST = (() => {
    const L = [];
    L.push([30, '(?:الثلاثون|الثلاثين)']);
    for (let u = 9; u >= 1; u--) L.push([20 + u, `(?:${u === 1 ? '(?:الحادي|الحادية)' : ORD_UNITS[u - 1]})\\s*و\\s*(?:العشرون|العشرين)`]);
    L.push([20, '(?:العشرون|العشرين)']);
    for (let u = 9; u >= 2; u--) L.push([10 + u, `${ORD_UNITS[u - 1]}\\s+عشرة?`]);
    L.push([11, '(?:الحادي|الحادية)\\s+عشرة?']);
    for (let u = 10; u >= 1; u--) L.push([u, ORD_UNITS[u - 1]]);
    return L.map(([n, src]) => [n, new RegExp('^' + src + '(?![\\p{L}])', 'u')]);
  })();
  const ORD_ANY = ORD_LIST.map(([, re]) => re.source.slice(1).replace('(?![\\p{L}])', '')).join('|');
  const PART_WORD = '(?:الجزء|جزء|ج|المجلد|مجلد)';

  function detectPartNo(title) {
    const t = toLatinDigits(title).replace(/ـ/g, '');
    let m = t.match(new RegExp(`(?:^|[^\\p{L}])${PART_WORD}\\s*[.:\\-–]?\\s*0*(\\d{1,3})(?!\\d)`, 'u'));
    if (m) return +m[1];
    m = t.match(new RegExp(`(?:^|[^\\p{L}])(?:الجزء|جزء|المجلد|مجلد)\\s+(.{2,30})`, 'u'));
    if (m) for (const [n, re] of ORD_LIST) if (re.test(m[1])) return n;
    m = t.match(/[(\[]\s*0*(\d{1,3})\s*[)\]]\s*$/) || t.match(/[-–—_:\s]0*(\d{1,3})\s*$/);
    return m ? +m[1] : 0;
  }
  // الأصل المشترك للعنوان: بلا «الجزء 7»/«الجزء السابع»/«(7)» وما بعدها
  function guessBase(title) {
    const t = toLatinDigits(title).replace(/ـ/g, '');
    let b = t
      .replace(new RegExp(`(?:^|[^\\p{L}])${PART_WORD}\\s*[.:\\-–]?\\s*\\d{1,3}(?!\\d).*$`, 'u'), '')
      .replace(new RegExp(`(?:^|[^\\p{L}])(?:الجزء|جزء|المجلد|مجلد)\\s+(?:${ORD_ANY})(?![\\p{L}]).*$`, 'u'), '')
      .replace(/[(\[]\s*\d{1,3}\s*[)\]]\s*$/, '')
      .replace(/[-–—_:\s]\d{1,3}\s*$/, '')
      .replace(/[\s\-–—_:،,.]+$/, '').trim();
    return b || t.trim();
  }
  // مقارنة متسامحة: بلا تشكيل، وتوحيد الهمزات والتاء المربوطة والألف المقصورة
  const loose = (x) => String(x || '').replace(/[ً-ْٰـ]/g, '').replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ').trim().toLowerCase();
  const sameBase = (a, b) => {
    const x = loose(a), y = loose(b);
    if (!x || !y) return false;
    if (x === y) return true;
    const [s, l] = x.length <= y.length ? [x, y] : [y, x];
    return s.length >= 4 && l.startsWith(s);
  };

  /* ─── رقم الجزء من الغلاف (عبر استخراج النص بالذكاء الاصطناعي) ───
     كثير من الكتب يُطبع رقم جزئها على الغلاف وحده («الجزء السابع»). نمرّر صورة الغلاف إلى
     إجراء OCR الموجود في دالة الذكاء، ثم نقرأ الرقم محلياً من النص بالمحلّل نفسه. */
  // من نصّ الغلاف: فقط ما بعد «الجزء/ج/المجلد» (لا أرقام الهواتف والسنوات)
  function partNoFromCoverText(t) {
    const x = toLatinDigits(t).replace(/ـ/g, '');
    let m = x.match(new RegExp(`(?:^|[^\\p{L}])${PART_WORD}\\s*[.:\\-–]?\\s*0*(\\d{1,3})(?!\\d)`, 'u'));
    if (m) return +m[1];
    m = x.match(new RegExp(`(?:^|[^\\p{L}])(?:الجزء|جزء|المجلد|مجلد)\\s+(.{2,30})`, 'u'));
    if (m) for (const [n, re] of ORD_LIST) if (re.test(m[1])) return n;
    return 0;
  }
  // صور مرشّحة للقراءة: الصفحة الأولى ثم الثانية لـPDF (بدقّة كافية)، أو الغلاف المخزّن
  async function coverImagesFor(b) {
    const out = [];
    if (b.type === 'pdf') {
      let blob = await Store.getPayload(b.id);
      if (!(blob instanceof Blob) && window.Cloud) { try { await Cloud.ensurePayload(b.id); blob = await Store.getPayload(b.id); } catch {} }
      if (blob instanceof Blob) {
        const pdf = await pdfjsLib.getDocument({ data: await blob.arrayBuffer() }).promise;
        try {
          for (let n = 1; n <= Math.min(2, pdf.numPages); n++) {
            const page = await pdf.getPage(n);
            const v1 = page.getViewport({ scale: 1 });
            const vp = page.getViewport({ scale: Math.min(2.2, 1400 / Math.max(v1.width, v1.height)) });
            const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height;
            await page.render({ canvasContext: c.getContext('2d'), viewport: vp, intent: 'print' }).promise;
            out.push({ data: c.toDataURL('image/jpeg', 0.85).split(',')[1], mime: 'image/jpeg' });
          }
        } finally { try { await pdf.destroy(); } catch {} }
      }
    }
    if (!out.length && b.cover && /^data:image\//.test(b.cover)) {
      const mime = (b.cover.match(/^data:([^;]+)/) || [])[1] || 'image/jpeg';
      out.push({ data: b.cover.split(',')[1], mime });
    }
    return out;
  }
  async function readPartNoFromCover(b) {
    for (const img of await coverImagesFor(b)) {
      const text = await Cloud.aiInvoke({ action: 'ocr', image: img.data, mimeType: img.mime });
      const n = partNoFromCoverText(text || '');
      if (n) return n;
    }
    return 0;
  }

  function openSeriesEditor({ seedId, seriesKey, preset } = {}) {
    document.querySelectorAll('.shelf-modal').forEach((m) => m.remove());
    const editing = seriesKey ? seriesMap.get(seriesKey) : (seedId && seriesOfBook[seedId] ? seriesMap.get(seriesOfBook[seedId]) : null);
    const seed = seedId ? books.find((b) => b.id === seedId) : null;
    let name = editing ? editing.title : (seed ? guessBase(seed.title) : (preset && preset.name) || '');
    const rows = new Map(); // id → { on, n }
    if (editing) {
      // رقم الجزء من تسميته؛ فإن تكرّر (أقسام «الجزء 3 · القسم 1/2») نرقّم بالموضع.
      // التسمية الأصلية تُحفظ ما لم يغيّر المستخدم الرقم (فلا تضيع «· القسم 1»).
      let nums = editing.parts.map((b) => Math.floor(Math.max(0, partOf(b).order) / 100));
      if (nums.some((n) => !n) || new Set(nums).size !== nums.length) nums = editing.parts.map((_b, i) => i + 1);
      editing.parts.forEach((b, i) => rows.set(b.id, { on: true, n: nums[i], origN: nums[i], origLabel: partOf(b).label }));
    } else {
      const base = name;
      const ids = preset && preset.ids ? preset.ids : books.filter((b) => b.id === seedId || (!seriesOfBook[b.id] && sameBase(guessBase(b.title), base))).map((b) => b.id);
      for (const id of ids) { const b = books.find((x) => x.id === id); if (b) rows.set(id, { on: true, n: detectPartNo(b.title) || 0 }); }
    }
    const originalMembers = new Set(editing ? editing.parts.map((b) => b.id) : []);
    let filter = '';

    const overlay = document.createElement('div');
    overlay.className = 'shelf-modal series-modal';
    overlay.innerHTML = `
      <div class="sm-box" role="dialog" aria-modal="true" aria-labelledby="se-title">
        <div class="sm-head"><h3 id="se-title">📚 ${editing ? 'تعديل السلسلة' : 'اجمع في سلسلة'}</h3><button class="sm-close" title="إغلاق" aria-label="إغلاق">✕</button></div>
        <div class="se-top">
          <label class="se-name">اسم السلسلة<input type="text" class="sm-input se-name-in" maxlength="120" value="${esc(name)}" autocomplete="off"></label>
          <input type="search" class="sm-input se-filter" placeholder="🔎 ابحث عن كتاب لإضافته…" aria-label="ابحث عن كتاب لإضافته إلى السلسلة" autocomplete="off">
          <p class="se-hint">اختر الأجزاء واكتب رقم كل جزء. الرقم يُستخرج من العنوان تلقائياً إن وُجد، والفارغ يُرقَّم بالترتيب.</p>
          <button class="se-ocr" type="button">🔎 اقرأ الأرقام الفارغة من أغلفة الكتب</button>
        </div>
        <div class="sm-list se-list"></div>
        <div class="sm-add se-actions">
          ${editing ? '<button class="se-dissolve">↩ فكّ السلسلة</button>' : ''}
          <span class="se-count"></span>
          <button class="sm-add-btn btn-gold se-save">حفظ السلسلة</button>
        </div>
      </div>`;
    document.body.appendChild(overlay);
    const listEl = overlay.querySelector('.se-list');
    const countEl = overlay.querySelector('.se-count');
    const close = () => overlay.remove();
    overlay.querySelector('.sm-close').onclick = close;
    overlay.onclick = (e) => { if (e.target === overlay) close(); };

    const renderRows = () => {
      const q = loose(filter);
      const chosen = books.filter((b) => rows.get(b.id)?.on)
        .sort((a, b) => ((rows.get(a.id).n || 9999) - (rows.get(b.id).n || 9999)) || a.title.localeCompare(b.title, 'ar'));
      // المرشّحون: عند البحث ما يطابقه، وإلا الكتب ذات العنوان المشابه للاسم (للإضافة السريعة)
      const others = books.filter((b) => !rows.get(b.id)?.on && (q ? loose(b.title + ' ' + (b.author || '')).includes(q) : sameBase(guessBase(b.title), name)))
        .slice(0, 60);
      const rowHTML = (b, on) => {
        const r = rows.get(b.id) || { n: detectPartNo(b.title) || 0 };
        const other = seriesOfBook[b.id] && (!editing || seriesOfBook[b.id] !== editing.key) ? seriesMap.get(seriesOfBook[b.id]).title : '';
        return `<div class="se-row${on ? ' on' : ''}" data-id="${b.id}">
          <input type="checkbox" ${on ? 'checked' : ''} aria-label="ضمّ «${esc(b.title)}» إلى السلسلة">
          <input type="number" class="se-no" min="1" max="999" inputmode="numeric" value="${r.n || ''}" placeholder="رقم" aria-label="رقم الجزء لـ «${esc(b.title)}»">
          <span class="se-t">${esc(b.title)}${other ? `<em>في سلسلة «${esc(other)}»</em>` : ''}${r.src === 'cover' ? '<i class="se-src ok">📖 من الغلاف</i>' : r.src === 'none' ? '<i class="se-src no">لم يُعثر على رقم في الغلاف</i>' : r.src === 'busy' ? '<i class="se-src">⏳ جارٍ القراءة…</i>' : ''}</span>
        </div>`;
      };
      listEl.innerHTML = (chosen.length ? chosen.map((b) => rowHTML(b, true)).join('') : '<div class="sm-empty">لم تُختر أجزاء بعد — ابحث عن الكتب أعلاه.</div>')
        + (others.length ? `<div class="se-sep">${q ? 'نتائج البحث' : 'كتب بعناوين مشابهة'}</div>` + others.map((b) => rowHTML(b, false)).join('') : '');
      countEl.textContent = chosen.length ? `${chosen.length} ${chosen.length === 2 ? 'جزآن' : chosen.length <= 10 ? 'أجزاء' : 'جزءاً'}` : '';
      listEl.querySelectorAll('.se-row').forEach((row) => {
        const id = row.dataset.id;
        const b = books.find((x) => x.id === id);
        row.querySelector('input[type="checkbox"]').onchange = (e) => {
          const cur = rows.get(id) || { n: detectPartNo(b.title) || 0 };
          rows.set(id, { ...cur, on: e.target.checked });
          renderRows();
        };
        row.querySelector('.se-no').oninput = (e) => {
          const cur = rows.get(id) || { on: false, n: 0 };
          rows.set(id, { ...cur, n: Math.max(0, parseInt(toLatinDigits(e.target.value), 10) || 0) });
        };
      });
    };
    overlay.querySelector('.se-ocr').onclick = async (e) => {
      const btn = e.currentTarget;
      if (needAI('قراءة الأرقام من الأغلفة')) return;
      const todo = books.filter((b) => rows.get(b.id)?.on && !rows.get(b.id).n);
      if (!todo.length) return toast('كل الأجزاء المختارة مرقّمة — امسح رقماً لإعادة قراءته من الغلاف');
      btn.disabled = true;
      let found = 0;
      for (let i = 0; i < todo.length; i++) {
        const b = todo[i];
        btn.textContent = `⏳ جارٍ قراءة الغلاف ${i + 1} من ${todo.length}…`;
        rows.set(b.id, { ...rows.get(b.id), src: 'busy' }); renderRows();
        let n = 0;
        try { n = await readPartNoFromCover(b); } catch (err) { console.warn('cover ocr', err); }
        const cur = rows.get(b.id);
        if (cur && !cur.n) rows.set(b.id, { ...cur, n: n || 0, src: n ? 'cover' : 'none' }); // لا نمسّ رقماً كتبه المستخدم أثناء القراءة
        if (n) found++;
        renderRows();
      }
      btn.disabled = false;
      btn.textContent = '🔎 اقرأ الأرقام الفارغة من أغلفة الكتب';
      toast(found ? `قُرئ ${found} من ${todo.length} رقماً من الأغلفة ✓ — راجعها قبل الحفظ` : 'لم يُعثر على أرقام أجزاء في الأغلفة', found ? 'gold' : '');
    };
    overlay.querySelector('.se-name-in').oninput = (e) => { name = e.target.value; if (!filter) renderRows(); };
    overlay.querySelector('.se-filter').oninput = (e) => { filter = e.target.value.trim(); renderRows(); };
    renderRows();
    setTimeout(() => overlay.querySelector(editing ? '.se-filter' : '.se-name-in').focus(), 60);

    overlay.querySelector('.se-save').onclick = async () => {
      const title = name.trim();
      const chosen = books.filter((b) => rows.get(b.id)?.on);
      if (!title) return toast('اكتب اسم السلسلة');
      if (chosen.length < 2) return toast('السلسلة تحتاج جزأين على الأقل');
      // الأرقام الفارغة تأخذ أول رقم متاح بترتيب العرض
      const used = new Set(chosen.map((b) => rows.get(b.id).n).filter((n) => n > 0));
      const dup = chosen.map((b) => rows.get(b.id).n).filter((n, i, a) => n > 0 && a.indexOf(n) !== i);
      if (dup.length) return toast(`رقم الجزء ${dup[0]} مكرّر — لكل جزء رقم مختلف`);
      let next = 1;
      for (const b of chosen) {
        const r = rows.get(b.id);
        if (!r.n) { while (used.has(next)) next++; r.n = next; used.add(next); }
      }
      const key = normKey(title);
      const btn = overlay.querySelector('.se-save');
      btn.disabled = true; btn.textContent = 'جارٍ الحفظ…';
      for (const b of chosen) {
        const r = rows.get(b.id), n = r.n;
        const label = (r.origLabel && r.n === r.origN) ? r.origLabel : `الجزء ${n}`;
        await Store.updateBook(b.id, { series: { key, title, label, order: n, total: chosen.length, src: 'manual' } });
        pushMetaOf(b.id);
      }
      // من أُزيل من السلسلة يُخرج صراحةً (كي لا تعيده صيغة عنوانه تلقائياً)
      for (const id of originalMembers) {
        if (!rows.get(id)?.on) { await Store.updateBook(id, { series: { none: true } }); pushMetaOf(id); }
      }
      close();
      await refresh();
      toast(`جُمعت ${chosen.length} ${chosen.length === 2 ? 'جزآن' : 'أجزاء'} في «${title}» 📚`, 'gold');
      if (seriesMap.has(key)) openSeriesView(key);
    };
    const dis = overlay.querySelector('.se-dissolve');
    if (dis) dis.onclick = async () => { close(); await dissolveSeries(editing.key); };
  }

  async function dissolveSeries(key) {
    const sr = seriesMap.get(key); if (!sr) return;
    if (!(await uiConfirm(`ستعود أجزاء «${sr.title}» (${sr.parts.length}) كتباً منفصلة. لن يُحذف أي كتاب ولا أي تقدّم.`, { title: 'فكّ السلسلة؟', okText: 'فكّ السلسلة', icon: '↩' }))) return;
    for (const b of sr.parts) { await Store.updateBook(b.id, { series: { none: true } }); pushMetaOf(b.id); }
    if (activeCat === SERIES_PREFIX + key) activeCat = 'الكل';
    await refresh();
    toast('فُكّت السلسلة — عادت أجزاؤها كتباً منفصلة');
  }
  async function removeFromSeries(id) {
    const b = books.find((x) => x.id === id); if (!b) return;
    await Store.updateBook(id, { series: { none: true } }); pushMetaOf(id);
    await refresh();
    toast(`أُخرج «${b.title}» من السلسلة`);
  }

  // اقتراح: كتب منفصلة تبدو أجزاءً من عمل واحد (أصل مشترك + رقمان مختلفان على الأقل)
  function seriesSuggestion() {
    let dismissed = {}; try { dismissed = JSON.parse(localStorage.getItem('midad-series-dismissed') || '{}'); } catch {}
    const groups = new Map();
    for (const b of books) {
      if (seriesOfBook[b.id] || (b.series && b.series.none)) continue;
      const n = detectPartNo(b.title); if (!n) continue;
      const base = guessBase(b.title); const k = loose(base);
      if (!k || k.length < 3 || dismissed[k]) continue;
      if (!groups.has(k)) groups.set(k, { key: k, name: base, items: [] });
      groups.get(k).items.push({ id: b.id, n });
    }
    const good = [...groups.values()].filter((g) => new Set(g.items.map((x) => x.n)).size >= 2);
    good.sort((a, b) => b.items.length - a.items.length);
    return good[0] || null;
  }
  function renderSeriesSuggestion() {
    const el = $('#series-suggest'); if (!el) return;
    const g = (activeCat === 'الكل' && !query) ? seriesSuggestion() : null;
    if (!g) { el.hidden = true; el.innerHTML = ''; return; }
    el.hidden = false;
    el.innerHTML = `
      <span class="ss-ico" aria-hidden="true">💡</span>
      <span class="ss-text">${g.items.length} كتب تبدو أجزاءً من «<b>${esc(g.name)}</b>»</span>
      <button class="btn-gold ss-go">اجمعها في سلسلة</button>
      <button class="ss-x" title="ليست سلسلة" aria-label="تجاهل هذا الاقتراح">✕</button>`;
    el.querySelector('.ss-go').onclick = () => openSeriesEditor({ preset: { name: g.name, ids: g.items.map((x) => x.id) } });
    el.querySelector('.ss-x').onclick = () => {
      let d = {}; try { d = JSON.parse(localStorage.getItem('midad-series-dismissed') || '{}'); } catch {}
      d[g.key] = 1; try { localStorage.setItem('midad-series-dismissed', JSON.stringify(d)); } catch {}
      renderSeriesSuggestion();
    };
  }

  // شريط أعلى عرض السلسلة: رجوع + تقدّم السلسلة + واصل من الجزء الحالي
  function renderSeriesBar(sr) {
    const bar = $('#series-bar');
    if (!bar) return;
    if (!sr) { bar.hidden = true; bar.innerHTML = ''; return; }
    const ss = seriesStats(sr), cur = currentPart(sr), pct = Math.round(ss.pct * 100);
    bar.hidden = false;
    bar.innerHTML = `
      <button class="sb-back" aria-label="رجوع إلى كل الكتب">→ كل الكتب</button>
      <div class="sb-prog">
        <div class="sb-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="تقدّم السلسلة"><i style="width:${pct}%"></i></div>
        <span>${ss.finished ? '✓ أنهيت كل الأجزاء' : `أنجزت ${pct}٪ · ${ss.done} من ${ss.total} مكتمل`}${ss.seconds ? ' · ' + fmtDuration(ss.seconds) : ''}</span>
      </div>
      <button class="sb-edit" aria-label="تعديل السلسلة">✏️ تعديل</button>
      ${cur ? `<button class="btn-gold sb-go">▶ ${ss.started ? 'واصل' : 'ابدأ'}: ${esc(partLabelOf(cur))}</button>` : ''}`;
    bar.querySelector('.sb-back').onclick = () => setCat('الكل');
    bar.querySelector('.sb-edit').onclick = () => openSeriesEditor({ seriesKey: sr.key });
    const go = bar.querySelector('.sb-go'); if (go) go.onclick = () => continueSeries(sr.key);
  }

  // يحمّل الدفعة التالية عند الاقتراب من نهاية القائمة (يعمل حتى لو تعذّر قياس الشاشة)
  function maybeLoadMore() {
    if (renderCursor >= curList.length) return;
    const se = document.scrollingElement || document.documentElement;
    const vh = window.innerHeight || document.documentElement.clientHeight || 800;
    if (se.scrollTop + vh >= se.scrollHeight - 800) renderChunk();
  }

  // حالة طيّ الأقسام (تُحفظ)
  function getCollapsed() { try { return JSON.parse(localStorage.getItem('midad-collapsed') || '{}'); } catch { return {}; } }
  function setCollapsed(c) { try { localStorage.setItem('midad-collapsed', JSON.stringify(c)); } catch {} }

  // وضع القائمة: يجمّع الكتب حسب التصنيف برؤوس أقسام قابلة للطي
  function renderListGrouped() {
    const grid = $('#book-grid');
    renderCursor = curList.length; // لا تحميل تدريجي هنا
    const groups = new Map();
    for (const b of curList) { const k = b.category || 'أخرى'; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(b); }
    const collapsed = getCollapsed();
    grid.innerHTML = '';
    for (const [cat, arr] of groups) {
      const isC = !!collapsed[cat];
      const h = document.createElement('div');
      h.className = 'list-section-h' + (isC ? ' collapsed' : '');
      h.innerHTML = `<span class="ls-chev">▾</span><span class="ls-name">${esc(cat)}</span><span class="ls-count">${arr.length}</span>`;
      const body = document.createElement('div');
      body.className = 'list-section-body'; body.hidden = isC;
      body.innerHTML = arr.map((b) => itemCardHTML(b)).join('');
      grid.appendChild(h); grid.appendChild(body);
      wireCards([...body.querySelectorAll('.book-card')]);
      h.onclick = () => { const c = getCollapsed(); c[cat] = !c[cat]; setCollapsed(c); h.classList.toggle('collapsed', c[cat]); body.hidden = c[cat]; };
    }
  }

  function setView(mode) {
    viewMode = mode;
    try { localStorage.setItem('midad-view', mode); } catch {}
    const tg = $('#view-toggle');
    if (tg) tg.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.view === mode));
    renderGrid();
  }

  /* ─── البحث الشامل داخل كل الكتب ─── */
  let deepTimer = null, deepToken = 0, notesToken = 0;
  let lastDeep = null; // {q, ids, scope} — لتضييق البحث عند إطالة نفس الكلمة

  // نطاق البحث داخل الكتب: السلسلة أو الرفّ المعروض، وإلا المكتبة كلها
  function searchScope() {
    if (activeCat.startsWith(SERIES_PREFIX)) {
      const sr = seriesMap.get(activeCat.slice(SERIES_PREFIX.length));
      if (sr) return { list: sr.parts, label: sr.title, id: activeCat };
    }
    if (activeCat.startsWith(SHELF_PREFIX)) {
      const sh = activeCat.slice(SHELF_PREFIX.length);
      return { list: books.filter((b) => (b.shelves || []).includes(sh)), label: sh, id: activeCat };
    }
    return { list: books, label: '', id: '' };
  }

  const normSpace = (s) => s.replace(/\s+/g, ' ').trim();
  // تنظيف مقتطف للعرض: يوحّد المسافات دون قصّ الحواف الملاصقة، ويزيل علامات #
  const snippetClean = (s) => s.replace(/\s+/g, ' ').replace(/#+\s?/g, '');

  // نص الكتاب القابل للبحث: نصي → المحتوى؛ PDF → نص مُستخرج ومُخزَّن ({text, pageStarts})
  async function searchableOf(b, allowIndex) {
    if (b.type === 'text') {
      const t = await Store.getPayload(b.id);
      return typeof t === 'string' ? { text: b.assets ? stripImageMarkers(t) : t } : null;
    }
    const cached = await upgradeFulltext(b.id, await Store.getFulltext(b.id));
    if (cached && cached.text != null) return cached;
    if (!allowIndex) return null;
    return await extractPdfText(b.id);
  }

  /* نصّ PDF «معكوس الحروف المتّصلة» (خطوط ناقصة الجداول — مثل إصدارات العتبة الحسينية):
     يُصحَّح صفحةً صفحة (فتبقى أرقام الصفحات صحيحة) ويُعلَّم garbled ليُقترح استخراجه بالتعرّف الضوئي.
     FT_REV يختم السجلّ كي يُفحص كل كتاب مفهرَس قبل هذا الإصدار مرة واحدة فقط. */
  const FT_REV = 2;
  function repairPages(pages) {
    const garbled = !!(window.ArFix && ArFix.detect(pages.join('\n')));
    if (garbled) pages = pages.map((p) => ArFix.fix(p));
    let text = ''; const pageStarts = [];
    for (const p of pages) { pageStarts.push(text.length); text += p; }
    return { text, pageStarts, garbled, rev: FT_REV };
  }
  async function upgradeFulltext(id, ft) {
    if (!ft || ft.ocr || ft.rev >= FT_REV || ft.text == null || !window.ArFix) return ft;
    const ps = Array.isArray(ft.pageStarts) && ft.pageStarts.length ? ft.pageStarts : [0];
    const pages = ps.map((s, i) => ft.text.slice(s ?? 0, ps[i + 1] ?? ft.text.length));
    const rec = repairPages(pages);
    try { await Store.saveFulltext(id, rec); } catch {}
    return rec;
  }

  async function extractPdfText(id) {
    const b = books.find((x) => x.id === id);
    if (!b) return null;
    let blob = await Store.getPayload(id);
    if (!blob && window.Cloud) { await Cloud.ensurePayload(id); blob = await Store.getPayload(id); }
    if (!blob) return null;
    try {
      const buf = await blob.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
      const pages = [];
      for (let n = 1; n <= pdf.numPages; n++) {
        const page = await pdf.getPage(n);
        const tc = await page.getTextContent();
        pages.push(tc.items.map((i) => i.str).join(' ') + '\n');
      }
      try { await pdf.destroy(); } catch {}
      const rec = repairPages(pages);
      await Store.saveFulltext(id, rec);
      return rec;
    } catch (e) { console.error('extract pdf', e); return null; }
  }

  /* ─── استخراج النص من الكتب المصوّرة (OCR عبر الذكاء الاصطناعي) ─── */
  async function ocrBook(id) {
    const localOk = localOcrOk();
    if (!localOk && needAI('استخراج النص من الصفحات المصوّرة')) return;
    const b = books.find((x) => x.id === id) || (await Store.getBook(id));
    if (!b || b.type !== 'pdf') return;

    // اختيار مزوّد الاستخراج (يُحفظ آخر اختيار)
    const settings = Store.getSettings();
    const last = settings.ocrProvider || 'gemini';
    const provOpts = [
      { label: 'Gemini (جوجل)', value: 'gemini', hint: 'الافتراضي — طبقة مجانية', recommended: last === 'gemini' },
      { label: 'OpenAI — GPT-4o-mini', value: 'openai', hint: 'دقيق (يتطلب مفتاح OpenAI)', recommended: last === 'openai' },
      { label: 'OpenRouter', value: 'openrouter', hint: 'نماذج رؤية متعددة (بعضها مجاني)', recommended: last === 'openrouter' },
    ];
    if (localOk) {
      provOpts.push({ label: '💻 على الجهاز — مجاني (Tesseract)', value: 'local', hint: 'بلا مفتاح ولا حصّة، ويعمل في الخلفية — دقّته تكفي للبحث', recommended: last === 'local' });
      if (!(window.Cloud && Cloud.aiReady && Cloud.aiReady())) provOpts.splice(0, provOpts.length - 1); // بلا ذكاء: المحلي وحده
    }
    // اجعل آخر اختيار أولاً
    provOpts.sort((a, b2) => (b2.recommended ? 1 : 0) - (a.recommended ? 1 : 0));
    const provider = await uiChoose('اختر طريقة استخراج النص من هذا الكتاب:', provOpts, { title: '🔎 مزوّد الاستخراج', icon: '🔎' });
    if (!provider) return;
    settings.ocrProvider = provider; Store.saveSettings(settings);

    let existing = await Store.getFulltext(id);
    const hasPrev = existing && existing.ocr && (existing.text || '').trim();
    let freshRestart = false;
    if (hasPrev) {
      // احسب كم صفحة اكتملت فعلاً من الإجمالي لإظهارها للمستخدم
      let filledPrev = 0;
      const ps = existing.pageStarts || [], tx = existing.text || '';
      for (let i = 0; i < ps.length; i++) { const a = ps[i] ?? 0, e = ps[i + 1] ?? tx.length; if ((tx.slice(a, e) || '').trim()) filledPrev++; }
      const total = b.pages || ps.length || 0;
      const done = total && filledPrev >= total;
      // استئناف: نُكمل الصفحات الناقصة فقط دون إعادة ما نجح (توفيراً للحصّة)
      const msg = done
        ? `اكتمل استخراج كل صفحات هذا الكتاب (${total}). هل تريد إعادة الاستخراج من جديد؟`
        : `المُستخرَج حتى الآن: ${filledPrev}${total ? ` من ${total}` : ''} صفحة. سنُكمل الصفحات الناقصة فقط دون إعادة ما اكتمل.`;
      if (!(await uiConfirm(msg, {
        title: done ? 'إعادة استخراج النص؟' : 'إكمال استخراج النص؟',
        okText: done ? 'أعد من جديد' : 'أكمِل الناقص', icon: '🔎',
      }))) return;
      if (done) { freshRestart = true; existing = null; } // إعادة كاملة: تجاهل السابق
    }
    // على الجهاز: يعمل في طابور بالخلفية (نافذة تقدّم يمكن إخفاؤها)
    if (provider === 'local') { ocrEnqueue([id], { fresh: freshRestart, report: true }); openOcrModal(); return; }
    let blob = await Store.getPayload(id);
    if (!blob && window.Cloud) { await Cloud.ensurePayload(id); blob = await Store.getPayload(id); }
    if (!blob) return toast('تعذّر تحميل ملف الكتاب');

    // نافذة التقدّم
    document.querySelectorAll('.ocr-modal').forEach((m) => m.remove());
    const overlay = document.createElement('div');
    overlay.className = 'ocr-modal';
    overlay.innerHTML = `
      <div class="om-box" role="dialog" aria-label="استخراج النص">
        <h3>🔎 استخراج نص «${esc(b.title)}»</h3>
        <p class="om-hint">عبر ${provider === 'openai' ? 'OpenAI — GPT-4o-mini' : provider === 'openrouter' ? 'OpenRouter' : 'Gemini'} — يُحوّل الصفحات المصوّرة إلى نص، فيعمل معه البحث والتلخيص والقاموس والقراءة الصوتية.</p>
        <div class="om-bar"><i id="om-fill" style="width:0%"></i></div>
        <div class="om-status" id="om-status">جارٍ التحضير…</div>
        <div class="om-actions"><button class="om-cancel">إيقاف</button></div>
      </div>`;
    document.body.appendChild(overlay);
    let cancelled = false;
    overlay.querySelector('.om-cancel').onclick = () => { cancelled = true; overlay.querySelector('.om-cancel').textContent = 'جارٍ الإيقاف…'; };

    const fill = overlay.querySelector('#om-fill');
    const status = overlay.querySelector('#om-status');
    try {
      const buf = await blob.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
      const N = pdf.numPages;
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const isRateErr = (m) => /quota|rate.?limit|exceeded|RESOURCE_EXHAUSTED|429|retry in|too many/i.test(m || '');

      // ابنِ مصفوفة الصفحات من نتيجة سابقة (إن وُجدت) لاستئناف الناقص فقط
      const pages = new Array(N).fill('');
      if (existing && Array.isArray(existing.pageStarts) && existing.text != null) {
        const ps = existing.pageStarts, tx = existing.text;
        for (let i = 0; i < N && i < ps.length; i++) {
          const a = ps[i] ?? 0, e = (ps[i + 1] ?? tx.length);
          pages[i] = (tx.slice(a, e) || '').trim();
        }
      }
      const alreadyDone = pages.filter((p) => p).length;
      let newly = 0, stopError = null;

      for (let n = 1; n <= N; n++) {
        if (cancelled) break;
        if (pages[n - 1]) continue; // صفحة مكتملة سابقاً — تخطَّها (استئناف)
        const remaining = pages.filter((p) => !p).length;
        status.textContent = `استخراج الصفحة ${n} من ${N} (المتبقّي ${remaining})…`;
        let pageOk = false, attempt = 0;
        while (!pageOk && !cancelled) {
          try {
            const page = await pdf.getPage(n);
            const v1 = page.getViewport({ scale: 1 });
            const scale = Math.min(2.2, 1600 / Math.max(v1.width, v1.height)); // دقّة كافية للـOCR دون تضخيم
            const vp = page.getViewport({ scale });
            const canvas = document.createElement('canvas');
            canvas.width = vp.width; canvas.height = vp.height;
            await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp, intent: 'print' }).promise;
            const base64 = canvas.toDataURL('image/jpeg', 0.82).split(',')[1];
            const pageText = await Cloud.aiInvoke({ action: 'ocr', image: base64, mimeType: 'image/jpeg', provider });
            pages[n - 1] = (pageText || '').trim();
            if (pages[n - 1]) newly++;
            pageOk = true;
          } catch (e) {
            const msg = (e && e.message) || 'خطأ في الاتصال';
            if (isRateErr(msg)) {
              // احترام حدّ المعدّل: انتظر الزمن المقترح ثم أعد المحاولة لنفس الصفحة
              attempt++;
              if (attempt > 8) { stopError = msg; break; } // غالباً الحصّة اليومية استُنفدت
              const mm = msg.match(/retry in ([\d.]+)\s*s/i);
              let wait = mm ? Math.ceil(parseFloat(mm[1])) + 2 : 35;
              wait = Math.max(5, Math.min(wait, 65));
              for (let s = wait; s > 0 && !cancelled; s--) {
                status.textContent = `تجاوزتَ حدّ الطلبات المؤقّت — إعادة المحاولة بعد ${s}ث (صفحة ${n}/${N})`;
                await sleep(1000);
              }
            } else {
              console.error('ocr page', n, e);
              stopError = msg; break; // خطأ حقيقي (اتصال/دالة) — أوقف
            }
          }
        }
        if (stopError || !pageOk) break;
        fill.style.width = Math.round((pages.filter((p) => p).length / N) * 100) + '%';
        await sleep(400); // تباعد لطيف يقلّل ملامسة حدّ المعدّل
      }
      try { await pdf.destroy(); } catch {}
      overlay.remove(); // أغلق نافذة التقدّم

      // أعد بناء النص والفهارس من كل الصفحات (المكتمِلة قديماً + الجديدة)
      let text = ''; const pageStarts = [];
      for (let i = 0; i < N; i++) { pageStarts.push(text.length); text += pages[i] + '\n\n'; }
      const filled = pages.filter((p) => p).length;

      // لا نحفظ نتيجة فارغة (كي لا يعلَق الكتاب في حالة «مُستخرَج لكن بلا نص»)
      if (!filled) {
        if (stopError && isRateErr(stopError)) {
          await uiConfirm(
            'تجاوزتَ حصّة Gemini المجانية (٢٠ طلباً في الدقيقة لكل مفتاح، وحدّ يومي محدود). كل صفحة تعادل طلباً واحداً.\nانتظر قليلاً ثم أعد المحاولة (سيُكمل الناقص)، أو أضِف عدة مفاتيح لمضاعفة الحصّة.',
            { title: 'تجاوزتَ حصّة الاستخراج', okText: 'حسناً', cancelText: 'إغلاق', icon: '⏳' });
        } else if (stopError) {
          await uiConfirm(
            `تعذّر استخراج النص: ${stopError}\n\nإن تكرّر، فتأكّد أن دالة الذكاء «ai» في Supabase محدّثة بإجراء الاستخراج (OCR).`,
            { title: 'فشل الاستخراج', okText: 'حسناً', cancelText: 'إغلاق', icon: '⚠️' });
        } else {
          toast('لم يُعثر على نص واضح في الصفحات — قد تكون جودة المسح منخفضة');
        }
        return;
      }
      // احفظ ما استُخرج (كامل أو جزئي)
      await Store.saveFulltext(id, { text, pageStarts, ocr: true });
      if (window.Cloud && Cloud.isSignedIn && Cloud.isSignedIn()) Cloud.pushBook(id); // زامِن نص الـOCR لبقية الأجهزة
      const missing = N - filled;
      // لم تُضَف أي صفحة بسبب خطأ (لا مجرّد تجاوز حصّة) → وضّح السبب بدل «حُفظ المستخرَج»
      if (newly === 0 && stopError && !isRateErr(stopError)) {
        await uiConfirm(
          `لم تُضَف صفحات جديدة بسبب خطأ من خدمة الذكاء:\n«${stopError}»\n\nإن كان بسبب مفتاح أضفته حديثاً، فتأكّد من صحّته وأن السرّ GEMINI_API_KEYS بصيغة: مفتاح1,مفتاح2 بلا مسافات، ثم أعد نشر دالة ai. (المُستخرَج سابقاً ${filled} صفحة محفوظ.)`,
          { title: 'تعذّرت إضافة صفحات', okText: 'حسناً', cancelText: 'إغلاق', icon: '⚠️' });
        return;
      }
      const okText = missing > 0
        ? `اكتمل ${filled} من ${N} صفحة (أُضيفت ${newly} هذه المرة). بقيت ${missing} صفحة ناقصة${stopError && isRateErr(stopError) ? ' — تجاوزتَ الحصّة' : ''}. أعد الاستخراج لاحقاً لإكمالها (سيُكمل الناقص فقط).`
        : `اكتمل استخراج كل الصفحات (${N}) ✓ صار متاحاً للبحث والتلخيص والقاموس والقراءة الصوتية.`;
      const make = await uiConfirm(
        `${okText}\nهل تنشئ منه نسخة نصّية مستقلّة تقرأها وتنسّقها بكامل المميزات؟`,
        { title: missing > 0 ? 'حُفظ المستخرَج' : 'اكتمل استخراج النص', okText: '📄 أنشئ نسخة نصية', cancelText: 'لاحقاً', icon: missing > 0 ? '⏳' : '✅' });
      if (make) createTextFromOcr(id, true);
    } catch (e) {
      console.error('ocr', e);
      toast('تعذّر الاستخراج: ' + ((e && e.message) || 'خطأ'));
    } finally { overlay.remove(); }
  }

  /* ═══ الاستخراج على الجهاز (Tesseract) — طابور يعمل في الخلفية ═══
     يكمل الصفحات الناقصة فقط، ويحفظ كل ١٥ ثانية (فلا يضيع شيء إن أُغلق التطبيق)،
     ويكتب النتيجة بصيغة استخراج Gemini نفسها، فتعمل معها كل الميزات ومزامنتها. */
  const localOcrOk = () => !!(window.LocalOCR && window.Cloud && Cloud.canOpt && Cloud.canOpt('ocr_local'));
  const ocrQ = { list: [], running: null, cancel: false, batch: 0 };
  const fmtSec = (s) => (s < 90 ? Math.max(1, Math.round(s)) + ' ثانية' : fmtDuration(s));
  // كتاب PDF بلا نص حقيقي (صفحات مصوّرة)
  const isScannedText = (ft) => (ft.text || '').replace(/\s+/g, '').length < Math.max(1, (ft.pageStarts || []).length) * 25;
  // يستحق الاستخراج بالتعرّف الضوئي: مصوّر بلا نص، أو نصّه مشوّه من المصدر (أُصلح جزئياً فقط)
  const needsOcr = (ft) => !!ft && (!ft.ocr || !!ft.live) && (isScannedText(ft) || !!ft.garbled); // live: قراءة حيّة جزئية

  async function localOcrRun(id, { fresh, cancelled, onProgress }) {
    let blob = await Store.getPayload(id);
    if (!blob && window.Cloud) { onProgress({ phase: 'تنزيل ملف الكتاب…' }); await Cloud.ensurePayload(id); blob = await Store.getPayload(id); }
    if (!(blob instanceof Blob)) throw new Error('تعذّر تحميل ملف الكتاب');
    const existing = fresh ? null : await Store.getFulltext(id);
    const pdf = await pdfjsLib.getDocument({ data: await blob.arrayBuffer() }).promise;
    const N = pdf.numPages;
    const pages = new Array(N).fill('');
    if (existing && existing.ocr && Array.isArray(existing.pageStarts) && existing.text != null) {
      const ps = existing.pageStarts, tx = existing.text;
      for (let i = 0; i < N && i < ps.length; i++) pages[i] = (tx.slice(ps[i] ?? 0, ps[i + 1] ?? tx.length) || '').trim();
    }
    const todo = [];
    for (let i = 0; i < N; i++) if (!pages[i]) todo.push(i + 1);
    const filledNow = () => pages.filter((p) => p).length;
    const save = async () => {
      let text = ''; const pageStarts = [];
      for (let i = 0; i < N; i++) { pageStarts.push(text.length); text += pages[i] + '\n\n'; }
      await Store.saveFulltext(id, { text, pageStarts, ocr: true, engine: 'tesseract' });
    };
    const workers = await LocalOCR.init((s) => onProgress({ phase: s }));
    const t0 = performance.now();
    let next = 0, done = 0, confSum = 0, lastSave = Date.now(), sample = '', sampleConf = -1;
    onProgress({ done: 0, total: todo.length, N, filled: filledNow(), sec: 0 });
    const worker = async () => {
      while (next < todo.length && !cancelled()) {
        const n = todo[next++];
        try {
          const r = await LocalOCR.recognizePage(pdf, n);
          pages[n - 1] = r.text;
          confSum += r.confidence;
          if (r.text.length > 200 && r.confidence > sampleConf) { sample = r.text; sampleConf = r.confidence; } // أوضح صفحة كعيّنة
        } catch (e) { console.warn('ocr-local page', n, e); }
        done++;
        onProgress({ done, total: todo.length, N, filled: filledNow(), sec: (performance.now() - t0) / 1000 });
        if (Date.now() - lastSave > 15000) { lastSave = Date.now(); await save(); }
      }
    };
    try { await Promise.all(Array.from({ length: workers }, worker)); }
    finally { try { await pdf.destroy(); } catch {} LocalOCR.release(); }
    if (filledNow()) await save();
    return { N, todo: todo.length, done, filled: filledNow(), sec: (performance.now() - t0) / 1000, conf: done ? confSum / done : 0,
      sample: sample || pages.find((p) => p.length > 80) || '', workers, cancelled: cancelled() && done < todo.length };
  }

  function ocrEnqueue(ids, { fresh = false, report = false } = {}) {
    let added = 0;
    for (const id of ids) {
      if ((ocrQ.running && ocrQ.running.id === id) || ocrQ.list.some((j) => j.id === id)) continue;
      ocrQ.list.push({ id, fresh, report }); added++;
    }
    if (!report && added > 1) ocrQ.batch += added;
    drawOcrChip();
    if (!ocrQ.running) ocrPump();
    return added;
  }
  async function ocrPump() {
    let batchDone = 0;
    while (ocrQ.list.length) {
      const job = ocrQ.running = ocrQ.list.shift();
      ocrQ.cancel = false;
      const b = books.find((x) => x.id === job.id) || (await Store.getBook(job.id));
      job.title = (b && b.title) || '';
      drawOcrChip(); drawOcrModal();
      try {
        job.res = await localOcrRun(job.id, { fresh: job.fresh, cancelled: () => ocrQ.cancel, onProgress: (p) => { job.p = p; drawOcrChip(); drawOcrModal(); } });
        if (job.res.filled && window.Cloud && Cloud.isSignedIn && Cloud.isSignedIn()) Cloud.pushBook(job.id); // زامِن النص لبقية الأجهزة
        lastDeep = null; // نطاق البحث السابق لم يعد صالحاً
      } catch (e) {
        job.err = (e && e.message) || 'خطأ';
        console.error('ocr-local', e);
        if (window.Telemetry) Telemetry.report('ocr_local', job.err);
      }
      ocrQ.running = null;
      closeOcrModal();
      if (job.report) showOcrReport(job);
      else if (job.err) toast(`تعذّرت فهرسة «${job.title}»: ${job.err}`);
      else if (!job.res.cancelled) batchDone++;
      if (ocrQ.stopAll) { ocrQ.list = []; ocrQ.stopAll = false; }
    }
    if (batchDone) toast(`✓ فُهرس ${batchDone} كتاب مصوّر — صار يظهر في البحث داخل الكتب`, 'gold');
    ocrQ.batch = 0;
    drawOcrChip();
  }
  function ocrStatusText(job) {
    const p = job && job.p;
    if (!p) return 'جارٍ التحضير…';
    if (p.phase) return p.phase;
    const per = p.done ? p.sec / p.done : 0;
    const eta = per * (p.total - p.done);
    return `الصفحة ${p.filled} من ${p.N}` + (per ? ` · ${per.toFixed(1)} ث للصفحة` : '') + (p.done && p.total > p.done ? ` · متبقٍّ نحو ${fmtSec(eta)}` : '');
  }
  const ocrPct = (job) => (job && job.p && job.p.N ? Math.round((job.p.filled / job.p.N) * 100) : 0);
  // شارة صغيرة تبقى ظاهرة أثناء الفهرسة في الخلفية
  function drawOcrChip() {
    let chip = document.getElementById('ocr-chip');
    const job = ocrQ.running;
    if (!job || document.querySelector('.ocr-modal.local')) { if (chip) chip.remove(); return; }
    if (!chip) {
      chip = document.createElement('div');
      chip.id = 'ocr-chip'; chip.className = 'ocr-chip'; chip.setAttribute('role', 'status');
      chip.innerHTML = '<button class="oc-open" aria-label="عرض تقدّم الاستخراج"><span class="oc-ico">🔤</span><span class="oc-t"></span><span class="oc-p"></span></button><button class="oc-stop" aria-label="إيقاف الاستخراج" title="إيقاف (يُحفظ ما اكتمل)">⏹</button>';
      document.body.appendChild(chip);
      chip.querySelector('.oc-open').onclick = openOcrModal;
      chip.querySelector('.oc-stop').onclick = () => { ocrQ.cancel = true; ocrQ.stopAll = true; chip.querySelector('.oc-t').textContent = 'جارٍ الإيقاف…'; };
    }
    const left = ocrQ.list.length;
    chip.querySelector('.oc-t').textContent = `«${(job.title || '').slice(0, 40)}»` + (left ? ` (+${left})` : '');
    chip.querySelector('.oc-p').textContent = job.p && job.p.N ? ocrPct(job) + '٪' : '…';
  }
  function openOcrModal() {
    if (!ocrQ.running) return;
    document.querySelectorAll('.ocr-modal').forEach((m) => m.remove());
    const overlay = document.createElement('div');
    overlay.className = 'ocr-modal local';
    overlay.innerHTML = `
      <div class="om-box" role="dialog" aria-label="استخراج النص على الجهاز">
        <h3>🔤 استخراج نص «<span class="om-title"></span>»</h3>
        <p class="om-hint">على جهازك بمحرّك Tesseract — مجاني بلا مفتاح ولا إنترنت بعد تحميل المحرّك. يمكنك إخفاء هذه النافذة ومتابعة القراءة؛ يستمرّ الاستخراج في الخلفية ويُحفظ أولاً بأول.</p>
        <div class="om-bar"><i id="om-fill" style="width:0%"></i></div>
        <div class="om-status" id="om-status"></div>
        <div class="om-actions"><button class="om-bg">↙ تابع في الخلفية</button><button class="om-cancel">إيقاف</button></div>
      </div>`;
    document.body.appendChild(overlay);
    overlay.querySelector('.om-bg').onclick = () => { overlay.remove(); drawOcrChip(); };
    overlay.querySelector('.om-cancel').onclick = (e) => { ocrQ.cancel = true; e.target.textContent = 'جارٍ الإيقاف…'; };
    drawOcrChip(); drawOcrModal();
  }
  function drawOcrModal() {
    const m = document.querySelector('.ocr-modal.local'); const job = ocrQ.running;
    if (!m || !job) return;
    m.querySelector('.om-title').textContent = job.title || '';
    m.querySelector('#om-fill').style.width = ocrPct(job) + '%';
    m.querySelector('#om-status').textContent = ocrStatusText(job);
  }
  const closeOcrModal = () => document.querySelectorAll('.ocr-modal.local').forEach((m) => m.remove());
  async function showOcrReport(job) {
    const r = job.res;
    if (job.err || !r) {
      return uiConfirm(`تعذّر الاستخراج على الجهاز: ${job.err || 'خطأ غير معروف'}`, { title: 'فشل الاستخراج', okText: 'حسناً', cancelText: 'إغلاق', icon: '⚠️' });
    }
    if (!r.todo) return toast('كل صفحات هذا الكتاب مستخرجة من قبل ✓');
    const per = r.done ? r.sec / r.done : 0;
    const lines = [
      `${r.cancelled ? '⏸ أُوقف' : '✅ اكتمل'}: ${r.filled} من ${r.N} صفحة فيها نص.`,
      r.done ? `⏱ ${r.done} صفحة في ${fmtSec(r.sec)} — ${per.toFixed(1)} ث للصفحة (${r.workers} عمليات متوازية على هذا الجهاز).` : '',
      r.done ? `🎯 ثقة المحرّك التقديرية: ${Math.round(r.conf)}٪ — فوق ٤٥٪ يكفي للبحث عادةً.` : '',
      r.sample ? `\nعيّنة من النص:\n«${r.sample.replace(/\n+/g, ' ').slice(0, 280)}…»` : '',
      r.filled ? '\nصار الكتاب يظهر في «📖 داخل الكتب» عند البحث.' : '',
    ].filter(Boolean).join('\n');
    if (!r.filled) return uiConfirm(lines + '\nلم يُعثر على نص — قد تكون الصفحات صوراً بلا كتابة أو جودتها منخفضة.', { title: 'تقرير الاستخراج', okText: 'حسناً', cancelText: 'إغلاق', icon: '🔤' });
    const make = await uiConfirm(lines + '\n\nهل تنشئ منه نسخة نصية؟ (دقّة هذا المحرّك أقل من Gemini، فهو للبحث أنسب منه للقراءة)',
      { title: 'تقرير الاستخراج على الجهاز', okText: '📄 أنشئ نسخة نصية', cancelText: 'لاحقاً', icon: '🔤' });
    if (make) createTextFromOcr(job.id, true);
  }

  // بداية سطر حاشية مرقّمة مثل (١) أو (1) أو [٣]
  const FOOTNOTE_START = /^[(\[（]\s*[\d٠-٩۰-۹]{1,3}\s*[)\]）]/;

  // يفصل كتلة الحواشي/المراجع أسفل الصفحة عن المتن بفاصل زخرفي (يعوّض الخط المفقود في الـOCR)
  function markFootnotes(pageText) {
    const lines = pageText.split('\n');
    let idx = -1;
    // ابحث عن أول سطر حاشية في الجزء السفلي من الصفحة (تجنّباً للإشارات داخل المتن)
    for (let i = Math.max(1, Math.floor(lines.length * 0.4)); i < lines.length; i++) {
      if (FOOTNOTE_START.test(lines[i].trim())) { idx = i; break; }
    }
    if (idx > 0 && !/^[-*_]{3,}$/.test((lines[idx - 1] || '').trim())) lines.splice(idx, 0, '', '---', '');
    return lines.join('\n');
  }

  // يزيل ترويسة/تذييل الصفحة المتكرّر، ويفصل الحواشي عن المتن — اعتماداً على حدود الصفحات
  function stripRepeatedHeaders(text, pageStarts) {
    if (!Array.isArray(pageStarts) || pageStarts.length < 2) return text;
    const pages = [];
    for (let i = 0; i < pageStarts.length; i++) pages.push(text.slice(pageStarts[i] ?? 0, pageStarts[i + 1] ?? text.length));
    const norm = (s) => (s || '').trim();
    // اكتشف الترويسات المتكرّرة (تحتاج عدداً كافياً من الصفحات)
    let headers = new Set();
    if (pages.length >= 4) {
      const cand = (l) => l && l.length <= 45 && !/[.؟!،:»]$/.test(l);
      const count = {};
      for (const p of pages) {
        const lines = p.split('\n').map(norm).filter(Boolean);
        [...new Set([...lines.slice(0, 2), ...lines.slice(-2)])].forEach((l) => { if (cand(l)) count[l] = (count[l] || 0) + 1; });
      }
      const thr = Math.max(3, Math.floor(pages.length * 0.25));
      headers = new Set(Object.entries(count).filter(([, c]) => c >= thr).map(([l]) => l));
    }
    return pages.map((p) => {
      const noHeaders = p.split('\n').filter((l) => !headers.has(norm(l))).join('\n');
      return markFootnotes(noHeaders);
    }).join('\n\n');
  }

  /* ─── إنشاء كتاب نصي من النص المُستخرَج (OCR) ─── */
  async function createTextFromOcr(id, skipConfirm) {
    const b = books.find((x) => x.id === id) || (await Store.getBook(id));
    if (!b) return;
    const ft = await Store.getFulltext(id);
    if (!ft || !(ft.text || '').trim()) {
      return toast('لا يوجد نص مُستخرَج بعد — استخدم «🔎 استخراج النص (OCR)» أولاً');
    }
    const pages = (ft.pageStarts || []).length;
    if (!skipConfirm && !(await uiConfirm(`ستظهر ككتاب نصّي مستقل${pages ? ` (${pages} صفحة)` : ''} بكامل مميزات التنسيق والقراءة، مع بقاء الأصل كما هو.`, { title: 'إنشاء نسخة نصية؟', okText: 'أنشئ النسخة', icon: '📄' }))) return;
    // تنسيق ذكي: أزل الترويسات المتكرّرة، ادمج الأسطر المكسورة، واحتفظ بأرقام الصفحات معزولةً
    const text = autoCleanText(stripRepeatedHeaders(ft.text, ft.pageStarts), true);
    const meta = {
      title: b.title + ' — نص', author: b.author || '', category: b.category || 'أخرى',
      type: 'text', shelves: (b.shelves || []).slice(), sourceId: id,
    };
    if (b.cover) meta.cover = b.cover;
    const newId = await Store.addBook(meta, text);
    if (window.Cloud) Cloud.pushBook(newId);
    await refresh();
    toast('أُنشئت النسخة النصية ✓ يمكنك تنسيقها وتحريرها', 'gold');
    openBook(newId);
  }

  function findHits(text, q, max = 4) {
    const hits = []; let m = null, from = 0;
    while (hits.length < max && (m = ArSearch.find(text, q, from))) {
      const idx = m.index, len = m.length;
      const a = Math.max(0, idx - 45), b2 = Math.min(text.length, idx + len + 55);
      hits.push({ off: idx, len, before: text.slice(a, idx), hit: text.slice(idx, idx + len), after: text.slice(idx + len, b2) });
      from = idx + len;
    }
    return hits;
  }

  /* ─── تجهيز ملفات PDF للبحث (استخراج طبقة النص مرة واحدة لكل جهاز) ───
     طابور واحد يعمل في الخلفية مستقلاً عن كلمة البحث: لا يعيد البحثُ التالي البدءَ من الصفر،
     ونتائج كل كتاب يكتمل تُضاف إلى البحث المعروض تباعاً. */
  const PREP_RETRY = 6 * 3600e3; // كتاب تعذّر تجهيزه (ملف تالف/مفقود) لا يُعاد قبل ٦ ساعات
  const prepFailed = (() => { try { return JSON.parse(localStorage.getItem('midad-prep-failed') || '{}') || {}; } catch { return {}; } })();
  const markPrepFailed = (id) => { prepFailed[id] = Date.now(); try { localStorage.setItem('midad-prep-failed', JSON.stringify(prepFailed)); } catch {} };
  const prepQ = { list: [], running: null, done: 0, total: 0, onBook: null };
  const prepNoText = new Set(); // كتب سحابية بلا نص محفوظ (جُرِّبت هذه الجلسة) — لا تُطلب مع كل بحث
  let prepAllowDownload = false; // أذن المستخدم بتنزيل الكتب غير المنزّلة لأجل البحث (هذه الجلسة)
  // جوال أو اتصال مقتصِد/خلوي: لا ننزّل ملفات الكتب دون إذن
  function meteredNet() {
    const c = navigator.connection;
    if (c && (c.saveData || c.type === 'cellular' || /(^|-)(2g|3g)$/.test(c.effectiveType || ''))) return true;
    try { if (matchMedia('(pointer: coarse)').matches) return true; } catch {}
    return false;
  }
  function prepEnqueue(items) { // items: [{ b, dl }]
    for (const it of items) {
      if (prepQ.running && prepQ.running.b.id === it.b.id) continue;
      const ex = prepQ.list.find((j) => j.b.id === it.b.id);
      if (ex) { ex.dl = ex.dl || it.dl; continue; }
      prepQ.list.push(it); prepQ.total++;
    }
    prepPump();
  }
  async function prepOne(b, dl) {
    if ((await Store.getPayload(b.id)) == null) {
      if (!window.Cloud) return null;
      // نص الـOCR المحفوظ في السحابة يكفي للبحث — طلب صغير بلا تنزيل الملف
      try { await Cloud.ensurePayload(b.id, { quiet: true, textOnly: !dl }); } catch {}
      const ft = await Store.getFulltext(b.id);
      if (ft) return ft;
      if (!dl) { prepNoText.add(b.id); return 'deferred'; }
      if ((await Store.getPayload(b.id)) == null) { if (navigator.onLine) markPrepFailed(b.id); return null; }
    }
    const rec = await extractPdfText(b.id);
    if (!rec && navigator.onLine) markPrepFailed(b.id);
    return rec;
  }
  async function prepPump() {
    if (prepQ.running) return;
    while (prepQ.list.length) {
      const job = prepQ.running = prepQ.list.shift();
      let rec = null;
      try { rec = await prepOne(job.b, job.dl); } catch (e) { console.warn('prep', e); }
      prepQ.done++;
      prepQ.running = null;
      if (rec && rec !== 'deferred') lastDeep = null; // كتاب جديد صار قابلاً للبحث
      try { if (prepQ.onBook) prepQ.onBook(job.b, rec); } catch {}
    }
    prepQ.done = prepQ.total = 0;
    try { if (prepQ.onBook) prepQ.onBook(null, null); } catch {}
  }

  async function deepSearch(q) {
    const token = ++deepToken;
    const live = () => token === deepToken;
    const panel = $('#deep-results'), list = $('#deep-list');
    const scopeInfo = searchScope(), pool = scopeInfo.list;
    { const h = panel.querySelector('h3'); if (h) h.textContent = scopeInfo.label ? `📖 داخل «${scopeInfo.label}»` : '📖 داخل الكتب'; }

    // صنّف ملفات PDF: مفهرسة، تحتاج تجهيزاً (منزّلة أو في السحابة فقط)، مصوّرة بلا نص
    const watchScanned = localOcrOk();
    const needLocal = [], needRemote = [], scanned = [];
    const now = Date.now();
    for (const b of pool) {
      if (b.type !== 'pdf') continue;
      const ft = await upgradeFulltext(b.id, await Store.getFulltext(b.id));
      if (ft) { if (watchScanned && needsOcr(ft)) scanned.push(b); continue; }
      if (now - (prepFailed[b.id] || 0) < PREP_RETRY) continue;
      ((await Store.getPayload(b.id)) != null ? needLocal : needRemote).push(b);
    }
    if (!live()) return;
    panel.hidden = false;

    // نطاق البحث: عند إطالة نفس الكلمة («الجاح» ← «الجاحظ») لا يمكن أن يطابق
    // كتابٌ لم يطابق الأقصر، فنبحث في نتائج المرّة السابقة فقط.
    let scope = pool;
    if (lastDeep && lastDeep.scope === scopeInfo.id && q.toLowerCase().startsWith(lastDeep.q) && lastDeep.q.length >= 2) {
      const keep = new Set(lastDeep.ids);
      scope = pool.filter((b) => keep.has(b.id));
    }

    // ١) ابحث فوراً في كل ما هو جاهز (بالتوازي بسقف تزامن)
    const slots = new Array(scope.length);
    let next = 0;
    const worker = async () => {
      while (next < scope.length) {
        const i = next++;
        const b = scope[i];
        if (!live()) return;
        let src = null;
        try { src = await searchableOf(b, false); } catch {}
        if (!live()) return;
        if (!src || !src.text) continue;
        const hits = findHits(src.text, q, 4);
        if (hits.length) slots[i] = { book: b, src, hits };
      }
    };
    await Promise.all(Array.from({ length: Math.min(8, scope.length) }, worker));
    if (!live()) return;
    const results = slots.filter(Boolean);
    const order = new Map(pool.map((b, i) => [b.id, i]));

    // ٢) جهّز الباقي في الخلفية: المنزّل دائماً، وغير المنزّل فقط على اتصال غير مقتصِد أو بإذن
    const canDl = prepAllowDownload || !meteredNet();
    let deferred = needRemote.filter((b) => !canDl && prepNoText.has(b.id));
    const draw = () => {
      if (!live()) return;
      results.sort((a, b) => order.get(a.book.id) - order.get(b.book.id));
      const total = results.reduce((n, r) => n + r.hits.length, 0);
      $('#deep-count').textContent = total ? `${total} نتيجة في ${results.length} كتاب` : '';
      const busyPrep = !!(prepQ.running || prepQ.list.length);
      let h = '';
      if (busyPrep) {
        const pct = prepQ.total ? Math.round((prepQ.done / prepQ.total) * 100) : 0;
        h += `<div class="deep-prep">⏳ تجهيز ${prepQ.total - prepQ.done} كتاب PDF للبحث (مرة واحدة على هذا الجهاز)… تظهر نتائجها هنا تباعاً<div class="di-bar"><i style="width:${pct}%"></i></div></div>`;
      } else if (deferred.length) {
        h += `<div class="deep-prep"><span>📥 ${deferred.length === 1 ? 'كتاب PDF واحد غير منزّل على هذا الجهاز لم يدخل' : deferred.length + ' كتب PDF غير منزّلة على هذا الجهاز لم تدخل'} البحث بعد.</span><button type="button" data-a="dl">نزّلها وجهّزها</button></div>`;
      }
      const busyOcr = new Set([...(ocrQ.running ? [ocrQ.running.id] : []), ...ocrQ.list.map((j) => j.id)]);
      const scanIds = scanned.map((b) => b.id).filter((x) => !busyOcr.has(x));
      if (scanIds.length) h += `<div class="deep-scanned"><span>📷 ${scanIds.length === 1 ? 'كتاب واحد مصوّر أو نصّه مشوّه من المصدر لا يدخله' : scanIds.length + ' كتب مصوّرة أو نصّها مشوّه من المصدر لا يدخلها'} البحث جيداً بعد.</span><button type="button" data-a="ocr">🔤 فهرسها على الجهاز</button></div>`;
      if (results.length) {
        h += results.map((r) => `
      <div class="deep-book">
        <div class="deep-book-title">${esc(r.book.title)}<span class="db-badge">${r.book.type === 'pdf' ? 'PDF' : 'نص'}${r.book.author ? ' · ' + esc(r.book.author) : ''}</span></div>
        ${r.hits.map((hh) => {
          let loc = '';
          if (r.book.type === 'pdf' && r.src.pageStarts) {
            let pg = 1; for (let k = 0; k < r.src.pageStarts.length; k++) if (r.src.pageStarts[k] <= hh.off) pg = k + 1;
            loc = `<span class="dh-loc">ص ${pg}</span>`;
          }
          return `<button class="deep-hit" data-bid="${r.book.id}" data-off="${hh.off}">…${esc(snippetClean(hh.before))}<b>${esc(hh.hit)}</b>${esc(snippetClean(hh.after))}…${loc}</button>`;
        }).join('')}
      </div>`).join('');
      } else if (!busyPrep) {
        h += `<div class="deep-indexing">لا توجد نتائج داخل الكتب عن «${esc(q)}»</div>`;
      }
      list.innerHTML = h;
      const dlBtn = list.querySelector('[data-a="dl"]');
      if (dlBtn) dlBtn.onclick = () => {
        prepAllowDownload = true;
        const items = deferred.map((b) => ({ b, dl: true }));
        deferred = [];
        prepEnqueue(items);
        draw();
      };
      const ocrBtn = list.querySelector('[data-a="ocr"]');
      if (ocrBtn) ocrBtn.onclick = () => {
        const n = ocrEnqueue(scanIds, { report: false });
        scanned.length = 0;
        draw();
        toast(n ? 'بدأت الفهرسة في الخلفية — تابع استعمال التطبيق، وتظهر النتائج في البحث حين تكتمل' : 'هذه الكتب في الطابور أصلاً');
      };
      list.querySelectorAll('.deep-hit').forEach((btn) => {
        btn.onclick = () => {
          const r = results.find((x) => x.book.id === btn.dataset.bid);
          if (!r) return;
          const b = r.book, off = +btn.dataset.off, rec = r.src;
          if (b.type === 'pdf') {
            let pg = 1; for (let k = 0; k < rec.pageStarts.length; k++) if (rec.pageStarts[k] <= off) pg = k + 1;
            openBook(b.id, { page: pg });
          } else {
            const phrase = normSpace(rec.text.substr(off, 40)).replace(/^#+\s*/, '');
            openBook(b.id, { find: phrase });
          }
        };
      });
    };

    let drawT = null;
    prepQ.onBook = (b, rec) => {
      if (!live()) return;
      if (b && rec === 'deferred') deferred.push(b);
      else if (b && rec && rec.text) {
        if (watchScanned && needsOcr(rec)) scanned.push(b);
        if (order.has(b.id) && !results.some((r) => r.book.id === b.id)) {
          const hits = findHits(rec.text, q, 4);
          if (hits.length) results.push({ book: b, src: rec, hits });
        }
      }
      if (!b) { // انتهى الطابور: صار بالإمكان تضييق البحث التالي بأمان
        lastDeep = { q: q.toLowerCase(), ids: results.map((r) => r.book.id), scope: scopeInfo.id };
        clearTimeout(drawT); draw(); return;
      }
      clearTimeout(drawT); drawT = setTimeout(draw, 250); // ارسم دفعةً لا مع كل كتاب
    };

    const items = [...needLocal.map((b) => ({ b, dl: true })), ...needRemote.filter((b) => !deferred.includes(b)).map((b) => ({ b, dl: canDl }))];
    const queued = items.length || prepQ.running || prepQ.list.length;
    lastDeep = queued ? null : { q: q.toLowerCase(), ids: results.map((r) => r.book.id), scope: scopeInfo.id };
    if (items.length) prepEnqueue(items); // قبل الرسم: كي يظهر شريط التجهيز لا «لا توجد نتائج»
    draw();
  }

  /* ─── البحث في التظليلات والملاحظات عبر كل الكتب ───
     يغطّي ما لا يغطّيه البحث داخل النصّ: كلامك أنت — نصّ التظليل وتعليقك عليه
     وملاحظات صفحات الـPDF. كل نتيجة تقفز إلى موضعها بالضبط. */
  const NOTE_KINDS = {
    hl:   { icon: '🖍', label: 'تظليل' },
    phl:  { icon: '🖍', label: 'تظليل PDF' },
    note: { icon: '📝', label: 'ملاحظة صفحة' },
  };

  // يجمع عناصر قابلة للبحث من حالة كتاب واحد
  function annotationsOf(b, st) {
    const out = [];
    for (const h of (st.highlights || [])) out.push({ kind: 'hl', id: h.id, text: h.text || '', note: h.note || '', at: h.at || 0, jump: { find: normSpace(h.text || '').slice(0, 60) } });
    for (const h of (st.pdfHighlights || [])) out.push({ kind: 'phl', id: h.id, text: h.text || '', note: h.note || '', at: h.at || 0, page: h.page, jump: { page: h.page } });
    for (const n of (st.pageNotes || [])) out.push({ kind: 'note', id: n.id, text: '', note: n.note || '', at: n.at || 0, page: (n.page || 0) + 1, jump: { page: (n.page || 0) + 1 } });
    return out.map((a) => ({ ...a, book: b }));
  }

  async function notesSearch(q) {
    const token = ++notesToken;
    const panel = $('#notes-results'), list = $('#notes-list');
    const needle = q.toLowerCase();
    const found = [];
    // الحالات محمّلة أصلاً في الذاكرة من refresh() — لا داعي لقراءة القرص لكل كتاب
    const nScope = searchScope();
    { const h = panel.querySelector('h3'); if (h) h.textContent = nScope.label ? `✍️ تظليلاتك في «${nScope.label}»` : '✍️ تظليلاتك وملاحظاتك'; }
    for (const b of nScope.list) {
      const st = states[b.id];
      if (!st) continue;
      for (const a of annotationsOf(b, st)) {
        if (ArSearch.test(a.text + ' ' + a.note, q)) found.push(a);
      }
    }
    if (token !== notesToken) return;
    if (token !== notesToken) return;
    if (!found.length) { panel.hidden = true; return; }
    found.sort((x, y) => (y.at || 0) - (x.at || 0)); // الأحدث أولاً
    const shown = found.slice(0, 60);
    panel.hidden = false;
    $('#notes-count').textContent = `${found.length} نتيجة` + (found.length > shown.length ? ` (تُعرض ${shown.length})` : '');

    // يُبرز موضع الكلمة داخل مقتطف قصير
    const mark = (s2) => {
      const t = snippetClean(s2 || '');
      if (!t) return '';
      const f = ArSearch.find(t, q);
      if (!f) return esc(t.slice(0, 120));
      const i = f.index, n = f.length;
      const a = Math.max(0, i - 40), e = Math.min(t.length, i + n + 60);
      return (a > 0 ? '…' : '') + esc(t.slice(a, i)) + '<b>' + esc(t.slice(i, i + n)) + '</b>' + esc(t.slice(i + n, e)) + (e < t.length ? '…' : '');
    };

    list.innerHTML = shown.map((a, i) => {
      const k = NOTE_KINDS[a.kind];
      const loc = a.page ? `<span class="dh-loc">ص ${a.page}</span>` : '';
      const quote = a.text ? `<span class="nh-quote">«${mark(a.text)}»</span>` : '';
      const note = a.note ? `<span class="nh-note">📝 ${mark(a.note)}</span>` : '';
      return `<button class="deep-hit note-hit" data-i="${i}">
        <span class="nh-head">${k.icon} ${esc(a.book.title)}<span class="db-badge">${k.label}</span>${loc}</span>
        ${quote}${note}
      </button>`;
    }).join('');

    list.querySelectorAll('.note-hit').forEach((btn) => {
      btn.onclick = () => { const a = shown[+btn.dataset.i]; openBook(a.book.id, a.jump); };
    });
  }

  function coverHTML(b, extraClass = '') {
    if (b.cover) return `<img class="${extraClass}" src="${b.cover}" alt="" loading="lazy" decoding="async">`;
    const pal = COVER_PALETTES[hashCode(b.id) % COVER_PALETTES.length];
    const orn = ORNAMENTS[hashCode(b.title) % ORNAMENTS.length];
    return `
      <div class="gen-cover ${extraClass}" style="background:
          radial-gradient(140% 100% at 50% 0%, ${pal[0]}, ${pal[1]});
          color:${pal[2]}; border:1px solid ${pal[2]}33">
        <div class="gc-orn">${orn}</div>
        <div class="gc-title">${esc(b.title)}</div>
        <div class="gc-author">${esc(b.author || '')}</div>
      </div>`;
  }

  function hashCode(s) {
    let h = 0;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return h;
  }

  /* ─── صفحة الكتاب + التنقّل بين الكتب + انتقال الغلاف ───
     اختيارية تماماً: في الأسلوب الكلاسيكي (الافتراضي) يبقى النقر على الغلاف يفتح القراءة كما كان،
     وتُفتح الصفحة من «⋯ ← صفحة الكتاب». في أسلوب «الرفوف» يفتح النقر صفحة الكتاب، وعلى الشاشات
     العريضة تُثبَّت لوحةً بجانب الشبكة (قائمة + تفاصيل). */
  const LIB_STYLES = [
    { id: 'classic', label: 'كلاسيكي', hint: 'تصميمك الحالي: النقر على الغلاف يبدأ القراءة' },
    { id: 'shelf', label: 'رفوف وصفحة كتاب', hint: 'رفوف خشبية، والنقر يفتح صفحة الكتاب وتتنقّل بين الكتب بالسحب' },
  ];
  const libStyle = () => { try { return localStorage.getItem('midad-lib-style') === 'shelf' ? 'shelf' : 'classic'; } catch { return 'classic'; } };
  function applyLibStyle(id) {
    const v = id === 'shelf' ? 'shelf' : 'classic';
    if (v === 'shelf') document.documentElement.setAttribute('data-lib-style', 'shelf');
    else document.documentElement.removeAttribute('data-lib-style');
    try { localStorage.setItem('midad-lib-style', v); } catch {}
    if (v !== 'shelf' && bpOpenId && bpDocked()) closeBookPage();
  }
  const reduceMotion = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
  const bpWide = () => innerWidth >= 1100;
  const bpDocked = () => !!(bpEl && bpEl.classList.contains('bp-docked'));

  // يطير الغلاف من مكانه إلى مستطيل آخر (أو إلى وسط الشاشة متلاشياً) — للشعور بأن الكتاب نفسه انتقل
  function flyCover(fromEl, to, { fade = false, dur = 420 } = {}) {
    if (!fromEl || reduceMotion() || !fromEl.animate) return Promise.resolve();
    const a = fromEl.getBoundingClientRect();
    if (!a.width || a.bottom < 0 || a.top > innerHeight) return Promise.resolve();
    let b = to;
    if (to === 'center') { const h = Math.min(innerHeight * 0.62, 560), w = h * (a.width / a.height); b = { left: (innerWidth - w) / 2, top: (innerHeight - h) / 2, width: w, height: h }; }
    if (!b || !b.width) return Promise.resolve();
    const ghost = fromEl.cloneNode(true);
    ghost.removeAttribute('loading');
    Object.assign(ghost.style, { position: 'fixed', left: a.left + 'px', top: a.top + 'px', width: a.width + 'px', height: a.height + 'px', margin: 0, zIndex: 3000, pointerEvents: 'none', borderRadius: '6px 12px 12px 6px', objectFit: 'cover', boxShadow: '0 30px 70px rgba(0,0,0,.55)', transformOrigin: '0 0', inset: 'auto' });
    ghost.style.left = a.left + 'px'; ghost.style.top = a.top + 'px';
    ghost.classList.add('fly-ghost');
    document.body.appendChild(ghost);
    const dx = b.left - a.left, dy = b.top - a.top, sx = b.width / a.width, sy = b.height / a.height;
    const anim = ghost.animate([
      { transform: 'translate(0,0) scale(1,1)', opacity: 1 },
      { transform: `translate(${dx}px,${dy}px) scale(${sx},${sy})`, opacity: fade ? 0 : 1 },
    ], { duration: dur, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' });
    return anim.finished.catch(() => {}).then(() => ghost.remove());
  }
  const coverElOf = (root) => root && root.querySelector('img, .gen-cover');
  const cardCoverOf = (id) => coverElOf(document.querySelector(`.book-card[data-id="${CSS.escape(id)}"] .bk`));

  // فتح القراءة مع انتقال الغلاف (من البطاقة أو من صفحة الكتاب)
  function openBookFx(id, srcEl, target) {
    const p = flyCover(srcEl || cardCoverOf(id), 'center', { fade: true, dur: 460 });
    openBook(id, target);
    return p;
  }

  let bpEl = null, bpOpenId = null, bpList = [], bpHist = false;
  // ترتيب التنقّل = ما تعرضه الشبكة الآن (بعد البحث والتصفية والترتيب)، والسلاسل تُفرد أجزاؤها
  function bpNavList(id) {
    const ids = [];
    for (const it of (curList.length ? curList : visibleBooks())) {
      if (it.__series) { const sr = seriesMap.get(it.__series); if (sr) sr.parts.forEach((p) => ids.push(p.id)); }
      else ids.push(it.id);
    }
    return ids.includes(id) ? ids : [id];
  }
  const agoAr = (t) => {
    if (!t) return '';
    const d = Math.floor((Date.now() - t) / 86400000);
    if (d <= 0) return 'اليوم';
    if (d === 1) return 'أمس';
    if (d === 2) return 'قبل يومين';
    if (d < 11) return `قبل ${d} أيام`;
    if (d < 30) return `قبل ${d} يوماً`;
    const m = Math.round(d / 30);
    if (m === 1) return 'قبل شهر';
    if (m === 2) return 'قبل شهرين';
    if (m < 11) return `قبل ${m} أشهر`;
    if (m < 12) return `قبل ${m} شهراً`;
    const y = Math.round(d / 365);
    return y <= 1 ? 'قبل سنة' : y === 2 ? 'قبل سنتين' : `قبل ${y} سنوات`;
  };
  const countAr = (n, one, two, few, many) => n === 1 ? one : n === 2 ? two : (n >= 3 && n <= 10) ? `${n} ${few}` : `${n} ${many}`;

  function bpCardHTML(b) {
    const st = states[b.id] || Store.blankState(b.id);
    const pct = Math.round((st.pct || 0) * 100);
    const skey = seriesOfBook[b.id], sr = skey ? seriesMap.get(skey) : null;
    const hl = (st.highlights || []).length + (st.pdfHighlights || []).length;
    const notes = (st.highlights || []).filter((h) => h.note).length + (st.pdfHighlights || []).filter((h) => h.note).length + (st.pageNotes || []).length;
    const marks = (st.bookmarks || []).length;
    const readLbl = st.finished ? '📖 اقرأ مجدداً' : pct > 0 ? `📖 اقرأ · ${pct}٪` : '📖 ابدأ القراءة';
    const facts = [
      st.lastRead ? `آخر قراءة ${agoAr(st.lastRead)}` : 'لم تبدأه بعد',
      st.seconds > 59 ? `${fmtDuration(st.seconds)} قراءة` : '',
      st.finished && st.finishedAt ? `أنهيته ${agoAr(st.finishedAt)}` : '',
    ].filter(Boolean).join(' · ');
    const counts = [hl ? countAr(hl, 'تظليل واحد', 'تظليلان', 'تظليلات', 'تظليلاً') : '', notes ? countAr(notes, 'ملاحظة واحدة', 'ملاحظتان', 'ملاحظات', 'ملاحظة') : '', marks ? countAr(marks, 'علامة واحدة', 'علامتان', 'علامات', 'علامة') : ''].filter(Boolean).join(' · ');
    const same = (arr, label) => arr.length ? `<div class="bp-row"><h4>${label}</h4><div class="bp-strip">${arr.slice(0, 14).map((x) => `
        <button class="bp-mini ${x.id === b.id ? 'cur' : ''}" data-go="${x.id}" title="${esc(x.title)}">${coverHTML(x)}${states[x.id] && states[x.id].finished ? '<i>✓</i>' : ''}</button>`).join('')}</div></div>` : '';
    const byAuthor = b.author ? books.filter((x) => x.id !== b.id && x.author && loose(x.author) === loose(b.author) && !(sr && seriesOfBook[x.id] === skey)) : [];
    const A = (act, ico, label, cls = '') => `<button class="bp-act ${cls}" data-act="${act}"><span>${ico}</span>${label}</button>`;
    return `
      <div class="bp-cov">${coverHTML(b)}</div>
      <div class="bp-info">
        <h2>${esc(b.title)}</h2>
        ${b.author ? `<button class="bp-author" data-author="${esc(b.author)}" title="كتب المؤلف في مكتبتك">${esc(b.author)}</button>` : ''}
        <div class="bp-tags">
          ${b.category ? `<span>${esc(b.category)}</span>` : ''}
          <span>${b.type === 'pdf' ? 'PDF' : b.paper ? '📷 ورقي' : 'نص'}</span>
          ${sr ? `<button class="bp-series" data-series="${esc(skey)}">📚 ${esc(partLabelOf(b))} · ${esc(sr.title)}</button>` : ''}
          ${(b.shelves || []).map((s) => `<span>🗂 ${esc(s)}</span>`).join('')}
        </div>
      </div>
      <div class="bp-main-acts">
        <button class="bp-read" data-act="read">${readLbl}</button>
        <button class="bp-fin" data-act="${st.finished ? 'unfinish' : 'finish'}">${st.finished ? '↺ لم أُنهِه' : '✓ أنهيته'}</button>
        <button class="bp-fav ${b.fav ? 'on' : ''}" data-act="fav" title="${b.fav ? 'إزالة من المفضلة' : 'أضف إلى المفضلة'}" aria-label="${b.fav ? 'إزالة من المفضلة' : 'أضف إلى المفضلة'}">${b.fav ? '★' : '☆'}</button>
      </div>
      <div class="bp-prog">
        <div class="bp-bar"><i style="width:${st.finished ? 100 : pct}%"></i></div>
        <div class="bp-facts">${esc(facts)}</div>
        ${counts ? `<div class="bp-facts bp-counts">${esc(counts)}</div>` : ''}
      </div>
      <div class="bp-acts">
        ${A('edit', '✏️', 'تعديل البيانات')}
        ${A('cover', '🖼', 'تغيير الغلاف')}
        ${A('shelves', '🗂', 'الرفوف')}
        ${A('series', '📚', sr ? 'تعديل السلسلة' : 'اجمع في سلسلة')}
        ${b.type === 'pdf' ? A('ocr', '🔎', 'استخراج النص') + A('totext', '📄', 'نسخة نصية') : ''}
        ${b.type === 'text' ? A('pdf', '🖨', 'تصدير PDF') : ''}
        ${A('export', '⬇️', 'تصدير الملاحظات')}
        ${st.finished ? A('card', '🎉', 'بطاقة الإنجاز') : ''}
        ${pct > 0 || st.finished ? A('reset', '↺', 'تصفير التقدّم') : ''}
        ${A('delete', '🗑', 'حذف', 'danger')}
      </div>
      ${sr ? same(sr.parts, '📚 أجزاء السلسلة') : ''}
      ${same(byAuthor, '✍️ للمؤلف نفسه')}`;
  }

  function ensureBookPage() {
    if (bpEl) return bpEl;
    bpEl = document.createElement('div');
    bpEl.className = 'bp-wrap';
    bpEl.hidden = true;
    bpEl.innerHTML = `
      <div class="bp-scrim"></div>
      <section class="bp" role="dialog" aria-modal="true" aria-label="صفحة الكتاب">
        <header class="bp-top">
          <button class="bp-close" title="إغلاق" aria-label="إغلاق">✕</button>
          <span class="bp-pos" aria-live="polite"></span>
          <span class="bp-navs">
            <button class="bp-prev" title="الكتاب السابق" aria-label="الكتاب السابق">›</button>
            <button class="bp-next" title="الكتاب التالي" aria-label="الكتاب التالي">‹</button>
          </span>
        </header>
        <div class="bp-scroll"><div class="bp-card"></div></div>
        <div class="bp-hint">اسحب يميناً أو يساراً للتنقّل بين الكتب</div>
      </section>`;
    document.body.appendChild(bpEl);
    bpEl.querySelector('.bp-close').onclick = () => closeBookPage();
    bpEl.querySelector('.bp-scrim').onclick = () => closeBookPage();
    bpEl.querySelector('.bp-prev').onclick = () => bpStep(-1);
    bpEl.querySelector('.bp-next').onclick = () => bpStep(1);
    bpEl.querySelector('.bp-card').addEventListener('click', bpClick);
    bpEl.addEventListener('keydown', (e) => {
      if (e.target.closest('input,textarea')) return;
      if (e.key === 'Escape') { e.preventDefault(); closeBookPage(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); bpStep(1); }   // من اليمين إلى اليسار: التالي على اليسار
      else if (e.key === 'ArrowRight') { e.preventDefault(); bpStep(-1); }
    });
    // السحب الأفقي بين الكتب (يتبع الإصبع ثم ينزلق)
    const card = bpEl.querySelector('.bp-card');
    let sx = 0, sy = 0, dx = 0, drag = false, lock = '';
    card.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (e.target.closest('.bp-strip')) return; // شريط الأغلفة المصغّرة يتمرّر أفقياً بنفسه
      sx = e.clientX; sy = e.clientY; dx = 0; drag = true; lock = '';
    });
    card.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const mx = e.clientX - sx, my = e.clientY - sy;
      if (!lock) { if (Math.abs(mx) > 12 && Math.abs(mx) > Math.abs(my) * 1.3) lock = 'x'; else if (Math.abs(my) > 12) { lock = 'y'; drag = false; } }
      if (lock !== 'x') return;
      dx = mx;
      if (bpList.length > 1) card.style.transform = `translateX(${dx * 0.9}px) rotate(${dx / 90}deg)`;
      card.style.transition = 'none';
    });
    const end = () => {
      if (!drag) return; drag = false;
      card.style.transition = '';
      if (lock === 'x' && Math.abs(dx) > 70 && bpList.length > 1) { bpStep(dx < 0 ? 1 : -1, dx); return; }
      card.style.transform = '';
    };
    card.addEventListener('pointerup', end);
    card.addEventListener('pointercancel', end);
    // نقرة بعد سحب لا تُعدّ نقراً على زر
    card.addEventListener('click', (e) => { if (Math.abs(dx) > 12) { e.stopPropagation(); e.preventDefault(); dx = 0; } }, true);
    window.addEventListener('resize', () => { if (bpOpenId) bpLayout(); });
    window.addEventListener('popstate', () => {
      if (!bpOpenId || bpDocked()) return;
      // الرجوع من القارئ يعيدنا إلى مدخل الصفحة ⇒ تبقى؛ الرجوع من الصفحة نفسها يغلقها
      if (history.state && history.state.midadBook) return;
      if (window.Reader && Reader.isOpen && Reader.isOpen()) return;
      bpHist = false; closeBookPage(true);
    });
    return bpEl;
  }
  function bpLayout() {
    const docked = libStyle() === 'shelf' && bpWide();
    bpEl.classList.toggle('bp-docked', docked);
    document.documentElement.classList.toggle('bp-has-dock', docked);
  }

  function renderBookPage(dir = 0) {
    const b = books.find((x) => x.id === bpOpenId);
    if (!b) { closeBookPage(); return; }
    const card = bpEl.querySelector('.bp-card');
    const i = bpList.indexOf(b.id);
    bpEl.querySelector('.bp-pos').textContent = bpList.length > 1 ? `${(i + 1).toLocaleString('ar-EG')} من ${bpList.length.toLocaleString('ar-EG')}` : '';
    bpEl.querySelector('.bp-prev').disabled = i <= 0;
    bpEl.querySelector('.bp-next').disabled = i < 0 || i >= bpList.length - 1;
    bpEl.querySelector('.bp-navs').hidden = bpList.length < 2;
    card.innerHTML = bpCardHTML(b);
    const ac = card.querySelector('.bp-strip .cur');
    if (ac) ac.scrollIntoView({ block: 'nearest', inline: 'center' });
    document.querySelectorAll('.book-card.bp-sel').forEach((c) => c.classList.remove('bp-sel'));
    const gc = document.querySelector(`.book-card[data-id="${CSS.escape(b.id)}"]`);
    if (gc) gc.classList.add('bp-sel');
    if (dir && !reduceMotion() && card.animate) {
      card.style.transform = '';
      card.animate([{ transform: `translateX(${dir > 0 ? -60 : 60}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
    }
  }
  function bpStep(d, fromDx) {
    const i = bpList.indexOf(bpOpenId), j = i + d;
    const card = bpEl.querySelector('.bp-card');
    if (i < 0 || j < 0 || j >= bpList.length) { card.style.transform = ''; return; }
    const go = () => { bpOpenId = bpList[j]; bpEl.querySelector('.bp-scroll').scrollTop = 0; renderBookPage(d); };
    if (fromDx && !reduceMotion() && card.animate) {
      card.animate([{ transform: card.style.transform || 'none' }, { transform: `translateX(${d > 0 ? -innerWidth : innerWidth}px)`, opacity: 0 }], { duration: 180, easing: 'ease-in' })
        .finished.then(() => { card.style.transform = ''; go(); }, go);
    } else go();
    if (bpDocked()) { const gc = document.querySelector(`.book-card[data-id="${CSS.escape(bpList[j])}"]`); if (gc) gc.scrollIntoView({ block: 'nearest', behavior: reduceMotion() ? 'auto' : 'smooth' }); }
  }

  async function bpClick(e) {
    const t = e.target.closest('button');
    if (!t) return;
    const id = bpOpenId;
    if (t.dataset.go) { const to = t.dataset.go; if (to !== id) { if (!bpList.includes(to)) bpList = [to]; const d = bpList.indexOf(to) > bpList.indexOf(id) ? 1 : -1; bpOpenId = to; bpEl.querySelector('.bp-scroll').scrollTop = 0; renderBookPage(d); } return; }
    if (t.dataset.author) {
      const si = $('#search-input');
      if (si) { si.value = t.dataset.author; si.dispatchEvent(new Event('input', { bubbles: true })); }
      if (!bpDocked()) closeBookPage();
      return;
    }
    if (t.dataset.series) { const k = t.dataset.series; if (!bpDocked()) closeBookPage(); openSeriesView(k); return; }
    const act = t.dataset.act;
    if (!act) return;
    if (act === 'read') { openBookFx(id, coverElOf(bpEl.querySelector('.bp-cov'))); return; }
    if (act === 'finish' || act === 'unfinish') {
      const st = await Store.getState(id);
      if (act === 'finish') Object.assign(st, { finished: true, pct: 1, finishedAt: st.finishedAt || Date.now(), lastRead: st.lastRead || Date.now() });
      else Object.assign(st, { finished: false, finishedAt: null });
      await Store.saveState(st); if (window.Cloud) Cloud.pushState(id);
      await refresh();
      toast(act === 'finish' ? 'أُضيف إلى ما أنهيته 🎉' : 'عاد إلى قيد القراءة');
      return;
    }
    await cardAction(act, id);
  }

  function openBookPage(id, srcCover) {
    const b = books.find((x) => x.id === id);
    if (!b) return;
    ensureBookPage();
    const wasOpen = !!bpOpenId;
    bpList = bpNavList(id);
    const dir = wasOpen && bpOpenId !== id ? (bpList.indexOf(id) > bpList.indexOf(bpOpenId) ? 1 : -1) : 0;
    bpOpenId = id;
    bpLayout();
    bpEl.hidden = false;
    bpEl.querySelector('.bp-scroll').scrollTop = 0;
    renderBookPage(dir);
    if (!wasOpen) {
      bpEl.classList.remove('bp-in'); void bpEl.offsetWidth; bpEl.classList.add('bp-in');
      if (!bpDocked()) {
        document.body.style.overflow = 'hidden';
        try { if (!(history.state && history.state.midadBook)) { history.pushState({ midadBook: true }, ''); bpHist = true; } } catch {}
      }
      // الغلاف يطير من البطاقة إلى مكانه في الصفحة
      const dst = coverElOf(bpEl.querySelector('.bp-cov'));
      if (srcCover && dst && !reduceMotion()) {
        dst.style.visibility = 'hidden';
        requestAnimationFrame(() => flyCover(srcCover, dst.getBoundingClientRect(), { dur: 380 }).then(() => { dst.style.visibility = ''; }));
      }
    }
    setTimeout(() => { const f = bpEl.querySelector('.bp-read'); if (f) f.focus({ preventScroll: true }); }, 60);
  }
  function closeBookPage(fromHistory) {
    if (!bpEl || !bpOpenId) return;
    const id = bpOpenId;
    bpOpenId = null;
    bpEl.hidden = true;
    document.documentElement.classList.remove('bp-has-dock');
    document.querySelectorAll('.book-card.bp-sel').forEach((c) => c.classList.remove('bp-sel'));
    if (!(window.Reader && Reader.isOpen && Reader.isOpen())) document.body.style.overflow = '';
    if (fromHistory !== true && bpHist) { bpHist = false; try { if (history.state && history.state.midadBook) history.back(); } catch {} }
    const gc = document.querySelector(`.book-card[data-id="${CSS.escape(id)}"] .bk`);
    if (gc && !reduceMotion()) gc.animate && gc.animate([{ transform: 'scale(1.06)' }, { transform: 'none' }], { duration: 300, easing: 'ease-out' });
  }
  // بعد أي تحديث للمكتبة: الصفحة المفتوحة تعكس الحالة الجديدة (أو تتبع الكتاب الذي فُتح من المبدّل)
  function syncBookPage() {
    if (!bpOpenId || !bpEl) return;
    if (lastOpenedId && lastOpenedId !== bpOpenId && books.some((b) => b.id === lastOpenedId) && !(window.Reader && Reader.isOpen && Reader.isOpen())) {
      bpOpenId = lastOpenedId; bpList = bpNavList(bpOpenId);
    }
    if (!books.some((b) => b.id === bpOpenId)) { closeBookPage(); return; }
    renderBookPage(0);
  }
  // في أسلوب الرفوف على شاشة عريضة: اللوحة الجانبية تعرض آخر كتاب قرأته منذ البداية
  function maybeAutoDock() {
    if (libStyle() !== 'shelf' || !bpWide() || bpOpenId || !books.length) return;
    const last = books.filter((b) => states[b.id] && states[b.id].lastRead).sort((a, b) => states[b.id].lastRead - states[a.id].lastRead)[0] || books[0];
    openBookPage(last.id);
  }
  let lastOpenedId = null;

  /* ─── قائمة خيارات الكتاب ─── */
  function openCardMenu(x, y, id) {
    closeCardMenu();
    const b = books.find((x2) => x2.id === id);
    const menu = document.createElement('div');
    menu.className = 'bc-menu';
    menu.innerHTML = `
      <button data-act="read">📖 قراءة</button>
      <button data-act="page">🪪 صفحة الكتاب</button>
      <button data-act="fav">${b.fav ? '☆ إزالة من المفضلة' : '⭐ أضف إلى المفضلة'}</button>
      <button data-act="shelves">🗂 الرفوف…</button>
      <button data-act="series">📚 ${seriesOfBook[id] ? 'تعديل السلسلة…' : 'اجمع في سلسلة…'}</button>
      ${seriesOfBook[id] ? '<button data-act="unseries">↩ أخرِجه من السلسلة</button>' : ''}
      ${b.type === 'pdf' ? '<button data-act="ocr">🔎 استخراج النص (OCR)</button>' : ''}
      ${b.type === 'pdf' ? '<button data-act="totext">📄 أنشئ نسخة نصية</button>' : ''}
      ${b.type === 'text' ? '<button data-act="pdf">🖨 تصدير PDF</button>' : ''}
      <button data-act="cover">🖼 تغيير الغلاف</button>
      <button data-act="edit">✏️ تعديل البيانات</button>
      ${(states[id] && states[id].finished) ? '<button data-act="card">🎉 بطاقة الإنجاز</button>' : ''}
      <button data-act="export">⬇️ تصدير الملاحظات</button>
      <button data-act="reset">↺ تصفير التقدم</button>
      <button data-act="delete" class="danger">🗑 حذف الكتاب</button>`;
    document.body.appendChild(menu);
    menu.style.top = Math.min(y, innerHeight - menu.offsetHeight - 12) + 'px';
    menu.style.left = Math.min(Math.max(10, x - menu.offsetWidth + 30), innerWidth - menu.offsetWidth - 10) + 'px';
    menu.onclick = (e) => {
      const act = e.target.dataset.act;
      closeCardMenu();
      cardAction(act, id);
    };
    setTimeout(() => document.addEventListener('pointerdown', onDocDown, { once: true }));
    function onDocDown(e) { if (!menu.contains(e.target)) closeCardMenu(); }
  }
  // إجراءات الكتاب (من قائمة ⋯ ومن صفحة الكتاب)
  async function cardAction(act, id) {
    const b = books.find((x2) => x2.id === id);
    if (!b) return;
    {
      if (act === 'read') openBook(id);
      else if (act === 'page') openBookPage(id);
      else if (act === 'fav') { await Store.updateBook(id, { fav: !b.fav }); b.fav = !b.fav; pushMetaOf(id); render(); }
      else if (act === 'series') openSeriesEditor({ seedId: id });
      else if (act === 'unseries') removeFromSeries(id);
      else if (act === 'shelves') openShelvesModal(b);
      else if (act === 'ocr') ocrBook(id);
      else if (act === 'totext') createTextFromOcr(id);
      else if (act === 'pdf') exportPdf(id);
      else if (act === 'cover') changeCover(id);
      else if (act === 'edit') openAddModal(b);
      else if (act === 'card') openFinishCard(id);
      else if (act === 'export') exportNotes(id);
      else if (act === 'reset') {
        const st = await Store.getState(id);
        Object.assign(st, { pct: 0, page: 0, scrollTop: 0, finished: false, seconds: 0 });
        await Store.saveState(st); if (window.Cloud) Cloud.pushState(id); await refresh(); toast('تم تصفير التقدم');
      } else if (act === 'delete') {
        if (await uiConfirm(`سيُحذف «${b.title}» نهائياً مع كل ملاحظاته وتظليلاته.`, { title: 'حذف الكتاب؟', okText: 'احذف', cancelText: 'إلغاء', danger: true })) {
          if (bpOpenId === id) closeBookPage();
          await Store.deleteBook(id); if (window.Cloud) Cloud.deleteBook(id); await refresh(); toast('حُذف الكتاب');
        }
      }
    }
  }
  function closeCardMenu() { document.querySelectorAll('.bc-menu').forEach((m) => m.remove()); }

  /* ─── إدارة رفوف الكتاب ─── */
  function openShelvesModal(b) {
    document.querySelectorAll('.shelf-modal').forEach((m) => m.remove());
    b.shelves = Array.isArray(b.shelves) ? b.shelves : [];
    const overlay = document.createElement('div');
    overlay.className = 'shelf-modal';
    overlay.innerHTML = `
      <div class="sm-box" role="dialog" aria-label="الرفوف">
        <div class="sm-head"><h3>📚 رفوف «${esc(b.title)}»</h3><button class="sm-close" title="إغلاق">✕</button></div>
        <div class="sm-list"></div>
        <div class="sm-add">
          <input type="text" class="sm-input" placeholder="اسم رفّ جديد…" maxlength="40" autocomplete="off">
          <button class="sm-add-btn btn-gold">➕ إنشاء</button>
        </div>
      </div>`;
    document.body.appendChild(overlay);

    const listEl = overlay.querySelector('.sm-list');
    const renderList = () => {
      const shelves = Store.getShelves();
      if (!shelves.length) { listEl.innerHTML = '<div class="sm-empty">لا رفوف بعد — أنشئ رفّك الأول أدناه.</div>'; return; }
      listEl.innerHTML = shelves.map((s) => {
        const on = b.shelves.includes(s);
        return `<label class="sm-row"><input type="checkbox" data-shelf="${esc(s)}" ${on ? 'checked' : ''}><span>${esc(s)}</span><button class="sm-del" data-del="${esc(s)}" title="حذف الرفّ">🗑</button></label>`;
      }).join('');
      listEl.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
        cb.onchange = async () => {
          const name = cb.dataset.shelf;
          if (cb.checked) { if (!b.shelves.includes(name)) b.shelves.push(name); }
          else b.shelves = b.shelves.filter((x) => x !== name);
          await Store.updateBook(b.id, { shelves: b.shelves });
          pushMetaOf(b.id);
          render();
        };
      });
      listEl.querySelectorAll('.sm-del').forEach((btn) => {
        btn.onclick = async (e) => {
          e.preventDefault();
          const name = btn.dataset.del;
          if (!(await uiConfirm(`سيُحذف الرفّ «${name}» فقط — لن تُحذف الكتب.`, { title: 'حذف الرفّ؟', okText: 'احذف الرفّ', danger: true }))) return;
          Store.saveShelves(Store.getShelves().filter((x) => x !== name));
          // أزل العضوية من كل الكتب
          for (const bk of books) {
            if ((bk.shelves || []).includes(name)) {
              bk.shelves = bk.shelves.filter((x) => x !== name);
              await Store.updateBook(bk.id, { shelves: bk.shelves });
              if (window.Cloud) Cloud.pushBook(bk.id);
            }
          }
          if (activeCat === SHELF_PREFIX + name) activeCat = 'الكل';
          renderList(); render();
        };
      });
    };
    renderList();

    const input = overlay.querySelector('.sm-input');
    const addShelf = async () => {
      const name = input.value.trim();
      if (!name) return;
      const shelves = Store.getShelves();
      if (!shelves.includes(name)) { shelves.push(name); Store.saveShelves(shelves); }
      if (!b.shelves.includes(name)) {
        b.shelves.push(name);
        await Store.updateBook(b.id, { shelves: b.shelves });
        if (window.Cloud) Cloud.pushBook(b.id);
      }
      input.value = '';
      renderList(); render();
    };
    overlay.querySelector('.sm-add-btn').onclick = addShelf;
    input.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); addShelf(); } };

    const close = () => overlay.remove();
    overlay.querySelector('.sm-close').onclick = close;
    overlay.onclick = (e) => { if (e.target === overlay) close(); };
    setTimeout(() => input.focus(), 60);
  }

  /* ─── تصدير الملاحظات والتظليلات ───
     لكتاب واحد أو لكل الكتب، بصيغة Word أو PDF أو نص أو Markdown. الكتب النصية مرتّبة حسب
     الفصول (أقرب عنوان يسبق موضع التظليل في النص)، وكتب PDF حسب الصفحات، والملاحظة تحت تظليلها. */
  const HL_NAMES = { '#f6d743': 'أصفر', '#8ce99a': 'أخضر', '#74c0fc': 'أزرق', '#faa2c1': 'وردي' };
  async function collectNotes(ids) {
    const out = [];
    for (const id of ids) {
      const b = books.find((x) => x.id === id) || (await Store.getBook(id));
      if (!b) continue;
      const st = await Store.getState(id);
      const items = [];
      if ((st.highlights || []).length) {
        // موضع كل تظليل في النص ⇒ الترتيب والفصل
        let text = ''; try { const t = await Store.getPayload(id); text = typeof t === 'string' ? t : ''; } catch {}
        const norm = (x) => String(x || '').replace(/\s+/g, ' ').trim();
        const heads = []; // [موضع، عنوان]
        if (text) { const re = /^#{1,3}\s+(.+)$/gm; let m; while ((m = re.exec(text))) heads.push([m.index, norm(m[1])]); }
        const flat = norm(text);
        for (const h of st.highlights) {
          const probe = norm(h.text).slice(0, 40);
          let pos = probe ? text.indexOf(probe) : -1;
          if (pos < 0 && probe) { const fi = flat.indexOf(probe); if (fi >= 0) pos = Math.round(fi * (text.length / Math.max(1, flat.length))); }
          let chapter = '';
          for (const [hp, ht] of heads) { if (pos >= 0 && hp <= pos) chapter = ht; else if (hp > pos) break; }
          items.push({ kind: 'hl', text: h.text || '', note: h.note || '', color: h.color, at: h.at || 0, order: pos >= 0 ? pos : 1e12 + (h.at || 0), chapter });
        }
      }
      for (const h of st.pdfHighlights || []) items.push({ kind: 'hl', text: h.text || '', note: h.note || '', color: h.color, at: h.at || 0, page: h.page, order: (h.page || 0) * 1e6 + (h.at || 0) / 1e7, chapter: '' });
      for (const n of st.pageNotes || []) items.push({ kind: 'note', text: '', note: n.note || '', at: n.at || 0, page: (n.page || 0) + 1, order: ((n.page || 0) + 1) * 1e6 + 5e5, chapter: '' });
      if (!items.length) continue;
      items.sort((a, c) => a.order - c.order);
      out.push({ book: b, items });
    }
    return out;
  }
  function notesToHTML(groups, opts) {
    const date = new Date().toLocaleDateString('ar', { year: 'numeric', month: 'long', day: 'numeric' });
    const title = groups.length === 1 ? `ملاحظاتي على «${groups[0].book.title}»` : 'ملاحظاتي وتظليلاتي';
    let body = `<h1 class="doc-title">${esc(title)}</h1><p class="doc-meta">${groups.length > 1 ? `${groups.length} كتاباً · ` : ''}${groups.reduce((n, g) => n + g.items.length, 0)} عنصراً · ${date}</p>`;
    for (const g of groups) {
      if (groups.length > 1 || g.book.author) body += `<h2 class="bk">${esc(g.book.title)}${g.book.author ? `<span class="au"> — ${esc(g.book.author)}</span>` : ''}</h2>`;
      let curCh = null;
      for (const it of g.items) {
        if (opts.chapters && it.chapter && it.chapter !== curCh) { curCh = it.chapter; body += `<h3 class="ch">${esc(it.chapter)}</h3>`; }
        const page = it.page ? `<span class="pg">ص ${it.page}</span>` : '';
        const when = opts.dates && it.at ? `<span class="dt">${new Date(it.at).toLocaleDateString('ar')}</span>` : '';
        if (it.kind === 'hl') {
          body += `<div class="it"><blockquote style="border-inline-start-color:${esc(it.color || '#d9a94f')}">${esc(it.text.trim())}</blockquote>` +
            (it.note ? `<p class="nt">📝 ${esc(it.note)}</p>` : '') + (page || when ? `<p class="mt">${page}${when}</p>` : '') + `</div>`;
        } else {
          body += `<div class="it"><p class="nt">📝 ${esc(it.note)}</p><p class="mt">${page}${when}</p></div>`;
        }
      }
    }
    const css = `body{font-family:'Noto Naskh Arabic','Amiri','Traditional Arabic','Arial',serif;direction:rtl;text-align:right;color:#2a2233;line-height:1.9;margin:28px 34px;font-size:13pt}
      .doc-title{font-family:'Amiri','Traditional Arabic',serif;font-size:22pt;margin:0 0 2px;color:#5b3d0f}
      .doc-meta{color:#7a7085;font-size:10.5pt;margin:0 0 18px}
      h2.bk{font-family:'Amiri','Traditional Arabic',serif;font-size:17pt;color:#3d2a5c;border-bottom:1.5px solid #d9a94f;padding-bottom:4px;margin:26px 0 10px;page-break-after:avoid}
      h2.bk .au{font-size:12pt;color:#7a7085;font-weight:normal}
      h3.ch{font-size:13.5pt;color:#8a6420;margin:18px 0 6px;page-break-after:avoid}
      .it{margin:0 0 12px;page-break-inside:avoid}
      blockquote{margin:0;padding:4px 12px;border-right:4px solid #d9a94f;border-inline-start:4px solid #d9a94f;background:#faf6ee;font-size:13pt}
      .nt{margin:4px 14px 0 0;color:#3d2a5c}
      .mt{margin:2px 14px 0 0;font-size:9.5pt;color:#9a92ad}
      .pg{margin-inline-end:10px}
      @page{margin:18mm 16mm}`;
    return { title, css, body };
  }
  function notesToText(groups, md) {
    let out = '';
    for (const g of groups) {
      out += md ? `# ${g.book.title}${g.book.author ? ' — ' + g.book.author : ''}\n\n` : `${g.book.title}${g.book.author ? ' — ' + g.book.author : ''}\n${'─'.repeat(40)}\n\n`;
      let curCh = null;
      for (const it of g.items) {
        if (it.chapter && it.chapter !== curCh) { curCh = it.chapter; out += md ? `## ${it.chapter}\n\n` : `【${it.chapter}】\n\n`; }
        const page = it.page ? (md ? ` *(ص ${it.page})*` : ` [ص ${it.page}]`) : '';
        if (it.kind === 'hl') out += (md ? `> ${it.text.trim().replace(/\n+/g, ' ')}${page}\n` : `«${it.text.trim()}»${page}\n`) + (it.note ? `${md ? '\n' : ''}📝 ${it.note}\n` : '') + '\n';
        else out += `📝 ${it.note}${page}\n\n`;
      }
      out += '\n';
    }
    return out.trim() + '\n';
  }
  // تنزيل أو مشاركة ملف (المشاركة الأصلية على الجوال حين تتوفّر)
  async function deliverFile(blob, name) {
    const file = new File([blob], name, { type: blob.type });
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  }

  async function exportNotes(id) {
    // كتب لها ملاحظات (لخيار «كل الكتب»)
    const withNotes = [];
    for (const b of books) { const st = states[b.id] || {}; if ((st.highlights || []).length || (st.pdfHighlights || []).length || (st.pageNotes || []).length) withNotes.push(b.id); }
    if (id && !withNotes.includes(id)) return toast('لا توجد ملاحظات أو تظليلات لهذا الكتاب بعد');
    if (!withNotes.length) return toast('لا توجد ملاحظات أو تظليلات في مكتبتك بعد');
    const one = id ? books.find((x) => x.id === id) : null;
    document.querySelectorAll('.ui-dialog').forEach((m) => m.remove());
    const overlay = document.createElement('div');
    overlay.className = 'ui-dialog';
    overlay.innerHTML = `
      <div class="ud-box exp-box ne-box" role="dialog" aria-modal="true" aria-labelledby="ne-title">
        <div class="ud-icon">📝</div>
        <h3 id="ne-title">تصدير الملاحظات والتظليلات</h3>
        <div class="exp-row"><label>النطاق</label>
          <div class="exp-seg" data-k="scope">
            ${one ? `<button data-v="one" class="on">«${esc(one.title.slice(0, 22))}${one.title.length > 22 ? '…' : ''}»</button>` : ''}
            <button data-v="all" class="${one ? '' : 'on'}">كل الكتب (${withNotes.length})</button>
          </div></div>
        <div class="exp-row"><label>الصيغة</label>
          <div class="exp-seg ne-fmt" data-k="fmt">
            <button data-v="doc" class="on">📄 Word</button><button data-v="pdf">🖨 PDF</button><button data-v="txt">نص</button><button data-v="md">Markdown</button>
          </div></div>
        <label class="exp-check"><input type="checkbox" id="ne-ch" checked><span>رتّبها حسب الفصول (للكتب النصية)</span></label>
        <label class="exp-check"><input type="checkbox" id="ne-dt"><span>اذكر تاريخ كل تظليل</span></label>
        <div class="ud-actions"><button class="ud-cancel">إلغاء</button><button class="ud-ok btn-gold">⬇️ تصدير</button></div>
      </div>`;
    document.body.appendChild(overlay);
    overlay.querySelectorAll('.exp-seg').forEach((seg) => seg.querySelectorAll('button').forEach((btn) =>
      (btn.onclick = () => seg.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === btn)))));
    const close = () => overlay.remove();
    overlay.querySelector('.ud-cancel').onclick = close;
    overlay.onclick = (e) => { if (e.target === overlay) close(); };
    overlay.querySelector('.ud-ok').onclick = async () => {
      const seg = (k) => overlay.querySelector(`.exp-seg[data-k="${k}"] button.on`).dataset.v;
      const scope = seg('scope'), fmt = seg('fmt');
      const opts = { chapters: overlay.querySelector('#ne-ch').checked, dates: overlay.querySelector('#ne-dt').checked };
      // نافذة الطباعة تُفتح فوراً مع النقرة (المتصفحات تحجب النوافذ المفتوحة بعد انتظار)
      const w = fmt === 'pdf' ? window.open('', '_blank') : null;
      if (fmt === 'pdf' && !w) return toast('اسمح بالنوافذ المنبثقة لتصدير PDF ثم أعد المحاولة');
      close();
      const groups = await collectNotes(scope === 'one' ? [id] : withNotes);
      if (!groups.length) { if (w) w.close(); return toast('لا توجد ملاحظات للتصدير'); }
      const base = groups.length === 1 ? `ملاحظات - ${groups[0].book.title}` : 'ملاحظاتي - مِداد';
      const safe = base.replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 80);
      if (fmt === 'txt' || fmt === 'md') {
        const text = notesToText(groups, fmt === 'md');
        await deliverFile(new Blob(['﻿' + text], { type: fmt === 'md' ? 'text/markdown;charset=utf-8' : 'text/plain;charset=utf-8' }), `${safe}.${fmt}`);
      } else {
        const { title, css, body } = notesToHTML(groups, opts);
        if (fmt === 'doc') {
          // Word يفتح HTML بامتداد .doc مباشرة مع حفظ الاتجاه والخطوط
          const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40" dir="rtl" lang="ar"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${css}</style></head><body dir="rtl">${body}</body></html>`;
          await deliverFile(new Blob(['﻿' + html], { type: 'application/msword' }), `${safe}.doc`);
        } else {
          w.document.open();
          w.document.write(`<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>${esc(title)}</title>
            <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Noto+Naskh+Arabic:wght@400;600&display=swap">
            <style>${css}</style></head><body>${body}
            <script>(function(){function go(){setTimeout(function(){window.focus();window.print();},350);}if(document.fonts&&document.fonts.ready){document.fonts.ready.then(go);}else window.onload=go;})();<\/script></body></html>`);
          w.document.close();
          toast('افتحت معاينة الطباعة — اختر «حفظ كـ PDF» 🖨', 'gold');
          return;
        }
      }
      toast(`صُدّرت ${groups.reduce((n, g) => n + g.items.length, 0)} ملاحظة وتظليلاً 📄`, 'gold');
    };
  }

  /* ─── نافذة خيارات تصدير PDF ─── */
  function exportOptions() {
    return new Promise((resolve) => {
      document.querySelectorAll('.ui-dialog').forEach((m) => m.remove());
      const overlay = document.createElement('div');
      overlay.className = 'ui-dialog';
      overlay.innerHTML = `
        <div class="ud-box exp-box" role="dialog" aria-modal="true">
          <div class="ud-icon">🖨</div>
          <h3>خيارات تصدير PDF</h3>
          <div class="exp-row"><label>مقاس الصفحة</label>
            <div class="exp-seg" data-k="size"><button data-v="A4" class="on">A4</button><button data-v="A5">A5 (كتاب)</button><button data-v="Letter">Letter</button></div></div>
          <div class="exp-row"><label>حجم الخط</label>
            <div class="exp-seg" data-k="font"><button data-v="0.9">صغير</button><button data-v="1" class="on">متوسط</button><button data-v="1.12">كبير</button></div></div>
          <label class="exp-check"><input type="checkbox" id="exp-toc" checked><span>فهرس محتويات تلقائي (بأرقام الصفحات)</span></label>
          <label class="exp-check"><input type="checkbox" id="exp-info" checked><span>صفحة معلومات الكتاب</span></label>
          <label class="exp-check"><input type="checkbox" id="exp-pages" checked><span>ترقيم الصفحات</span></label>
          <label class="exp-check"><input type="checkbox" id="exp-drop" checked><span>حرف استهلالي للفصول</span></label>
          <div class="ud-actions"><button class="ud-cancel">إلغاء</button><button class="ud-ok btn-gold">🖨 تصدير</button></div>
        </div>`;
      document.body.appendChild(overlay);
      overlay.querySelectorAll('.exp-seg').forEach((seg) => seg.querySelectorAll('button').forEach((btn) =>
        (btn.onclick = () => seg.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === btn)))));
      const done = (v) => { overlay.remove(); resolve(v); };
      overlay.querySelector('.ud-cancel').onclick = () => done(null);
      overlay.onclick = (e) => { if (e.target === overlay) done(null); };
      overlay.querySelector('.ud-ok').onclick = () => {
        const seg = (k) => overlay.querySelector(`.exp-seg[data-k="${k}"] button.on`).dataset.v;
        done({ size: seg('size'), fontScale: parseFloat(seg('font')),
          toc: overlay.querySelector('#exp-toc').checked, info: overlay.querySelector('#exp-info').checked,
          pageNumbers: overlay.querySelector('#exp-pages').checked, dropcap: overlay.querySelector('#exp-drop').checked });
      };
    });
  }

  /* ─── تصدير الكتاب إلى PDF احترافي (عبر طباعة المتصفح — يدعم العربية بامتياز) ─── */
  async function exportPdf(id) {
    const b = books.find((x) => x.id === id) || (await Store.getBook(id));
    if (!b) return;
    let text = '';
    if (b.type === 'text') { const t = await Store.getPayload(id); text = typeof t === 'string' ? stripImageMarkers(t) : ''; }
    else { const ft = await Store.getFulltext(id); text = (ft && ft.text) || ''; }
    if (!text.trim()) return toast('لا يوجد نص للتصدير (لكتب PDF المصوّرة استخرج النص أولاً)');
    const opts = await exportOptions();
    if (!opts) return;

    let bodyHtml = (window.Reader && Reader.previewHTML) ? Reader.previewHTML(text) : `<p>${esc(text)}</p>`;
    // فهرس المحتويات: أضف مُعرّفات للعناوين وابنِ الفهرس بأرقام صفحات حقيقية (عبر target-counter)
    let tocHtml = '';
    if (opts.toc) {
      const dom = new DOMParser().parseFromString(bodyHtml, 'text/html');
      const heads = [...dom.body.querySelectorAll('h2, h3')];
      heads.forEach((h, i) => (h.id = 'toc' + i));
      if (heads.length) {
        tocHtml = `<div class="toc"><h2 class="toc-h">المحتويات</h2>` + heads.map((h) =>
          `<a class="toc-item ${h.tagName.toLowerCase()}" href="#${h.id}"><span class="toc-txt">${esc(h.textContent)}</span><span class="toc-dots"></span></a>`).join('') + `</div>`;
        bodyHtml = dom.body.innerHTML;
      }
    }
    const w = window.open('', '_blank');
    if (!w) return toast('اسمح بالنوافذ المنبثقة لتصدير PDF ثم أعد المحاولة');
    const title = esc((b.title || 'كتاب').replace(/\s*—\s*نص\s*$/, '')), author = esc(b.author || '');
    const bodyFont = b.font || "'Noto Naskh Arabic', serif";
    const s = Store.getSettings();
    let [paper, ink] = PAPER_THEMES[s.theme] || PAPER_THEMES.sepia;
    if (s.theme === 'custom' && s.customPaper) { paper = s.customPaper; ink = '#2a2114'; }
    const softInk = 'color-mix(in srgb, ' + ink + ' 72%, ' + paper + ')';
    const fs = (13.5 * opts.fontScale).toFixed(1);
    const margin = opts.size === 'A5' ? '15mm 14mm 16mm' : '22mm 20mm 20mm';
    const doc = `<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8">
<title>${title}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="${FONT_LINK}" rel="stylesheet">
<style>
  @page { size: ${opts.size}; margin: ${margin}; }
  ${opts.pageNumbers ? `@page { @bottom-center { content: counter(page); font-family: 'Amiri', serif; color: ${softInk}; font-size: 10pt; } }` : ''}
  @page :first { @bottom-center { content: ''; } }
  * { box-sizing: border-box; }
  html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  html, body { margin: 0; padding: 0; background: ${paper}; }
  body { font-family: ${bodyFont}; color: ${ink}; font-size: ${fs}pt; line-height: 1.95; text-align: justify; direction: rtl; }
  @media screen { body { max-width: 820px; margin: 24px auto; padding: 40px 46px; border-radius: 6px; box-shadow: 0 10px 50px rgba(0,0,0,.25); } }
  .cover { display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; min-height: 84vh; page-break-after: always; }
  .cover .orn { font-family: 'Amiri', serif; font-size: 42pt; color: ${softInk}; margin-bottom: 18pt; }
  .cover h1 { font-family: 'Amiri', serif; font-size: 30pt; font-weight: 700; margin: 0 0 14pt; color: ${ink}; line-height: 1.4; }
  .cover .author { font-size: 15pt; color: ${softInk}; }
  .cover .rule { width: 40%; height: 2px; background: ${softInk}; margin: 20pt auto; opacity: .55; }
  .info-page { min-height: 62vh; display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center; gap: 9pt; page-break-after: always; }
  .info-page .it { font-family: 'Amiri', serif; font-size: 20pt; color: ${ink}; margin-bottom: 6pt; }
  .info-page .il { font-size: 12pt; color: ${softInk}; }
  .toc { page-break-after: always; }
  .toc-h { font-family: 'Amiri', serif; font-size: 20pt; text-align: center; color: ${ink}; margin: 0 0 20pt; page-break-before: avoid; }
  .toc-item { display: flex; align-items: baseline; text-decoration: none; color: ${ink}; margin: 7pt 0; font-size: 12.5pt; }
  .toc-item.h3 { padding-inline-start: 20pt; font-size: 11pt; color: ${softInk}; }
  .toc-dots { flex: 1; border-bottom: 1px dotted ${softInk}; opacity: .5; margin: 0 6pt; transform: translateY(-3px); }
  .toc-item::after { content: target-counter(attr(href), page); font-variant-numeric: tabular-nums; color: ${softInk}; }
  h2 { font-family: 'Amiri', serif; font-size: 21pt; font-weight: 700; text-align: center; margin: 0 0 20pt; color: ${ink}; page-break-before: always; padding-top: 6pt; }
  .book > h2:first-child { page-break-before: avoid; }
  h3 { font-family: 'Amiri', serif; font-size: 15.5pt; margin: 16pt 0 8pt; color: ${ink}; }
  h4 { font-family: 'Amiri', serif; font-size: 13.5pt; margin: 14pt 0 6pt; color: ${ink}; }
  p { margin: 0 0 10pt; orphans: 2; widows: 2; }
  p.center { text-align: center; }
  p.footnote { font-size: .82em; color: ${softInk}; margin: 2pt 0; line-height: 1.6; }
  ${opts.dropcap ? `h2 + p::first-letter, h3 + p::first-letter { font-family: 'Amiri', serif; font-size: 3.1em; float: right; line-height: .78; margin: .04em .14em 0 .12em; color: ${softInk}; font-weight: 700; }` : ''}
  strong { font-weight: 700; } em { font-style: italic; }
  mark, mark.static-hl { background: color-mix(in srgb, ${ink} 18%, transparent); padding: 0 2px; border-radius: 2px; }
  blockquote { margin: 12pt 0; padding: 2pt 14pt; border-inline-start: 3px solid ${softInk}; color: ${softInk}; font-style: italic; }
  ul, ol { margin: 8pt 18pt 8pt 0; padding-inline-start: 12pt; }
  li { margin-bottom: 4pt; }
  hr, hr.orn { border: none; text-align: center; margin: 16pt 0; page-break-inside: avoid; }
  hr::before, hr.orn::before { content: '❦'; color: ${softInk}; font-size: 15pt; }
  .poem { text-align: center; margin: 12pt 0; page-break-inside: avoid; }
  .verse { display: flex; justify-content: center; gap: 8%; margin-bottom: 5pt; font-family: 'Amiri', serif; }
  .verse span { flex: 0 1 42%; } .verse span:first-child { text-align: left; } .verse span:last-child { text-align: right; }
</style></head><body>
  <div class="cover">
    <div class="orn">❁</div>
    <h1>${title}</h1>
    ${author ? `<div class="author">${author}</div>` : ''}
    <div class="rule"></div>
    <div class="author" style="font-size:11pt;opacity:.7">مِداد — مكتبتي الرقمية</div>
  </div>
  ${opts.info ? `<div class="info-page">
    <div class="it">${title}</div>
    ${author ? `<div class="il">تأليف: ${author}</div>` : ''}
    ${b.category ? `<div class="il">التصنيف: ${esc(b.category)}</div>` : ''}
    <div class="il">صُدِّر عبر تطبيق «مِداد»</div>
    <div class="il">${new Date().toLocaleDateString('ar')}</div>
  </div>` : ''}
  ${tocHtml}
  <div class="book">${bodyHtml}</div>
  <script>
    (function(){
      function go(){ setTimeout(function(){ window.focus(); window.print(); }, 350); }
      if (document.fonts && document.fonts.ready) { document.fonts.ready.then(go); setTimeout(go, 2500); }
      else window.onload = go;
    })();
  <\/script>
</body></html>`;
    w.document.open(); w.document.write(doc); w.document.close();
    toast('افتحت معاينة الطباعة — اختر «حفظ كـ PDF» 🖨', 'gold');
  }

  /* ─── الشريط العلوي ─── */
  function wireTopbar() {
    const si = $('#search-input');
    // منع الملء التلقائي للبريد في خانة البحث: تبقى readonly حتى يركّز المستخدم فعلاً
    si.setAttribute('readonly', '');
    const unlock = () => si.removeAttribute('readonly');
    si.addEventListener('focus', unlock);
    si.addEventListener('pointerdown', unlock);
    si.oninput = (e) => {
      query = e.target.value.trim();
      renderGrid();
      clearTimeout(deepTimer);
      if (query.length >= 2) deepTimer = setTimeout(() => { deepSearch(query); notesSearch(query); }, 350);
      else { $('#deep-results').hidden = true; $('#notes-results').hidden = true; notesToken++; lastDeep = null; }
    };
    $('#sort-select').value = sort;
    $('#sort-select').onchange = (e) => {
      sort = e.target.value; renderGrid();
      try { localStorage.setItem('midad-lib-sort', sort); } catch {}
      Store.markSettingsChanged();
    };
    { const tg = $('#view-toggle'); if (tg) { tg.querySelectorAll('button').forEach((b) => { b.classList.toggle('on', b.dataset.view === viewMode); b.onclick = () => setView(b.dataset.view); }); } }
    { const pf = $('#pair-filter'); if (pf) { pf.value = pairView; pf.onchange = (e) => { pairView = e.target.value; try { localStorage.setItem('midad-pairview', pairView); } catch {} renderGrid(); }; } }
    $('#btn-add').onclick = () => openAddModal();
    $('#btn-add-empty').onclick = () => openAddModal();
    { const bd = $('#btn-discover'); if (bd) bd.onclick = () => { if (window.Discover) Discover.open(); }; }
  }

  function fillCategorySelect() {
    $('#meta-category').innerHTML = CATEGORIES.map((c) => `<option>${c}</option>`).join('');
    $('#meta-font').innerHTML = BOOK_FONTS.map((f) => `<option value="${esc(f.css)}">${esc(f.label)}</option>`).join('');
  }

  // طبّق خط الكتاب المختار على المحرّر المباشر والمعاينة (تنسيق حيّ بالخط)
  function applyEditorFont() {
    const f = $('#meta-font') ? $('#meta-font').value : '';
    if (!f) return;
    const rich = $('#fmt-rich'), prev = $('#fmt-preview-pane');
    if (rich) rich.style.fontFamily = f;
    if (prev) prev.style.fontFamily = f;
  }

  /* ─── نافذة اختيار من عدّة خيارات — تُعيد القيمة أو null ─── */
  function uiChoose(message, choices, opts = {}) {
    return new Promise((resolve) => {
      document.querySelectorAll('.ui-dialog').forEach((m) => m.remove());
      const { title = 'اختر', icon = '🔀' } = opts;
      const overlay = document.createElement('div');
      overlay.className = 'ui-dialog';
      overlay.innerHTML = `
        <div class="ud-box" role="dialog" aria-modal="true">
          <div class="ud-icon">${icon}</div>
          <h3>${esc(title)}</h3>
          ${message ? `<p>${esc(message)}</p>` : ''}
          <div class="ud-choices">${choices.map((c, i) =>
            `<button class="ud-choice ${c.recommended ? 'rec' : ''}" data-i="${i}"><b>${esc(c.label)}</b>${c.hint ? `<span>${esc(c.hint)}</span>` : ''}</button>`).join('')}</div>
          <div class="ud-actions"><button class="ud-cancel">إلغاء</button></div>
        </div>`;
      document.body.appendChild(overlay);
      const done = (v) => { overlay.remove(); resolve(v); };
      overlay.querySelectorAll('.ud-choice').forEach((btn) => (btn.onclick = () => done(choices[+btn.dataset.i].value)));
      overlay.querySelector('.ud-cancel').onclick = () => done(null);
      overlay.onclick = (e) => { if (e.target === overlay) done(null); };
    });
  }

  /* ─── نافذة الإضافة / التعديل ─── */
  function wireAddModal() {
    const modal = $('#add-modal');
    modal.querySelectorAll('[data-close]').forEach((b) => (b.onclick = closeAddModal));
    modal.onclick = (e) => { if (e.target === modal) closeAddModal(); };

    $('#add-tabs').querySelectorAll('button').forEach((btn) => {
      btn.onclick = () => {
        $('#add-tabs').querySelectorAll('button').forEach((x) => x.classList.toggle('active', x === btn));
        $('#pane-file').hidden = btn.dataset.tab !== 'file';
        $('#pane-paste').hidden = btn.dataset.tab !== 'paste';
        $('#pane-url').hidden = btn.dataset.tab !== 'url';
      };
    });
    $('#btn-fetch-url').onclick = fetchFromUrl;
    $('#url-input').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); fetchFromUrl(); } };

    const dz = $('#dropzone');
    dz.onclick = () => $('#file-input').click();
    const takeFiles = (files) => {
      files = [...files].filter((f) => /\.(pdf|txt|md|epub)$/i.test(f.name) || f.type === 'application/pdf' || f.type === 'application/epub+zip' || f.type.startsWith('text/'));
      if (!files.length) return toast('الرجاء اختيار ملفات PDF أو TXT');
      if (files.length > 1) { closeAddModal(); bulkImport(files); }
      else handleFile(files[0]);
    };
    $('#file-input').onchange = (e) => { if (e.target.files.length) takeFiles(e.target.files); e.target.value = ''; };
    dz.ondragover = (e) => { e.preventDefault(); dz.classList.add('drag'); };
    dz.ondragleave = () => dz.classList.remove('drag');
    dz.ondrop = (e) => {
      e.preventDefault(); dz.classList.remove('drag');
      if (e.dataTransfer.files.length) takeFiles(e.dataTransfer.files);
    };

    // غلاف مخصص
    $('#btn-cover').onclick = () => $('#cover-input').click();
    $('#cover-input').onchange = async (e) => {
      const f = e.target.files[0];
      e.target.value = '';
      if (!f || !f.type.startsWith('image/')) return;
      pendingCover = await imageToCover(f);
      updateCoverPreview();
      toast('اختير الغلاف ✓');
    };
    // غلاف من رابط
    $('#btn-cover-url').onclick = () => {
      const row = $('#cover-url-row');
      row.hidden = !row.hidden;
      if (!row.hidden) setTimeout(() => $('#cover-url-input').focus(), 60);
    };
    $('#cover-url-go').onclick = fetchCoverFromUrl;
    $('#cover-url-input').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); fetchCoverFromUrl(); } };

    $('#meta-title').oninput = updateCoverPreview;
    $('#meta-author').oninput = updateCoverPreview;
    $('#meta-font').onchange = applyEditorFont;
    $('#btn-save-book').onclick = saveBook;
    // استبدال ملف الكتاب في وضع التعديل
    $('#btn-replace-file').onclick = () => {
      $('#pane-file').hidden = false;
      $('#pane-paste').hidden = true;
      $('#replace-hint').hidden = false;
      $('#file-input').click();
    };
    wireFmtToolbar();
  }

  /* ─── تحويل محتوى المحرّر المباشر (HTML) إلى صيغة الكتاب النصية ─── */
  function richToMarkup(root) {
    const inlineOf = (node) => {
      let s = '';
      node.childNodes.forEach((n) => {
        if (n.nodeType === 3) { s += n.textContent; return; }
        if (n.nodeType !== 1) return;
        const tag = n.tagName.toLowerCase(), inner = inlineOf(n);
        if (tag === 'b' || tag === 'strong') s += inner.trim() ? '**' + inner.trim() + '**' : inner;
        else if (tag === 'i' || tag === 'em') s += inner.trim() ? '_' + inner.trim() + '_' : inner;
        else if (tag === 'mark') s += inner.trim() ? '==' + inner.trim() + '==' : inner;
        else if (tag === 'br') s += '\n';
        else s += inner;
      });
      return s;
    };
    const centered = (el) => (el.style && el.style.textAlign === 'center') || (el.classList && el.classList.contains('center'));
    const blocks = [];
    const walk = (parent) => {
      parent.childNodes.forEach((n) => {
        if (n.nodeType === 3) { const t = n.textContent.trim(); if (t) blocks.push(t); return; }
        if (n.nodeType !== 1) return;
        const tag = n.tagName.toLowerCase();
        // محاذاة عكس buildHTML: h2←«# »، h3←«## »، h4←«### »
        if (tag === 'h1' || tag === 'h2') blocks.push('# ' + inlineOf(n).trim());
        else if (tag === 'h3') blocks.push('## ' + inlineOf(n).trim());
        else if (tag === 'h4') blocks.push('### ' + inlineOf(n).trim());
        else if (tag === 'blockquote') blocks.push('> ' + inlineOf(n).trim());
        else if (tag === 'ul' || tag === 'ol') {
          const p = tag === 'ol' ? '1. ' : '- ';
          const items = [...n.querySelectorAll(':scope > li')].map((li) => p + inlineOf(li).trim()).filter((x) => x.trim() !== p.trim());
          if (items.length) blocks.push(items.join('\n'));
        } else if (tag === 'hr') blocks.push('---');
        else if (n.classList && n.classList.contains('poem')) {
          const vs = [...n.querySelectorAll('.verse')].map((v) => {
            const sp = v.querySelectorAll('span');
            return '/ ' + (sp[0] ? inlineOf(sp[0]).trim() : '') + (sp[1] ? ' | ' + inlineOf(sp[1]).trim() : '');
          });
          if (vs.length) blocks.push(vs.join('\n'));
        } else if (tag === 'p' || tag === 'div') {
          const hasBlockChild = [...n.children].some((c) => /^(H[1-6]|P|DIV|UL|OL|BLOCKQUOTE|HR)$/.test(c.tagName));
          if (hasBlockChild) { walk(n); return; }
          const t = inlineOf(n).trim();
          if (t) blocks.push((centered(n) ? '~ ' : '') + t);
        } else { const t = inlineOf(n).trim(); if (t) blocks.push(t); }
      });
    };
    walk(root);
    return blocks.join('\n\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  // إن كان المحرّر المباشر مفعّلاً، انقل محتواه إلى مربّع النص (مصدر الحفظ)
  function syncRichEditor() {
    const rich = $('#fmt-rich');
    if (rich && !rich.hidden) $('#paste-text').value = richToMarkup(rich);
  }

  /* ─── شريط أدوات تنسيق النص + معاينة + تنظيف ─── */
  function wireFmtToolbar() {
    const ta = $('#paste-text');
    const preview = $('#fmt-preview-pane');
    const refreshPreview = () => { if (!preview.hidden && window.Reader) { preview.innerHTML = Reader.previewHTML(ta.value); applyEditorFont(); } };

    const linePrefix = (prefix) => {
      const val = ta.value, s = ta.selectionStart, e = ta.selectionEnd;
      const lineStart = val.lastIndexOf('\n', s - 1) + 1;
      let lineEnd = val.indexOf('\n', e); if (lineEnd === -1) lineEnd = val.length;
      const block = val.slice(lineStart, lineEnd)
        .split('\n').map((l) => prefix + l.replace(/^(#{1,4}\s+|>\s+|~\s+|[-•]\s+)/, '')).join('\n');
      ta.value = val.slice(0, lineStart) + block + val.slice(lineEnd);
      ta.focus(); ta.setSelectionRange(lineStart, lineStart + block.length);
    };
    const wrap = (a, b, ph) => {
      const val = ta.value, s = ta.selectionStart, e = ta.selectionEnd;
      const sel = val.slice(s, e) || ph;
      ta.value = val.slice(0, s) + a + sel + b + val.slice(e);
      ta.focus(); ta.setSelectionRange(s + a.length, s + a.length + sel.length);
    };
    const insert = (txt) => {
      const val = ta.value, s = ta.selectionStart;
      ta.value = val.slice(0, s) + txt + val.slice(ta.selectionEnd);
      ta.focus(); ta.setSelectionRange(s + txt.length, s + txt.length);
    };

    const rich = $('#fmt-rich');
    const richActive = () => !rich.hidden;
    const setBtn = (name, on) => { const b = $('#fmt-toolbar').querySelector(`[data-fmt="${name}"]`); if (b) b.classList.toggle('on', on); };

    // ── وضع التنسيق المباشر (WYSIWYG) ──
    function enterRich() {
      if (!preview.hidden) doFmt('split'); // أغلق المعاينة الجانبية
      rich.innerHTML = (window.Reader ? Reader.previewHTML(ta.value) : '') || '<p><br></p>';
      ta.hidden = true; preview.hidden = true; rich.hidden = false;
      applyEditorFont();
      setBtn('rich', true);
      setTimeout(() => rich.focus(), 30);
    }
    function exitRich() {
      ta.value = richToMarkup(rich);
      rich.hidden = true; ta.hidden = false;
      setBtn('rich', false);
      ta.focus();
    }
    const markSelection = () => {
      const sel = getSelection();
      if (!sel.rangeCount || sel.isCollapsed) return;
      const r = sel.getRangeAt(0);
      const m = document.createElement('mark');
      try { r.surroundContents(m); } catch { m.appendChild(r.extractContents()); r.insertNode(m); }
      sel.removeAllRanges();
    };
    const richCmd = (fmt) => {
      const ex = (c, v) => document.execCommand(c, false, v);
      switch (fmt) {
        case 'bold': ex('bold'); break;
        case 'italic': ex('italic'); break;
        case 'mark': markSelection(); break;
        // نُحاذي مستويات القارئ: «عنوان»→h2 (فصل)، «فرعي»→h3، «صغير»→h4
        case 'h1': ex('formatBlock', 'h2'); break;
        case 'h2': ex('formatBlock', 'h3'); break;
        case 'h3': ex('formatBlock', 'h4'); break;
        case 'quote': ex('formatBlock', 'blockquote'); break;
        case 'center': ex('justifyCenter'); break;
        case 'list': ex('insertUnorderedList'); break;
        case 'numlist': ex('insertOrderedList'); break;
        case 'hr': ex('insertHorizontalRule'); break;
        case 'verse': ex('insertHTML', '<div class="poem"><div class="verse"><span>صدر البيت</span><span>عجز البيت</span></div></div><p><br></p>'); break;
        case 'clean': { const md = autoCleanText(richToMarkup(rich)); rich.innerHTML = (window.Reader ? Reader.previewHTML(md) : '') || '<p><br></p>'; toast('نُظّف النص ✨'); break; }
      }
      rich.focus();
    };

    const doFmt = (fmt) => {
      // زر التبديل بين الوضعين
      if (fmt === 'rich') { richActive() ? exitRich() : enterRich(); return; }
      // في وضع التنسيق المباشر توجَّه أوامر التنسيق للسطح الغني
      if (richActive() && !['split', 'full'].includes(fmt)) { richCmd(fmt); return; }
      switch (fmt) {
        case 'h1': linePrefix('# '); break;
        case 'h2': linePrefix('## '); break;
        case 'h3': linePrefix('### '); break;
        case 'bold': wrap('**', '**', 'نص عريض'); break;
        case 'italic': wrap('_', '_', 'نص مائل'); break;
        case 'mark': wrap('==', '==', 'نص مظلّل'); break;
        case 'quote': linePrefix('> '); break;
        case 'center': linePrefix('~ '); break;
        case 'list': linePrefix('- '); break;
        case 'numlist': linePrefix('1. '); break;
        case 'hr': insert('\n---\n'); break;
        case 'verse': insert('\n/ صدر البيت | عجز البيت\n'); break;
        case 'clean': ta.value = autoCleanText(ta.value); ta.focus(); toast('نُظّف النص ✨'); break;
        case 'split': {
          if (richActive()) exitRich();
          const on = preview.hidden;
          preview.hidden = !on;
          $('#fmt-editor').classList.toggle('split', on);
          setBtn('split', on);
          refreshPreview();
          return;
        }
        case 'full': {
          const modal = $('#add-modal');
          const on = !modal.classList.contains('editor-max');
          modal.classList.toggle('editor-max', on);
          setBtn('full', on);
          if (on && !richActive() && preview.hidden) doFmt('split');
          refreshPreview();
          return;
        }
      }
      refreshPreview();
    };

    $('#fmt-toolbar').querySelectorAll('[data-fmt]').forEach((btn) => {
      btn.onclick = () => doFmt(btn.dataset.fmt);
      // منع فقدان التحديد داخل السطح الغني عند الضغط على الزر
      btn.addEventListener('mousedown', (e) => e.preventDefault());
    });
    // اختصارات لوحة المفاتيح (تعمل في الوضعين)
    const shortcut = (e) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const map = { b: 'bold', i: 'italic', '1': 'h1', '2': 'h2', '3': 'h3' };
      const f = map[e.key.toLowerCase()];
      if (f) { e.preventDefault(); doFmt(f); }
    };
    ta.addEventListener('keydown', shortcut);
    rich.addEventListener('keydown', shortcut);
    ta.addEventListener('input', () => { if (!preview.hidden) refreshPreview(); });
  }

  // تنظيف تلقائي: يجمع الأسطر المكسورة في فقرات، ويزيل أرقام الصفحات والفراغات الزائدة
  function autoCleanText(t, keepPageNumbers) {
    let text = t.replace(/\r/g, '');
    if (keepPageNumbers) text = text.replace(/(^|\n)[ \t]*(\d{1,4})[ \t]*(?=\n|$)/g, '$1\n$2\n'); // اعزل رقم الصفحة كفقرة مستقلّة (دون حذفه)
    else text = text.split('\n').filter((l) => !/^\s*\d{1,4}\s*$/.test(l)).join('\n'); // أرقام صفحات معزولة
    const blocks = text.split(/\n\s*\n/);
    const out = blocks.map((b) => {
      const lines = b.split('\n').map((x) => x.trim()).filter(Boolean);
      if (!lines.length) return '';
      const joined = []; let para = '';
      const isHeadingLine = (l) => /^(#{1,4}\s|>\s|~\s|[-•]\s|\d+[.)]\s|\/|[-*_]{3,}$)/.test(l)
        || FOOTNOTE_START.test(l) // كل حاشية مرقّمة تبقى في سطرها
        || (/^(الفصل|الباب|المقدمة|الخاتمة|القسم|الجزء|تمهيد|مدخل|الوصية|المبحث|الفَصل)\b/.test(l) && l.length < 50);
      for (const l of lines) {
        if (isHeadingLine(l)) { if (para) { joined.push(para); para = ''; } joined.push(l); }
        else para = para ? para + ' ' + l : l;
      }
      if (para) joined.push(para);
      return joined.join('\n');
    });
    return out.filter((x) => x !== '').join('\n\n').trim();
  }

  /* جلب رابط عبر سلسلة وسطاء: مباشر ← خادمك (Supabase) ← وسطاء عامّون — مع مهلة لكل محاولة
     يعيد {buf, ct} حيث buf هو ArrayBuffer و ct نوع المحتوى (قد يكون '') */
  async function fetchViaProxies(url, onStep) {
    const attempt = async (u, ms) => {
      const ctrl = new AbortController();
      const to = setTimeout(() => ctrl.abort(), ms);
      try {
        const r = await fetch(u, { signal: ctrl.signal });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const ct = r.headers.get('content-type') || '';
        return { buf: await r.arrayBuffer(), ct };
      } finally { clearTimeout(to); }
    };
    // 1) مباشر (يعمل مع المواقع المتيحة لـCORS)
    try { return await attempt(url, 20000); } catch {}
    // 2) عبر خادمك (الأوثق) إن كانت المزامنة السحابية مُفعّلة
    if (window.Cloud && Cloud.fnReady && Cloud.fnReady()) {
      try {
        onStep && onStep('⏳ الموقع يمنع الجلب المباشر — محاولة عبر الخادم…');
        const ctrl = new AbortController();
        const to = setTimeout(() => ctrl.abort(), 45000);
        try {
          const r = await Cloud.invokeFnRaw('alfeker', { action: 'fetch', url });
          const ct = r.headers.get('content-type') || '';
          if (r.ok && !/application\/json/i.test(ct)) return { buf: await r.arrayBuffer(), ct };
        } finally { clearTimeout(to); }
      } catch {}
    }
    // 3) وسطاء عامّون (لمن لا يستخدم المزامنة السحابية)
    const proxies = [
      (u) => 'https://api.allorigins.win/raw?url=' + encodeURIComponent(u),
      (u) => 'https://api.codetabs.com/v1/proxy/?quest=' + encodeURIComponent(u),
      (u) => 'https://corsproxy.io/?url=' + encodeURIComponent(u),
    ];
    for (const p of proxies) {
      try { onStep && onStep('⏳ الموقع يمنع الجلب المباشر — محاولة عبر وسيط…'); return await attempt(p(url), 20000); } catch {}
    }
    throw new Error('تعذّر الجلب من كل المصادر');
  }

  /* جلب كتاب من رابط مباشر (PDF أو نص) */
  async function fetchFromUrl() {
    const url = $('#url-input').value.trim();
    if (!/^https?:\/\/.+/i.test(url)) return toast('أدخل رابطاً صحيحاً يبدأ بـ https://');
    const chip = $('#url-chip');
    chip.hidden = false;
    chip.textContent = '⏳ جارٍ جلب الملف…';
    pendingFile = null;

    let buf = null;
    try { ({ buf } = await fetchViaProxies(url, (m) => { chip.textContent = m; })); }
    catch {
      chip.textContent = '⚠ تعذّر الجلب: الموقع يمنع التحميل المباشر. نزّل الملف إلى جهازك ثم أضفه من لسان «ملف»، أو فعّل المزامنة السحابية (☁️) للجلب عبر خادمك';
      return;
    }

    const nameFromUrl = decodeURIComponent((url.split('/').pop() || '').split('?')[0]) || 'كتاب من الإنترنت';
    const head = new Uint8Array(buf.slice(0, 5));
    const isPdf = (head[0] === 0x25 && head[1] === 0x50 && head[2] === 0x44 && head[3] === 0x46) || /\.pdf$/i.test(nameFromUrl);

    if (!$('#meta-title').value.trim()) {
      $('#meta-title').value = nameFromUrl.replace(/\.(pdf|txt|md)$/i, '').replace(/[_-]+/g, ' ').trim();
    }

    if (isPdf) {
      try {
        const pdf = await pdfjsLib.getDocument({ data: buf.slice(0) }).promise;
        const cover = await renderPdfCover(pdf);
        try { await pdf.destroy(); } catch {}
        pendingFile = { kind: 'pdf', blob: new Blob([buf], { type: 'application/pdf' }), cover, pages: pdf.numPages };
        chip.textContent = `✓ ${nameFromUrl} — ${pdf.numPages} صفحة، جاهز للحفظ`;
      } catch (err) {
        console.error(err);
        chip.textContent = '⚠ جُلب الملف لكن تعذّرت قراءته كـ PDF صالح';
        return;
      }
    } else {
      const text = new TextDecoder('utf-8').decode(buf);
      // كشف الملفات الثنائية غير النصية (رموز التعويض)
      const junk = (text.slice(0, 2000).match(/�/g) || []).length;
      if (!text.trim() || junk > 40) {
        chip.textContent = '⚠ الرابط لا يشير إلى ملف PDF أو نص صالح';
        return;
      }
      pendingFile = { kind: 'text', text };
      chip.textContent = `✓ ${nameFromUrl} — ${Math.round(text.length / 1000)} ألف حرف، جاهز للحفظ`;
    }
    updateCoverPreview();
  }

  function imageToCover(file) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const w = 320, h = Math.round(w * img.height / img.width);
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        c.getContext('2d').drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(img.src);
        resolve(c.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = () => resolve(null);
      img.src = URL.createObjectURL(file);
    });
  }

  async function fetchCoverFromUrl() {
    const url = $('#cover-url-input').value.trim();
    if (!/^https?:\/\/.+/i.test(url)) return toast('أدخل رابط صورة صحيحاً يبدأ بـ https://');
    const go = $('#cover-url-go'); const orig = go.textContent; go.textContent = '⏳';
    let blob = null;
    try { const { buf, ct } = await fetchViaProxies(url); blob = new Blob([buf], { type: ct || 'image/jpeg' }); } catch {}
    go.textContent = orig;
    if (!blob) return toast('تعذّر جلب الصورة — قد يمنع الموقع التحميل المباشر');
    const cover = await imageToCover(blob);
    if (!cover) return toast('الرابط لا يشير إلى صورة صالحة');
    pendingCover = cover;
    updateCoverPreview();
    $('#cover-url-row').hidden = true;
    $('#cover-url-input').value = '';
    toast('اختير الغلاف من الرابط ✓', 'gold');
  }

  // جلب صورة من رابط وتحويلها إلى غلاف (مع سلسلة وسطاء CORS احتياطية)
  async function coverFromUrl(url) {
    let blob = null;
    try { const { buf, ct } = await fetchViaProxies(url); blob = new Blob([buf], { type: ct || 'image/jpeg' }); } catch {}
    return blob ? imageToCover(blob) : null;
  }

  /* ─── تغيير غلاف كتاب (من ملف صورة أو رابط) — اختصار سريع من قائمة الكتاب ─── */
  async function changeCover(id) {
    const b = books.find((x) => x.id === id) || (await Store.getBook(id));
    if (!b) return;
    document.querySelectorAll('.ui-dialog').forEach((m) => m.remove());
    const overlay = document.createElement('div');
    overlay.className = 'ui-dialog';
    overlay.innerHTML = `<div class="ud-box" style="max-width:400px" role="dialog" aria-modal="true">
      <div class="ud-icon">🖼</div><h3>تغيير غلاف الكتاب</h3>
      <div class="cc-prev" id="cc-prev"></div>
      <div class="cc-actions">
        <button class="btn-ghost" id="cc-file">🖼 من ملف صورة</button>
        <button class="btn-ghost" id="cc-url">🔗 من رابط صورة</button>
      </div>
      <div class="cc-url-row" id="cc-url-row" hidden>
        <input id="cc-url-input" type="url" inputmode="url" placeholder="https://… رابط صورة الغلاف">
        <button class="btn-gold" id="cc-url-go">جلب</button>
      </div>
      <div class="ud-actions"><button class="ud-cancel">إغلاق</button>${b.cover ? '<button class="ud-ok" id="cc-reset">↺ غلاف تلقائي</button>' : ''}</div>
    </div>`;
    document.body.appendChild(overlay);
    let pending = b.cover || null;
    const prev = overlay.querySelector('#cc-prev');
    const renderPrev = () => { prev.innerHTML = pending ? `<img src="${pending}" alt="">` : coverHTML({ ...b, cover: null }); };
    renderPrev();
    const save = async (cover) => {
      await Store.updateBook(id, { cover: cover || undefined, coverFrom: 'user' }); // غلاف اختاره المستخدم: لا يُستبدل تلقائياً
      b.cover = cover || undefined;
      if (window.Cloud) Cloud.pushBook(id);
      await refresh();
    };
    const fileInput = document.createElement('input');
    fileInput.type = 'file'; fileInput.accept = 'image/*'; fileInput.hidden = true;
    overlay.appendChild(fileInput);
    overlay.querySelector('#cc-file').onclick = () => fileInput.click();
    fileInput.onchange = async () => {
      const f = fileInput.files[0]; if (!f) return;
      const c = await imageToCover(f); if (!c) return toast('تعذّرت قراءة الصورة');
      pending = c; renderPrev(); await save(c); toast('تم تغيير الغلاف ✓', 'gold');
    };
    const urlRow = overlay.querySelector('#cc-url-row');
    overlay.querySelector('#cc-url').onclick = () => { urlRow.hidden = !urlRow.hidden; if (!urlRow.hidden) setTimeout(() => overlay.querySelector('#cc-url-input').focus(), 50); };
    const doUrl = async () => {
      const url = overlay.querySelector('#cc-url-input').value.trim();
      if (!/^https?:\/\/.+/i.test(url)) return toast('أدخل رابط صورة صحيحاً يبدأ بـ https://');
      const go = overlay.querySelector('#cc-url-go'); const o = go.textContent; go.textContent = '⏳';
      const c = await coverFromUrl(url); go.textContent = o;
      if (!c) return toast('تعذّر جلب الصورة — قد يمنع الموقع التحميل المباشر');
      pending = c; renderPrev(); urlRow.hidden = true; await save(c); toast('تم تغيير الغلاف ✓', 'gold');
    };
    overlay.querySelector('#cc-url-go').onclick = doUrl;
    overlay.querySelector('#cc-url-input').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); doUrl(); } };
    overlay.querySelector('.ud-cancel').onclick = () => overlay.remove();
    overlay.onclick = (e) => { if (e.target === overlay) overlay.remove(); };
    const reset = overlay.querySelector('#cc-reset');
    if (reset) reset.onclick = async () => { pending = null; renderPrev(); await save(null); toast('عاد الغلاف التلقائي ✓', 'gold'); };
  }

  /* استيراد عدة ملفات دفعة واحدة */
  async function bulkImport(files) {
    toast(`⏳ جارٍ استيراد ${files.length} ملفات…`);
    let n = 0;
    for (const f of files) {
      try {
        const isPdf = /\.pdf$/i.test(f.name) || f.type === 'application/pdf';
        const isEpub = /\.epub$/i.test(f.name) || f.type === 'application/epub+zip';
        const fname = f.name.replace(/\.(pdf|txt|md|epub)$/i, '').replace(/[_-]+/g, ' ').trim() || 'بدون عنوان';
        if (isEpub) {
          const p = await parseEpub(await f.arrayBuffer());
          const tid = await Store.addBook({ title: p.title || fname, author: p.author || '', category: 'أخرى', type: 'text', cover: p.cover || undefined, assets: assetMeta(p.assets) }, p.text);
          await saveBookAssets(tid, p.assets);
          if (window.Cloud) Cloud.pushBook(tid);
        } else if (isPdf) {
          const buf = await f.arrayBuffer();
          const pdf = await pdfjsLib.getDocument({ data: buf.slice(0) }).promise;
          const cover = await renderPdfCover(pdf);
          try { await pdf.destroy(); } catch {}
          const pid = await Store.addBook({ title: fname, author: '', category: 'أخرى', type: 'pdf', cover, pages: pdf.numPages },
            new Blob([buf], { type: 'application/pdf' }));
          if (window.Cloud) Cloud.pushBook(pid);
        } else {
          const text = await f.text();
          if (!text.trim()) continue;
          const tid = await Store.addBook({ title: fname, author: '', category: 'أخرى', type: 'text' }, text);
          if (window.Cloud) Cloud.pushBook(tid);
        }
        n++;
      } catch (err) { console.error('استيراد', f.name, err); }
    }
    await refresh();
    toast(`أُضيف ${n} من ${files.length} كتاباً إلى مكتبتك 📚`, 'gold');
  }

  /* إزالة تنويه أرشيف الإنترنت الإنجليزي المُضاف تلقائياً في مطلع كتب EPUB المولّدة آلياً.
     مُصان: يتوقّف عند أول حرف عربي أو سطر فارغ (لا يبتلع النص أبداً)، ولا يُفرّغ النص مطلقاً. */
  function stripIaPreamble(t) {
    t = String(t || '');
    const out = t
      // التنويه الإنجليزي في المطلع فقط، وحتى أول حرف عربي أو سطر فارغ
      .replace(/^\s*(?:---\s*)?This book was produced in EPUB format by the Internet Archive\.[\s\S]*?(?=[؀-ۿ]|\n\s*\n)/i, '')
      // ملاحظات دقّة المسح التي يحقنها الأرشيف في الصفحات ضعيفة الجودة (سطراً سطراً)
      .replace(/^.*The text on this page is estimated to be only[^\n]*$/gim, '')
      .replace(/^\s*(?:---\s*)+/, '')
      .trimStart();
    return out.trim() ? out : t; // أمان: لا تُرجِع نصاً فارغاً إن كان الأصل غير فارغ
  }

  /* تنظيف خفيف لنص مُستورد (OCR أرشيف الإنترنت): توحيد الأسطر وحذف الفراغات الزائدة */
  function cleanImportedText(t) {
    return stripIaPreamble(String(t || '')
      .replace(/\r\n?/g, '\n')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n'))
      .trim();
  }

  /* استيراد كتاب من مصدر خارجي (مكتبة الاكتشاف): blob جاهز + بيانات وصفية غنية.
     expectedSize (اختياري) للتحقق من اكتمال التنزيل. */
  async function addRemoteBook({ blob, name, kind, title, author, category, cover, expectedSize, shelves, series }) {
    if (blob instanceof Blob && expectedSize && blob.size < expectedSize * 0.9) {
      throw new Error('التنزيل غير مكتمل — تحقّق من اتصالك وحاول مجدداً');
    }
    if (!(await confirmIfDuplicate({ title: title || name, author, type: kind === 'pdf' ? 'pdf' : 'text' }))) {
      throw Object.assign(new Error('أُلغيت الإضافة'), { silent: true });
    }
    let id;
    if (kind === 'epub') {
      const p = await parseEpub(await blob.arrayBuffer());
      const etext = cleanImportedText(p.text);
      if (!etext.trim()) throw new Error('لم يُعثر على نص قابل للقراءة في هذه الصيغة — جرّب صيغة أخرى (PDF مثلاً)');
      id = await Store.addBook({ title: title || p.title || name, author: author || p.author || '', category: category || 'أخرى', type: 'text', cover: cover || p.cover || undefined, assets: assetMeta(p.assets) }, etext);
      await saveBookAssets(id, p.assets);
    } else if (kind === 'pdf') {
      const buf = await blob.arrayBuffer();
      const head = new Uint8Array(buf.slice(0, 5));
      // %PDF- في مطلع الملف — يكشف صفحات الخطأ (HTML) التي قد يعيدها الوسيط بحالة 200
      if (!(head[0] === 0x25 && head[1] === 0x50 && head[2] === 0x44 && head[3] === 0x46)) {
        throw new Error('الملف المُنزَّل ليس PDF صالحاً — جرّب صيغة أخرى');
      }
      const pdf = await pdfjsLib.getDocument({ data: buf.slice(0) }).promise;
      const pages = pdf.numPages;
      if (!pages) { try { await pdf.destroy(); } catch {} throw new Error('ملف PDF فارغ — جرّب صيغة أخرى'); }
      const c = cover || await renderPdfCover(pdf);
      try { await pdf.destroy(); } catch {}
      id = await Store.addBook({ title: title || name, author: author || '', category: category || 'أخرى', type: 'pdf', cover: c, pages,
        // أجزاء الكتاب الواحد تُجمع في رفّ باسمه كي تبقى متجاورة في المكتبة
        ...(Array.isArray(shelves) && shelves.length ? { shelves: shelves.slice() } : {}),
        // انتماء صريح لسلسلة (لا يعتمد على صيغة العنوان إن عُدِّل لاحقاً)
        ...(series && series.key ? { series: { ...series } } : {}) }, new Blob([buf], { type: 'application/pdf' }));
    } else {
      const text = cleanImportedText(typeof blob === 'string' ? blob : await blob.text());
      if (!text.trim()) throw new Error('لم يُعثر على نص قابل للقراءة في هذه الصيغة — جرّب صيغة أخرى');
      id = await Store.addBook({ title: title || name, author: author || '', category: category || 'أخرى', type: 'text', cover,
        ...(Array.isArray(shelves) && shelves.length ? { shelves: shelves.slice() } : {}),
        ...(series && series.key ? { series: { ...series } } : {}) }, text);
    }
    if (window.Cloud) Cloud.pushBook(id);
    await refresh();
    return id;
  }

  /* سحب الملفات وإفلاتها في أي مكان بالمكتبة */
  // ملفات وصلت من خارج التطبيق (مشاركة / «فتح بواسطة») أو رابط كتاب
  function importFiles(files, link) {
    const ok = (files || []).filter((f) => /\.(pdf|txt|md|epub)$/i.test(f.name) || f.type === 'application/pdf' || f.type === 'application/epub+zip' || (f.type || '').startsWith('text/'));
    if (!ok.length && link) {
      openAddModal();
      const tab = document.querySelector('[data-tab="url"]'); if (tab) tab.click();
      const u = $('#url-input'); if (u) { u.value = link; u.dispatchEvent(new Event('input', { bubbles: true })); }
      return;
    }
    if (!ok.length) { toast('هذا النوع من الملفات غير مدعوم — PDF أو EPUB أو نص'); return; }
    if (ok.length === 1) { openAddModal(); handleFile(ok[0]); }
    else bulkImport(ok);
  }

  function wireGlobalDrop() {
    const lv = $('#library-view');
    lv.addEventListener('dragover', (e) => { e.preventDefault(); });
    lv.addEventListener('drop', (e) => {
      e.preventDefault();
      const files = [...e.dataTransfer.files].filter((f) => /\.(pdf|txt|md|epub)$/i.test(f.name) || f.type === 'application/pdf' || f.type === 'application/epub+zip' || f.type.startsWith('text/'));
      if (!files.length) return;
      if (files.length === 1) { openAddModal(); handleFile(files[0]); }
      else bulkImport(files);
    });
  }

  function openAddModal(book = null) {
    editingId = book ? book.id : null;
    pendingFile = null;
    pendingCover = null;
    origText = null;
    const isTextEdit = !!book && book.type === 'text';
    $('#add-modal-title').textContent = book ? 'تعديل الكتاب' : 'إضافة كتاب جديد';
    $('#file-chip').hidden = true;
    $('#cover-url-row').hidden = true; $('#cover-url-input').value = '';
    $('#url-chip').hidden = true;
    $('#url-input').value = '';
    $('#pane-url').hidden = true;
    $('#paste-text').value = '';
    $('#meta-title').value = book ? book.title : '';
    $('#meta-author').value = book ? book.author || '' : '';
    $('#meta-category').value = book ? book.category || 'أخرى' : 'رواية';
    $('#meta-font').value = (book && book.font) || BOOK_FONTS[0].css;
    applyEditorFont();
    // عند التعديل نخفي ألسنة المصدر؛ وللكتب النصية نعرض النص نفسه للتحرير
    $('#add-tabs').style.display = book ? 'none' : '';
    $('#replace-bar').hidden = !book;
    $('#replace-hint').hidden = true;
    $('#pane-file').hidden = !!book;
    $('#pane-paste').hidden = !isTextEdit;
    if (isTextEdit) {
      $('#paste-text').value = '⏳ جارٍ تحميل نص الكتاب…';
      Store.getPayload(book.id).then((t) => {
        origText = typeof t === 'string' ? t : '';
        $('#paste-text').value = origText;
      });
    }
    if (!book) $('#add-tabs').querySelector('[data-tab="file"]').click();
    updateCoverPreview(book);
    $('#add-modal').hidden = false;
    setTimeout(() => $('#meta-title').focus(), 80);
  }
  function closeAddModal() {
    $('#add-modal').hidden = true;
    $('#add-modal').classList.remove('editor-max');
    $('#fmt-editor').classList.remove('split');
    $('#fmt-preview-pane').hidden = true;
    const rich = $('#fmt-rich'); if (rich) { rich.hidden = true; rich.innerHTML = ''; }
    $('#paste-text').hidden = false;
    $('#fmt-toolbar').querySelectorAll('.on').forEach((b) => b.classList.remove('on'));
  }

  function updateCoverPreview(book) {
    const prev = $('#cover-preview');
    if (!book && editingId) book = books.find((x) => x.id === editingId);
    const existing = book && book.cover;
    if (pendingCover) { prev.innerHTML = `<img src="${pendingCover}">`; return; }
    if (pendingFile && pendingFile.cover) { prev.innerHTML = `<img src="${pendingFile.cover}">`; return; }
    if (existing) { prev.innerHTML = `<img src="${existing}">`; return; }
    const title = $('#meta-title').value.trim();
    if (!title) { prev.innerHTML = 'معاينة الغلاف'; return; }
    prev.innerHTML = coverHTML({ id: title, title, author: $('#meta-author').value.trim(), cover: null });
  }

  async function handleFile(file) {
    const isPdf = /\.pdf$/i.test(file.name) || file.type === 'application/pdf';
    const isEpub = /\.epub$/i.test(file.name) || file.type === 'application/epub+zip';
    const isText = /\.(txt|md)$/i.test(file.name) || file.type.startsWith('text/');
    if (!isPdf && !isText && !isEpub) return toast('الرجاء اختيار ملف PDF أو EPUB أو TXT');
    const chip = $('#file-chip');
    chip.hidden = false;
    chip.textContent = `⏳ جارٍ تجهيز «${file.name}»…`;

    if (!$('#meta-title').value.trim()) {
      $('#meta-title').value = file.name.replace(/\.(pdf|txt|md|epub)$/i, '').replace(/[_-]+/g, ' ').trim();
    }

    if (isEpub) {
      try {
        const parsed = await parseEpub(await file.arrayBuffer());
        if (parsed.title) $('#meta-title').value = parsed.title;
        if (parsed.author && !$('#meta-author').value.trim()) $('#meta-author').value = parsed.author;
        pendingFile = { kind: 'text', text: parsed.text, cover: parsed.cover, assets: parsed.assets || [] };
        const chapters = (parsed.text.match(/(^|\n)# /g) || []).length;
        const imgs = (parsed.assets || []).length;
        chip.textContent = `✓ ${file.name} — كتاب EPUB${chapters ? ` · ${chapters} فصل` : ''}${imgs ? ` · ${imgs} صورة` : ''} جاهز`;
      } catch (err) {
        console.error('epub', err);
        chip.textContent = '⚠ تعذّرت قراءة ملف EPUB';
        pendingFile = null; return;
      }
      updateCoverPreview();
      return;
    }

    if (isPdf) {
      try {
        const buf = await file.arrayBuffer();
        const blob = new Blob([buf], { type: 'application/pdf' });
        const pdf = await pdfjsLib.getDocument({ data: buf.slice(0) }).promise;
        const cover = await renderPdfCover(pdf);
        try { await pdf.destroy(); } catch {}
        pendingFile = { kind: 'pdf', blob, cover, pages: pdf.numPages };
        chip.textContent = `✓ ${file.name} — ${pdf.numPages} صفحة`;
      } catch (err) {
        console.error(err);
        chip.textContent = '⚠ تعذّرت قراءة ملف الـ PDF';
        pendingFile = null;
        return;
      }
    } else {
      const text = await file.text();
      pendingFile = { kind: 'text', text };
      chip.textContent = `✓ ${file.name} — ${Math.round(text.length / 1000)} ألف حرف تقريباً`;
    }
    updateCoverPreview();
  }

  /* ─── تحويل كتاب EPUB إلى نص غني ─── */
  /* ─── EPUB: نصّ منسّق + صور الكتاب + عناوين الفصول ───
     نُبقي مسار الكتب النصية (فتعمل معه كل المزايا: التظليل، البحث، القراءة الصوتية، المساعد…)
     ونضيف إليه الصور: تُستخرج من الملف وتُخزَّن مع الكتاب، ويوضع في النص سطر علامة
     «![وصف](img:اسم)» في موضع كل صورة يرسمه القارئ صورةً. الصور لا تضيف نصاً، فلا تُزيح
     مواضع التظليلات (المحفوظة بإزاحات الحروف). */
  const EPUB_IMG_MAX = 1400;              // أقصى بُعد للصورة المخزّنة
  const EPUB_ASSETS_BUDGET = 60 * 1024 * 1024; // سقف مجموع صور الكتاب

  // يحوّل بايتات صورة إلى صورة مخزّنة: يُبقي الصغيرة كما هي، ويصغّر الكبيرة إلى JPEG
  async function processEpubImage(bytes, type) {
    const blob = new Blob([bytes], { type: type || 'image/jpeg' });
    let src = null, w0 = 0, h0 = 0;
    try { src = await createImageBitmap(blob); w0 = src.width; h0 = src.height; }
    catch {
      // SVG وما لا يدعمه createImageBitmap: عبر عنصر صورة
      try {
        const url = URL.createObjectURL(blob);
        src = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = url; });
        w0 = src.naturalWidth; h0 = src.naturalHeight;
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      } catch { return null; }
    }
    if (!w0 || !h0 || w0 < 8 || h0 < 8) return null; // صور فارغة/فواصل مخفية
    const big = Math.max(w0, h0) > EPUB_IMG_MAX;
    if (!big && /jpe?g/i.test(type) && blob.size <= 450 * 1024) return { blob, w: w0, h: h0, ext: 'jpg' };
    if (!big && /png|gif|webp/i.test(type) && blob.size <= 300 * 1024) return { blob, w: w0, h: h0, ext: (type.match(/png|gif|webp/i) || ['png'])[0].toLowerCase() };
    const k = Math.min(1, EPUB_IMG_MAX / Math.max(w0, h0));
    const w = Math.max(1, Math.round(w0 * k)), h = Math.max(1, Math.round(h0 * k));
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const cx = cv.getContext('2d');
    cx.fillStyle = '#ffffff'; cx.fillRect(0, 0, w, h); // خلفية بيضاء للصور الشفافة
    cx.drawImage(src, 0, 0, w, h);
    const out = await new Promise((res) => cv.toBlob(res, 'image/jpeg', 0.82));
    return out ? { blob: out, w, h, ext: 'jpg' } : null;
  }

  async function parseEpub(ab) {
    if (!window.fflate) throw new Error('fflate missing');
    const files = fflate.unzipSync(new Uint8Array(ab));
    const dec = (name) => (files[name] ? fflate.strFromU8(files[name]) : null);
    const norm = (p) => { const parts = []; p.split('/').forEach((x) => { if (x === '..') parts.pop(); else if (x !== '.' && x !== '') parts.push(x); }); return parts.join('/'); };
    const dirOf = (path) => (path.includes('/') ? path.replace(/[^/]+$/, '') : '');
    const safeDecode = (x) => { try { return decodeURIComponent(x); } catch { return x; } };

    // مسار OPF من container.xml
    const container = dec('META-INF/container.xml') || '';
    let opfPath = (container.match(/full-path="([^"]+)"/) || [])[1] || Object.keys(files).find((f) => /\.opf$/i.test(f));
    if (!opfPath) throw new Error('no opf');
    opfPath = norm(opfPath);
    const opfDir = dirOf(opfPath);
    const resolve = (href) => norm(opfDir + safeDecode(href));

    const xml = new DOMParser().parseFromString(dec(opfPath) || '', 'application/xml');
    const byLocal = (ln) => { for (const e of xml.getElementsByTagName('*')) if (e.localName === ln) return e; return null; };
    const title = (byLocal('title') || {}).textContent ? byLocal('title').textContent.trim() : '';
    const author = (byLocal('creator') || {}).textContent ? byLocal('creator').textContent.trim() : '';

    const manifest = {};
    for (const it of xml.getElementsByTagName('item')) manifest[it.getAttribute('id')] = { href: it.getAttribute('href'), type: it.getAttribute('media-type') || '', props: it.getAttribute('properties') || '' };
    const spine = [...xml.getElementsByTagName('itemref')].map((ir) => ir.getAttribute('idref'));
    const typeOfPath = {};
    for (const id in manifest) typeOfPath[resolve(manifest[id].href)] = manifest[id].type;

    // الغلاف
    let cover = null, coverItem = null;
    for (const m of xml.getElementsByTagName('meta')) if (m.getAttribute('name') === 'cover') coverItem = manifest[m.getAttribute('content')];
    if (!coverItem) for (const id in manifest) if (/cover-image/.test(manifest[id].props)) { coverItem = manifest[id]; break; }
    if (coverItem && /image/.test(coverItem.type)) {
      const cp = resolve(coverItem.href);
      if (files[cp]) { try { cover = await imageToCover(new Blob([files[cp]], { type: coverItem.type })); } catch {} }
    }

    // عناوين الفصول من فهرس الكتاب نفسه (nav في EPUB3، أو toc.ncx في EPUB2)
    const tocTitles = {};
    try {
      const navItem = Object.values(manifest).find((m) => /(^|\s)nav(\s|$)/.test(m.props));
      if (navItem) {
        const navPath = resolve(navItem.href), navDir = dirOf(navPath);
        const nd = new DOMParser().parseFromString(dec(navPath) || '', 'text/html');
        const navs = [...nd.querySelectorAll('nav')];
        const tocNav = navs.find((x) => /toc/.test(x.getAttribute('epub:type') || x.getAttribute('type') || x.id || '')) || navs[0];
        if (tocNav) for (const a of tocNav.querySelectorAll('a[href]')) {
          const pth = norm(navDir + safeDecode(a.getAttribute('href').split('#')[0]));
          const t = a.textContent.replace(/\s+/g, ' ').trim();
          if (pth && t && !tocTitles[pth]) tocTitles[pth] = t;
        }
      }
      if (!Object.keys(tocTitles).length) {
        const spineEl = xml.getElementsByTagName('spine')[0];
        const tocId = spineEl && spineEl.getAttribute('toc');
        const ncxItem = (tocId && manifest[tocId]) || Object.values(manifest).find((m) => /ncx/.test(m.type));
        if (ncxItem) {
          const ncxPath = resolve(ncxItem.href), ncxDir = dirOf(ncxPath);
          const nx = new DOMParser().parseFromString(dec(ncxPath) || '', 'application/xml');
          for (const np of nx.getElementsByTagName('navPoint')) {
            const lab = np.getElementsByTagName('text')[0], con = np.getElementsByTagName('content')[0];
            if (!lab || !con) continue;
            const pth = norm(ncxDir + safeDecode((con.getAttribute('src') || '').split('#')[0]));
            const t = lab.textContent.replace(/\s+/g, ' ').trim();
            if (pth && t && !tocTitles[pth]) tocTitles[pth] = t;
          }
        }
      }
    } catch (e) { console.warn('epub toc', e); }

    // الفصول بترتيب القراءة: حلّل كل فصل مرة، واجمع صوره
    const chapters = [];
    for (const idref of spine) {
      const item = manifest[idref];
      if (!item || !/(html|xml)/i.test(item.type)) continue;
      const path = resolve(item.href);
      const html = dec(path);
      if (!html) continue;
      chapters.push({ path, dir: dirOf(path), doc: new DOMParser().parseFromString(html, 'text/html') });
    }
    const imgPathOf = (ch, src) => (src && !/^(data:|https?:)/i.test(src) ? norm(ch.dir + safeDecode(src.split('#')[0])) : '');
    const wanted = [];
    for (const ch of chapters) {
      for (const el of ch.doc.querySelectorAll('img, image')) {
        const src = el.getAttribute('src') || el.getAttribute('href') || el.getAttribute('xlink:href');
        const ip = imgPathOf(ch, src);
        if (ip && files[ip] && !wanted.includes(ip)) wanted.push(ip);
      }
    }
    // عالج الصور (تصغير عند الحاجة) ضمن سقف الحجم
    const nameOf = {}, assets = [];
    let total = 0;
    for (const ip of wanted) {
      if (total > EPUB_ASSETS_BUDGET) break;
      const type = typeOfPath[ip] || (/\.png$/i.test(ip) ? 'image/png' : /\.gif$/i.test(ip) ? 'image/gif' : /\.svg$/i.test(ip) ? 'image/svg+xml' : /\.webp$/i.test(ip) ? 'image/webp' : 'image/jpeg');
      let r = null;
      try { r = await processEpubImage(files[ip], type); } catch {}
      if (!r) continue;
      const name = `i${assets.length + 1}.${r.ext}`;
      nameOf[ip] = name;
      assets.push({ name, blob: r.blob, w: r.w, h: r.h });
      total += r.blob.size;
    }

    const texts = [];
    for (const ch of chapters) {
      let md = xhtmlToMarkup(ch.doc, (src) => nameOf[imgPathOf(ch, src)] || null).trim();
      if (!md) continue;
      // فصل بلا عنوان ⇒ عنوانه من فهرس الكتاب (فيظهر في «الفهرس» ويُقرأ عنواناً)
      const tocT = tocTitles[ch.path];
      const hasText = md.split('\n').some((l) => l.trim() && !/^!\[/.test(l));
      if (tocT && hasText) {
        const lines = md.split('\n');
        const head = lines.slice(0, 5);
        if (!head.some((l) => /^#{1,4}\s/.test(l))) {
          const i = head.findIndex((l) => loose(l.replace(/[*_]/g, '')) === loose(tocT));
          if (i >= 0) lines[i] = '# ' + lines[i].replace(/[*_]/g, '');
          else lines.unshift('# ' + tocT);
          md = lines.join('\n');
        }
      }
      texts.push(md);
    }
    return { title, author, cover, text: texts.join('\n\n---\n\n') || '(كتاب فارغ)', assets };
  }

  // XHTML ⇒ أسطر ترميز مِداد. imgName(src) يعيد اسم الصورة المخزّنة أو null
  function xhtmlToMarkup(htmlOrDoc, imgName) {
    const doc = typeof htmlOrDoc === 'string' ? new DOMParser().parseFromString(htmlOrDoc, 'text/html') : htmlOrDoc;
    const body = doc && doc.body;
    if (!body) return '';
    const lines = [];
    const inline = (el) => {
      let s = '';
      el.childNodes.forEach((n) => {
        if (n.nodeType === 3) s += n.textContent;
        else if (n.nodeType === 1) {
          const tag = n.tagName.toLowerCase(), inner = inline(n);
          if (tag === 'b' || tag === 'strong') s += inner.trim() ? '**' + inner.trim() + '**' : '';
          else if (tag === 'i' || tag === 'em') s += inner.trim() ? '_' + inner.trim() + '_' : '';
          else if (tag === 'br') s += ' ';
          else s += inner;
        }
      });
      return s.replace(/\s+/g, ' ');
    };
    const pushImg = (el) => {
      if (!imgName) return;
      const src = el.getAttribute('src') || el.getAttribute('href') || el.getAttribute('xlink:href');
      const name = imgName(src);
      if (name) lines.push(`![${(el.getAttribute('alt') || '').replace(/[\[\]\n]/g, ' ').trim()}](img:${name})`);
    };
    const hasImg = (el) => !!(imgName && el.querySelector && el.querySelector('img, image'));
    // كتلة نصية تحوي صوراً: الصور أولاً ثم نصّها (بلا الصور)
    const blockWithImages = (n, prefix) => {
      n.querySelectorAll('img, image').forEach(pushImg);
      const c = n.cloneNode(true);
      c.querySelectorAll('img, svg, image').forEach((x) => x.remove());
      const t = inline(c).trim();
      if (t) lines.push(prefix + t);
    };
    const walk = (el) => {
      el.childNodes.forEach((n) => {
        if (n.nodeType === 3) { const t = n.textContent.trim(); if (t) lines.push(t); return; }
        if (n.nodeType !== 1) return;
        const tag = n.tagName.toLowerCase();
        const hp = tag === 'h1' ? '# ' : tag === 'h2' ? '## ' : '### ';
        if (tag === 'img') pushImg(n);
        else if (tag === 'svg') { const im = n.querySelector('image'); if (im) pushImg(im); }
        else if (/^h[1-6]$/.test(tag)) { if (hasImg(n)) blockWithImages(n, hp); else { const t = inline(n).trim(); if (t) lines.push(hp + t); } }
        else if (tag === 'p') { if (hasImg(n)) blockWithImages(n, ''); else { const t = inline(n).trim(); if (t) lines.push(t); } }
        else if (tag === 'blockquote') { if (hasImg(n)) blockWithImages(n, '> '); else { const t = inline(n).trim(); if (t) lines.push('> ' + t); } }
        else if (tag === 'li') { if (hasImg(n)) blockWithImages(n, '- '); else { const t = inline(n).trim(); if (t) lines.push('- ' + t); } }
        else if (tag === 'figcaption') { const t = inline(n).trim(); if (t) lines.push('~ ' + t); }
        else if (tag === 'hr') lines.push('---');
        else if (['script', 'style', 'head', 'nav'].includes(tag)) { /* تجاهل */ }
        else if (['div', 'section', 'article', 'ul', 'ol', 'main', 'header', 'footer', 'span', 'a', 'figure', 'center', 'aside'].includes(tag)) walk(n);
        else if (hasImg(n)) walk(n);
        else { const t = inline(n).trim(); if (t) lines.push(t); }
      });
    };
    walk(body);
    return lines.join('\n');
  }

  // بيانات صور الكتاب في meta (الأسماء والأبعاد فقط — الصور نفسها في المخزن)
  const assetMeta = (assets) => (assets && assets.length ? assets.map(({ name, w, h }) => ({ name, w, h })) : undefined);
  async function saveBookAssets(bookId, assets) {
    try { await Store.deleteAssets(bookId); } catch {}
    for (const a of assets || []) await Store.putAsset(bookId, a.name, a.blob);
  }
  // سطر علامة الصورة لا يُعرض في البحث ولا يُرسل للمساعد الذكي
  const stripImageMarkers = (t) => String(t || '').replace(/^!\[[^\]\n]*\]\(img:[^)\n]+\)[ \t]*$/gm, '');

  async function renderPdfCover(pdf) {
    try {
      const page = await pdf.getPage(1);
      const vp = page.getViewport({ scale: 1 });
      const scale = 320 / vp.width;
      const v2 = page.getViewport({ scale });
      const c = document.createElement('canvas');
      c.width = v2.width; c.height = v2.height;
      await page.render({ canvasContext: c.getContext('2d'), viewport: v2, intent: 'print' }).promise;
      return c.toDataURL('image/jpeg', 0.82);
    } catch { return null; }
  }

  async function saveBook() {
    syncRichEditor(); // انقل تنسيق المحرّر المباشر إلى النص قبل الحفظ
    const title = $('#meta-title').value.trim();
    if (!title) return toast('اكتب عنوان الكتاب أولاً');
    const meta = {
      title,
      author: $('#meta-author').value.trim(),
      category: $('#meta-category').value,
      font: $('#meta-font').value,
    };
    if (pendingCover) meta.cover = pendingCover;

    if (editingId) {
      const b = books.find((x) => x.id === editingId);
      // (أ) استبدال ملف الكتاب بصيغة جديدة (PDF / EPUB / نص)
      if (pendingFile) {
        if (!(await uiConfirm('استبدال محتوى الكتاب بالملف الجديد سيصفّر موضع القراءة والتظليلات والملاحظات.', { title: 'استبدال المحتوى؟', okText: 'استبدل', danger: true }))) return;
        if (pendingFile.kind === 'pdf') {
          meta.type = 'pdf'; meta.pages = pendingFile.pages; meta.assets = undefined;
          if (!pendingCover) meta.cover = pendingFile.cover;
          await Store.updatePayload(editingId, pendingFile.blob);
          try { await Store.deleteAssets(editingId); } catch {}
        } else { // نص (يشمل EPUB المحوّل بصوره)
          meta.type = 'text'; meta.pages = undefined; meta.assets = assetMeta(pendingFile.assets);
          if (pendingFile.cover && !pendingCover) meta.cover = pendingFile.cover;
          await Store.updatePayload(editingId, pendingFile.text);
          await saveBookAssets(editingId, pendingFile.assets);
        }
        // تصفير حالة القراءة لأن المحتوى تغيّر
        const st = await Store.getState(editingId);
        Object.assign(st, { pct: 0, page: 0, scrollTop: 0, finished: false, highlights: [], pageNotes: [], drawings: {}, bookmarks: [] });
        await Store.saveState(st);
        try { await Store.saveFulltext(editingId, undefined); } catch {}
        await Store.updateBook(editingId, meta);
        if (window.Cloud) { Cloud.pushBook(editingId); Cloud.pushState(editingId); }
        closeAddModal(); await refresh();
        return toast('استُبدل ملف الكتاب ✓', 'gold');
      }
      // (ب) تحديث نص الكتاب النصي إن عُدّل
      if (b && b.type === 'text' && origText !== null) {
        const newText = $('#paste-text').value;
        if (!newText.trim()) return toast('نص الكتاب لا يمكن أن يكون فارغاً');
        if (newText !== origText) {
          const st = await Store.getState(editingId);
          if ((st.highlights || []).length &&
              !(await uiConfirm('تعديل النص قد يُزيح مواضع التظليلات والملاحظات الحالية عن أماكنها.', { title: 'تعديل النص؟', okText: 'تابع التعديل' }))) return;
          await Store.updatePayload(editingId, newText);
        }
      }
      await Store.updateBook(editingId, meta);
      if (window.Cloud) Cloud.pushBook(editingId);
      closeAddModal(); await refresh();
      return toast('حُدّث الكتاب ✓', 'gold');
    }

    const pasted = $('#paste-text').value.trim();
    let payload = null;
    if (pendingFile && pendingFile.kind === 'pdf') {
      meta.type = 'pdf'; meta.cover = pendingCover || pendingFile.cover; meta.pages = pendingFile.pages;
      payload = pendingFile.blob;
    } else if (pendingFile && pendingFile.kind === 'text') {
      meta.type = 'text'; payload = pendingFile.text;
      if (pendingFile.cover && !pendingCover) meta.cover = pendingFile.cover; // غلاف EPUB
      meta.assets = assetMeta(pendingFile.assets);
    } else if (pasted) {
      meta.type = 'text'; payload = pasted;
    } else {
      return toast('أضف ملفاً أو الصق نصاً أولاً');
    }

    if (!(await confirmIfDuplicate(meta))) return;
    const newId = await Store.addBook(meta, payload);
    if (pendingFile && pendingFile.assets && pendingFile.assets.length) await saveBookAssets(newId, pendingFile.assets);
    if (window.Cloud) Cloud.pushBook(newId);
    closeAddModal(); await refresh();
    toast(`أُضيف «${title}» إلى مكتبتك 📚`, 'gold');
  }

  /* ─── سمات المكتبة ─── */
  const LIB_THEMES = [
    { id: 'purple', label: 'بنفسجي فاخر', bg: '#0e0b16', glow: '#4b2d7f', dot: '#d9a94f' },
    { id: 'blue', label: 'أزرق ليلي', bg: '#0a0f1e', glow: '#2d5a9f', dot: '#d9a94f' },
    { id: 'emerald', label: 'زمردي', bg: '#08130f', glow: '#2d7f5a', dot: '#e0b45a' },
    { id: 'wine', label: 'نبيذي', bg: '#160a0e', glow: '#7f2d4a', dot: '#d9a94f' },
    { id: 'charcoal', label: 'فحمي', bg: '#121316', glow: '#4a4f5a', dot: '#d9a94f' },
    { id: 'sepia', label: 'رملي دافئ', bg: '#17120b', glow: '#7f5a2d', dot: '#d9a94f' },
    { id: 'indigo', label: 'نيلي', bg: '#0c0a1e', glow: '#3d3da5', dot: '#d9a94f' },
    { id: 'teal', label: 'بحري', bg: '#071518', glow: '#2d7f7a', dot: '#e0b45a' },
    { id: 'rose', label: 'وردي', bg: '#1a0a12', glow: '#9f2d6a', dot: '#d9a94f' },
    { id: 'paper', label: 'ورقي فاتح', bg: '#efe7d4', glow: '#d8c49a', dot: '#a9782e' },
    { id: 'bookcase', label: 'خزانة خشبية', bg: '#1f140d', glow: '#6b4527', dot: '#e3b768' },
  ];
  function applyLibTheme(id) {
    if (id && id !== 'purple') document.documentElement.setAttribute('data-lib-theme', id);
    else document.documentElement.removeAttribute('data-lib-theme');
    try { localStorage.setItem('midad-lib-theme', id || 'purple'); } catch {}
  }
  // إعدادات وصلت من جهاز آخر: طبّق سمة المكتبة فوراً
  window.addEventListener('midad-settings-adopted', () => {
    let t = 'purple'; try { t = localStorage.getItem('midad-lib-theme') || 'purple'; } catch {}
    applyLibTheme(t);
    { let st = 'classic'; try { st = localStorage.getItem('midad-lib-style') || 'classic'; } catch {} if (document.documentElement.hasAttribute('data-lib-style') !== (st === 'shelf')) { applyLibStyle(st); render(); } }
    const ns = savedSort();
    if (ns !== sort) { sort = ns; const el = $('#sort-select'); if (el) el.value = sort; refresh(); }
  });
  function openThemePicker() {
    let cur = 'purple'; try { cur = localStorage.getItem('midad-lib-theme') || 'purple'; } catch {}
    document.querySelectorAll('.ui-dialog').forEach((m) => m.remove());
    const overlay = document.createElement('div');
    overlay.className = 'ui-dialog';
    overlay.innerHTML = `<div class="ud-box" style="max-width:460px" role="dialog" aria-modal="true">
      <div class="ud-icon">🎨</div><h3>سمة المكتبة</h3>
      <div class="theme-grid">${LIB_THEMES.map((t) => `
        <button class="theme-swatch ${t.id === cur ? 'on' : ''}" data-id="${t.id}" title="${esc(t.label)}">
          <span class="ts-fill" style="background:radial-gradient(130% 100% at 82% 0%, ${t.glow}, ${t.bg} 68%)"></span>
          <span class="ts-name">${esc(t.label)}</span>
          <span class="ts-dot" style="background:${t.dot}"></span>
          <span class="ts-check">✓</span>
        </button>`).join('')}</div>
      <h4 class="style-h">أسلوب العرض</h4>
      <div class="style-grid">${LIB_STYLES.map((t) => `
        <button class="style-opt ${t.id === libStyle() ? 'on' : ''}" data-style="${t.id}">
          <span class="so-pic so-${t.id}"><i></i><i></i><i></i></span>
          <b>${esc(t.label)}</b><small>${esc(t.hint)}</small>
        </button>`).join('')}</div>
      <div class="ud-actions"><button class="ud-cancel">تمّ</button></div></div>`;
    document.body.appendChild(overlay);
    overlay.querySelectorAll('.style-opt').forEach((so) => so.onclick = () => {
      applyLibStyle(so.dataset.style);
      if (Store.markSettingsChanged) Store.markSettingsChanged();
      overlay.querySelectorAll('.style-opt').forEach((x) => x.classList.toggle('on', x === so));
      render(); maybeAutoDock();
    });
    const close = () => overlay.remove();
    overlay.querySelector('.ud-cancel').onclick = close;
    overlay.onclick = (e) => { if (e.target === overlay) close(); };
    overlay.querySelectorAll('.theme-swatch').forEach((sw) => sw.onclick = () => {
      applyLibTheme(sw.dataset.id);
      if (Store.markSettingsChanged) Store.markSettingsChanged();
      overlay.querySelectorAll('.theme-swatch').forEach((x) => x.classList.toggle('on', x === sw));
    });
  }

  /* ─── تطبيق أندرويد (غلاف TWA لنفس الموقع: يتحدّث مع كل إصدار للويب تلقائياً) ─── */
  const APK_URL = 'https://github.com/ahmedm4/midad-library/releases/latest/download/midad.apk';
  const inAndroidApp = () => { try { return sessionStorage.getItem('midad-twa') === '1'; } catch { return false; } };
  const isAndroidWeb = () => /Android/i.test(navigator.userAgent) && !inAndroidApp();
  function openAndroidApp() {
    document.querySelectorAll('.ui-dialog').forEach((m) => m.remove());
    const o = document.createElement('div');
    o.className = 'ui-dialog';
    o.innerHTML = `<div class="ud-box apk-box" role="dialog" aria-modal="true" aria-labelledby="apk-h">
      <div class="ud-icon">📲</div><h3 id="apk-h">تطبيق مِداد لأندرويد</h3>
      <ul class="apk-list">
        <li>📂 <b>«فتح بواسطة مِداد»</b> لملفات PDF وEPUB من مدير الملفات أو واتساب</li>
        <li>↗️ <b>شارِك</b> أي كتاب أو رابط إلى مِداد من التطبيقات الأخرى</li>
        <li>🔄 يتحدّث تلقائياً مع كل إصدار جديد — لا حاجة لتنزيله مرة أخرى</li>
        <li>📚 كتبك وإعداداتك ومزامنتك كما هي</li>
      </ul>
      <a class="apk-dl" href="${APK_URL}" rel="noopener">⬇️ نزّل التطبيق (APK)</a>
      <details class="apk-how"><summary>كيف أثبّته؟</summary>
        <ol><li>افتح الملف المنزَّل <b>midad.apk</b> من الإشعارات أو مجلّد التنزيلات.</li>
        <li>إن سألك الهاتف، اسمح لـChrome بـ«تثبيت تطبيقات غير معروفة» ثم ارجع واضغط «تثبيت».</li>
        <li>افتح «مِداد» من الشاشة الرئيسية. أول تشغيل يحتاج اتصالاً بالإنترنت.</li></ol>
        <p>كتب التطبيق منفصلة عن كتب المتصفح: فعّل المزامنة (زر السحابة) لتصلك كتبك فيه، أو صدّر نسخة احتياطية من هنا واستوردها هناك.</p>
      </details>
      <div class="ud-actions"><button class="ud-cancel">إغلاق</button></div></div>`;
    document.body.appendChild(o);
    o.querySelector('.ud-cancel').onclick = () => o.remove();
    o.onclick = (e) => { if (e.target === o) o.remove(); };
  }

  /* ─── قائمة المكتبة: إحصائيات + نسخ احتياطي ─── */
  function wireLibMenu() {
    $('#btn-lib-menu').onclick = (e) => {
      closeCardMenu();
      const menu = document.createElement('div');
      menu.className = 'bc-menu';
      menu.innerHTML = `
        ${window.Cloud && Cloud.isAdmin && Cloud.isAdmin() ? `<button data-act="admin">🛡 لوحة التحكم${adminPending ? ` <i class="menu-badge">${adminPending}</i>` : ''}</button>` : ''}
        <button data-act="libai">🔍 اسأل مكتبتك</button>
        <button data-act="review">🃏 مراجعة البطاقات${reviewDueCount ? ` <i class="menu-badge">${reviewDueCount}</i>` : ''}</button>
        <button data-act="stats">📊 إحصائيات قراءتك</button>
        <button data-act="wrapped">🎁 سنتي في القراءة</button>
        <button data-act="quotes">✍️ مقتبساتي</button>
        <button data-act="vocab">📒 كلماتي</button>
        <button data-act="capture">📷 اقتباس من كتاب ورقي</button>
        <button data-act="theme">🎨 السمة وأسلوب العرض</button>
        ${isAndroidWeb() ? '<button data-act="android">📲 تطبيق أندرويد</button>' : ''}
        <button data-act="keys">🤖 الذكاء الاصطناعي</button>
        <button data-act="enrich">✨ أكمل بيانات الكتب</button>
        <button data-act="dups">🔁 الكتب المكرّرة</button>
        <button data-act="notes">📝 تصدير ملاحظاتي</button>
        <button data-act="backup">📦 تصدير نسخة احتياطية</button>
        <button data-act="restore">📥 استيراد نسخة احتياطية</button>`;
      document.body.appendChild(menu);
      const r = e.currentTarget.getBoundingClientRect();
      menu.style.top = r.bottom + 8 + 'px';
      menu.style.left = Math.max(10, r.left - menu.offsetWidth + r.width) + 'px';
      menu.onclick = (ev) => {
        const act = ev.target.dataset.act;
        closeCardMenu();
        if (act === 'stats') openStats();
        else if (act === 'quotes') openQuotes();
        else if (act === 'wrapped') openWrapped();
        else if (act === 'vocab') openVocab();
        else if (act === 'capture') openCapture();
        else if (act === 'enrich') openEnrich();
        else if (act === 'dups') openDuplicates();
        else if (act === 'theme') openThemePicker();
        else if (act === 'android') openAndroidApp();
        else if (act === 'review') openReview();
        else if (act === 'libai') openLibAI();
        else if (act === 'keys') openAiKeyDialog();
        else if (act === 'notes') exportNotes(null);
        else if (act === 'admin') location.href = 'admin.html';
        else if (act === 'backup') exportBackup();
        else if (act === 'restore') $('#import-input').click();
      };
      setTimeout(() => document.addEventListener('pointerdown', (ev) => { if (!menu.contains(ev.target)) closeCardMenu(); }, { once: true }));
    };
    $('#import-input').onchange = (e) => {
      if (e.target.files[0]) importBackup(e.target.files[0]);
      e.target.value = '';
    };
    const sm = $('#stats-modal');
    sm.querySelectorAll('[data-close]').forEach((b) => (b.onclick = () => (sm.hidden = true)));
    sm.onclick = (e) => { if (e.target === sm) sm.hidden = true; };
  }

  /* ─── إعداد الذكاء الاصطناعي: مفتاح Gemini خاص بالمستخدم ───
     لمن لا يملك حساباً في مشروع صاحب التطبيق: مفتاح مجاني من Google يُحفظ على هذا الجهاز فقط
     ويتصل المتصفح بـGemini مباشرة. صاحب المشروع يستعمل مفاتيح الخادم كما كان. */
  function openAiKeyDialog(reason) {
    document.querySelectorAll('.ui-dialog').forEach((m) => m.remove());
    const own = !!(window.AIDirect && AIDirect.hasKey());
    const server = !!(window.Cloud && Cloud.isSignedIn && Cloud.isSignedIn());
    const status = own ? '✅ يعمل بمفتاحك الخاص (…' + esc(AIDirect.getKey().slice(-4)) + ')'
      : server ? '✅ يعمل عبر خادم التطبيق بحسابك' : '⚪ غير مفعّل بعد';
    const overlay = document.createElement('div');
    overlay.className = 'ui-dialog';
    overlay.innerHTML = `
      <div class="ud-box aik-box" role="dialog" aria-modal="true" aria-labelledby="aik-title">
        <div class="ud-icon">🤖</div>
        <h3 id="aik-title">الذكاء الاصطناعي</h3>
        ${reason ? `<p class="aik-reason">${esc(reason)}</p>` : ''}
        <p class="aik-status">${status}</p>
        <p class="aik-lead">المساعد واستخراج النص من الصفحات المصوّرة والصوت الطبيعي تعمل بمفتاح <b>Gemini</b> مجاني من Google.
          يُحفظ مفتاحك <b>على هذا الجهاز فقط</b>، ويتصل المتصفح بـ Google مباشرة، فلا يمرّ بأي خادم آخر ولا يدخل النسخة الاحتياطية.</p>
        <ol class="aik-steps">
          <li>افتح <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey</a> وسجّل الدخول بحساب Google.</li>
          <li>اضغط <b>Create API key</b> وانسخ المفتاح.</li>
          <li>الصقه هنا واضغط «اختبر واحفظ».</li>
        </ol>
        <input type="password" class="aik-input" dir="ltr" placeholder="AIza… أو AQ.…" autocomplete="off" aria-label="مفتاح Gemini" value="">
        <p class="aik-msg" role="status"></p>
        <div class="ud-actions">
          <button class="ud-cancel">إغلاق</button>
          ${own ? '<button class="aik-del">حذف المفتاح</button>' : ''}
          ${server && !own ? '<button class="aik-diag">فحص مفاتيح الخادم</button>' : ''}
          <button class="ud-ok btn-gold aik-save">اختبر واحفظ</button>
        </div>
        <p class="aik-note">لا تُدخل مفتاحك على جهاز يستعمله غيرك.</p>
      </div>`;
    document.body.appendChild(overlay);
    const close = () => overlay.remove();
    const msg = overlay.querySelector('.aik-msg');
    const input = overlay.querySelector('.aik-input');
    overlay.querySelector('.ud-cancel').onclick = close;
    overlay.onclick = (e) => { if (e.target === overlay) close(); };
    const del = overlay.querySelector('.aik-del');
    if (del) del.onclick = () => { AIDirect.setKey(''); close(); toast('حُذف مفتاح Gemini من هذا الجهاز'); };
    const diag = overlay.querySelector('.aik-diag');
    if (diag) diag.onclick = () => { close(); checkAiKeys(); };
    overlay.querySelector('.aik-save').onclick = async (e) => {
      const btn = e.currentTarget;
      const k = input.value.trim();
      // صيغتا مفاتيح Google: القديمة AIza… والجديدة AQ.… (فيها نقاط)
      if (!/^[A-Za-z0-9_.\-]{20,}$/.test(k)) { msg.textContent = 'الصق المفتاح كما نسخته من Google AI Studio (يبدأ عادةً بـ AIza أو AQ.)'; msg.className = 'aik-msg bad'; return; }
      btn.disabled = true; msg.textContent = '⏳ جارٍ اختبار المفتاح…'; msg.className = 'aik-msg';
      const r = await AIDirect.test(k);
      btn.disabled = false;
      if (!r.ok) { msg.textContent = '✗ ' + r.error; msg.className = 'aik-msg bad'; return; }
      AIDirect.setKey(k);
      close();
      toast('✓ فُعّل المساعد الذكي بمفتاحك الخاص', 'gold');
    };
    setTimeout(() => input.focus(), 60);
  }
  // بوابة موحّدة: إن لم يتوفّر الذكاء الاصطناعي افتح نافذة إعداده بسبب واضح
  function needAI(what) {
    if (window.Cloud && Cloud.aiReady && Cloud.aiReady()) return false;
    openAiKeyDialog(`${what} يحتاج مفتاح Gemini الخاص بك (مجاني).`);
    return true;
  }

  // فحص مفاتيح الذكاء المُحمّلة في دالة الخادم (للتأكد من تعدّدها وتمايزها)
  async function checkAiKeys() {
    if (needAI('فحص المفاتيح')) return;
    toast('⏳ جارٍ الفحص…');
    try {
      const res = await Cloud.aiInvoke({ action: 'diag' });
      await uiConfirm(
        `${res}\n\nملاحظة: تعدّد المفاتيح يفيد فقط إذا كان كل مفتاح من حساب Google مختلف (حصص منفصلة). المفاتيح من نفس الحساب تتشارك الحصّة.`,
        { title: '🔑 مفاتيح الذكاء', okText: 'حسناً', cancelText: 'إغلاق', icon: '🔑' });
    } catch (e) {
      toast('تعذّر الفحص: ' + ((e && e.message) || 'خطأ'));
    }
  }

  /* ─── اسأل مكتبتك: بحث ذكي عبر كل الكتب (RAG مبسّط) ─── */
  let reviewDueCount = 0;

  /* ─── مراجعة البطاقات بالتكرار المتباعد (نظام Leitner) ─── */
  const SRS_INTERVALS = [0, 6e5, 864e5, 2592e5, 6048e5, 1382e5 * 10]; // box0غير مستخدم:10د،1ي،3ي،7ي،16ي
  async function openReview(opts = {}) {
    const modal = $('#review-modal'), body = $('#review-body');
    modal.hidden = false;
    modal.querySelectorAll('[data-close]').forEach((btn) => (btn.onclick = () => { modal.hidden = true; refresh(); }));
    modal.onclick = (e) => { if (e.target === modal) { modal.hidden = true; refresh(); } };

    const now = Date.now();
    const decks = await Store.getAllDecks();
    // اجمع البطاقات المستحقّة مع مرجع كتابها
    const queue = [];
    const deckMap = {}; // bookId → cards (للتعديل والحفظ)
    for (const d of decks) {
      deckMap[d.bookId] = d.cards || [];
      const bk = books.find((x) => x.id === d.bookId);
      for (const c of (d.cards || [])) if (!c.del && (c.due || 0) <= now && (!opts.words || c.kind === 'word')) queue.push({ bookId: d.bookId, card: c, title: bk ? bk.title : '' });
    }
    if (!queue.length) {
      const total = decks.reduce((n, d) => n + (d.cards || []).filter((c) => !c.del).length, 0);
      body.innerHTML = `<div class="rev-done">${total ? '🎉 أحسنت! لا بطاقات مستحقّة للمراجعة الآن.<br><span>عُد لاحقاً — ستُذكّرك البطاقات في وقتها.</span>' : '🃏 لا بطاقات محفوظة بعد.<br><span>وّلد بطاقات مراجعة من مساعد القراءة داخل أي كتاب، واضغط «احفظ للمراجعة».</span>'}</div>`;
      return;
    }
    // خلط
    for (let i = queue.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [queue[i], queue[j]] = [queue[j], queue[i]]; }

    let idx = 0, reviewed = 0;
    const dirty = new Set();
    const saveDirty = async () => { for (const id of dirty) { await Store.saveDeck(id, deckMap[id]); if (window.Cloud) Cloud.pushDeck(id); } dirty.clear(); };

    const showCard = () => {
      if (idx >= queue.length) {
        body.innerHTML = `<div class="rev-done">🎉 أنهيت المراجعة! راجعتَ ${reviewed} بطاقة.<br><span>عُد غداً لتثبيت ما تعلّمت.</span></div>`;
        saveDirty();
        return;
      }
      const item = queue[idx];
      body.innerHTML = `
        <div class="rev-progress">بطاقة ${idx + 1} من ${queue.length}${item.title ? ` · <span>${esc(item.title)}</span>` : ''}</div>
        <div class="rev-card"><div class="rev-q">${esc(item.card.q)}</div><div class="rev-a" id="rev-a" hidden>${esc(item.card.a)}</div></div>
        <div class="rev-actions" id="rev-actions">
          <button class="btn-gold rev-show" id="rev-show">أظهر الجواب</button>
        </div>`;
      $('#rev-show').onclick = () => {
        $('#rev-a').hidden = false;
        $('#rev-actions').innerHTML = `
          <button class="rev-again" data-g="0">لم أتذكّر ✗</button>
          <button class="rev-good" data-g="1">أتذكّر ✓</button>`;
        $('#rev-actions').querySelectorAll('button').forEach((b) => (b.onclick = () => grade(+b.dataset.g)));
      };
    };
    const grade = (good) => {
      const c = queue[idx].card;
      if (good) { c.box = Math.min((c.box || 1) + 1, 5); c.due = Date.now() + SRS_INTERVALS[c.box]; }
      else { c.box = 1; c.due = Date.now() + 6e4; } // أعِدها بعد دقيقة ضمن الجلسة
      c.mt = Date.now(); // ختم المراجعة — يحسم التعارض عند المزامنة بين الأجهزة
      dirty.add(queue[idx].bookId);
      reviewed++; idx++;
      showCard();
    };
    showCard();
  }

  let libAiWired = false, libAiBusy = false;
  function openLibAI() {
    if (needAI('«اسأل مكتبتك»')) return;
    const modal = $('#libai-modal');
    modal.hidden = false;
    if (!libAiWired) {
      libAiWired = true;
      modal.querySelectorAll('[data-close]').forEach((b) => (b.onclick = () => (modal.hidden = true)));
      modal.onclick = (e) => { if (e.target === modal) modal.hidden = true; };
      $('#libai-send').onclick = () => askLibrary();
      $('#libai-input').onkeydown = (e) => { if (e.key === 'Enter') askLibrary(); };
    }
    setTimeout(() => $('#libai-input').focus(), 80);
  }

  function libAiMsg(kind, html) {
    const el = document.createElement('div');
    el.className = 'ai-msg ' + kind; el.innerHTML = html;
    const hint = $('#libai-body').querySelector('.ai-hint'); if (hint) hint.remove();
    $('#libai-body').appendChild(el);
    $('#libai-body').scrollTop = $('#libai-body').scrollHeight;
    return el;
  }

  async function askLibrary() {
    if (libAiBusy) return;
    const q = $('#libai-input').value.trim();
    if (!q) return;
    $('#libai-input').value = '';
    libAiMsg('user', esc(q));
    const loading = libAiMsg('ai loading', '<span class="ai-typing"><i></i><i></i><i></i></span>');
    libAiBusy = true;
    try {
      // اجمع مقتطفات ذات صلة من نصوص الكتب المتاحة (نصية + PDF مفهرس/مُستخرَج)
      // نُبقي الحروف العربية واللاتينية والأرقام فقط (نحذف علامات الترقيم والتشكيل)
      const words = [...new Set(q.split(/\s+/).map((w) => w.replace(/[^ء-يa-zA-Z0-9]/g, '')).filter((w) => w.length >= 3))];
      const snippets = [];
      for (const b of books) {
        if (snippets.length >= 30) break;
        const s = await searchableOf(b, false); // المُخزَّن فقط (سرعة)
        if (!s || !s.text) continue;
        for (const w of words) {
          for (const h of findHits(s.text, w, 2)) {
            let page = '';
            if (b.type === 'pdf' && s.pageStarts) { let pg = 1; for (let k = 0; k < s.pageStarts.length; k++) if (s.pageStarts[k] <= h.off) pg = k + 1; page = ' ص ' + pg; }
            snippets.push(`من كتاب «${b.title}»${page}: …${snippetClean(h.before + h.hit + h.after)}…`);
          }
        }
      }
      const ctx = [...new Set(snippets)].slice(0, 18).join('\n\n');
      if (!ctx) {
        loading.classList.remove('loading');
        loading.innerHTML = 'لم أجد نصاً ذا صلة في مكتبتك. تأكّد من فهرسة كتبك: افتح الكتب المصوّرة مرّة (أو استخرج نصها)، ثم أعد المحاولة.';
        return;
      }
      const res = await Cloud.aiInvoke({ action: 'library', question: q, text: ctx });
      loading.classList.remove('loading');
      loading.innerHTML = (window.Reader && Reader.mdToHtml) ? Reader.mdToHtml(res) : esc(res).replace(/\n/g, '<br>');
    } catch (e) {
      loading.classList.remove('loading'); loading.classList.add('err');
      loading.innerHTML = '⚠ ' + esc((e && e.message) || 'تعذّر الحصول على رد');
    } finally { libAiBusy = false; $('#libai-body').scrollTop = $('#libai-body').scrollHeight; }
  }

  const getYearGoal = () => { try { return Math.max(1, parseInt(localStorage.getItem('midad-year-goal') || '12', 10) || 12); } catch { return 12; } };
  // يُزامَن مع حزمة الإعدادات (Store.getSyncedSettings) — التعديل يختم الحزمة ويدفعها
  const setYearGoal = (n) => { try { localStorage.setItem('midad-year-goal', String(n)); } catch {} if (Store.markSettingsChanged) Store.markSettingsChanged(); };

  /* ─── 🎁 سنتي في القراءة: قصّة عامك في شرائح مصوّرة (js/studio.js) ─── */
  async function openWrapped() {
    if (!window.Studio) return toast('تعذّر التحميل — أعد فتح التطبيق');
    toast('🎁 تُجهَّز حكاية عامك…');
    // كلمات «كلماتي» المضافة هذا العام (من رزم البطاقات)
    let words = 0;
    try {
      const yS = new Date(new Date().getFullYear(), 0, 1).getTime();
      const decks = await Promise.all(books.map((b) => Store.getDeck(b.id).catch(() => null)));
      for (const d of decks) for (const c of (d && d.cards) || []) if (c.kind === 'word' && !c.del && (parseInt(String(c.id).slice(2), 10) || c.mt || 0) >= yS) words++;
    } catch {}
    const log = Store.getCombinedLog ? Store.getCombinedLog() : Store.getLog();
    try { await Studio.wrapped({ books, states, log, quotes: allQuotes(), yearGoal: getYearGoal(), words }); }
    catch (e) { toast('تعذّر إنشاء الحكاية: ' + ((e && e.message) || '')); }
  }

  /* ─── مقتبساتي: كل ما ظلّلته في كل الكتب، في مكان واحد ─── */
  function allQuotes() {
    const out = [];
    for (const b of books) {
      const st = states[b.id]; if (!st) continue;
      for (const h of (st.highlights || [])) if (normSpace(h.text || '')) out.push({ id: h.id, book: b, text: normSpace(h.text), note: h.note || '', color: h.color, at: h.at || 0, jump: { find: normSpace(h.text).slice(0, 60) } });
      for (const h of (st.pdfHighlights || [])) if (normSpace(h.text || '')) out.push({ id: h.id, book: b, text: normSpace(h.text), note: h.note || '', color: h.color, at: h.at || 0, page: h.page, jump: { page: h.page } });
    }
    // مقتبسات مصوّرة من كتب ورقية
    for (const b of books) for (const pq of (b.paper && b.paperQuotes) || []) if (normSpace(pq.text || '')) out.push({ id: pq.id, book: b, text: normSpace(pq.text), note: pq.note || '', color: '#4fb3a9', at: pq.at || 0, page: pq.page || undefined, jump: { find: normSpace(pq.text).slice(0, 60) } });
    return out;
  }
  // مقتبس اليوم: ثابت طوال اليوم، يتغيّر كل يوم (من المقتبسات المتوسّطة الطول)
  function quoteOfDay() {
    const qs = allQuotes().filter((x) => x.text.length >= 25 && x.text.length <= 320);
    if (!qs.length) return null;
    qs.sort((a, b) => String(a.id).localeCompare(String(b.id)));
    const k = Store.todayKey();
    return qs[Math.abs(hashCode(k)) % qs.length];
  }
  function openQuotes(focusId) {
    document.querySelectorAll('.ui-dialog').forEach((m) => m.remove());
    const all = allQuotes();
    let q = '', bookF = '', sortBy = 'new';
    const o = document.createElement('div');
    o.className = 'ui-dialog';
    const bookIds = [...new Set(all.map((x) => x.book.id))];
    o.innerHTML = `<div class="ud-box qt-box" role="dialog" aria-modal="true" aria-labelledby="qt-title">
      <h3 id="qt-title">✍️ مقتبساتي <small>${all.length}</small></h3>
      ${all.length ? `<div class="qt-tools">
        <input type="search" class="qt-q" placeholder="ابحث في مقتبساتك وتعليقاتك…" aria-label="بحث في المقتبسات">
        <select class="qt-book" aria-label="الكتاب"><option value="">كل الكتب (${bookIds.length})</option>${bookIds.map((id) => { const b = books.find((x) => x.id === id); return `<option value="${esc(id)}">${esc(b.title)}</option>`; }).join('')}</select>
        <select class="qt-sort" aria-label="الترتيب"><option value="new">الأحدث</option><option value="old">الأقدم</option><option value="book">حسب الكتاب</option><option value="long">الأطول</option></select>
        <button class="qt-rand" title="مقتبس عشوائي">🎲</button>
      </div>` : ''}
      <div class="qt-list" role="list"></div>
      <div class="ud-actions"><button class="qt-cap">📷 من كتاب ورقي</button>${all.length ? '<button class="qt-export">📝 تصدير</button>' : ''}<button class="ud-cancel">إغلاق</button></div></div>`;
    document.body.appendChild(o);
    const close = () => o.remove();
    o.querySelector('.ud-cancel').onclick = close;
    o.onclick = (e) => { if (e.target === o) close(); };
    o.querySelector('.qt-cap').onclick = () => { close(); openCapture(); };
    const list = o.querySelector('.qt-list');
    if (!all.length) { list.innerHTML = '<p class="cr-empty">لم تظلّل شيئاً بعد. حدّد عبارة أثناء القراءة واختر لوناً — تظهر هنا كل مقتبساتك من كل الكتب. ولكتبك الورقية: «📷 من كتاب ورقي».</p>'; return; }
    const draw = (onlyId) => {
      let items = all.filter((x) => (!bookF || x.book.id === bookF) && (!q || ArSearch.test(x.text + ' ' + x.note + ' ' + x.book.title, q)));
      if (onlyId) items = all.filter((x) => x.id === onlyId);
      items.sort(sortBy === 'old' ? (a, b) => a.at - b.at : sortBy === 'book' ? (a, b) => a.book.title.localeCompare(b.book.title, 'ar') || (a.page || 0) - (b.page || 0) : sortBy === 'long' ? (a, b) => b.text.length - a.text.length : (a, b) => b.at - a.at);
      const shown = items.slice(0, 200);
      list.innerHTML = shown.length ? shown.map((x, i) => `<figure class="qt-item${x.id === focusId ? ' focus' : ''}" role="listitem" style="--qc:${esc(x.color || '#d9a94f')}">
          <blockquote>${esc(x.text)}</blockquote>
          ${x.note ? `<p class="qt-note">📝 ${esc(x.note)}</p>` : ''}
          <figcaption><span>— ${esc(x.book.title)}${x.book.author ? '، ' + esc(x.book.author) : ''}${x.page ? ` · ص ${x.page}` : ''}</span>
            <span class="qt-acts"><button data-i="${i}" data-a="card" title="بطاقة صورة">🖼</button><button data-i="${i}" data-a="copy" title="نسخ">📋</button><button data-i="${i}" data-a="open" title="افتح في الكتاب">📖</button></span></figcaption>
        </figure>`).join('') + (items.length > shown.length ? `<p class="cr-empty">تُعرض ${shown.length} من ${items.length} — ضيّق البحث</p>` : '')
        : '<p class="cr-empty">لا نتائج</p>';
      list.querySelectorAll('[data-a]').forEach((btn) => (btn.onclick = async () => {
        const x = shown[+btn.dataset.i];
        if (btn.dataset.a === 'open') { close(); openBook(x.book.id, x.jump); return; }
        if (btn.dataset.a === 'card') { if (window.Studio) Studio.quoteCard({ text: x.text, title: x.book.title, author: x.book.author, cover: x.book.cover, page: x.page }); return; }
        const txt = `«${x.text}»\n— ${x.book.title}${x.book.author ? '، ' + x.book.author : ''}`;
        try { await navigator.clipboard.writeText(txt); toast('✓ نُسخ المقتبس', 'gold'); } catch { toast('تعذّر النسخ'); }
      }));
      const f = list.querySelector('.focus'); if (f) f.scrollIntoView({ block: 'center' });
    };
    let t;
    o.querySelector('.qt-q').oninput = (e) => { clearTimeout(t); t = setTimeout(() => { q = e.target.value.trim(); draw(); }, 200); };
    o.querySelector('.qt-book').onchange = (e) => { bookF = e.target.value; draw(); };
    o.querySelector('.qt-sort').onchange = (e) => { sortBy = e.target.value; draw(); };
    o.querySelector('.qt-rand').onclick = () => { const x = all[Math.floor(Math.random() * all.length)]; focusId = x.id; draw(x.id); };
    o.querySelector('.qt-export').onclick = () => { close(); exportNotes(null); };
    draw();
  }

  /* ─── 📷 اقتباس من كتاب ورقي: صورة ← تحديد المقطع ← استخراج النص ← تحرير ← حفظ ───
     يُحفظ في «كتاب ورقي» داخل المكتبة (نصّه مقتبساتك منه) فيُزامَن ويظهر في «مقتبساتي» والبحث. */
  function paperText(b) {
    const qs = (b.paperQuotes || []).slice().sort((x, y) => (x.page || 1e9) - (y.page || 1e9) || x.at - y.at);
    let t = `# مقتبسات من «${b.title}»\n~ ${b.author ? b.author + ' · ' : ''}كتاب ورقي — ${qs.length} مقتبس\n\n`;
    for (const q of qs) {
      t += q.text.split(/\n+/).map((l) => '> ' + l.trim()).filter((l) => l.length > 2).join('\n') + '\n\n';
      t += `~ ${q.page ? 'ص ' + q.page + ' · ' : ''}${new Date(q.at).toLocaleDateString('ar')}\n\n`;
      if (q.note) t += `📝 ${q.note}\n\n`;
      t += '***\n\n';
    }
    return t;
  }
  async function openCapture(preBookId) {
    document.querySelectorAll('.ui-dialog').forEach((m) => m.remove());
    const o = document.createElement('div');
    o.className = 'ui-dialog';
    o.innerHTML = `<div class="ud-box cap-box" role="dialog" aria-modal="true" aria-labelledby="cap-title">
      <h3 id="cap-title">📷 اقتباس من كتاب ورقي</h3><div class="cap-body"></div></div>`;
    document.body.appendChild(o);
    const body = o.querySelector('.cap-body');
    const close = () => o.remove();
    o.onclick = (e) => { if (e.target === o) close(); };
    let img = null, sel = null; // sel: تحديد بنسب الصورة {x,y,w,h}

    function pick() {
      body.innerHTML = `<p>صوّر الصفحة، ثم حدّد بإصبعك المقطع الذي يعجبك — يُستخرج نصّه ويُحفظ في مكتبتك مع اسم الكتاب ورقم الصفحة.</p>
        <div class="cap-pick"><label class="btn-gold">📷 صوّر الصفحة<input type="file" accept="image/*" capture="environment" hidden></label>
        <label class="ud-cancel cap-gal">🖼 من الصور<input type="file" accept="image/*" hidden></label></div>
        <div class="ud-actions"><button class="ud-cancel cap-close">إغلاق</button></div>`;
      body.querySelector('.cap-close').onclick = close;
      body.querySelectorAll('input[type=file]').forEach((inp) => (inp.onchange = async () => {
        const f = inp.files && inp.files[0]; if (!f) return;
        try {
          const bmp = await createImageBitmap(f, { imageOrientation: 'from-image' }).catch(() => createImageBitmap(f));
          img = bmp; sel = null; crop();
        } catch { toast('تعذّر فتح الصورة'); }
      }));
    }

    function crop() {
      body.innerHTML = `<p class="cap-tip">اسحب لتحديد المقطع (أو استخرج نص الصورة كلها)</p>
        <div class="cap-stage"><canvas class="cap-cv"></canvas><div class="cap-sel" hidden></div></div>
        <div class="ud-actions"><button class="ud-cancel cap-back">↺ صورة أخرى</button><button class="btn-gold cap-ocr">✨ استخرج النص</button></div>`;
      const cv = body.querySelector('.cap-cv'), box = body.querySelector('.cap-sel'), stage = body.querySelector('.cap-stage');
      const maxW = Math.min(stage.clientWidth || 420, 560), sc = Math.min(1, maxW / img.width, (innerHeight * 0.5) / img.height);
      cv.width = Math.round(img.width * sc); cv.height = Math.round(img.height * sc);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      let start = null;
      const pt = (e) => { const r = cv.getBoundingClientRect(); return { x: Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), y: Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)) }; };
      const show = () => {
        if (!sel) { box.hidden = true; return; }
        box.hidden = false;
        Object.assign(box.style, { left: sel.x * cv.clientWidth + 'px', top: sel.y * cv.clientHeight + 'px', width: sel.w * cv.clientWidth + 'px', height: sel.h * cv.clientHeight + 'px' });
      };
      cv.style.touchAction = 'none';
      cv.onpointerdown = (e) => { start = pt(e); cv.setPointerCapture(e.pointerId); sel = null; show(); };
      cv.onpointermove = (e) => { if (!start) return; const p = pt(e); sel = { x: Math.min(start.x, p.x), y: Math.min(start.y, p.y), w: Math.abs(p.x - start.x), h: Math.abs(p.y - start.y) }; show(); };
      cv.onpointerup = () => { start = null; if (sel && (sel.w < 0.03 || sel.h < 0.02)) { sel = null; show(); } };
      body.querySelector('.cap-back').onclick = pick;
      body.querySelector('.cap-ocr').onclick = () => extract();
    }

    async function extract() {
      const s = sel || { x: 0, y: 0, w: 1, h: 1 };
      const sx = s.x * img.width, sy = s.y * img.height, sw = s.w * img.width, sh = s.h * img.height;
      const k = Math.min(1, 2000 / Math.max(sw, sh));
      const c = document.createElement('canvas'); c.width = Math.round(sw * k); c.height = Math.round(sh * k);
      c.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
      body.innerHTML = '<p class="cap-wait">⏳ يجري استخراج النص…</p>';
      let text = '';
      try {
        if (window.Cloud && Cloud.aiReady && Cloud.aiReady()) {
          const b64 = c.toDataURL('image/jpeg', 0.9).split(',')[1];
          text = String(await Cloud.aiInvoke({ action: 'ocr', image: b64, mimeType: 'image/jpeg' }) || '');
          text = text.replace(/^#+\s*/gm, '').replace(/^>\s*/gm, '').replace(/^---$/gm, '').replace(/\*\*/g, '');
        } else if (window.LocalOCR) {
          const r = await LocalOCR.recognizeCanvas(c, (m) => { const w = body.querySelector('.cap-wait'); if (w) w.textContent = '⏳ ' + m; });
          text = r.text; LocalOCR.release();
        }
      } catch (e) { toast((e && e.message) || 'تعذّر استخراج النص — يمكنك كتابته بنفسك'); }
      text = text.replace(/\n{3,}/g, '\n\n').trim();
      // رقم الصفحة: سطر قصير فيه رقم وحده (أول الصفحة أو آخرها)
      let page = '';
      const lines = text.split('\n');
      for (const i of [lines.length - 1, 0]) { const m = (lines[i] || '').trim().match(/^[-—(]?\s*([0-9٠-٩]{1,4})\s*[-—)]?$/); if (m) { page = m[1].replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)); lines.splice(i, 1); break; } }
      edit(lines.join('\n').trim(), page);
    }

    function edit(text, page) {
      const papers = books.filter((b) => b.paper).sort((a, b) => (b.updatedAt || b.addedAt || 0) - (a.updatedAt || a.addedAt || 0));
      const def = preBookId || (papers[0] && papers[0].id) || '';
      body.innerHTML = `
        <label class="cap-l">النص (عدّله أو اختصره كما تشاء)<textarea class="cap-text" rows="6" dir="rtl">${esc(text)}</textarea></label>
        <div class="cap-row">
          <label class="cap-l">من كتاب<select class="cap-book">${papers.map((b) => `<option value="${esc(b.id)}"${b.id === def ? ' selected' : ''}>${esc(b.title)}</option>`).join('')}<option value=""${def ? '' : ' selected'}>➕ كتاب ورقي جديد…</option></select></label>
          <label class="cap-l cap-pg">الصفحة<input class="cap-page" inputmode="numeric" value="${esc(page)}" placeholder="—"></label>
        </div>
        <div class="cap-new"${def ? ' hidden' : ''}><input class="cap-title" placeholder="عنوان الكتاب"><input class="cap-author" placeholder="المؤلف (اختياري)"></div>
        <label class="cap-l">تعليقك (اختياري)<input class="cap-note" placeholder="لماذا استوقفك؟"></label>
        <div class="ud-actions"><button class="ud-cancel cap-again">📷 صورة أخرى</button><button class="btn-gold cap-save">✍️ احفظ المقتبس</button></div>`;
      const selB = body.querySelector('.cap-book');
      selB.onchange = () => { body.querySelector('.cap-new').hidden = !!selB.value; if (!selB.value) body.querySelector('.cap-title').focus(); };
      body.querySelector('.cap-again').onclick = pick;
      body.querySelector('.cap-save').onclick = async (e) => {
        const btn = e.currentTarget;
        const qt = body.querySelector('.cap-text').value.trim();
        if (qt.length < 3) return toast('النص فارغ');
        let id = selB.value;
        const now = Date.now();
        const pg = parseInt(body.querySelector('.cap-page').value, 10) || 0;
        const quote = { id: 'pq' + now + Math.random().toString(36).slice(2, 6), text: qt, page: pg || undefined, note: body.querySelector('.cap-note').value.trim(), at: now };
        btn.disabled = true;
        try {
          if (!id) {
            const title = body.querySelector('.cap-title').value.trim();
            if (!title) { btn.disabled = false; return toast('اكتب عنوان الكتاب'); }
            const meta = { title, author: body.querySelector('.cap-author').value.trim(), category: 'أخرى', type: 'text', paper: true, paperQuotes: [quote], updatedAt: now };
            id = await Store.addBook(meta, paperText(meta));
          } else {
            const b = await Store.getBook(id);
            const pq = [...(b.paperQuotes || []), quote];
            await Store.updateBook(id, { paperQuotes: pq, updatedAt: now });
            await Store.updatePayload(id, paperText({ ...b, paperQuotes: pq }));
          }
          if (window.Cloud) Cloud.pushBook(id);
          await refresh();
          const b = books.find((x) => x.id === id);
          body.innerHTML = `<p class="cap-done">✅ حُفظ المقتبس في «${esc(b ? b.title : '')}»</p>
            <div class="ud-actions"><button class="ud-cancel cap-close">إغلاق</button><button class="cap-q">✍️ مقتبساتي</button><button class="btn-gold cap-more">📷 مقتبس آخر</button></div>`;
          body.querySelector('.cap-close').onclick = close;
          body.querySelector('.cap-q').onclick = () => { close(); openQuotes(quote.id); };
          body.querySelector('.cap-more').onclick = () => { preBookId = id; pick(); };
        } catch (err) { btn.disabled = false; toast((err && err.message) || 'تعذّر الحفظ'); }
      };
    }
    pick();
  }

  /* ─── 📒 كلماتي: كل كلمة بحثتَ عن معناها، من كل الكتب (بطاقات «kind: word» في المراجعة) ─── */
  async function openVocab() {
    document.querySelectorAll('.ui-dialog').forEach((m) => m.remove());
    const decks = await Store.getAllDecks();
    const words = [];
    for (const d of decks) for (const c of (d.cards || [])) if (c.kind === 'word' && !c.del) words.push({ c, bookId: d.bookId, book: books.find((x) => x.id === d.bookId) });
    let q = '', sortBy = 'new';
    const auto = (() => { try { return localStorage.getItem('midad-vocab-auto') !== '0'; } catch { return true; } })();
    const due = words.filter((w) => (w.c.due || 0) <= Date.now()).length;
    const o = document.createElement('div');
    o.className = 'ui-dialog';
    o.innerHTML = `<div class="ud-box qt-box vc-box" role="dialog" aria-modal="true" aria-labelledby="vc-title">
      <h3 id="vc-title">📒 كلماتي <small>${words.length}</small></h3>
      ${words.length ? `<div class="qt-tools">
        <input type="search" class="vc-q" placeholder="ابحث في كلماتك ومعانيها…" aria-label="بحث في الكلمات">
        <select class="vc-sort" aria-label="الترتيب"><option value="new">الأحدث</option><option value="az">أبجدياً</option><option value="weak">الأضعف حفظاً</option><option value="book">حسب الكتاب</option></select>
      </div>` : ''}
      <div class="qt-list vc-list" role="list"></div>
      <label class="vc-auto"><input type="checkbox" ${auto ? 'checked' : ''}> أضِف كل كلمة أبحث عن معناها إلى «كلماتي» تلقائياً</label>
      <div class="ud-actions">${due ? `<button class="btn-gold vc-review">🃏 راجع كلماتي (${due})</button>` : ''}<button class="ud-cancel">إغلاق</button></div></div>`;
    document.body.appendChild(o);
    const close = () => o.remove();
    o.querySelector('.ud-cancel').onclick = close;
    o.onclick = (e) => { if (e.target === o) close(); };
    o.querySelector('.vc-auto input').onchange = (e) => { try { localStorage.setItem('midad-vocab-auto', e.target.checked ? '1' : '0'); } catch {} };
    { const rv = o.querySelector('.vc-review'); if (rv) rv.onclick = () => { close(); openReview({ words: true }); }; }
    const list = o.querySelector('.vc-list');
    if (!words.length) { list.innerHTML = '<p class="cr-empty">لا كلمات بعد. أثناء القراءة انقر نقراً مزدوجاً على أي كلمة (أو حدّدها واختر «📖 معنى») — تظهر بطاقتها بالتشكيل والجذر والمعنى، وتُحفظ هنا لتراجعها.</p>'; return; }
    const say = (w) => { try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(w); u.lang = 'ar-SA'; u.rate = 0.85; speechSynthesis.speak(u); } catch {} };
    const dots = (box) => '●'.repeat(Math.min(5, box || 1)) + '○'.repeat(5 - Math.min(5, box || 1));
    const draw = () => {
      let items = words.filter((w) => !q || ArSearch.test(w.c.q + ' ' + w.c.a + ' ' + (w.c.ctx || ''), q));
      items.sort(sortBy === 'az' ? (a, b) => a.c.q.localeCompare(b.c.q, 'ar') : sortBy === 'weak' ? (a, b) => (a.c.box || 1) - (b.c.box || 1)
        : sortBy === 'book' ? (a, b) => ((a.book && a.book.title) || '').localeCompare((b.book && b.book.title) || '', 'ar') : (a, b) => (b.c.mt || 0) - (a.c.mt || 0));
      const shown = items.slice(0, 300);
      list.innerHTML = shown.length ? shown.map((w, i) => `<div class="vc-item" role="listitem">
          <div class="vc-head"><b class="vc-word">${esc(w.c.q)}</b><span class="vc-lvl" title="درجة الحفظ (${w.c.box || 1} من 5)">${dots(w.c.box)}</span></div>
          <p class="vc-mean">${esc(w.c.a)}</p>
          ${w.c.ctx ? `<p class="vc-ctx">«${esc(w.c.ctx)}»</p>` : ''}
          <div class="vc-foot"><span>${w.book ? '📖 ' + esc(w.book.title) : ''}</span>
            <span class="qt-acts"><button data-i="${i}" data-a="say" title="انطقها">🔊</button>${w.book ? `<button data-i="${i}" data-a="open" title="افتح الكتاب عندها">📖</button>` : ''}<button data-i="${i}" data-a="del" title="احذفها من كلماتي">🗑</button></span></div>
        </div>`).join('') : '<p class="cr-empty">لا نتائج</p>';
      list.querySelectorAll('[data-a]').forEach((btn) => (btn.onclick = async () => {
        const w = shown[+btn.dataset.i];
        if (btn.dataset.a === 'say') return say(w.c.q);
        if (btn.dataset.a === 'open') { close(); openBook(w.bookId, w.c.ctx ? { find: normSpace(w.c.ctx).slice(0, 60) } : undefined); return; }
        // نقرتان للتأكيد (لا نافذة فوق النافذة)
        if (!btn.classList.contains('arm')) { btn.classList.add('arm'); btn.textContent = 'احذف؟'; setTimeout(() => { if (btn.isConnected) { btn.classList.remove('arm'); btn.textContent = '🗑'; } }, 2500); return; }
        // حذف ناعم (شاهد بختم): دمج البطاقات بين الأجهزة اتحادٌ بالمعرّف، فالحذف الصريح يعود من السحابة
        const d = await Store.getDeck(w.bookId);
        if (d) { const now = Date.now(); await Store.saveDeck(w.bookId, (d.cards || []).map((c) => (c.id === w.c.id ? { ...c, del: true, mt: now } : c))); if (window.Cloud) Cloud.pushDeck(w.bookId); }
        words.splice(words.indexOf(w), 1);
        o.querySelector('#vc-title small').textContent = words.length;
        draw();
      }));
    };
    let t;
    o.querySelector('.vc-q').oninput = (e) => { clearTimeout(t); t = setTimeout(() => { q = e.target.value.trim(); draw(); }, 200); };
    o.querySelector('.vc-sort').onchange = (e) => { sortBy = e.target.value; draw(); };
    draw();
  }

  function openStats() {
    let totalSec = 0, notes = 0, marks = 0, fin = 0, reading = 0, drawings = 0;
    const rows = [];
    for (const b of books) {
      const s = states[b.id];
      totalSec += s.seconds || 0;
      notes += (s.highlights || []).length + (s.pageNotes || []).length;
      marks += (s.bookmarks || []).length;
      drawings += Object.values(s.drawings || {}).reduce((a, arr) => a + arr.length, 0);
      if (s.finished) fin++; else if (s.pct > 0) reading++;
      if ((s.seconds || 0) > 30) rows.push({ title: b.title, sec: s.seconds, pct: s.pct, fin: s.finished });
    }
    rows.sort((a, b) => b.sec - a.sec);

    // ── لوحة الإنجاز: السلسلة + الهدف اليومي + خريطة النشاط ──
    const log = Store.getCombinedLog ? Store.getCombinedLog() : Store.getLog(); // قراءتك على كل أجهزتك
    const goal = Store.getGoal();
    const streak = Store.getStreak();
    const todaySec = log[Store.todayKey()] || 0;
    const todayMin = Math.round(todaySec / 60);
    const goalPct = Math.min(100, Math.round((todayMin / goal) * 100));
    const daysRead = Object.values(log).filter((s) => s >= 1).length;
    // خريطة نشاط آخر ٣٥ يوماً
    const heat = [];
    const dref = new Date();
    for (let i = 34; i >= 0; i--) {
      const d = new Date(dref); d.setDate(d.getDate() - i);
      const sec = log[Store.todayKey(d)] || 0;
      const min = sec / 60;
      let lvl = 0;
      if (min >= 1) lvl = 1; if (min >= goal * 0.5) lvl = 2; if (min >= goal) lvl = 3; if (min >= goal * 2) lvl = 4;
      heat.push({ lvl, min: Math.round(min), label: Store.todayKey(d) });
    }
    // ── ملخّص أسبوعي/شهري: مجاميع من سجلّ الدقائق اليومي ──
    const sumRange = (fromDaysAgo, toDaysAgo) => { // [from..to] بالأيام قبل اليوم (0 = اليوم)
      let sec = 0;
      for (let i = toDaysAgo; i <= fromDaysAgo; i++) {
        const d = new Date(dref); d.setDate(d.getDate() - i);
        sec += log[Store.todayKey(d)] || 0;
      }
      return sec;
    };
    const weekSec = sumRange(6, 0), prevWeekSec = sumRange(13, 7), monthSec = sumRange(29, 0);
    const activeDays30 = (() => { let n = 0; for (let i = 0; i < 30; i++) { const d = new Date(dref); d.setDate(d.getDate() - i); if ((log[Store.todayKey(d)] || 0) >= 60) n++; } return n; })();
    const avgPerActive = activeDays30 ? Math.round(monthSec / activeDays30 / 60) : 0;
    // فرق الأسبوع عن سابقه (يُعرض كاتجاه واضح)
    let trend = '';
    if (prevWeekSec >= 60 || weekSec >= 60) {
      const diff = weekSec - prevWeekSec;
      const pct = prevWeekSec >= 60 ? Math.round((diff / prevWeekSec) * 100) : (weekSec >= 60 ? 100 : 0);
      const up = diff >= 0;
      trend = `<span class="wk-trend ${up ? 'up' : 'down'}">${up ? '▲' : '▼'} ${Math.abs(pct)}٪ عن الأسبوع الماضي</span>`;
    }
    // رسم أعمدة لآخر ١٤ يوماً (قراءة سريعة لإيقاعك)
    const bars = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date(dref); d.setDate(d.getDate() - i);
      bars.push({ min: Math.round((log[Store.todayKey(d)] || 0) / 60), dow: d.toLocaleDateString('ar', { weekday: 'narrow' }), key: Store.todayKey(d), today: i === 0 });
    }
    const barMax = Math.max(goal, ...bars.map((b2) => b2.min), 1);

    // ── تحدّي السنة: عدد الكتب المنتهية هذا العام مقابل هدفك، مع إيقاعك مقارنةً بالخطة ──
    const yr = dref.getFullYear(), yStart = new Date(yr, 0, 1).getTime();
    const yGoal = getYearGoal();
    const finishedYear = books.filter((b) => states[b.id].finished && (states[b.id].finishedAt || 0) >= yStart)
      .sort((a, b) => states[b.id].finishedAt - states[a.id].finishedAt);
    const dayOfYear = Math.floor((dref - yStart) / 864e5) + 1, daysInYear = (yr % 4 === 0 && (yr % 100 !== 0 || yr % 400 === 0)) ? 366 : 365;
    const planned = yGoal * dayOfYear / daysInYear, ahead = Math.round((finishedYear.length - planned) * 10) / 10;
    const paceTxt = finishedYear.length >= yGoal ? '🎉 حقّقت هدف السنة!'
      : ahead >= 0.5 ? `متقدّم على خطّتك بـ ${Math.round(ahead)} ${Math.round(ahead) === 1 ? 'كتاب' : 'كتب'}`
      : ahead <= -0.5 ? `متأخّر عن خطّتك بـ ${Math.round(-ahead)} ${Math.round(-ahead) === 1 ? 'كتاب' : 'كتب'} — كتاب كل ${((n) => n === 1 ? 'يوم' : n === 2 ? 'يومين' : n <= 10 ? n + ' أيام' : n + ' يوماً')(Math.max(1, Math.round((daysInYear - dayOfYear) / Math.max(1, yGoal - finishedYear.length))))} يعيدك للمسار`
      : 'على المسار تماماً ✓';
    // الدقائق شهرياً من السجلّ اليومي، والكتب المنتهية في كل شهر
    const months = [];
    for (let mo = 0; mo < 12; mo++) {
      let sec = 0;
      const dim = new Date(yr, mo + 1, 0).getDate();
      for (let dd = 1; dd <= dim; dd++) sec += log[Store.todayKey(new Date(yr, mo, dd))] || 0;
      const fin = finishedYear.filter((b) => new Date(states[b.id].finishedAt).getMonth() === mo).length;
      months.push({ min: Math.round(sec / 60), fin, label: new Date(yr, mo, 1).toLocaleDateString('ar', { month: 'short' }), cur: mo === dref.getMonth(), future: mo > dref.getMonth() });
    }
    const moMax = Math.max(1, ...months.map((x) => x.min));
    const yearBlock = `
      <div class="year-card">
        <div class="yc-head"><b>تحدّي ${yr.toLocaleString('ar', { useGrouping: false })}</b>
          <span class="goal-stepper"><button id="ygoal-minus" aria-label="إنقاص هدف السنة">−</button><i>${yGoal}</i><button id="ygoal-plus" aria-label="زيادة هدف السنة">+</button><em>كتاباً</em></span></div>
        <div class="yc-count"><b>${finishedYear.length}</b><span>من ${yGoal} كتاباً هذا العام</span></div>
        <div class="yc-bar"><i style="width:${Math.min(100, finishedYear.length * 100 / Math.max(1, yGoal)).toFixed(1)}%"></i><u style="inset-inline-start:${Math.min(100, dayOfYear * 100 / daysInYear).toFixed(1)}%" title="موضعك المتوقّع اليوم"></u></div>
        <div class="yc-pace">${paceTxt}</div>
        ${finishedYear.length ? `<div class="yc-covers">${finishedYear.slice(0, 14).map((b) => `<span title="${esc(b.title)}">${coverHTML(b, 'yc-cover')}</span>`).join('')}${finishedYear.length > 14 ? `<em>+${finishedYear.length - 14}</em>` : ''}</div>` : ''}
        <h4>دقائق القراءة شهرياً</h4>
        <div class="month-bars">${months.map((x) => `<i class="${x.cur ? 'cur' : ''}${x.future ? ' fut' : ''}" title="${x.label}: ${x.min} د${x.fin ? ` · ${x.fin} كتاب` : ''}"><u style="height:${Math.round(x.min * 100 / moMax)}%">${x.fin ? `<b>${x.fin}</b>` : ''}</u><s>${x.label}</s></i>`).join('')}</div>
        <small class="yc-note">الرقم فوق العمود = كتب أنهيتها في ذلك الشهر</small>
        <button class="yc-wrapped" id="yc-wrapped">🎁 سنتي في القراءة — حكاية عامك في صور</button>
      </div>`;

    const ring = (pct) => {
      const R = 34, C = 2 * Math.PI * R, off = C * (1 - pct / 100);
      return `<svg class="goal-ring" viewBox="0 0 80 80"><circle cx="40" cy="40" r="${R}" class="gr-bg"/><circle cx="40" cy="40" r="${R}" class="gr-fg" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}"/></svg>`;
    };

    $('#stats-body').innerHTML = `
      <div class="dash-hero">
        <div class="dash-streak">
          <div class="ds-flame ${streak > 0 ? 'lit' : ''}">🔥</div>
          <div><b>${streak}</b><span>${streak === 1 ? 'يوم متتابع' : 'يوماً متتابعاً'}</span></div>
        </div>
        <div class="dash-goal">
          <div class="goal-ring-wrap">${ring(goalPct)}<div class="gr-label"><b>${todayMin}</b><span>من ${goal} د</span></div></div>
          <label class="goal-set">هدفي اليومي
            <span class="goal-stepper"><button id="goal-minus">−</button><i id="goal-val">${goal}</i><button id="goal-plus">+</button><em>دقيقة</em></span>
          </label>
        </div>
      </div>

      <div class="wk-summary">
        <div class="wk-card"><b>${Math.round(weekSec / 60)}<em>د</em></b><span>هذا الأسبوع</span>${trend}</div>
        <div class="wk-card"><b>${Math.round(monthSec / 60)}<em>د</em></b><span>آخر ٣٠ يوماً</span></div>
        <div class="wk-card"><b>${avgPerActive}<em>د</em></b><span>معدّل يوم القراءة</span></div>
      </div>

      ${yearBlock}

      <div class="bars-wrap">
        <h4>آخر ١٤ يوماً <small>الخطّ المتقطّع = هدفك (${goal} د)</small></h4>
        <div class="bars-grid" style="--goalr:${(goal / barMax).toFixed(3)}">
          ${bars.map((b2) => `<i class="bar-col${b2.today ? ' today' : ''}${b2.min >= goal ? ' hit' : ''}" title="${b2.key}: ${b2.min} د"><u style="height:${Math.round((b2.min / barMax) * 100)}%"></u><s>${b2.dow}</s></i>`).join('')}
        </div>
      </div>

      <div class="heat-wrap">
        <h4>نشاط آخر ٥ أسابيع <small>${daysRead} يوم قراءة إجمالاً</small></h4>
        <div class="heat-grid">${heat.map((h) => `<i class="heat-cell l${h.lvl}" title="${h.label}: ${h.min} د"></i>`).join('')}</div>
      </div>

      <div class="stats-grid">
        <div class="stat-card"><b>${books.length}</b><span>كتاب في المكتبة</span></div>
        <div class="stat-card"><b>${fin}</b><span>أنهيتها</span></div>
        <div class="stat-card"><b>${reading}</b><span>قيد القراءة</span></div>
        <div class="stat-card"><b>${fmtDuration(totalSec)}</b><span>إجمالي وقت القراءة</span></div>
        <div class="stat-card"><b>${notes}</b><span>تظليل وملاحظة</span></div>
        <div class="stat-card"><b>${marks}</b><span>علامة مرجعية</span></div>
      </div>
      ${rows.length ? `<div class="stats-list"><h4>أكثر الكتب قراءةً</h4>
        ${rows.slice(0, 6).map((r) => `
          <div class="stat-row">
            <span class="sr-title">${r.fin ? '✅ ' : ''}${esc(r.title)}</span>
            <span class="sr-time">${fmtDuration(r.sec)}</span>
            <span class="sr-pct">${Math.round(r.pct * 100)}٪</span>
          </div>`).join('')}</div>` : '<p style="color:#9a92ad;text-align:center">ابدأ القراءة لتتجمع إحصائياتك هنا ✨</p>'}`;

    const setG = (v) => { Store.setGoal(v); openStats(); };
    $('#ygoal-minus').onclick = () => { setYearGoal(Math.max(1, yGoal - 1)); openStats(); };
    { const w = $('#yc-wrapped'); if (w) w.onclick = () => { $('#stats-modal').hidden = true; openWrapped(); }; }
    $('#ygoal-plus').onclick = () => { setYearGoal(yGoal + 1); openStats(); };
    $('#goal-minus').onclick = () => setG(Math.max(1, goal - 5));
    $('#goal-plus').onclick = () => setG(goal + 5);
    $('#stats-modal').hidden = false;
  }

  // كل مفاتيح الإعدادات المحلية (midad-*) لتُحفظ وتُستعاد ضمن النسخة الاحتياطية
  function collectLocalSettings() {
    const s = {};
    // مفتاح Gemini الخاص سرّ يخصّ هذا الجهاز — لا يدخل ملف النسخة الاحتياطية
    const SECRET = new Set(['midad-gemini-key']);
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf('midad') === 0 && !SECRET.has(k)) s[k] = localStorage.getItem(k); } } catch {}
    return s;
  }

  // نسخة احتياطية كاملة كملف ZIP: بيان + ملفات الكتب + النص المفهرس (أخفّ بكثير من base64)
  async function exportBackup() {
    toast('⏳ جارٍ تجهيز النسخة الاحتياطية…');
    try {
      const zipObj = {};
      const items = [];
      for (const b of books) {
        const payload = await Store.getPayload(b.id);
        const state = await Store.getState(b.id);
        let deck = null; try { deck = await Store.getDeck(b.id); } catch {}
        let fulltext = null; try { fulltext = await Store.getFulltext(b.id); } catch {}
        const it = { meta: b, state, deck: deck || null };
        if (payload instanceof Blob) {
          it.payloadKind = 'pdf'; it.payloadFile = `files/${b.id}.pdf`;
          zipObj[it.payloadFile] = [new Uint8Array(await payload.arrayBuffer()), { level: 0 }]; // PDF مضغوط أصلاً
        } else {
          it.payloadKind = 'text'; it.payloadFile = `files/${b.id}.txt`;
          zipObj[it.payloadFile] = [fflate.strToU8(payload || ''), { level: 8 }];
        }
        if (b.assets && b.assets.length) {
          let am = new Map(); try { am = await Store.getAssets(b.id); } catch {}
          it.assetFiles = [];
          for (const [name, blob] of am) {
            const path = `assets/${b.id}/${name}`;
            zipObj[path] = [new Uint8Array(await blob.arrayBuffer()), { level: 0 }]; // صور مضغوطة أصلاً
            it.assetFiles.push({ name, path, type: blob.type || '' });
          }
        }
        if (fulltext != null) {
          it.fulltextFile = `fulltext/${b.id}.txt`;
          const ft = typeof fulltext === 'string' ? fulltext : JSON.stringify(fulltext);
          zipObj[it.fulltextFile] = [fflate.strToU8(ft), { level: 8 }];
          it.fulltextObj = typeof fulltext === 'string' ? 0 : 1; // 1 = كان كائناً (JSON)
        }
        items.push(it);
      }
      const manifest = { app: 'midad', version: 2, exportedAt: Date.now(), settings: collectLocalSettings(), books: items };
      zipObj['manifest.json'] = [fflate.strToU8(JSON.stringify(manifest)), { level: 8 }];
      const zipped = fflate.zipSync(zipObj);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([zipped], { type: 'application/zip' }));
      a.download = `مِداد - نسخة احتياطية ${new Date().toISOString().slice(0, 10)}.midad.zip`;
      a.click();
      URL.revokeObjectURL(a.href);
      toast(`صُدّرت مكتبتك كاملة (${items.length} كتاباً) 📦`, 'gold');
    } catch (err) { console.error(err); toast('تعذّر إنشاء النسخة الاحتياطية'); }
  }

  async function importBackup(file) {
    try {
      const ab = await file.arrayBuffer();
      const bytes = new Uint8Array(ab);
      if (bytes[0] === 0x50 && bytes[1] === 0x4B) { await importBackupZip(bytes); return; } // ZIP (PK)
      // نسق قديم (JSON مع base64)
      const data = JSON.parse(new TextDecoder('utf-8').decode(bytes));
      if (data.app !== 'midad' || !Array.isArray(data.books)) throw new Error('bad format');
      toast(`⏳ جارٍ استيراد ${data.books.length} كتاباً…`);
      let n = 0;
      for (const it of data.books) {
        let payload = it.payload;
        if (it.payloadKind === 'pdf') payload = await (await fetch(it.payload)).blob();
        await Store.addBook(it.meta, payload);
        if (it.state) { it.state.bookId = it.meta.id; await Store.saveState(it.state); }
        if (window.Cloud) Cloud.pushBook(it.meta.id);
        n++;
      }
      await refresh();
      toast(`استُعيد ${n} كتاباً بكل ملاحظاتها وتقدمها ✓`, 'gold');
    } catch (err) { console.error(err); toast('ملف النسخة الاحتياطية غير صالح'); }
  }

  async function importBackupZip(bytes) {
    const files = fflate.unzipSync(bytes);
    if (!files['manifest.json']) throw new Error('no manifest');
    const manifest = JSON.parse(fflate.strFromU8(files['manifest.json']));
    if (manifest.app !== 'midad' || !Array.isArray(manifest.books)) throw new Error('bad format');
    toast(`⏳ جارٍ استيراد ${manifest.books.length} كتاباً…`);
    // استعد الإعدادات المحلية (سمة، عرض، أهداف…)
    if (manifest.settings) { try { for (const k in manifest.settings) localStorage.setItem(k, manifest.settings[k]); } catch {} }
    let n = 0;
    for (const it of manifest.books) {
      const raw = files[it.payloadFile];
      let payload;
      if (it.payloadKind === 'pdf') payload = raw ? new Blob([raw], { type: 'application/pdf' }) : null;
      else payload = raw ? fflate.strFromU8(raw) : '';
      await Store.addBook(it.meta, payload);
      if (it.state) { it.state.bookId = it.meta.id; await Store.saveState(it.state); }
      if (it.deck && it.deck.cards) { try { await Store.saveDeck(it.meta.id, it.deck.cards); } catch {} }
      for (const a of it.assetFiles || []) {
        if (files[a.path]) { try { await Store.putAsset(it.meta.id, a.name, new Blob([files[a.path]], { type: a.type || 'image/jpeg' })); } catch {} }
      }
      if (it.fulltextFile && files[it.fulltextFile]) {
        try { const ft = fflate.strFromU8(files[it.fulltextFile]); await Store.saveFulltext(it.meta.id, it.fulltextObj ? JSON.parse(ft) : ft); } catch {}
      }
      if (window.Cloud) Cloud.pushBook(it.meta.id);
      n++;
    }
    await refresh();
    toast(`استُعيد ${n} كتاباً بملاحظاتها وبطاقاتها وإعداداتها ✓`, 'gold');
  }

  /* ─── أدوات عامة ─── */
  function toast(msg, kind = '') {
    const t = document.createElement('div');
    t.className = 'toast ' + kind;
    t.textContent = msg;
    $('#toast-wrap').appendChild(t);
    setTimeout(() => t.classList.add('out'), 2600);
    setTimeout(() => t.remove(), 3100);
  }

  /* ─── بطاقة الإنجاز: صورة أنيقة تُحفظ أو تُشارك عند إنهاء كتاب ─── */
  const CARD_W = 1080, CARD_H = 1350;

  // يلفّ نصاً عربياً على أسطر بعرض محدّد (رسم الكانفا لا يلفّ تلقائياً)
  function wrapLines(ctx, text, maxW, maxLines) {
    const words = String(text || '').split(/\s+/).filter(Boolean);
    const lines = []; let cur = '';
    for (const w of words) {
      const t = cur ? cur + ' ' + w : w;
      if (ctx.measureText(t).width <= maxW) cur = t;
      else { if (cur) lines.push(cur); cur = w; if (lines.length === maxLines) break; }
    }
    if (cur && lines.length < maxLines) lines.push(cur);
    if (lines.length === maxLines && lines.join(' ').length < String(text).trim().length) {
      lines[maxLines - 1] = lines[maxLines - 1].replace(/[\s،.]+$/, '') + '…';
    }
    return lines;
  }

  const loadImg = (src) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });

  async function buildFinishCard(b, st) {
    // حمّل الخطوط أولاً وإلا رُسمت البطاقة بخطّ بديل
    try { await document.fonts.load("700 64px 'Amiri'"); await document.fonts.load("400 30px 'Noto Naskh Arabic'"); await document.fonts.ready; } catch {}
    const cv = document.createElement('canvas');
    cv.width = CARD_W; cv.height = CARD_H;
    const x = cv.getContext('2d');
    x.direction = 'rtl'; x.textAlign = 'center';

    // خلفية ليلية + وهج ذهبي علوي
    const g = x.createLinearGradient(0, 0, 0, CARD_H);
    g.addColorStop(0, '#2a2140'); g.addColorStop(0.55, '#1d1730'); g.addColorStop(1, '#151122');
    x.fillStyle = g; x.fillRect(0, 0, CARD_W, CARD_H);
    const glow = x.createRadialGradient(CARD_W / 2, 150, 20, CARD_W / 2, 150, 620);
    glow.addColorStop(0, 'rgba(217,169,79,.22)'); glow.addColorStop(1, 'rgba(217,169,79,0)');
    x.fillStyle = glow; x.fillRect(0, 0, CARD_W, 780);

    x.strokeStyle = 'rgba(217,169,79,.34)'; x.lineWidth = 3;
    x.strokeRect(40, 40, CARD_W - 80, CARD_H - 80);

    x.fillStyle = '#d9a94f'; x.font = "400 34px 'Noto Naskh Arabic', serif";
    x.fillText('✦  أنهيتُ قراءة  ✦', CARD_W / 2, 140);

    // الغلاف (أو غلاف مولَّد إن لم يوجد)
    const coverW = 340, coverH = 480, coverX = (CARD_W - coverW) / 2, coverY = 190;
    x.save();
    x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 40; x.shadowOffsetY = 14;
    const img = b.cover ? await loadImg(b.cover) : null;
    if (img) x.drawImage(img, coverX, coverY, coverW, coverH);
    else {
      const cg = x.createLinearGradient(coverX, coverY, coverX, coverY + coverH);
      cg.addColorStop(0, '#4a4270'); cg.addColorStop(1, '#2d2748');
      x.fillStyle = cg; x.fillRect(coverX, coverY, coverW, coverH);
      x.shadowColor = 'transparent';
      x.fillStyle = '#e8dcc0'; x.font = "700 40px 'Amiri', serif";
      wrapLines(x, b.title, coverW - 50, 4).forEach((ln, i) => x.fillText(ln, CARD_W / 2, coverY + 150 + i * 54));
    }
    x.restore();
    x.strokeStyle = 'rgba(255,255,255,.14)'; x.lineWidth = 2;
    x.strokeRect(coverX, coverY, coverW, coverH);

    // العنوان والمؤلف
    let y = coverY + coverH + 92;
    x.fillStyle = '#f5efe2'; x.font = "700 60px 'Amiri', serif";
    const tl = wrapLines(x, b.title, CARD_W - 200, 2);
    tl.forEach((ln, i) => x.fillText(ln, CARD_W / 2, y + i * 74));
    y += tl.length * 74 + 8;
    if (b.author) { x.fillStyle = '#a99cc4'; x.font = "400 32px 'Noto Naskh Arabic', serif"; x.fillText(b.author, CARD_W / 2, y); y += 48; }

    // اقتباس مختار: أطول تظليل
    const hls = [...(st.highlights || []), ...(st.pdfHighlights || [])].filter((h) => (h.text || '').trim().length > 25);
    hls.sort((a, c) => (c.text || '').length - (a.text || '').length);
    if (hls[0]) {
      y += 22;
      x.fillStyle = '#cdbfe8'; x.font = "italic 400 31px 'Noto Naskh Arabic', serif";
      const q = wrapLines(x, '« ' + normSpace(hls[0].text) + ' »', CARD_W - 240, 3);
      q.forEach((ln, i) => x.fillText(ln, CARD_W / 2, y + i * 46));
      y += q.length * 46;
    }

    // شريط الإحصاءات
    const statsY = CARD_H - 210;
    x.strokeStyle = 'rgba(255,255,255,.12)'; x.lineWidth = 1.5;
    x.beginPath(); x.moveTo(150, statsY - 62); x.lineTo(CARD_W - 150, statsY - 62); x.stroke();
    const notesN = (st.highlights || []).length + (st.pdfHighlights || []).length + (st.pageNotes || []).length;
    const cells = [
      [fmtDuration(st.seconds || 0), 'وقت القراءة'],
      [String(b.pages || ''), b.pages ? 'صفحة' : ''],
      [String(notesN), 'تظليل وملاحظة'],
    ].filter((c) => c[0] && c[1]);
    const step = (CARD_W - 300) / cells.length;
    cells.forEach((c, i) => {
      const cx = 150 + step * (i + 0.5);
      x.fillStyle = '#d9a94f'; x.font = "700 40px 'Amiri', serif"; x.fillText(c[0], cx, statsY);
      x.fillStyle = '#8d84a6'; x.font = "400 24px 'Noto Naskh Arabic', serif"; x.fillText(c[1], cx, statsY + 38);
    });

    // التذييل: تاريخ الإنهاء + هوية التطبيق
    const when = new Date(st.finishedAt || Date.now()).toLocaleDateString('ar', { year: 'numeric', month: 'long', day: 'numeric' });
    x.fillStyle = '#6f6788'; x.font = "400 24px 'Noto Naskh Arabic', serif";
    x.fillText(when, CARD_W / 2, CARD_H - 112);
    x.fillStyle = '#d9a94f'; x.font = "700 34px 'Amiri', serif";
    x.fillText('مِداد', CARD_W / 2, CARD_H - 64);

    return await new Promise((res) => cv.toBlob(res, 'image/png'));
  }

  async function openFinishCard(id) {
    const b = books.find((x2) => x2.id === id) || (await Store.getBook(id));
    if (!b) return;
    const st = await Store.getState(id);
    toast('جارٍ تجهيز البطاقة…');
    let blob = null;
    try { blob = await buildFinishCard(b, st); } catch (e) { console.error('finish card', e); }
    if (!blob) return toast('تعذّر تجهيز البطاقة');
    const url = URL.createObjectURL(blob);
    const fname = 'midad-' + String(b.title || 'book').replace(/[\\/:*?"<>|]/g, '').slice(0, 40) + '.png';
    const m = $('#card-modal');
    $('#card-preview').innerHTML = '<img src="' + url + '" alt="بطاقة الإنجاز">';
    const canShare = !!(navigator.canShare && navigator.share);
    $('#card-share').hidden = !canShare;
    const close = () => { m.hidden = true; URL.revokeObjectURL(url); };
    $('#card-save').onclick = () => {
      const a = document.createElement('a'); a.href = url; a.download = fname; a.click();
      toast('حُفظت البطاقة ✓', 'gold');
    };
    $('#card-share').onclick = async () => {
      try {
        const file = new File([blob], fname, { type: 'image/png' });
        if (navigator.canShare({ files: [file] })) await navigator.share({ files: [file], title: b.title });
        else await navigator.share({ title: b.title, text: 'أنهيتُ قراءة «' + b.title + '» 📖' });
      } catch {}
    };
    m.querySelectorAll('[data-close]').forEach((btn) => (btn.onclick = close));
    m.onclick = (e) => { if (e.target === m) close(); };
    m.hidden = false;
  }

  function fmtDuration(sec) {
    if (sec < 60) return 'أقل من دقيقة';
    const m = Math.round(sec / 60);
    if (m < 60) return m + ' دقيقة';
    const h = Math.floor(m / 60);
    return h + ' ساعة ' + (m % 60 ? (m % 60) + ' د' : '');
  }

  // نص الكتاب القابل للتحليل (يُستخدمه المساعد الذكي) — يفهرس PDF عند الحاجة
  async function getBookText(id) {
    const b = books.find((x) => x.id === id) || (await Store.getBook(id));
    if (!b) return '';
    if (b.type === 'text') { const t = await Store.getPayload(id); return typeof t === 'string' ? stripImageMarkers(t) : ''; }
    const s = await searchableOf(b, true);
    return (s && s.text) || '';
  }

  return { init, refresh, toast, openBookPage, importFiles, fmtDuration, coverHTML, esc, getBookText, ocrBook, addRemoteBook, openBook, confirm: uiConfirm, partInfo, nextPartOf, openAiKeyDialog, needAI };
})();
window.Library = Library;
