/* ═══════ مِداد — مكتبة الاكتشاف (كتب عربية مجانية من أرشيف الإنترنت) ═══════ */
/* بحثٌ وتصفّحٌ لآلاف الكتب العربية الحرّة واستيرادها بنقرة. عميلٌ بالكامل — لا خادم. */
const Discover = (() => {
  const IA = 'https://archive.org';
  const CORSHOST = 'https://cors.archive.org/cors'; // مضيف أرشيف الإنترنت الذي يسمح بـCORS للتنزيل
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const cr = (c) => Array.isArray(c) ? c.join('، ') : (c || '');
  const fmtNum = (n) => { n = +n || 0; return n >= 1000 ? (n / 1000).toFixed(n >= 10000 ? 0 : 1) + 'k' : String(n); };
  const $ = (s, r = document) => r.querySelector(s);
  // جلب بمهلة زمنية: يمنع تعليق الاستيراد إلى الأبد إذا تأخّر مضيف الأرشيف
  async function fetchTimeout(url, ms, opts = {}) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), ms);
    try { return await fetch(url, { ...opts, signal: ctrl.signal }); }
    finally { clearTimeout(t); }
  }

  const CATS = [
    { label: '📖 روايات', q: 'رواية OR روايات' },
    { label: '✒️ أدب', q: 'أدب' },
    { label: '🏛 تاريخ', q: 'تاريخ' },
    { label: '🧠 فلسفة', q: 'فلسفة OR منطق' },
    { label: '🕌 إسلاميات', q: 'إسلام OR فقه OR تفسير' },
    { label: '🪶 شعر', q: 'شعر OR ديوان' },
    { label: '🔬 علوم', q: 'علوم OR فيزياء OR رياضيات' },
    { label: '👤 تراجم وسير', q: 'سيرة OR ترجمة OR مذكرات' },
    { label: '🧒 أطفال', q: 'أطفال OR ناشئة' },
    { label: '🌍 لغة', q: 'لغة OR نحو OR معجم' },
  ];

  // تصنيفات «شبكة الفكر» (alfeker.net) — catid المُستخرجة من الموقع
  const ALFEKER_CATS = [
    { label: '📿 العقائد', catid: '22' },
    { label: '⚖️ الفقه', catid: '94' },
    { label: '📜 الأصول', catid: '93' },
    { label: '🕌 أهل البيت', catid: '30' },
    { label: '📖 الحديث والرواية', catid: '32' },
    { label: '🏛 السيرة', catid: '95' },
    { label: '🔎 دراسات', catid: '65' },
    { label: '🛡 رد الشبهات', catid: '56' },
    { label: '🧠 المنطق والفلسفة', catid: '25' },
    { label: '🌿 الأخلاق والعرفان', catid: '29' },
    { label: '🕋 القرآن ومتعلقاته', catid: '50' },
    { label: '🤲 الدعاء والزيارة', catid: '28' },
    { label: '👤 القصص والسير', catid: '59' },
    { label: '🗺 التاريخ', catid: '64' },
  ];

  // تصنيفات «ويكي مصدر» — كلمات بحث في ar.wikisource.org
  const WIKISOURCE_CATS = [
    { label: '📖 قصص وروايات', q: 'رواية OR قصة' },
    { label: '🪶 شعر ودواوين', q: 'ديوان OR شعر' },
    { label: '🏛 تاريخ', q: 'تاريخ' },
    { label: '🧠 فلسفة ومنطق', q: 'فلسفة OR منطق' },
    { label: '📜 تراث وأدب', q: 'أدب OR مقامات OR رسائل' },
    { label: '🕌 دين', q: 'تفسير OR فقه OR حديث' },
    { label: '👤 تراجم وسير', q: 'سيرة OR ترجمة' },
    { label: '🌍 رحلات', q: 'رحلة OR رحلات' },
    { label: '📗 لغة ومعاجم', q: 'معجم OR نحو OR لغة' },
  ];

  // تصنيفات «مكتبة أهل البيت» (ablibrary.net) — كلمات بحث
  const AB_CATS = [
    { label: '📿 عقائد', q: 'عقائد' },
    { label: '⚖️ فقه', q: 'فقه' },
    { label: '📖 تفسير', q: 'تفسير' },
    { label: '🕌 حديث', q: 'حديث' },
    { label: '🏛 تاريخ', q: 'تاريخ' },
    { label: '🧠 فلسفة', q: 'فلسفة' },
    { label: '👤 سيرة وتراجم', q: 'سيرة' },
    { label: '🌿 أخلاق', q: 'أخلاق' },
    { label: '🪶 أدب ولغة', q: 'أدب OR لغة' },
  ];

  const NARJES_CATS = [{ label: '📚 كل الكتب', q: '' }];

  const SOURCES = {
    archive: { name: 'أرشيف الإنترنت', sub: 'آلاف الكتب العربية المجانية — من أرشيف الإنترنت' },
    alfeker: { name: 'شبكة الفكر', sub: 'مكتبة إسلامية متخصّصة — alfeker.net (عبر خادمك)' },
    wikisource: { name: 'ويكي مصدر', sub: 'نصوص التراث العربي الحرّة — ar.wikisource.org' },
    ablibrary: { name: 'مكتبة أهل البيت', sub: 'مكتبة إسلامية شاملة — ablibrary.net (نصّ كامل قابل للبحث)' },
    narjes: { name: 'مكتبة نرجس', sub: 'كتب عربية مصوّرة (PDF) — narjeslibrary.com (عبر خادمك)' },
    imamhussain: { name: 'إصدارات العتبة الحسينية', sub: 'كتب ومجلات العتبة الحسينية المقدسة (PDF) — publication.imamhussain.org (عبر خادمك)' },
    rafed: { name: 'مكتبة رافد', sub: 'آلاف الكتب الإسلامية بنصّها الكامل، وبعضها PDF — lib.rafed.net (عبر خادمك)' },
    imamkadhim: { name: 'مكتبة الإمام الكاظم (ع)', sub: 'كتب إسلامية PDF بأغلفتها — imamkadhim.com (عبر خادمك)' },
    haydarya: { name: 'مكتبة الروضة الحيدرية', sub: 'المكتبة المختصة بأمير المؤمنين (ع) — كتب PDF من haydarya.org (عبر خادمك)' },
  };
  // «إصدارات العتبة الحسينية»: شريحتان ثابتتان ثم الأبواب (الجهات الناشرة) من الموقع، تُحفظ يوماً
  const IH_FIXED = [{ label: '📚 الكتب', kind: 'books' }, { label: '🆕 أحدث الإصدارات', kind: 'latest' }];
  let ihSections = null, ihMode = { kind: 'books', cat: '' };
  const ihItems = new Map(); // id → سجلّ الإصدار (للتفاصيل والإضافة)
  try { const c = JSON.parse(localStorage.getItem('midad-ih-sections') || 'null'); if (c && Date.now() - c.at < 864e5 && c.list && c.list.length) ihSections = c.list; } catch {}
  async function ensureIhSections() {
    if (ihSections) return ihSections;
    try {
      const d = await Cloud.invokeFn('alfeker', { action: 'ih_sections' });
      if (d && d.sections && d.sections.length) {
        ihSections = d.sections;
        try { localStorage.setItem('midad-ih-sections', JSON.stringify({ at: Date.now(), list: ihSections })); } catch {}
      }
    } catch {}
    return ihSections;
  }
  const ihPublisher = (cat) => { const s = (ihSections || []).find((x) => x.id === String(cat)); return s ? s.label : ''; };
  // العناوين تأتي مثل «77- سيرة … - الشيخ فلان»: أزل رقم التسلسل، وافصل اسم المؤلف إن كان في الآخر
  function ihSplitTitle(raw) {
    let t = String(raw || '').replace(/^\s*\d+\s*[-–ـ]\s*/, '').trim();
    let author = '';
    const parts = t.split(/\s+[-–]\s+/);
    if (parts.length > 1) {
      const last = parts[parts.length - 1].trim();
      if (last.length <= 60 && /^(ال)?(شيخ|سيد|دكتور|أستاذ|استاذ|علامة|علّامة|مرجع)|^(د|أ|م)\s*\.|^(أ\.د|ا\.د)/.test(last)) { author = last; t = parts.slice(0, -1).join(' - ').trim(); }
    }
    return { title: t || String(raw || ''), author };
  }
  const WS_API = 'https://ar.wikisource.org/w/api.php';
  const AB_GRPC = 'https://grpc.ablibrary.net/ablibrary.services';
  const NJ_SITE = '2015198', NJ_SEC = '30705272'; // معرّفات مكتبة نرجس على منصّة ww-api
  let njCatalog = [], njLoaded = false;

  let modal = null, grid = null, input = null, statusEl = null, sheet = null, subEl = null, chipsEl = null;
  let curReq = 0, loaded = false, source = 'archive';
  // فشل الإضافة: رسالة للمستخدم + سجلّ الأعطال في لوحة التحكم (مع المصدر)
  function addFailed(e) {
    if (e && e.silent) return; // ألغاها المستخدم (مثلاً: الكتاب موجود مسبقاً)
    const m = (e && e.message) || String(e);
    Library.toast('تعذّر إضافة الكتاب: ' + m);
    if (window.Telemetry) Telemetry.report('discover', m, { src: source });
  }
  let moreFn = null; // دالة «عرض المزيد» للمصدر الحالي (تعيد دفعة بطاقات إضافية أو لا شيء)

  /* أقسام «شبكة الفكر» تُقرأ من الموقع (كل الأقسام والفرعية بأعداد كتبها) وتُحفظ يوماً؛
     القائمة الثابتة ALFEKER_CATS احتياطٌ إن تعذّر جلبها. */
  let afSections = null;
  try { const c = JSON.parse(localStorage.getItem('midad-af-sections') || 'null'); if (c && Date.now() - c.at < 864e5 && c.list && c.list.length) afSections = c.list; } catch {}
  async function ensureAfSections() {
    if (afSections) return afSections;
    try {
      const d = await Cloud.invokeFn('alfeker', { action: 'sections' });
      if (d && d.sections && d.sections.length) {
        afSections = d.sections;
        try { localStorage.setItem('midad-af-sections', JSON.stringify({ at: Date.now(), list: afSections })); } catch {}
      }
    } catch {}
    return afSections;
  }
  const fmtCount = (n) => (n ? Number(n).toLocaleString('ar') : '');

  function ensureUI() {
    if (modal) return;
    modal = document.createElement('div');
    modal.className = 'modal-backdrop disc-backdrop';
    modal.hidden = true;
    modal.innerHTML = `
      <div class="disc-modal" role="dialog" aria-modal="true">
        <div class="disc-top">
          <div class="disc-title"><span class="disc-logo">🧭</span>
            <div><h2>استكشف</h2><p class="disc-sub">${SOURCES.archive.sub}</p></div>
          </div>
          <div class="disc-sources" role="tablist" aria-label="المصادر">
            <button class="disc-src on" data-src="archive">🌐 ${SOURCES.archive.name}</button>
            <button class="disc-src" data-src="wikisource">📜 ${SOURCES.wikisource.name}</button>
            <button class="disc-src" data-src="ablibrary">📚 ${SOURCES.ablibrary.name}</button>
            <button class="disc-src" data-src="narjes">📕 ${SOURCES.narjes.name}</button>
            <button class="disc-src" data-src="alfeker">📗 ${SOURCES.alfeker.name}</button>
            <button class="disc-src" data-src="imamhussain">📘 ${SOURCES.imamhussain.name}</button>
            <button class="disc-src" data-src="rafed">📙 ${SOURCES.rafed.name}</button>
            <button class="disc-src" data-src="haydarya">📒 ${SOURCES.haydarya.name}</button>
            <button class="disc-src" data-src="imamkadhim">📓 ${SOURCES.imamkadhim.name}</button>
          </div>
          <button class="disc-x" title="إغلاق">✕</button>
        </div>
        <div class="disc-body">
          <aside class="disc-side" aria-label="الأقسام">
            <div class="disc-chips" id="disc-chips"></div>
          </aside>
          <div class="disc-main">
            <div class="disc-search">
              <svg viewBox="0 0 24 24"><path fill="currentColor" d="M15.5 14h-.79l-.28-.27a6.5 6.5 0 1 0-.7.7l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0A4.5 4.5 0 1 1 14 9.5 4.5 4.5 0 0 1 9.5 14z"/></svg>
              <input type="search" class="disc-input" placeholder="ابحث بعنوان كتاب أو اسم مؤلف…" autocomplete="off" spellcheck="false">
            </div>
            <div class="disc-status" id="disc-status"></div>
            <div class="disc-grid" id="disc-grid"></div>
          </div>
        </div>
        <div class="disc-sheet" id="disc-sheet" hidden></div>
      </div>`;
    document.body.appendChild(modal);
    grid = $('#disc-grid', modal);
    statusEl = $('#disc-status', modal);
    sheet = $('#disc-sheet', modal);
    input = $('.disc-input', modal);
    subEl = $('.disc-sub', modal);
    chipsEl = $('#disc-chips', modal);

    $('.disc-x', modal).onclick = close;
    modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
    let deb;
    input.addEventListener('input', () => { clearTimeout(deb); deb = setTimeout(() => search(input.value.trim()), 450); });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { clearTimeout(deb); search(input.value.trim()); } });
    modal.querySelectorAll('.disc-src').forEach((sb) => sb.onclick = () => switchSource(sb.dataset.src));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !modal.hidden) { if (!sheet.hidden) closeSheet(); else close(); } });
    renderChips();
  }

  function renderChips() {
    chipsEl.classList.remove('af');
    { const sc = modal.querySelector('.disc-subchips'); if (sc) { sc.hidden = true; sc.innerHTML = ''; } }
    if (source === 'alfeker' && afSections) return renderAfChips();
    if (source === 'imamhussain') return renderIhChips();
    if (source === 'rafed') return renderRfChips();
    if (source === 'haydarya') return renderHyChips();
    if (source === 'imamkadhim') return renderIkChips();
    const cats = source === 'alfeker' ? ALFEKER_CATS : (source === 'wikisource' ? WIKISOURCE_CATS : (source === 'ablibrary' ? AB_CATS : (source === 'narjes' ? NARJES_CATS : CATS)));
    chipsEl.innerHTML = cats.map((c) => `<button class="disc-chip" data-q="${esc(c.q || '')}" data-catid="${esc(c.catid || '')}">${c.label}</button>`).join('');
    chipsEl.querySelectorAll('.disc-chip').forEach((ch) => ch.onclick = () => {
      chipsEl.querySelectorAll('.disc-chip').forEach((x) => x.classList.remove('on'));
      ch.classList.add('on'); input.value = '';
      source === 'alfeker' ? search('', null, ch.dataset.catid) : search('', ch.dataset.q);
    });
  }

  const sideLayout = () => matchMedia('(min-width: 900px)').matches;
  // شرائح أقسام شبكة الفكر: الرئيسية، وصفّ للفرعية عند اختيار قسم له فروع
  function renderAfChips(activePath) {
    const chip = (sec, cls = 'disc-chip') => `<button class="${cls}" data-section="${esc(sec.path)}">${esc(sec.label)}${sec.count ? ` <small class="dc-n">${fmtCount(sec.count)}</small>` : ''}</button>`;
    chipsEl.classList.add('af');
    chipsEl.innerHTML = afSections.map((sec) => chip(sec)).join('');
    let subEl2 = modal.querySelector('.disc-subchips');
    if (!subEl2) { subEl2 = document.createElement('div'); subEl2.className = 'disc-subchips'; }
    chipsEl.after(subEl2);
    subEl2.hidden = true; subEl2.innerHTML = '';
    const pick = (path, parent) => {
      input.value = '';
      chipsEl.querySelectorAll('.disc-chip').forEach((x) => x.classList.toggle('on', x.dataset.section === (parent || path)));
      subEl2.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x.dataset.section === path));
      search('', null, null, path);
    };
    chipsEl.querySelectorAll('.disc-chip').forEach((ch) => (ch.onclick = () => {
      const sec = afSections.find((x) => x.path === ch.dataset.section);
      if (sec && sec.subs && sec.subs.length) {
        subEl2.hidden = false;
        // الحاسب (عمود جانبي): الفروع تحت أبيها؛ الجوال (صفّ أفقي): صفّ مستقلّ أسفل الأقسام
        if (sideLayout()) ch.after(subEl2); else chipsEl.after(subEl2);
        subEl2.innerHTML = chip({ label: 'كل كتب القسم', path: sec.path, count: sec.count }, 'disc-subchip on') + sec.subs.map((x) => chip(x, 'disc-subchip')).join('');
        subEl2.querySelectorAll('button').forEach((b) => (b.onclick = () => pick(b.dataset.section, sec.path)));
      } else { subEl2.hidden = true; subEl2.innerHTML = ''; }
      pick(ch.dataset.section, ch.dataset.section);
    }));
    if (activePath) { const a = chipsEl.querySelector(`.disc-chip[data-section="${CSS.escape(activePath)}"]`); if (a) a.classList.add('on'); }
  }

  function renderIhChips() {
    const chips = [...IH_FIXED, ...(ihSections || []).map((s) => ({ label: s.label, cat: s.id }))];
    chipsEl.innerHTML = chips.map((c) => `<button class="disc-chip" data-kind="${esc(c.kind || '')}" data-cat="${esc(c.cat || '')}">${esc(c.label)}</button>`).join('');
    const on = chipsEl.querySelector(ihMode.cat ? `.disc-chip[data-cat="${CSS.escape(ihMode.cat)}"]` : `.disc-chip[data-kind="${ihMode.kind}"]`);
    if (on) on.classList.add('on');
    chipsEl.querySelectorAll('.disc-chip').forEach((ch) => ch.onclick = () => {
      chipsEl.querySelectorAll('.disc-chip').forEach((x) => x.classList.remove('on'));
      ch.classList.add('on'); input.value = '';
      ihMode = { kind: ch.dataset.kind || '', cat: ch.dataset.cat || '' };
      search('');
    });
  }

  function switchSource(src) {
    if (src === source) return;
    source = src;
    modal.querySelectorAll('.disc-src').forEach((b) => b.classList.toggle('on', b.dataset.src === src));
    subEl.textContent = SOURCES[src].sub;
    closeSheet();
    renderChips();
    const first = chipsEl.querySelector('.disc-chip');
    if (first) first.classList.add('on');
    if (source === 'alfeker') {
      if (afSections) { const s0 = afSections[0]; renderAfChips(s0.path); search('', null, null, s0.path); }
      else {
        search('', null, ALFEKER_CATS[0].catid);
        // اجلب أقسام الموقع ثم أعد رسم الشرائح (المرة الأولى فقط)
        ensureAfSections().then((list) => { if (list && source === 'alfeker' && !input.value.trim()) { renderAfChips(list[0].path); search('', null, null, list[0].path); } });
      }
    }
    else if (source === 'wikisource') search('', WIKISOURCE_CATS[0].q);
    else if (source === 'ablibrary') { chipsEl.querySelectorAll('.disc-chip').forEach((x) => x.classList.remove('on')); search('', ''); } // تصفّح الكل افتراضياً
    else if (source === 'narjes') search('', NARJES_CATS[0].q);
    else if (source === 'imamhussain') {
      ihMode = { kind: 'books', cat: '' };
      renderIhChips();
      search('');
      if (!ihSections) ensureIhSections().then((l) => { if (l && source === 'imamhussain') renderIhChips(); });
    }
    else if (source === 'rafed') { rfCat = '0'; renderRfChips(); search(''); }
    else if (source === 'haydarya') { hyCat = ''; renderHyChips(); search(''); }
    else if (source === 'imamkadhim') { ikCatSel = ''; renderIkChips(); search(''); }
    else search('', CATS[0].q);
  }

  // المصادر الموقوفة من لوحة التحكم تُخفى (والخادم يرفضها أيضاً)
  function applySourceSwitches() {
    const s = (window.Cloud && Cloud.siteConfig && Cloud.siteConfig().sources) || {};
    modal.querySelectorAll('.disc-src').forEach((b) => { b.hidden = s[b.dataset.src] === false; });
    if (s[source] === false) {
      const first = [...modal.querySelectorAll('.disc-src')].find((b) => !b.hidden);
      if (first) { loaded = true; switchSource(first.dataset.src); }
    }
  }
  function open() {
    ensureUI();
    applySourceSwitches();
    ownedP = null; // أعد قراءة المكتبة عند كل فتح (ربما أُضيف أو حُذف شيء)
    grid.querySelectorAll('.disc-card').forEach((el) => markOwned(el));
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    if (!loaded) { loaded = true; const c = chipsEl.querySelector('.disc-chip'); if (c) c.classList.add('on'); search('', CATS[0].q); }
    setTimeout(() => input.focus(), 60);
  }
  function close() { if (modal) { modal.hidden = true; document.body.style.overflow = ''; } }
  const status = (html) => { statusEl.innerHTML = html || ''; statusEl.hidden = !html; };

  async function search(q, catQ, catid, section) {
    const my = ++curReq;
    closeSheet();
    moreFn = null;
    status(`<div class="disc-spin"></div> جارٍ البحث في ${SOURCES[source].name}…`);
    grid.innerHTML = '';
    try {
      let cards;
      if (source === 'alfeker') {
        if (!window.Cloud || !Cloud.fnReady || !Cloud.fnReady()) { if (my === curReq) status('فعّل المزامنة السحابية أولاً (زر ☁️) لاستخدام مصدر «شبكة الفكر».'); return; }
        const term = (q || '').trim();
        const req = term ? { action: 'list', q: term } : (section ? { action: 'list', section } : { action: 'list', catid: catid || '65' });
        const data = await Cloud.invokeFn('alfeker', req);
        if (my !== curReq) return;
        // استخدم الغلاف الكامل بدل المصغّرة المنخفضة الدقة (…/.thumb/… → …/…)
        const mapAf = (b) => ({ source: 'alfeker', id: b.id, title: b.title, author: b.author, cover: (b.cover || '').replace('/.thumb/', '/'), meta: b.views ? ('👁 ' + fmtNum(b.views)) : '' });
        const seen = new Set();
        const fresh = (list) => (list || []).filter((b) => !seen.has(b.id) && seen.add(b.id)).map(mapAf);
        cards = fresh(data.books);
        if (data.total && !term) status(''); // (العدد يظهر أسفل الشبكة مع «عرض المزيد»)
        // صفحات القسم التالية (٢٤ كتاباً لكل صفحة في الموقع)
        if (data.hasMore) {
          let page = data.page || 1;
          moreFn = async () => {
            page++;
            const d = await Cloud.invokeFn('alfeker', { ...req, page });
            if (!d.hasMore) moreFn = null;
            return fresh(d.books);
          };
        }
      } else if (source === 'wikisource') {
        const term = (q || catQ || '').trim() || 'كتاب';
        const url = `${WS_API}?action=query&list=search&srsearch=${encodeURIComponent(term)}&srnamespace=0&srlimit=150&format=json&origin=*`;
        const d = await (await fetch(url)).json();
        if (my !== curReq) return;
        // نتائج البحث غالباً فصول فرعية؛ نأخذ العمل الجذر (قبل أول «/») ونزيل التكرار لتظهر الكتب
        const seen = new Set(); cards = [];
        for (const h of (d.query && d.query.search || [])) {
          const root = h.title.split('/')[0].trim();
          if (!root || seen.has(root)) continue;
          seen.add(root);
          cards.push({ source: 'wikisource', id: root, title: root, author: '', cover: '', meta: '' });
          if (cards.length >= 48) break;
        }
        // أغلفة حقيقية عبر PageImages (متوفّرة لبعض الأعمال، وإلا يبقى الحرف البديل)
        try {
          const titles = cards.map((c) => c.id);
          for (let i = 0; i < titles.length; i += 40) {
            const batch = titles.slice(i, i + 40);
            const pj = await (await fetch(`${WS_API}?action=query&prop=pageimages&piprop=thumbnail&pithumbsize=300&pilimit=40&titles=${encodeURIComponent(batch.join('|'))}&format=json&origin=*`)).json();
            const pages = pj.query && pj.query.pages || {};
            const byTitle = {}; for (const k in pages) { const p = pages[k]; if (p.title && p.thumbnail) byTitle[p.title] = p.thumbnail.source; }
            cards.forEach((c) => { if (byTitle[c.id]) c.cover = byTitle[c.id]; });
          }
        } catch {}
        if (my !== curReq) return;
      } else if (source === 'ablibrary') {
        const term = (q || catQ || '').trim();
        const mapAb = (b) => ({ source: 'ablibrary', id: b.id, title: b.title || 'بدون عنوان', author: abAuthor(b), cover: '', meta: b.pagesCount ? (b.pagesCount + ' صفحة') : '' });
        if (term) {
          const j = await abCall('search_service.SearchService', 'Search', { query: term });
          if (my !== curReq) return;
          cards = (j.results || []).map((r) => r.book).filter(Boolean).filter(abIsArabic).map(mapAb);
        } else {
          // تصفّح كل الكتب مع ترقيم صفحات (الآلاف) عبر زر «عرض المزيد»
          let page = 1;
          const j = await abCall('book_service.BookService', 'List', { page: 1, pageSize: 60 });
          if (my !== curReq) return;
          const totalPages = (j.pagination && j.pagination.totalPages) || 1;
          cards = (j.books || []).filter(abIsArabic).map(mapAb);
          moreFn = async () => {
            if (page >= totalPages) { moreFn = null; return []; }
            page++;
            const jj = await abCall('book_service.BookService', 'List', { page, pageSize: 60 });
            if (page >= totalPages) moreFn = null;
            return (jj.books || []).filter(abIsArabic).map(mapAb);
          };
        }
      } else if (source === 'imamhussain') {
        if (!window.Cloud || !Cloud.fnReady || !Cloud.fnReady()) { if (my === curReq) status('فعّل المزامنة السحابية أولاً (زر ☁️) لاستخدام مصدر «إصدارات العتبة الحسينية».'); return; }
        const term = (q || '').trim();
        const req = term ? { action: 'ih_list', q: term } : (ihMode.cat ? { action: 'ih_list', cat: ihMode.cat } : { action: 'ih_list', kind: ihMode.kind || 'books' });
        const mapIh = (it) => {
          ihItems.set(it.id, it);
          const t = ihSplitTitle(it.title);
          const kind = it.type === 'MAGAZINE' ? '📰 مجلة' : '📖 كتاب';
          return { source: 'imamhussain', id: it.id, title: t.title, author: t.author || ihPublisher(it.cat), cover: it.cover, meta: `${kind}${it.size ? ' · ' + it.size + ' م.ب' : ''}` };
        };
        const seen = new Set();
        const fresh = (list) => (list || []).filter((it) => !seen.has(it.id) && seen.add(it.id)).map(mapIh);
        const d = await Cloud.invokeFn('alfeker', req);
        if (my !== curReq) return;
        cards = fresh(d.items);
        if (d.hasMore) {
          let page = d.page || 1;
          moreFn = async () => { page++; const dd = await Cloud.invokeFn('alfeker', { ...req, page }); if (!dd.hasMore) moreFn = null; return fresh(dd.items); };
        }
      } else if (source === 'rafed' || source === 'haydarya' || source === 'imamkadhim') {
        cards = await (source === 'rafed' ? searchRafed : source === 'haydarya' ? searchHaydarya : searchImamkadhim)(q, my);
        if (!cards) return;
      } else if (source === 'narjes') {
        if (!window.Cloud || !Cloud.fnReady || !Cloud.fnReady()) { if (my === curReq) status('فعّل المزامنة السحابية أولاً (زر ☁️) لاستخدام مصدر «مكتبة نرجس».'); return; }
        await njEnsureCatalog();
        if (my !== curReq) return;
        const term = (q || catQ || '').trim().toLowerCase();
        let items = njCatalog;
        if (term) items = njCatalog.filter((it) => (((it.title || '') + ' ' + (it.author || '') + ' ' + (it.leadin || '')).toLowerCase().includes(term)));
        const mapNj = (it) => ({ source: 'narjes', id: String(it.id), title: it.title || 'بدون عنوان', author: njAuthor(it), cover: it.thumbnail || it.originalThumbnail || '', meta: njPages(it) });
        let shown = 60;
        cards = items.slice(0, shown).map(mapNj);
        if (items.length > shown) moreFn = async () => { const batch = items.slice(shown, shown + 60).map(mapNj); shown += 60; if (shown >= items.length) moreFn = null; return batch; };
      } else {
        const term = (q || catQ || '').trim();
        const scope = 'mediatype:texts AND language:(Arabic OR ara)';
        const query = term ? `(${term}) AND ${scope}` : scope;
        const url = `${IA}/advancedsearch.php?q=${encodeURIComponent(query)}` +
          `&fl[]=identifier&fl[]=title&fl[]=creator&fl[]=downloads&fl[]=year&sort[]=downloads+desc&rows=48&output=json`;
        const d = await (await fetch(url)).json();
        if (my !== curReq) return;
        cards = (d.response && d.response.docs || []).map((x) => ({
          source: 'archive', id: x.identifier, title: x.title || 'بدون عنوان', author: cr(x.creator),
          cover: `${IA}/services/img/${encodeURIComponent(x.identifier)}`, meta: `⬇ ${fmtNum(x.downloads)}${x.year ? ' · ' + x.year : ''}`,
        }));
      }
      render(cards);
    } catch (e) {
      if (my === curReq) status('تعذّر الاتصال: ' + (e.message || e));
    }
  }

  const cardHTML = (c) => `
      <button class="disc-card" data-src="${c.source}" data-id="${esc(c.id)}" data-title="${esc(c.title)}" data-author="${esc(c.author || '')}" data-cover="${esc(c.cover || '')}">
        <div class="disc-cover">
          <img loading="lazy" referrerpolicy="no-referrer" src="${esc(c.cover || '')}" alt="" ${c.cover ? '' : 'style="display:none"'} onerror="if(/cover-medium\.jpg$/.test(this.src)){this.src=this.src.replace('cover-medium.jpg','cover.jpg')}else{this.parentNode.classList.add('no-img')}">
          <span class="disc-fallback gen">${esc((c.title || '؟').trim())}</span>
          ${(c.source === 'wikisource' || c.source === 'ablibrary' || c.source === 'narjes' || c.source === 'imamhussain') ? '<span class="disc-quickadd" role="button" title="أضِف إلى مكتبتك مباشرة">＋ أضف</span>' : ''}
        </div>
        <div class="disc-info">
          <b title="${esc(c.title)}">${esc(c.title)}</b>
          <span>${esc(c.author || '—')}</span>
          <i>${esc(c.meta || '')}</i>
        </div>
      </button>`;

  /* كتب موجودة في مكتبتك (بالعنوان): تُعلَّم «✓ في مكتبتك» وتفتح الكتاب، بدل «أضف» من جديد */
  const normT = (s) => String(s || '').replace(/[ً-ٰٟـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/\s+/g, ' ').trim();
  let ownedP = null;
  const ownedMap = () => (ownedP = ownedP || Store.getBooks().then((bs) => new Map(bs.map((b) => [normT(b.title), b.id]))).catch(() => new Map()));
  const noteOwned = (title, id) => { if (id) ownedMap().then((m) => m.set(normT(title), id)); };
  const openOwned = (id) => { close(); if (window.Library && Library.openBook) Library.openBook(id); else if (window.Reader) Reader.open(id); };
  async function markOwned(el) {
    const id = (await ownedMap()).get(normT(el.dataset.title));
    if (!id || !el.isConnected) return;
    el.classList.add('owned');
    let qa = el.querySelector('.disc-quickadd');
    if (!qa) { qa = document.createElement('span'); qa.className = 'disc-quickadd'; qa.setAttribute('role', 'button'); el.querySelector('.disc-cover').appendChild(qa); }
    qa.classList.remove('loading'); qa.classList.add('done');
    qa.textContent = '✓ في مكتبتك — اقرأ';
    qa.onclick = (e) => { e.stopPropagation(); openOwned(id); };
    if (el.dataset.src === 'imamhussain') fixIhCover(id, el.dataset.id);
  }

  /* إصدارات أُضيفت قبل v137 أخذت غلافها من أول صفحة في الملف (صفحة عنوان بيضاء غالباً).
     حين تظهر في «استكشف» يُستبدل غلافها بغلاف الموقع مرة واحدة (coverFrom يمنع التكرار)،
     ويقتصر ذلك على ملفات PDF أُضيفت منذ إطلاق هذا المصدر كي لا يُمسّ غلاف اخترته بنفسك لكتاب أقدم. */
  const IH_SINCE = Date.parse('2026-11-18T00:00:00Z');
  const coverFixQ = []; let coverFixing = false, coverFixed = 0, coverFixT = null;
  function fixIhCover(bookId, itemId) {
    if (coverFixQ.some((j) => j.bookId === bookId)) return;
    coverFixQ.push({ bookId, itemId });
    pumpCoverFix();
  }
  async function pumpCoverFix() {
    if (coverFixing) return;
    coverFixing = true;
    while (coverFixQ.length) {
      const { bookId, itemId } = coverFixQ.shift();
      try {
        const b = await Store.getBook(bookId), it = ihItems.get(itemId);
        if (!b || !it || !it.cover || b.type !== 'pdf' || b.coverFrom || (b.addedAt || 0) < IH_SINCE) continue;
        const cover = await ihCover(it.cover);
        if (!cover) continue;
        await Store.updateBook(bookId, { cover, coverFrom: 'site' });
        if (window.Cloud && Cloud.pushMeta) Cloud.pushMeta(bookId);
        coverFixed++;
      } catch {}
    }
    coverFixing = false;
    if (coverFixed) {
      clearTimeout(coverFixT);
      coverFixT = setTimeout(() => {
        if (window.Library && Library.refresh) Library.refresh();
        Library.toast(`🖼 حُدّث غلاف ${coverFixed === 1 ? 'كتاب واحد' : coverFixed + ' كتب'} في مكتبتك بغلاف الموقع`, 'gold');
        coverFixed = 0;
      }, 400);
    }
  }

  function wireCards() {
    grid.querySelectorAll('.disc-card').forEach((el) => {
      if (el.__wired) return; el.__wired = true;
      markOwned(el);
      const qa = el.querySelector('.disc-quickadd');
      if (qa) qa.onclick = (e) => {
        e.stopPropagation();
        const meta = { title: el.dataset.title, author: el.dataset.author };
        if (el.dataset.src === 'ablibrary') importAblibrary(el.dataset, meta, qa);
        else if (el.dataset.src === 'narjes') importNarjes(el.dataset, meta, qa);
        else if (el.dataset.src === 'imamhussain') importIh(el.dataset, meta, qa);
        else importWikisource(el.dataset, meta, qa);
      };
      el.onclick = () => openDetail(el.dataset);
    });
  }

  // زر «عرض المزيد»: يجلب دفعة إضافية من moreFn ويلحقها بالشبكة
  function refreshMoreButton() {
    const old = grid.querySelector('.disc-more'); if (old) old.remove();
    if (!moreFn) return;
    const btn = document.createElement('button');
    btn.className = 'disc-more'; btn.textContent = 'عرض المزيد';
    btn.onclick = async () => {
      const fn = moreFn; if (!fn) return;
      btn.disabled = true; btn.textContent = 'جارٍ التحميل…';
      let more = []; try { more = await fn(); } catch {}
      if (moreFn !== fn) return; // تغيّر المصدر/البحث أثناء التحميل
      if (!more || !more.length) { moreFn = null; btn.remove(); return; }
      btn.insertAdjacentHTML('beforebegin', more.map(cardHTML).join(''));
      wireCards();
      btn.disabled = false; btn.textContent = 'عرض المزيد';
      refreshMoreButton();
    };
    grid.appendChild(btn);
  }

  function render(cards) {
    if (!cards.length) { grid.innerHTML = ''; status('لا توجد نتائج مطابقة — جرّب كلمةً أخرى.'); return; }
    status('');
    grid.innerHTML = cards.map(cardHTML).join('');
    wireCards();
    refreshMoreButton();
  }

  async function openDetail(ds) {
    if (ds.src === 'alfeker') return openAlfekerDetail(ds);
    if (ds.src === 'wikisource') return openWikisourceDetail(ds);
    if (ds.src === 'ablibrary') return openAblibraryDetail(ds);
    if (ds.src === 'narjes') return openNarjesDetail(ds);
    if (ds.src === 'imamhussain') return openIhDetail(ds);
    if (ds.src === 'rafed') return openRafedDetail(ds);
    if (ds.src === 'haydarya') return openHaydaryaDetail(ds);
    if (ds.src === 'imamkadhim') return openImamkadhimDetail(ds);
    const id = ds.id;
    sheet.hidden = false;
    sheet.innerHTML = `<div class="disc-sheet-box"><div class="disc-spin big"></div><p>جارٍ جلب تفاصيل الكتاب…</p></div>`;
    let m;
    try { m = await (await fetch(`${IA}/metadata/${id}`)).json(); }
    catch { sheet.innerHTML = `<div class="disc-sheet-box"><p>تعذّر جلب التفاصيل.</p><button class="btn-ghost disc-back">رجوع</button></div>`; sheet.querySelector('.disc-back').onclick = closeSheet; return; }
    const files = m.files || [];
    const epub = files.find((f) => /\.epub$/i.test(f.name));
    const djvu = files.find((f) => f.format === 'DjVuTXT' || /_djvu\.txt$/i.test(f.name));
    const pdf = files.find((f) => /\.pdf$/i.test(f.name));
    const md = m.metadata || {};
    const title = ds.title || (Array.isArray(md.title) ? md.title[0] : md.title) || 'بدون عنوان';
    const author = ds.author || cr(md.creator) || '';
    let desc = (Array.isArray(md.description) ? md.description.join(' ') : md.description || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    if (desc.length > 500) desc = desc.slice(0, 500) + '…';

    const opts = [];
    if (epub) opts.push({ kind: 'epub', file: epub.name, label: '📗 نص منسّق (EPUB)', hint: 'الأفضل للقراءة — يدعم كل المزايا', size: +epub.size });
    if (djvu) opts.push({ kind: 'text', file: djvu.name, label: '📄 نص مُستخرَج', hint: 'خفيف — قد يحتاج تدقيقاً', size: +djvu.size });
    if (pdf) opts.push({ kind: 'pdf', file: pdf.name, label: '📕 نسخة مصوّرة (PDF)', hint: 'وفيّة للأصل — أثقل حجماً', size: +pdf.size });

    const fmtSize = (b) => b >= 1048576 ? (b / 1048576).toFixed(1) + ' م.ب' : Math.round(b / 1024) + ' ك.ب';
    sheet.innerHTML = `
      <div class="disc-sheet-box">
        <button class="disc-back" title="رجوع">→ رجوع</button>
        <div class="disc-detail">
          <div class="disc-detail-cover"><img src="${IA}/services/img/${encodeURIComponent(id)}" alt="" onerror="this.style.display='none'"></div>
          <div class="disc-detail-meta">
            <h3>${esc(title)}</h3>
            ${author ? `<p class="dd-author">${esc(author)}</p>` : ''}
            ${desc ? `<p class="dd-desc">${esc(desc)}</p>` : ''}
            <a class="dd-link" href="${IA}/details/${encodeURIComponent(id)}" target="_blank" rel="noopener">↗ افتح صفحة الكتاب في الأرشيف</a>
          </div>
        </div>
        ${djvu ? `<div class="disc-preview-wrap">
          <button class="disc-preview-btn">👁 عايِن جودة النص قبل الإضافة</button>
          <div class="disc-preview" hidden></div>
        </div>` : ''}
        <div class="disc-formats">
          ${opts.length ? '<h4>اختر الصيغة لإضافتها إلى مكتبتك:</h4>' : '<p>لا توجد صيغة قابلة للاستيراد لهذا العنصر.</p>'}
          ${opts.map((o, i) => `
            <button class="disc-import" data-i="${i}">
              <span class="di-label">${o.label}<em>${o.hint}</em></span>
              <span class="di-size">${fmtSize(o.size)}</span>
            </button>`).join('')}
        </div>
      </div>`;
    sheet.querySelector('.disc-back').onclick = closeSheet;
    sheet.querySelectorAll('.disc-import').forEach((btn) => btn.onclick = () => importBook(id, { title, author }, opts[+btn.dataset.i], btn));
    if (djvu) { const pb = sheet.querySelector('.disc-preview-btn'); pb.onclick = () => previewText(id, djvu.name, pb, sheet.querySelector('.disc-preview')); }
  }

  // معاينة عيّنة حقيقية من نصّ الكتاب (من داخل المتن لا الغلاف) ليحكم القارئ على الجودة بنفسه
  async function previewText(id, file, btn, box) {
    btn.disabled = true;
    btn.innerHTML = `<span class="disc-spin"></span> جارٍ جلب عيّنة…`;
    try {
      const r = await fetchTimeout(`${CORSHOST}/${id}/${encodeURIComponent(file)}`, 30000);
      const reader = r.body.getReader();
      let recv = new Uint8Array(0), total = 0;
      // تجاوز نحو ١٨٠ ك.ب (الغلاف والصفحات الأولى غالباً رديئة المسح) ثم التقط عيّنة
      const SKIP = 180000, GRAB = 220000;
      while (total < GRAB) { const { done, value } = await reader.read(); if (done) break; const m = new Uint8Array(recv.length + value.length); m.set(recv); m.set(value, recv.length); recv = m; total += value.length; }
      try { await reader.cancel(); } catch {}
      let text = new TextDecoder('utf-8').decode(recv);
      if (text.length > SKIP / 2) text = text.slice(Math.min(text.length - 1200, SKIP / 2));
      text = text.replace(/\s+/g, ' ').trim().slice(0, 700);
      box.hidden = false;
      box.textContent = text || 'تعذّرت قراءة عيّنة من النص.';
      btn.remove();
    } catch (e) {
      btn.disabled = false;
      btn.textContent = '👁 عايِن جودة النص قبل الإضافة';
      box.hidden = false; box.textContent = 'تعذّر جلب عيّنة النص.';
    }
  }

  async function importBook(id, meta, opt, btn) {
    if (!window.Library || !Library.addRemoteBook) return;
    if (opt.size > 26214400) {
      const ok = Library.confirm ? await Library.confirm(`حجم هذا الملف كبير (${(opt.size / 1048576).toFixed(1)} م.ب) وقد يستغرق تنزيله وقتاً. هل تريد المتابعة؟`, { title: 'ملف كبير', okText: 'نزّل', icon: '📥' }) : true;
      if (!ok) return;
    }
    const orig = btn.innerHTML;
    sheet.querySelectorAll('.disc-import').forEach((b) => b.disabled = true);
    btn.classList.add('loading');
    const big = opt.size > 5242880;
    btn.innerHTML = `<span class="di-label"><span class="disc-spin"></span> جارٍ التنزيل…${big ? ' (ملف كبير، قد يستغرق دقيقة)' : ''}</span>`;
    try {
      const url = `${CORSHOST}/${id}/${encodeURIComponent(opt.file)}`;
      // مهلة تتناسب مع الحجم (دقيقتان أساساً + ثانية لكل ٥٠ ك.ب، بحدّ ٦ دقائق)
      const timeout = Math.min(360000, 120000 + (opt.size / 51200) * 1000);
      let r;
      try { r = await fetchTimeout(url, timeout); }
      catch (err) { throw new Error(err.name === 'AbortError' ? 'استغرق التنزيل وقتاً طويلاً — حاول مجدداً أو اختر صيغة أخف' : 'تعذّر الوصول إلى الملف'); }
      if (!r.ok) throw new Error('تعذّر تنزيل الملف (' + r.status + ')');
      const blob = await r.blob();
      btn.innerHTML = `<span class="di-label"><span class="disc-spin"></span> جارٍ الإضافة…</span>`;
      const cover = await fetchCover(id);
      const bookId = await Library.addRemoteBook({
        blob, name: meta.title, kind: opt.kind,
        title: meta.title, author: meta.author, category: 'أخرى', cover,
        expectedSize: opt.size,
      });
      btn.classList.remove('loading'); btn.classList.add('done');
      btn.innerHTML = `<span class="di-label">✓ أُضيف إلى مكتبتك</span>`;
      Library.toast('أُضيف الكتاب إلى مكتبتك 📚', 'gold');
      // زر «اقرأ الآن»: يفتح الكتاب فور استيراده
      const fmts = sheet.querySelector('.disc-formats');
      if (fmts && bookId && !fmts.querySelector('.disc-readnow')) {
        const rn = document.createElement('button');
        rn.className = 'disc-readnow';
        rn.innerHTML = '📖 اقرأ الآن';
        rn.onclick = () => { close(); if (window.Library && Library.openBook) Library.openBook(bookId); else if (window.Reader) Reader.open(bookId); };
        fmts.prepend(rn);
      }
    } catch (e) {
      sheet.querySelectorAll('.disc-import').forEach((b) => b.disabled = false);
      btn.classList.remove('loading'); btn.innerHTML = orig;
      addFailed(e);
    }
  }

  // نزّل صورة الغلاف كـ dataURL (تعمل دون إنترنت وتُزامَن بخفّة)؛ عند التعذّر أعِد رابط الأرشيف
  async function fetchCover(id) {
    const fallback = `${IA}/services/img/${encodeURIComponent(id)}`;
    try {
      const r = await fetchTimeout(`${CORSHOST}/${id}/__ia_thumb.jpg`, 15000);
      if (!r.ok) return fallback;
      const blob = await r.blob();
      if (!blob.size || blob.size > 500000 || !/^image\//.test(blob.type)) return fallback;
      return await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(blob); });
    } catch { return fallback; }
  }

  // ── تفاصيل كتاب «شبكة الفكر» (عبر الوسيط) ──
  const AF_HOST = { drive: 'Google Drive', mediafire: 'MediaFire', dropbox: 'Dropbox', direct: 'رابط مباشر', fkdl: 'شبكة الفكر' };
  async function openAlfekerDetail(ds) {
    sheet.hidden = false;
    sheet.innerHTML = `<div class="disc-sheet-box"><div class="disc-spin big"></div><p>جارٍ جلب تفاصيل الكتاب…</p></div>`;
    let d;
    try { d = await Cloud.invokeFn('alfeker', { action: 'detail', id: ds.id }); }
    catch (e) { sheet.innerHTML = `<div class="disc-sheet-box"><p>تعذّر جلب التفاصيل: ${esc(e.message || e)}</p><button class="btn-ghost disc-back">رجوع</button></div>`; sheet.querySelector('.disc-back').onclick = closeSheet; return; }
    const title = d.title || ds.title || 'بدون عنوان';
    const author = d.author || ds.author || '';
    const cover = d.cover || ds.cover || '';
    // الوسيط الحديث يعيد الأجزاء بمراياها؛ القديم (قبل إعادة نشر الدالة) رابطاً واحداً فقط
    if (!Array.isArray(d.parts)) return renderAlfekerLegacy(ds, d, title, author, cover);

    const parts = d.parts;
    const multi = parts.length > 1;
    const base = d.baseTitle || title;
    const partTitle = (p) => (multi ? `${base} — ${p.short}` : title);
    // رابط التنزيل اليدوي: MediaFire يفتح في المتصفح دائماً، ثم أي مرآة أخرى
    // التنزيل اليدوي: رابط الموقع نفسه (يحوّل إلى MediaFire) أو MediaFire، وإلا أول مرآة
    const manualOf = (p) => ((p.mirrors || []).find((m) => m.host === 'fkdl' || m.host === 'mediafire') || (p.mirrors || [])[0] || {}).url || '';
    const hostsOf = (p) => [...new Set((p.mirrors || []).map((m) => AF_HOST[m.host] || m.host))].join(' ← ');
    let have = new Set();
    try { have = new Set((await Store.getBooks()).map((b) => b.title)); } catch {}
    const countText = (n) => (n === 2 ? 'جزأين' : `${n} ${n <= 10 ? 'أجزاء' : 'جزءاً'}`);
    const allDone = multi && parts.every((p) => have.has(partTitle(p)));

    sheet.innerHTML = `
      <div class="disc-sheet-box">
        <button class="disc-back" title="رجوع">→ رجوع</button>
        <div class="disc-detail">
          <div class="disc-detail-cover"><img src="${esc(cover)}" alt="" onerror="this.style.display='none'"></div>
          <div class="disc-detail-meta">
            <h3>${esc(title)}</h3>
            ${author ? `<p class="dd-author">${esc(author)}</p>` : ''}
            <p class="dd-desc">${d.category ? 'القسم: ' + esc(d.category) + '<br>' : ''}${d.pages ? 'عدد الصفحات: ' + esc(d.pages) : ''}</p>
            <a class="dd-link" href="https://alfeker.net/b/${encodeURIComponent(ds.id)}/" target="_blank" rel="noopener">↗ صفحة الكتاب في شبكة الفكر</a>
          </div>
        </div>
        <div class="disc-formats">
          ${!parts.length ? '<p>لا يوجد ملف قابل للتنزيل لهذا الكتاب.</p>' : ''}
          ${parts.length && !multi ? `
            <button class="disc-import af-one"${have.has(title) ? ' disabled' : ''}>
              <span class="di-label">${have.has(title) ? '✓ في مكتبتك' : '📕 أضِف إلى مكتبتي (PDF)'}<em>يُنزَّل عبر خادمك · ${esc(hostsOf(parts[0]))}</em></span>
            </button>
            ${parts[0].read ? `<button class="disc-read af-read" data-i="0">📖 تصفّح الكتاب قبل إضافته</button>` : ''}
            <a class="disc-alt" href="${esc(manualOf(parts[0]))}" target="_blank" rel="noopener">أو نزّله يدوياً من متصفحك ↗</a>` : ''}
          ${multi ? `
            <p class="af-parts-head">📚 هذا الكتاب من <b>${countText(parts.length)}</b></p>
            <button class="disc-import af-all"${allDone ? ' disabled' : ''}>
              <span class="di-label">${allDone ? '✓ كل الأجزاء في مكتبتك' : `📕 أضِف كل الأجزاء (${parts.length})`}<em>تُحفظ معاً في رفّ «${esc(base)}»</em></span>
            </button>
            <div class="af-parts">${parts.map((p, i) => {
              const done = have.has(partTitle(p));
              return `<div class="af-part${done ? ' done' : ''}" data-i="${i}">
                <span class="afp-name">${esc(p.short)}</span>
                <span class="afp-size">${esc(p.size || '')}</span>
                ${p.read ? `<button class="afp-read af-read" data-i="${i}" title="تصفّح هذا الجزء دون تنزيله" aria-label="تصفّح ${esc(p.short)}">📖</button>` : '<span></span>'}
                <button class="afp-add"${done ? ' disabled' : ''}>${done ? '✓ في مكتبتك' : 'أضِف'}</button>
                <a class="afp-manual" href="${esc(manualOf(p))}" target="_blank" rel="noopener" title="تنزيل يدوي من متصفحك">↗</a>
              </div>`;
            }).join('')}</div>` : ''}
        </div>
      </div>`;
    sheet.querySelector('.disc-back').onclick = closeSheet;
    // «تصفّح الكتاب»: عارض Google Drive داخل التطبيق، مع زرّ الإضافة للمكتبة
    sheet.querySelectorAll('.af-read').forEach((b) => (b.onclick = () => {
      const i = +b.dataset.i, p = parts[i];
      openReadPreview(p.read, partTitle(p), () => {
        const add = multi ? sheet.querySelectorAll('.af-part .afp-add')[i] : sheet.querySelector('.af-one');
        if (add && !add.disabled) add.click();
      });
    }));
    const seriesKey = String(base).replace(/ـ/g, '').replace(/\s+/g, ' ').trim();
    const info = (p) => ({
      title: partTitle(p), author, cover, category: d.category, shelves: multi ? [base] : undefined,
      series: multi ? { key: seriesKey, title: base, label: p.short, order: p.n, total: parts.length, src: 'alfeker:' + ds.id } : undefined,
    });

    // كتاب من جزء واحد
    const one = sheet.querySelector('.af-one');
    if (one && !one.disabled) one.onclick = async () => {
      const orig = one.innerHTML;
      one.disabled = true; one.classList.add('loading');
      one.innerHTML = `<span class="di-label"><span class="disc-spin"></span> جارٍ التنزيل… (قد يستغرق دقيقة)</span>`;
      try {
        const bookId = await addAlfekerPart(ds, info(parts[0]), parts[0], 0);
        one.classList.remove('loading'); one.classList.add('done');
        one.innerHTML = `<span class="di-label">✓ أُضيف إلى مكتبتك</span>`;
        Library.toast('أُضيف الكتاب إلى مكتبتك 📚', 'gold');
        addReadNow(bookId);
      } catch (e) {
        one.disabled = false; one.classList.remove('loading'); one.innerHTML = orig;
        addFailed(e);
      }
    };

    if (!multi) return;
    // كتاب متعدّد الأجزاء: زرّ لكل جزء + «أضِف الكل»
    const rows = [...sheet.querySelectorAll('.af-part')];
    const setRow = (row, st, text, err) => {
      row.classList.remove('loading', 'done', 'failed');
      if (st) row.classList.add(st);
      const b = row.querySelector('.afp-add');
      b.textContent = text; b.disabled = st === 'loading' || st === 'done';
      let e = row.querySelector('.afp-err');
      if (err) { if (!e) { e = document.createElement('div'); e.className = 'afp-err'; row.appendChild(e); } e.textContent = err; }
      else if (e) e.remove();
    };
    const doPart = async (i) => {
      const row = rows[i];
      if (row.classList.contains('done')) return true;
      setRow(row, 'loading', 'جارٍ…');
      try {
        await addAlfekerPart(ds, info(parts[i]), parts[i], i);
        setRow(row, 'done', '✓ في مكتبتك');
        return true;
      } catch (e) {
        setRow(row, 'failed', 'أعِد المحاولة', e.message || String(e));
        return false;
      }
    };
    rows.forEach((row) => {
      const i = +row.dataset.i;
      row.querySelector('.afp-add').onclick = async () => {
        if (await doPart(i)) Library.toast(`أُضيف «${parts[i].short}» إلى مكتبتك 📚`, 'gold');
      };
    });
    const all = sheet.querySelector('.af-all');
    if (all && !all.disabled) all.onclick = async () => {
      const todo = rows.map((r, i) => i).filter((i) => !rows[i].classList.contains('done'));
      if (!todo.length) return;
      all.disabled = true; all.classList.add('loading');
      let ok = 0, fail = 0;
      // تنزيل متتابع (لا متوازٍ): يرفق بحصص المستضيفات ويُظهر تقدّماً واضحاً
      for (let k = 0; k < todo.length; k++) {
        all.innerHTML = `<span class="di-label"><span class="disc-spin"></span> جارٍ تنزيل ${esc(parts[todo[k]].short)} (${k + 1} من ${todo.length})…</span>`;
        if (await doPart(todo[k])) ok++; else fail++;
      }
      all.classList.remove('loading');
      if (!fail) {
        all.classList.add('done');
        all.innerHTML = `<span class="di-label">✓ أُضيفت كل الأجزاء<em>في رفّ «${esc(base)}»</em></span>`;
        Library.toast(`أُضيفت ${countText(ok)} إلى مكتبتك 📚`, 'gold');
      } else {
        all.disabled = false;
        all.innerHTML = `<span class="di-label">أُضيف ${ok} وتعذّر ${fail} — اضغط لإعادة المحاولة<em>سبب كل تعذّر مكتوب تحت الجزء، وزرّ ↗ للتنزيل اليدوي</em></span>`;
        Library.toast(`أُضيف ${ok} من ${todo.length} — تعذّر ${fail}`);
      }
    };
  }

  // زرّ «اقرأ الآن» بعد إضافة كتاب
  function addReadNow(bookId) {
    const fmts = sheet.querySelector('.disc-formats');
    if (!fmts || !bookId || fmts.querySelector('.disc-readnow')) return;
    const rn = document.createElement('button');
    rn.className = 'disc-readnow'; rn.innerHTML = '📖 اقرأ الآن';
    rn.onclick = () => { close(); if (window.Library && Library.openBook) Library.openBook(bookId); else if (window.Reader) Reader.open(bookId); };
    fmts.prepend(rn);
  }

  /* عارض «تصفّح الكتاب»: صفحة Google Drive المضمَّنة (‎/preview) فوق نافذة الاستكشاف — تقرأ
     الكتاب قبل أن تقرّر إضافته، دون تنزيله. زرّ «أضِف» يكمل التنزيل المعتاد إلى المكتبة. */
  function openReadPreview(url, title, onAdd) {
    document.querySelectorAll('.disc-reader').forEach((x) => x.remove());
    const v = document.createElement('div');
    v.className = 'disc-reader';
    v.setAttribute('role', 'dialog'); v.setAttribute('aria-label', 'تصفّح: ' + title);
    v.innerHTML = `<div class="drd-bar">
        <button class="drd-x" title="رجوع" aria-label="إغلاق العارض">→</button>
        <b class="drd-title">${esc(title)}</b>
        <a class="drd-open" href="${esc(url)}" target="_blank" rel="noopener" title="افتحه في نافذة جديدة">↗</a>
        ${onAdd ? '<button class="drd-add btn-gold">📕 أضِف إلى مكتبتي</button>' : ''}
      </div>
      <div class="drd-frame"><div class="drd-wait"><div class="disc-spin big"></div><p>جارٍ فتح الكتاب…</p></div>
        <iframe src="${esc(url)}" title="${esc(title)}" allow="autoplay" referrerpolicy="no-referrer"></iframe></div>`;
    modal.querySelector('.disc-modal').appendChild(v);
    const fr = v.querySelector('iframe');
    fr.onload = () => { const w = v.querySelector('.drd-wait'); if (w) w.remove(); };
    const close = () => v.remove();
    v.querySelector('.drd-x').onclick = close;
    const add = v.querySelector('.drd-add');
    if (add) add.onclick = () => { close(); onAdd(); };
    const onKey = (e) => { if (e.key === 'Escape' && document.body.contains(v)) { e.stopPropagation(); close(); document.removeEventListener('keydown', onKey, true); } };
    document.addEventListener('keydown', onKey, true);
  }

  // ينزّل جزءاً عبر الوسيط (يجرّب كل مراياه بالترتيب) ويضيفه للمكتبة
  async function addAlfekerPart(ds, meta, part, idx) {
    if (!window.Library || !Library.addRemoteBook) throw new Error('المكتبة غير جاهزة');
    // المحاولة الأولى بكل المرايا (يختار الخادم الأنسب)؛ إن انقطع الاتصال («Failed to fetch»)
    // نعيد المحاولة بكل مرآة وحدها — انقطاع الشبكة في منتصف ملف كبير شائع على الجوال
    const mirrors = part.mirrors || [];
    const attempts = [mirrors, ...mirrors.map((m) => [m])];
    let blob = null, lastErr = null;
    for (const ms of attempts) {
      try {
        const r = await Cloud.invokeFnRaw('alfeker', { action: 'file', id: ds.id, part: idx, mirrors: ms });
        const ct = r.headers.get('content-type') || '';
        if (!r.ok || /application\/json/i.test(ct)) {
          let msg = 'تعذّر تنزيل الملف';
          try { const j = await r.json(); if (j.error) msg = j.error; } catch {}
          throw Object.assign(new Error(msg), { server: true });
        }
        blob = await r.blob();
        break;
      } catch (e) {
        lastErr = e;
        if (e && e.server && ms === mirrors) throw e; // ردّ صريح من الخادم بأن كل المرايا فشلت ⇒ لا فائدة من التكرار
      }
    }
    if (!blob) throw new Error(lastErr && !lastErr.server ? 'انقطع الاتصال أثناء التنزيل — تحقّق من الشبكة ثم اضغط «أعِد المحاولة»' : ((lastErr && lastErr.message) || 'تعذّر تنزيل الملف'));
    return Library.addRemoteBook({
      blob, name: meta.title, kind: 'pdf',
      title: meta.title, author: meta.author, category: meta.category || 'أخرى', cover: meta.cover || '',
      shelves: meta.shelves, series: meta.series,
    });
  }

  // العرض السابق: يُستعمل فقط إن كانت دالة alfeker في مشروعك لم يُعَد نشرها بعد
  function renderAlfekerLegacy(ds, d, title, author, cover) {
    const hasFile = !!d.fileUrl;
    const hostName = AF_HOST[d.host] || 'المستضيف';
    const autoImport = hasFile && (d.host === 'drive' || d.host === 'direct' || d.host === 'fkdl');
    sheet.innerHTML = `
      <div class="disc-sheet-box">
        <button class="disc-back" title="رجوع">→ رجوع</button>
        <div class="disc-detail">
          <div class="disc-detail-cover"><img src="${esc(cover)}" alt="" onerror="this.style.display='none'"></div>
          <div class="disc-detail-meta">
            <h3>${esc(title)}</h3>
            ${author ? `<p class="dd-author">${esc(author)}</p>` : ''}
            <p class="dd-desc">${d.category ? 'القسم: ' + esc(d.category) + '<br>' : ''}${d.pages ? 'عدد الصفحات: ' + esc(d.pages) : ''}</p>
            <a class="dd-link" href="https://alfeker.net/b/${encodeURIComponent(ds.id)}/" target="_blank" rel="noopener">↗ صفحة الكتاب في شبكة الفكر</a>
          </div>
        </div>
        <div class="disc-formats">
          ${!hasFile ? '<p>لا يوجد ملف قابل للتنزيل لهذا الكتاب.</p>' : ''}
          ${autoImport ? `<button class="disc-import">
            <span class="di-label">📕 أضِف إلى مكتبتي (PDF)<em>يُنزَّل من ${esc(hostName)} عبر خادمك</em></span>
          </button>` : ''}
          ${autoImport && d.altUrl ? `<a class="disc-alt" href="${esc(d.altUrl)}" target="_blank" rel="noopener">أو نزّله يدوياً من MediaFire ↗</a>` : ''}
          ${hasFile && !autoImport ? `
            <a class="disc-import disc-openfile" href="${esc(d.fileUrl)}" target="_blank" rel="noopener">
              <span class="di-label">⬇ افتح صفحة التنزيل (${esc(hostName)})<em>حمّل الملف ثم أضِفه عبر «أضف كتاباً»</em></span>
            </a>
            <p class="disc-note">يمنع ${esc(hostName)} التنزيل التلقائي عبر الخوادم، لذا يُنزَّل الملف يدوياً من متصفّحك ثم يُضاف عبر زر «أضف كتاباً ← من ملف».</p>
          ` : ''}
        </div>
      </div>`;
    sheet.querySelector('.disc-back').onclick = closeSheet;
    const ib = sheet.querySelector('.disc-import:not(.disc-openfile)');
    if (ib) ib.onclick = () => importAlfeker(ds, { title, author, cover, category: d.category, fileUrl: d.fileUrl, host: d.host }, ib);
  }

  async function importAlfeker(ds, meta, btn) {
    if (!window.Library || !Library.addRemoteBook) return;
    const orig = btn.innerHTML;
    btn.disabled = true; btn.classList.add('loading');
    btn.innerHTML = `<span class="di-label"><span class="disc-spin"></span> جارٍ التنزيل من Google Drive… (قد يستغرق دقيقة)</span>`;
    try {
      const r = await Cloud.invokeFnRaw('alfeker', { action: 'file', id: ds.id, fileUrl: meta.fileUrl, host: meta.host });
      const ct = r.headers.get('content-type') || '';
      if (!r.ok || /application\/json/i.test(ct)) {
        let msg = 'تعذّر تنزيل الملف';
        try { const j = await r.json(); if (j.error) msg = j.error; } catch {}
        throw new Error(msg);
      }
      const blob = await r.blob();
      btn.innerHTML = `<span class="di-label"><span class="disc-spin"></span> جارٍ الإضافة…</span>`;
      const bookId = await Library.addRemoteBook({
        blob, name: meta.title, kind: 'pdf',
        title: meta.title, author: meta.author, category: meta.category || 'أخرى', cover: meta.cover || '',
      });
      btn.classList.remove('loading'); btn.classList.add('done');
      btn.innerHTML = `<span class="di-label">✓ أُضيف إلى مكتبتك</span>`;
      Library.toast('أُضيف الكتاب إلى مكتبتك 📚', 'gold');
      const fmts = sheet.querySelector('.disc-formats');
      if (fmts && bookId && !fmts.querySelector('.disc-readnow')) {
        const rn = document.createElement('button');
        rn.className = 'disc-readnow'; rn.innerHTML = '📖 اقرأ الآن';
        rn.onclick = () => { close(); if (window.Library && Library.openBook) Library.openBook(bookId); else if (window.Reader) Reader.open(bookId); };
        fmts.prepend(rn);
      }
    } catch (e) {
      btn.disabled = false; btn.classList.remove('loading'); btn.innerHTML = orig;
      addFailed(e);
    }
  }

  // ── تفاصيل كتاب «ويكي مصدر» ──
  async function openWikisourceDetail(ds) {
    const title = ds.id;
    sheet.hidden = false;
    sheet.innerHTML = `<div class="disc-sheet-box"><div class="disc-spin big"></div><p>جارٍ جلب مقدّمة الكتاب…</p></div>`;
    let intro = '', subCount = 0;
    try {
      const j = await (await fetch(`${WS_API}?action=query&prop=extracts&exintro=1&explaintext=1&titles=${encodeURIComponent(title)}&format=json&origin=*`)).json();
      const pages = j.query && j.query.pages || {};
      intro = ((Object.values(pages)[0] || {}).extract || '').trim().slice(0, 400);
      const ap = await (await fetch(`${WS_API}?action=query&list=allpages&apprefix=${encodeURIComponent(title + '/')}&apnamespace=0&aplimit=500&format=json&origin=*`)).json();
      subCount = (ap.query && ap.query.allpages || []).length;
    } catch {}
    const pageUrl = 'https://ar.wikisource.org/wiki/' + encodeURIComponent(title.replace(/ /g, '_'));
    sheet.innerHTML = `
      <div class="disc-sheet-box">
        <button class="disc-back" title="رجوع">→ رجوع</button>
        <div class="disc-detail">
          <div class="disc-detail-cover no-img"><span class="disc-fallback">${esc(title.trim().slice(0, 1))}</span></div>
          <div class="disc-detail-meta">
            <h3>${esc(title)}</h3>
            <p class="dd-author">ويكي مصدر — نصّ حرّ${subCount ? ` · ${subCount} فصلاً` : ''}</p>
            ${intro ? `<p class="dd-desc">${esc(intro)}…</p>` : ''}
            <a class="dd-link" href="${pageUrl}" target="_blank" rel="noopener">↗ افتح الصفحة في ويكي مصدر</a>
          </div>
        </div>
        <div class="disc-formats">
          <h4>أضِفه إلى مكتبتك كنصّ قابل للقراءة الكاملة:</h4>
          <button class="disc-import">
            <span class="di-label">📄 أضِف النص${subCount ? ` (بكل فصوله ${subCount})` : ''}<em>يُجلب مباشرةً من ويكي مصدر ويُبنى له فهرس</em></span>
          </button>
        </div>
      </div>`;
    sheet.querySelector('.disc-back').onclick = closeSheet;
    const ib = sheet.querySelector('.disc-import');
    ib.onclick = () => importWikisource(ds, { title }, ib);
  }

  // ترتيب طبيعي (يراعي الأرقام) لأسماء الفصول
  const natCmp = (a, b) => a.localeCompare(b, 'ar', { numeric: true });

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  // نصّ صفحة ويكي مصدر: نُصيّر الصفحة (parse) لأنّ كثيراً من الفصول مبنيّة بالتضمين، ثم ننظّف HTML
  async function wsPageText(title, retry = 2) {
    const r = await fetch(`${WS_API}?action=parse&page=${encodeURIComponent(title)}&prop=text&format=json&origin=*&disablelimitreport=1&disabletoc=1`);
    if (r.status === 429 && retry > 0) { await sleep(800); return wsPageText(title, retry - 1); } // تجاوز حدّ الطلبات
    const j = await r.json();
    const html = (j.parse && j.parse.text && j.parse.text['*']) || '';
    if (!html) return '';
    const doc = new DOMParser().parseFromString(html, 'text/html');
    doc.querySelectorAll('.mw-editsection, sup.reference, .reference, style, script, .noprint, .ws-noexport, table.header, .navigation-not-searchable, #headertemplate, .catlinks, .mw-empty-elt, link, .dholiday, .printfooter').forEach((el) => el.remove());
    const root = doc.querySelector('.mw-parser-output') || doc.body;
    return (root.textContent || '').replace(/\r/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  async function importWikisource(ds, meta, btn) {
    if (!window.Library || !Library.addRemoteBook) return;
    const title = ds.id;
    const orig = btn.innerHTML;
    const compact = btn.classList.contains('disc-quickadd'); // زر مصغّر على البطاقة
    const setBtn = (html) => { btn.innerHTML = compact ? html : `<span class="di-label">${html}</span>`; };
    btn.disabled = true; btn.classList.add('loading');
    setBtn('<span class="disc-spin"></span> تجهيز…');
    try {
      // 1) ترتيب القراءة من روابط الصفحة الرئيسة
      let order = [];
      try {
        const wt = await (await fetch(`${WS_API}?action=parse&page=${encodeURIComponent(title)}&prop=wikitext&format=json&origin=*`)).json();
        const wikitext = (wt.parse && wt.parse.wikitext && wt.parse.wikitext['*']) || '';
        const re = /\[\[([^\]|#]+)/g; let m;
        while ((m = re.exec(wikitext))) {
          let t = m[1].trim().replace(/_/g, ' ');
          if (t.startsWith('/')) t = title + t;
          if (t.startsWith(title + '/') && order.indexOf(t) === -1) order.push(t);
        }
      } catch {}
      // 2) القائمة المرجعية لكل الصفحات الفرعية (تضمن عدم إغفال فصل) — تُدمج مع الترتيب أعلاه
      try {
        const ap = await (await fetch(`${WS_API}?action=query&list=allpages&apprefix=${encodeURIComponent(title + '/')}&apnamespace=0&aplimit=500&format=json&origin=*`)).json();
        const subs = (ap.query && ap.query.allpages || []).map((p) => p.title);
        const set = new Set(order);
        subs.sort(natCmp).forEach((s) => { if (!set.has(s)) { order.push(s); set.add(s); } });
        // أبقِ فقط الروابط التي هي صفحات فرعية موجودة فعلاً
        const exist = new Set(subs);
        order = order.filter((t) => exist.has(t));
      } catch {}

      // عمل ضخم: نبّه المستخدم قبل جلب عشرات الطلبات
      if (order.length > 60 && Library.confirm) {
        const ok = await Library.confirm(`هذا عمل كبير (${order.length} فصلاً) وقد يستغرق جلبه دقيقة أو أكثر. هل تريد المتابعة؟`, { title: 'عمل كبير', okText: 'تابِع', icon: '📚' });
        if (!ok) { btn.disabled = false; btn.classList.remove('loading'); btn.innerHTML = orig; return; }
      }

      let body = '';
      if (order.length) {
        const parts = [];
        for (let i = 0; i < order.length; i++) {
          let txt = ''; try { txt = await wsPageText(order[i]); } catch {}
          if (txt) parts.push(`# ${order[i].slice(title.length + 1)}\n\n${txt}`);
          setBtn(`<span class="disc-spin"></span> ${i + 1}/${order.length}`);
          if (i < order.length - 1) await sleep(60); // تخفيف الضغط على الخادم
        }
        body = parts.join('\n\n');
      } else {
        body = await wsPageText(title); // كتاب في صفحة واحدة
      }
      if (!body.trim()) throw new Error('لم يُعثر على نصّ قابل للقراءة');
      const full = `# ${title}\n\n${body}`;

      setBtn('<span class="disc-spin"></span> جارٍ الإضافة…');
      const bookId = await Library.addRemoteBook({
        blob: full, name: title, kind: 'text',
        title, author: 'ويكي مصدر', category: 'أخرى',
      });
      btn.classList.remove('loading'); btn.classList.add('done');
      setBtn('✓ أُضيف');
      Library.toast('أُضيف الكتاب إلى مكتبتك 📚', 'gold');
      const fmts = sheet.querySelector('.disc-formats');
      if (fmts && bookId && !fmts.querySelector('.disc-readnow')) {
        const rn = document.createElement('button');
        rn.className = 'disc-readnow'; rn.innerHTML = '📖 اقرأ الآن';
        rn.onclick = () => { close(); if (window.Library && Library.openBook) Library.openBook(bookId); else if (window.Reader) Reader.open(bookId); };
        fmts.prepend(rn);
      }
    } catch (e) {
      btn.disabled = false; btn.classList.remove('loading'); btn.innerHTML = orig;
      addFailed(e);
    }
  }

  // ── «مكتبة أهل البيت» (ablibrary.net) — عبر Connect/JSON (CORS مفتوح) ──
  async function abCall(service, method, body) {
    const r = await fetch(`${AB_GRPC}.${service}/${method}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'Connect-Protocol-Version': '1' }, body: JSON.stringify(body),
    });
    if (!r.ok) { let m = 'HTTP ' + r.status; try { const j = await r.json(); if (j.message) m = j.message; } catch {} throw new Error(m); }
    return r.json();
  }
  const abAuthor = (b) => ((b.contributors || []).filter((c) => c.role && c.role.slug === 'author').map((c) => c.contributor && c.contributor.name).filter(Boolean).join('، '));
  const abIsArabic = (b) => (b.languages || []).some((l) => l.id === 'ar');

  async function openAblibraryDetail(ds) {
    sheet.hidden = false;
    sheet.innerHTML = `<div class="disc-sheet-box"><div class="disc-spin big"></div><p>جارٍ جلب تفاصيل الكتاب…</p></div>`;
    let d;
    try { const j = await abCall('book_service.BookService', 'Details', { id: ds.id }); d = j.book; }
    catch (e) { sheet.innerHTML = `<div class="disc-sheet-box"><p>تعذّر جلب التفاصيل: ${esc(e.message || e)}</p><button class="btn-ghost disc-back">رجوع</button></div>`; sheet.querySelector('.disc-back').onclick = closeSheet; return; }
    const title = d.title || ds.title || 'بدون عنوان';
    const author = abAuthor(d) || ds.author || '';
    const cats = (d.categories || []).map((c) => c.name).filter(Boolean).join('، ');
    const hasPdf = (d.attachments || []).some((a) => a.context === 'BOOK_ATTACHMENT_CONTEXT_PDF');
    const pageUrl = 'https://ablibrary.net/books/' + encodeURIComponent(ds.id);
    sheet.innerHTML = `
      <div class="disc-sheet-box">
        <button class="disc-back" title="رجوع">→ رجوع</button>
        <div class="disc-detail">
          <div class="disc-detail-cover no-img"><span class="disc-fallback">${esc(title.trim().slice(0, 1))}</span></div>
          <div class="disc-detail-meta">
            <h3>${esc(title)}</h3>
            ${author ? `<p class="dd-author">${esc(author)}</p>` : ''}
            <p class="dd-desc">${cats ? 'القسم: ' + esc(cats) + '<br>' : ''}${d.pagesCount ? 'عدد الصفحات: ' + esc(d.pagesCount) : ''}</p>
            <a class="dd-link" href="${pageUrl}" target="_blank" rel="noopener">↗ افتح الكتاب في مكتبة أهل البيت</a>
          </div>
        </div>
        <div class="disc-formats">
          <h4>اختر صيغة الإضافة:</h4>
          <button class="disc-import" data-fmt="text"><span class="di-label">📄 النص الكامل<em>قابل للبحث ويتكيّف مع الخط والسمة — الأفضل للقراءة</em></span></button>
          ${hasPdf ? `<button class="disc-import" data-fmt="pdf"><span class="di-label">📕 نسخة PDF مصوّرة<em>وفيّة للأصل — أثقل حجماً</em></span></button>` : ''}
        </div>
      </div>`;
    sheet.querySelector('.disc-back').onclick = closeSheet;
    sheet.querySelectorAll('.disc-import').forEach((ib) => {
      ib.onclick = () => (ib.dataset.fmt === 'pdf' ? importAblibraryPdf(ds, { title, author }, ib) : importAblibrary(ds, { title, author }, ib));
    });
  }

  async function importAblibraryPdf(ds, meta, btn) {
    if (!window.Library || !Library.addRemoteBook) return;
    const orig = btn.innerHTML;
    const compact = btn.classList.contains('disc-quickadd');
    const setBtn = (html) => { btn.innerHTML = compact ? html : `<span class="di-label">${html}</span>`; };
    btn.disabled = true; btn.classList.add('loading');
    setBtn('<span class="disc-spin"></span> جارٍ تنزيل PDF…');
    try {
      const url = 'https://grpc.ablibrary.net/download/pdf/' + encodeURIComponent(ds.id);
      let blob = null;
      try { const r = await fetch(url); if (r.ok && /pdf/i.test(r.headers.get('content-type') || '')) blob = await r.blob(); } catch {}
      // احتياط: عبر خادمك إن مُنع الجلب المباشر
      if (!blob && window.Cloud && Cloud.invokeFnRaw) {
        try { const r = await Cloud.invokeFnRaw('alfeker', { action: 'fetch', url }); const ct = r.headers.get('content-type') || ''; if (r.ok && !/json/i.test(ct)) blob = await r.blob(); } catch {}
      }
      if (!blob) throw new Error('تعذّر تنزيل ملف PDF لهذا الكتاب');
      setBtn('<span class="disc-spin"></span> جارٍ الإضافة…');
      const bookId = await Library.addRemoteBook({ blob, name: meta.title, kind: 'pdf', title: meta.title, author: meta.author || '', category: 'أخرى' });
      btn.classList.remove('loading'); btn.classList.add('done');
      setBtn('✓ أُضيف');
      Library.toast('أُضيف الكتاب إلى مكتبتك 📚', 'gold');
      const fmts = sheet.querySelector('.disc-formats');
      if (fmts && bookId && !fmts.querySelector('.disc-readnow')) {
        const rn = document.createElement('button');
        rn.className = 'disc-readnow'; rn.innerHTML = '📖 اقرأ الآن';
        rn.onclick = () => { close(); if (window.Library && Library.openBook) Library.openBook(bookId); else if (window.Reader) Reader.open(bookId); };
        fmts.prepend(rn);
      }
    } catch (e) {
      btn.disabled = false; btn.classList.remove('loading'); btn.innerHTML = orig;
      addFailed(e);
    }
  }

  async function importAblibrary(ds, meta, btn) {
    if (!window.Library || !Library.addRemoteBook) return;
    const orig = btn.innerHTML;
    const compact = btn.classList.contains('disc-quickadd');
    const setBtn = (html) => { btn.innerHTML = compact ? html : `<span class="di-label">${html}</span>`; };
    btn.disabled = true; btn.classList.add('loading');
    setBtn('<span class="disc-spin"></span> جارٍ جلب النص…');
    try {
      const j = await abCall('book_service.BookService', 'Contents', { bookId: ds.id });
      const pages = (j.abx && j.abx.pages) || [];
      if (!pages.length) throw new Error('لا يوجد نصّ متاح لهذا الكتاب');
      const parts = [];
      for (const p of pages) {
        let cs = (p.contents || []).filter((c) => c.languageId === 'ar');
        if (!cs.length) cs = p.contents || [];
        cs = cs.slice().sort((a, b) => (a.weight || 0) - (b.weight || 0));
        const t = cs.map((c) => (c.text && c.text.text) || '').join('\n').trim();
        if (t) parts.push(t);
      }
      const body = parts.join('\n\n');
      if (!body.trim()) throw new Error('النصّ فارغ');
      const full = `# ${meta.title}\n\n${body}`;
      setBtn('<span class="disc-spin"></span> جارٍ الإضافة…');
      const bookId = await Library.addRemoteBook({ blob: full, name: meta.title, kind: 'text', title: meta.title, author: meta.author || '', category: 'أخرى' });
      btn.classList.remove('loading'); btn.classList.add('done');
      setBtn('✓ أُضيف');
      Library.toast('أُضيف الكتاب إلى مكتبتك 📚', 'gold');
      const fmts = sheet.querySelector('.disc-formats');
      if (fmts && bookId && !fmts.querySelector('.disc-readnow')) {
        const rn = document.createElement('button');
        rn.className = 'disc-readnow'; rn.innerHTML = '📖 اقرأ الآن';
        rn.onclick = () => { close(); if (window.Library && Library.openBook) Library.openBook(bookId); else if (window.Reader) Reader.open(bookId); };
        fmts.prepend(rn);
      }
    } catch (e) {
      btn.disabled = false; btn.classList.remove('loading'); btn.innerHTML = orig;
      addFailed(e);
    }
  }

  // ── «مكتبة نرجس» (narjeslibrary.com على منصّة ww-api) — عبر خادمك (بلا CORS) ──
  const njAuthor = (it) => { const m = (it.leadin || '').match(/المؤلف\s*:?\s*(.+)/); return m ? m[1].trim().split(/[\r\n]/)[0] : ''; };
  const njPages = (it) => { const m = (it.leadin || '').match(/عدد\s*الصفحات\s*:?\s*(\d+)/); return m ? (m[1] + ' صفحة') : ''; };

  async function njProxyJson(url) {
    if (!window.Cloud || !Cloud.invokeFnRaw) throw new Error('فعّل المزامنة السحابية أولاً');
    const r = await Cloud.invokeFnRaw('alfeker', { action: 'fetch', url });
    const ct = r.headers.get('content-type') || '';
    if (!/json/i.test(ct)) { let m = 'تعذّر الجلب'; try { const j = await r.json(); if (j.error) m = j.error; } catch {} throw new Error(m); }
    return r.json();
  }

  async function njEnsureCatalog() {
    if (njLoaded) return;
    let url = `https://api.ww-api.com/front/get_items/${NJ_SITE}/${NJ_SEC}/?category_id=0&per_page=48`;
    const all = []; let pages = 0;
    while (url && pages < 6) { const j = await njProxyJson(url); (j.items || []).forEach((it) => all.push(it)); url = j.next_page; pages++; }
    njCatalog = all; njLoaded = true;
  }

  async function openNarjesDetail(ds) {
    const item = njCatalog.find((x) => String(x.id) === String(ds.id)) || {};
    const title = ds.title || item.title || 'بدون عنوان';
    const author = njAuthor(item) || ds.author || '';
    const cover = ds.cover || item.originalThumbnail || item.thumbnail || '';
    const desc = (item.leadin || item.summary || '').replace(/\r/g, '').slice(0, 400);
    sheet.hidden = false;
    sheet.innerHTML = `
      <div class="disc-sheet-box">
        <button class="disc-back" title="رجوع">→ رجوع</button>
        <div class="disc-detail">
          <div class="disc-detail-cover${cover ? '' : ' no-img'}">${cover ? `<img src="${esc(cover)}" alt="" onerror="this.style.display='none'">` : `<span class="disc-fallback">${esc(title.trim().slice(0, 1))}</span>`}</div>
          <div class="disc-detail-meta">
            <h3>${esc(title)}</h3>
            ${author ? `<p class="dd-author">${esc(author)}</p>` : ''}
            ${desc ? `<p class="dd-desc">${esc(desc)}</p>` : ''}
            ${item.url ? `<a class="dd-link" href="${esc(item.url)}" target="_blank" rel="noopener">↗ افتح الكتاب في مكتبة نرجس</a>` : ''}
          </div>
        </div>
        <div class="disc-formats">
          <h4>أضِفه إلى مكتبتك (PDF مصوّر):</h4>
          <button class="disc-import"><span class="di-label">📕 أضِف الكتاب<em>يُنزَّل عبر خادمك ويُضاف كـ PDF</em></span></button>
        </div>
      </div>`;
    sheet.querySelector('.disc-back').onclick = closeSheet;
    const ib = sheet.querySelector('.disc-import');
    ib.onclick = () => importNarjes(ds, { title, author, cover }, ib);
  }

  async function importNarjes(ds, meta, btn) {
    if (!window.Library || !Library.addRemoteBook) return;
    const orig = btn.innerHTML;
    const compact = btn.classList.contains('disc-quickadd');
    const setBtn = (html) => { btn.innerHTML = compact ? html : `<span class="di-label">${html}</span>`; };
    btn.disabled = true; btn.classList.add('loading');
    setBtn('<span class="disc-spin"></span> جارٍ التحضير…');
    try {
      let item = njCatalog.find((x) => String(x.id) === String(ds.id));
      let content = item && item.content;
      if (!content) { const j = await njProxyJson(`https://api.ww-api.com/front/get_item/${NJ_SITE}/${NJ_SEC}/${ds.id}/`); item = (j.items || [])[0] || {}; content = item.content || ''; }
      const m = (content || '').match(/apiv3\/attachment\/download\/(\d+)/);
      if (!m) throw new Error('لا يوجد ملف قابل للتنزيل لهذا الكتاب');
      setBtn('<span class="disc-spin"></span> جارٍ التنزيل…');
      const r = await Cloud.invokeFnRaw('alfeker', { action: 'fetch', url: `https://www.narjeslibrary.com/apiv3/attachment/download/${m[1]}/` });
      const ct = r.headers.get('content-type') || '';
      if (!r.ok || /application\/json/i.test(ct)) { let msg = 'تعذّر تنزيل الملف'; try { const j = await r.json(); if (j.error) msg = j.error; } catch {} throw new Error(msg); }
      const blob = await r.blob();
      setBtn('<span class="disc-spin"></span> جارٍ الإضافة…');
      const cover = (ds.cover || (item && (item.originalThumbnail || item.thumbnail)) || '');
      const bookId = await Library.addRemoteBook({ blob, name: meta.title, kind: 'pdf', title: meta.title, author: meta.author || njAuthor(item || {}) || '', category: 'أخرى', cover });
      btn.classList.remove('loading'); btn.classList.add('done');
      setBtn('✓ أُضيف');
      Library.toast('أُضيف الكتاب إلى مكتبتك 📚', 'gold');
      const fmts = sheet.querySelector('.disc-formats');
      if (fmts && bookId && !fmts.querySelector('.disc-readnow')) {
        const rn = document.createElement('button');
        rn.className = 'disc-readnow'; rn.innerHTML = '📖 اقرأ الآن';
        rn.onclick = () => { close(); if (window.Library && Library.openBook) Library.openBook(bookId); else if (window.Reader) Reader.open(bookId); };
        fmts.prepend(rn);
      }
    } catch (e) {
      btn.disabled = false; btn.classList.remove('loading'); btn.innerHTML = orig;
      addFailed(e);
    }
  }

  // ── «إصدارات العتبة الحسينية» — الملف رابط PDF مباشر، يُنزَّل عبر خادمك (الموقع بلا CORS) ──
  function openIhDetail(ds) {
    const it = ihItems.get(ds.id) || {};
    const title = ds.title || it.title || 'بدون عنوان';
    const author = ds.author || '';
    const cover = ds.cover || it.cover || '';
    const pub = ihPublisher(it.cat);
    let desc = (it.desc || '').trim();
    if (desc === (it.title || '').trim()) desc = ''; // كثير من الإصدارات نبذتها هي العنوان نفسه
    const facts = [it.type === 'MAGAZINE' ? '📰 مجلة' : '📖 كتاب', it.size ? it.size + ' م.ب' : '', it.downloads ? '⬇ ' + fmtNum(it.downloads) : '', it.date || ''].filter(Boolean).join(' · ');
    sheet.hidden = false;
    sheet.innerHTML = `
      <div class="disc-sheet-box">
        <button class="disc-back" title="رجوع">→ رجوع</button>
        <div class="disc-detail">
          <div class="disc-detail-cover${cover ? '' : ' no-img'}">${cover ? `<img referrerpolicy="no-referrer" src="${esc(cover)}" alt="" onerror="this.style.display='none'">` : `<span class="disc-fallback">${esc(title.trim().slice(0, 1))}</span>`}</div>
          <div class="disc-detail-meta">
            <h3>${esc(title)}</h3>
            ${author && author !== pub ? `<p class="dd-author">${esc(author)}</p>` : ''}
            ${pub ? `<p class="dd-author">🏛 ${esc(pub)}</p>` : ''}
            <p class="dd-author" style="opacity:.75">${esc(facts)}</p>
            ${desc ? `<p class="dd-desc">${esc(desc)}</p>` : ''}
            ${it.pdf ? `<a class="dd-link" href="${esc(it.pdf)}" target="_blank" rel="noopener">↗ افتح الملف في موقع الإصدارات</a>` : ''}
          </div>
        </div>
        <div class="disc-formats">
          <h4>أضِفه إلى مكتبتك:</h4>
          <button class="disc-import"><span class="di-label">📕 أضِف (PDF)<em>يُنزَّل عبر خادمك ويُضاف إلى مكتبتك</em></span>${it.size ? `<span class="di-size">${esc(it.size)} م.ب</span>` : ''}</button>
        </div>
      </div>`;
    sheet.querySelector('.disc-back').onclick = closeSheet;
    const ib = sheet.querySelector('.disc-import');
    ib.onclick = () => importIh(ds, { title, author, cover }, ib);
    ownedMap().then((m) => {
      const oid = m.get(normT(title));
      const f = sheet.querySelector('.disc-formats');
      if (!oid || !f || sheet.hidden || !sheet.contains(ib)) return; // أُغلقت الصفحة أو فُتح غيرها
      f.innerHTML = '<h4>✓ هذا الإصدار في مكتبتك</h4><button class="disc-readnow">📖 اقرأ الآن</button>';
      f.querySelector('.disc-readnow').onclick = () => openOwned(oid);
    });
  }

  // غلاف الموقع عبر خادمك (الموقع يرفض الصور المطلوبة من مواقع أخرى)، مصغّراً ومحفوظاً مع الكتاب
  async function ihCover(url) {
    if (!url) return '';
    try {
      const r = await Cloud.invokeFnRaw('alfeker', { action: 'fetch', url });
      if (!r.ok || !/^image\//i.test(r.headers.get('content-type') || '')) return '';
      const blob = await r.blob();
      return await new Promise((res) => {
        const img = new Image();
        img.onload = () => {
          const w = Math.min(320, img.naturalWidth || 320), h = Math.round(w * img.naturalHeight / img.naturalWidth);
          const c = document.createElement('canvas'); c.width = w; c.height = h;
          c.getContext('2d').drawImage(img, 0, 0, w, h);
          URL.revokeObjectURL(img.src);
          res(c.toDataURL('image/jpeg', 0.85));
        };
        img.onerror = () => { URL.revokeObjectURL(img.src); res(''); };
        img.src = URL.createObjectURL(blob);
      });
    } catch { return ''; }
  }

  async function importIh(ds, meta, btn) {
    if (!window.Library || !Library.addRemoteBook) return;
    const orig = btn.innerHTML;
    const compact = btn.classList.contains('disc-quickadd');
    const setBtn = (html) => { btn.innerHTML = compact ? html : `<span class="di-label">${html}</span>`; };
    btn.disabled = true; btn.classList.add('loading');
    setBtn('<span class="disc-spin"></span> جارٍ التنزيل…');
    try {
      const it = ihItems.get(ds.id);
      if (!it || !it.pdf) throw new Error('لا يوجد ملف قابل للتنزيل لهذا الإصدار');
      const coverP = ihCover(it.cover); // بالتوازي مع تنزيل الملف
      const r = await Cloud.invokeFnRaw('alfeker', { action: 'fetch', url: it.pdf });
      const ct = r.headers.get('content-type') || '';
      if (!r.ok || /application\/json/i.test(ct)) { let msg = 'تعذّر تنزيل الملف'; try { const j = await r.json(); if (j.error) msg = j.error; } catch {} throw new Error(msg); }
      const blob = await r.blob();
      const cover = await coverP;
      setBtn('<span class="disc-spin"></span> جارٍ الإضافة…');
      const bookId = await Library.addRemoteBook({
        blob, name: meta.title, kind: 'pdf', title: meta.title, author: meta.author || ihPublisher(it.cat) || '',
        // غلاف الموقع المصمَّم (أول صفحة في الملف غالباً صفحة عنوان بيضاء)؛ عند التعذّر تُرسم الصفحة الأولى
        category: it.type === 'MAGAZINE' ? 'أخرى' : 'دين', cover,
        expectedSize: +r.headers.get('content-length') || 0,
      });
      btn.classList.remove('loading'); btn.classList.add('done');
      setBtn('✓ أُضيف');
      Library.toast('أُضيف الإصدار إلى مكتبتك 📚 — تجده أول المكتبة', 'gold');
      noteOwned(meta.title, bookId);
      if (cover && bookId) { try { await Store.updateBook(bookId, { coverFrom: 'site' }); } catch {} }
      { const c = grid.querySelector(`.disc-card[data-src="imamhussain"][data-id="${CSS.escape(String(ds.id))}"]`); if (c) setTimeout(() => markOwned(c), 1500); }
      const fmts = sheet.querySelector('.disc-formats');
      if (fmts && bookId && !fmts.querySelector('.disc-readnow')) {
        const rn = document.createElement('button');
        rn.className = 'disc-readnow'; rn.innerHTML = '📖 اقرأ الآن';
        rn.onclick = () => { close(); if (window.Library && Library.openBook) Library.openBook(bookId); else if (window.Reader) Reader.open(bookId); };
        fmts.prepend(rn);
      }
    } catch (e) {
      btn.disabled = false; btn.classList.remove('loading'); btn.innerHTML = orig;
      addFailed(e);
    }
  }


  /* ═══ «مكتبة رافد» و«مكتبة الروضة الحيدرية» — عبر خادمك (الموقعان بلا CORS) ═══ */
  // ملف من الموقع عبر الوسيط العام؛ يرفض صفحات HTML (رافد يعيد صفحة حين لا يوجد PDF)
  async function proxyFile(url) {
    const r = await Cloud.invokeFnRaw('alfeker', { action: 'fetch', url });
    const ct = r.headers.get('content-type') || '';
    if (!r.ok || /application\/json/i.test(ct)) { let msg = 'تعذّر تنزيل الملف'; try { const j = await r.json(); if (j.error) msg = j.error; } catch {} throw new Error(msg); }
    if (/text\/html/i.test(ct)) throw new Error('الموقع لم يُرسل الملف — قد لا يتوفّر بهذه الصيغة');
    return { blob: await r.blob(), size: +r.headers.get('content-length') || 0 };
  }
  // غلاف الموقع بدقّة عالية (٦٠٠ بكسل عرضاً) محفوظاً مع الكتاب — أوضح من الصفحة الأولى المرسومة
  async function siteCover(url, maxW = 600) {
    if (!url) return '';
    try {
      const r = await Cloud.invokeFnRaw('alfeker', { action: 'fetch', url });
      if (!r.ok || !/^image\//i.test(r.headers.get('content-type') || '')) return '';
      const blob = await r.blob();
      return await new Promise((res) => {
        const img = new Image();
        img.onload = () => {
          // غلاف صغير (نحو ١٠٠ بكسل في بعض كتب رافد) يبدو ضبابياً — نتركه ويرسم مِداد غلافاً واضحاً
          if ((img.naturalWidth || 0) < 250) { URL.revokeObjectURL(img.src); res(''); return; }
          const w = Math.min(maxW, img.naturalWidth || maxW), h = Math.round(w * img.naturalHeight / img.naturalWidth);
          const c = document.createElement('canvas'); c.width = w; c.height = h;
          const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, w, h);
          URL.revokeObjectURL(img.src);
          res(c.toDataURL('image/jpeg', 0.88));
        };
        img.onerror = () => { URL.revokeObjectURL(img.src); res(''); };
        img.src = URL.createObjectURL(blob);
      });
    } catch { return ''; }
  }
  const coverCache = new Map();
  const siteCoverOnce = (url) => { if (!coverCache.has(url)) coverCache.set(url, siteCover(url)); return coverCache.get(url); };
  const needCloud = (name) => { status(`فعّل المزامنة السحابية أولاً (زر ☁️) لاستخدام مصدر «${name}».`); };

  /* صفحة تفاصيل مشتركة: كتاب من جزء أو أجزاء. parts: [{ short, size, manual, add(): Promise<bookId> }] */
  async function partsSheet(o) {
    let have = new Set();
    try { have = new Set((await Store.getBooks()).map((b) => normT(b.title))); } catch {}
    const parts = o.parts, multi = parts.length > 1;
    const countText = (n) => (n === 2 ? 'جزأين' : `${n} ${n <= 10 ? 'أجزاء' : 'جزءاً'}`);
    const isDone = (p) => have.has(normT(p.title));
    const allDone = parts.length && parts.every(isDone);
    sheet.hidden = false;
    sheet.innerHTML = `
      <div class="disc-sheet-box">
        <button class="disc-back" title="رجوع">→ رجوع</button>
        <div class="disc-detail">
          <div class="disc-detail-cover${o.cover ? '' : ' no-img'}">${o.cover ? `<img referrerpolicy="no-referrer" src="${esc(o.cover)}" alt="" onerror="this.style.display='none'">` : `<span class="disc-fallback">${esc((o.title || '؟').trim().slice(0, 1))}</span>`}</div>
          <div class="disc-detail-meta">
            <h3>${esc(o.title)}</h3>
            ${o.author ? `<p class="dd-author">${esc(o.author)}</p>` : ''}
            ${o.facts ? `<p class="dd-desc">${o.facts}</p>` : ''}
            ${o.desc ? `<p class="dd-desc">${esc(o.desc)}</p>` : ''}
            ${o.link ? `<a class="dd-link" href="${esc(o.link)}" target="_blank" rel="noopener">↗ ${esc(o.linkText || 'صفحة الكتاب في الموقع')}</a>` : ''}
          </div>
        </div>
        <div class="disc-formats">
          ${o.extra || ''}
          ${!parts.length ? `<p>${esc(o.empty || 'لا يوجد ملف قابل للتنزيل لهذا الكتاب.')}</p>` : ''}
          ${parts.length && !multi ? `
            <button class="disc-import px-one"${allDone ? ' disabled' : ''}>
              <span class="di-label">${allDone ? '✓ في مكتبتك' : esc(o.addLabel || '📕 أضِف إلى مكتبتي')}<em>${esc(o.addHint || 'يُنزَّل عبر خادمك ويُضاف إلى مكتبتك')}</em></span>${parts[0].size ? `<span class="di-size">${esc(parts[0].size)}</span>` : ''}
            </button>
            ${parts[0].manual ? `<a class="disc-alt" href="${esc(parts[0].manual)}" target="_blank" rel="noopener">أو نزّله يدوياً من متصفحك ↗</a>` : ''}` : ''}
          ${multi ? `
            <p class="af-parts-head">📚 هذا الكتاب من <b>${countText(parts.length)}</b></p>
            <button class="disc-import px-all"${allDone ? ' disabled' : ''}>
              <span class="di-label">${allDone ? '✓ كل الأجزاء في مكتبتك' : `📕 أضِف كل الأجزاء (${parts.length})`}<em>تُحفظ معاً سلسلةً واحدة «${esc(o.base)}»</em></span>
            </button>
            <div class="af-parts">${parts.map((p, i) => `<div class="af-part${isDone(p) ? ' done' : ''}" data-i="${i}">
                <span class="afp-name">${esc(p.short)}</span>
                <span class="afp-size">${esc(p.size || '')}</span>
                <button class="afp-add"${isDone(p) ? ' disabled' : ''}>${isDone(p) ? '✓ في مكتبتك' : 'أضِف'}</button>
                ${p.manual ? `<a class="afp-manual" href="${esc(p.manual)}" target="_blank" rel="noopener" title="تنزيل يدوي من متصفحك">↗</a>` : '<span></span>'}
              </div>`).join('')}</div>` : ''}
        </div>
      </div>`;
    sheet.querySelector('.disc-back').onclick = closeSheet;
    if (o.onRender) o.onRender(sheet);
    const one = sheet.querySelector('.px-one');
    if (one && !one.disabled) one.onclick = async () => {
      const orig = one.innerHTML;
      one.disabled = true; one.classList.add('loading');
      one.innerHTML = `<span class="di-label"><span class="disc-spin"></span> جارٍ التنزيل… (قد يستغرق دقيقة)</span>`;
      try {
        const bookId = await parts[0].add((t) => { one.innerHTML = `<span class="di-label"><span class="disc-spin"></span> ${esc(t)}</span>`; });
        one.classList.remove('loading'); one.classList.add('done');
        one.innerHTML = `<span class="di-label">✓ أُضيف إلى مكتبتك</span>`;
        Library.toast('أُضيف الكتاب إلى مكتبتك 📚', 'gold');
        noteOwned(parts[0].title, bookId);
        addReadNow(bookId);
      } catch (e) { one.disabled = false; one.classList.remove('loading'); one.innerHTML = orig; addFailed(e); }
    };
    if (!multi) return;
    const rows = [...sheet.querySelectorAll('.af-part')];
    const setRow = (row, st, text, err) => {
      row.classList.remove('loading', 'done', 'failed');
      if (st) row.classList.add(st);
      const b = row.querySelector('.afp-add');
      b.textContent = text; b.disabled = st === 'loading' || st === 'done';
      let e = row.querySelector('.afp-err');
      if (err) { if (!e) { e = document.createElement('div'); e.className = 'afp-err'; row.appendChild(e); } e.textContent = err; }
      else if (e) e.remove();
    };
    const doPart = async (i) => {
      const row = rows[i];
      if (row.classList.contains('done')) return true;
      setRow(row, 'loading', 'جارٍ…');
      try { const id = await parts[i].add(() => {}); noteOwned(parts[i].title, id); setRow(row, 'done', '✓ في مكتبتك'); return true; }
      catch (e) { setRow(row, 'failed', 'أعِد المحاولة', e.message || String(e)); return false; }
    };
    rows.forEach((row) => { const i = +row.dataset.i; row.querySelector('.afp-add').onclick = async () => { if (await doPart(i)) Library.toast(`أُضيف «${parts[i].short}» إلى مكتبتك 📚`, 'gold'); }; });
    const all = sheet.querySelector('.px-all');
    if (all && !all.disabled) all.onclick = async () => {
      const todo = rows.map((r, i) => i).filter((i) => !rows[i].classList.contains('done'));
      if (!todo.length) return;
      all.disabled = true; all.classList.add('loading');
      let ok = 0, fail = 0;
      for (let k = 0; k < todo.length; k++) {
        all.innerHTML = `<span class="di-label"><span class="disc-spin"></span> جارٍ تنزيل ${esc(parts[todo[k]].short)} (${k + 1} من ${todo.length})…</span>`;
        if (await doPart(todo[k])) ok++; else fail++;
      }
      all.classList.remove('loading');
      if (!fail) { all.classList.add('done'); all.innerHTML = `<span class="di-label">✓ أُضيفت كل الأجزاء<em>سلسلة «${esc(o.base)}»</em></span>`; Library.toast(`أُضيفت ${countText(ok)} إلى مكتبتك 📚`, 'gold'); }
      else { all.disabled = false; all.innerHTML = `<span class="di-label">أُضيف ${ok} وتعذّر ${fail} — اضغط لإعادة المحاولة<em>سبب كل تعذّر مكتوب تحت الجزء</em></span>`; Library.toast(`أُضيف ${ok} من ${todo.length} — تعذّر ${fail}`); }
    };
  }
  const seriesOf = (base, label, order, total, src) => ({ key: String(base).replace(/ـ/g, '').replace(/\s+/g, ' ').trim(), title: base, label, order, total, src });

  /* ── مكتبة رافد ── */
  const RF_CATS = [[0, '📚 كل الكتب'], [3, 'العقائد والكلام'], [7, 'سيرة النبي (ص) وأهل البيت (ع)'], [1, 'القرآن وعلومه'], [2, 'الحديث وعلومه'], [4, 'الفقه'], [5, 'أصول الفقه'],
    [6, 'رجال الحديث'], [8, 'التراجم'], [9, 'الأخلاق'], [20, 'العرفان والأدعية والزيارات'], [11, 'التاريخ والجغرافيا'], [10, 'الفرق والمذاهب'], [12, 'الفلسفة والمنطق'],
    [19, 'الشعر والأدب'], [24, 'اللغة والبلاغة'], [17, 'علم النفس والتربية والاجتماع'], [15, 'العلوم السياسية'], [14, 'الإقتصاد'], [13, 'القانون'], [18, 'العلوم الطبيعيّة'],
    [23, 'الطّب'], [21, 'دليل المؤلفات'], [26, 'مجلّة تراثنا'], [22, 'العامة']].map(([cat, label]) => ({ label, cat: String(cat) }));
  let rfCat = '0';
  const RF_KIND = { text: '📄 نصّ الكتاب', pdf: '📕 PDF', pdfimg: '🖼 PDF مصوّر' };
  let rfKindPref = 'text';
  try { rfKindPref = localStorage.getItem('midad-rf-kind') || 'text'; } catch {}
  const rfDetails = new Map();
  const rfDetail = (id) => { if (!rfDetails.has(id)) rfDetails.set(id, Cloud.invokeFn('alfeker', { action: 'rf_detail', id }).catch((e) => { rfDetails.delete(id); throw e; })); return rfDetails.get(id); };
  // عنوان البطاقة «… [ج ٢]» ← العنوان وحده (رقم الجزء يظهر في الصفحة)
  const rfBase = (t) => String(t || '').replace(/\s*\[ج\s*[^\]]*\]\s*$/, '').trim();
  function renderRfChips() {
    chipsEl.innerHTML = RF_CATS.map((c) => `<button class="disc-chip${c.cat === rfCat ? ' on' : ''}" data-cat="${c.cat}">${esc(c.label)}</button>`).join('');
    chipsEl.querySelectorAll('.disc-chip').forEach((ch) => ch.onclick = () => {
      chipsEl.querySelectorAll('.disc-chip').forEach((x) => x.classList.remove('on'));
      ch.classList.add('on'); input.value = ''; rfCat = ch.dataset.cat; search('');
    });
  }
  async function searchRafed(q, my) {
    if (!window.Cloud || !Cloud.fnReady || !Cloud.fnReady()) { if (my === curReq) needCloud(SOURCES.rafed.name); return null; }
    const term = (q || '').trim();
    const req = term ? { action: 'rf_list', q: term } : { action: 'rf_list', cat: rfCat };
    const map = (b) => ({
      source: 'rafed', id: b.id, title: b.title, author: b.author, cover: b.cover,
      meta: [b.fmts && b.fmts.includes('pdf') ? 'PDF + نص' : 'نصّ كامل', b.pages ? b.pages + ' ص' : '', b.vols > 1 ? b.vols + ' مجلدات' : ''].filter(Boolean).join(' · '),
    });
    const seen = new Set();
    const fresh = (l) => (l || []).filter((b) => !seen.has(b.id) && seen.add(b.id)).map(map);
    const d = await Cloud.invokeFn('alfeker', req);
    if (my !== curReq) return null;
    if (d.hasMore) { let page = d.page || 1; moreFn = async () => { page++; const dd = await Cloud.invokeFn('alfeker', { ...req, page }); if (!dd.hasMore) moreFn = null; return fresh(dd.items); }; }
    return fresh(d.items);
  }
  async function openRafedDetail(ds) {
    sheet.hidden = false;
    sheet.innerHTML = `<div class="disc-sheet-box"><div class="disc-spin big"></div><p>جارٍ جلب تفاصيل الكتاب…</p></div>`;
    let d;
    try { d = await rfDetail(ds.id); }
    catch (e) { sheet.innerHTML = `<div class="disc-sheet-box"><p>تعذّر جلب التفاصيل: ${esc(e.message || e)}</p><button class="btn-ghost disc-back">رجوع</button></div>`; sheet.querySelector('.disc-back').onclick = closeSheet; return; }
    const base = d.title || rfBase(ds.title);
    const vols = d.vols && d.vols.length > 1 ? d.vols : [{ id: d.id, label: '' }];
    const multi = vols.length > 1;
    const kinds = ['text', ...(d.pdf ? ['pdf'] : []), ...(d.pdfimg ? ['pdfimg'] : [])];
    let kind = kinds.includes(rfKindPref) ? rfKindPref : 'text';
    const facts = [d.editor ? 'تحقيق: ' + esc(d.editor) : '', d.publisher ? 'الناشر: ' + esc(d.publisher) : '', d.subject ? 'الموضوع: ' + esc(d.subject) : '',
      [d.date, d.pages ? d.pages + ' صفحة' : ''].filter(Boolean).map(esc).join(' · ')].filter(Boolean).join('<br>');
    const titleOf = (v) => (multi ? `${base} — ${v.label}` : base);
    const addVol = (v, i) => async (say) => {
      const vd = v.id === d.id ? d : await rfDetail(v.id);
      // الصيغة المختارة إن توفّرت لهذا الجزء، وإلا الأقرب (المصوّر ← PDF ← النص)
      const k = kind === 'pdfimg' && vd.pdfimg ? 'pdfimg' : kind !== 'text' && vd.pdf ? 'pdf' : 'text';
      const meta = { title: titleOf(v), author: vd.author || d.author || '', category: 'دين',
        series: multi ? seriesOf(base, v.label, i + 1, vols.length, 'rafed:' + d.id) : undefined, shelves: multi ? [base] : undefined };
      const coverP = siteCoverOnce(vd.cover || d.cover);
      let bookId;
      if (k === 'text') {
        say && say('جارٍ جلب نصّ الكتاب…');
        const j = await Cloud.invokeFn('alfeker', { action: 'rf_text', id: vd.id, pages: vd.pages || 2000 });
        if (!j || !j.text) throw new Error((j && j.error) || 'لا يوجد نصّ متاح');
        const cover = await coverP;
        say && say('جارٍ الإضافة…');
        bookId = await Library.addRemoteBook({ ...meta, blob: `# ${meta.title}\n\n${j.text}`, name: meta.title, kind: 'text', cover });
      } else {
        const f = await proxyFile(k === 'pdfimg' ? vd.pdfimg : vd.pdf);
        const cover = await coverP;
        say && say('جارٍ الإضافة…');
        bookId = await Library.addRemoteBook({ ...meta, blob: f.blob, name: meta.title, kind: 'pdf', cover, expectedSize: f.size });
      }
      if (bookId) { try { await Store.updateBook(bookId, { coverFrom: 'site' }); } catch {} }
      return bookId;
    };
    const kindPicker = kinds.length > 1 ? `<div class="rf-kinds" role="radiogroup" aria-label="صيغة الإضافة"><span>الصيغة:</span>${kinds.map((k) => `<button class="disc-subchip${k === kind ? ' on' : ''}" data-k="${k}" role="radio" aria-checked="${k === kind}">${RF_KIND[k]}</button>`).join('')}</div>
      <p class="disc-note rf-kind-note"></p>` : `<p class="disc-note">يُضاف <b>نصّ الكتاب كاملاً</b> (قابلاً للبحث والتظليل والقراءة الصوتية) — هذا الكتاب بلا ملف PDF في الموقع.</p>`;
    const kindNote = { text: 'نصّ كامل مُنسّق بالعناوين — الأخفّ والأفضل للبحث والتظليل والقراءة الصوتية.', pdf: 'PDF منضَّد من الموقع بنصّ قابل للبحث.', pdfimg: 'صور صفحات الطبعة الورقية (حجم أكبر بكثير).' };
    await partsSheet({
      title: multi ? base : (d.fullTitle || base), author: d.author || ds.author, cover: d.coverSmall || ds.cover, facts, base,
      link: `https://lib.rafed.net/view.php?type=c_fbook&b_id=${encodeURIComponent(d.id)}`, linkText: 'صفحة الكتاب في مكتبة رافد',
      extra: kindPicker, addLabel: '📕 أضِف إلى مكتبتي', addHint: 'يُجلب عبر خادمك ويُضاف إلى مكتبتك',
      parts: vols.map((v, i) => ({ short: v.label || base, title: titleOf(v), add: addVol(v, i) })),
      onRender: (el) => {
        const note = el.querySelector('.rf-kind-note');
        if (note) note.textContent = kindNote[kind];
        el.querySelectorAll('.rf-kinds button').forEach((b) => b.onclick = () => {
          kind = rfKindPref = b.dataset.k;
          try { localStorage.setItem('midad-rf-kind', kind); } catch {}
          el.querySelectorAll('.rf-kinds button').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', x === b); });
          if (note) note.textContent = kindNote[kind] + (multi && kind !== 'text' ? ' (الأجزاء التي لا PDF لها تُضاف نصّاً)' : '');
        });
      },
    });
  }

  /* ── مكتبة الروضة الحيدرية: «المكتبة المختصة بأمير المؤمنين (ع)» ── */
  let hySecs = null, hyCat = '';
  const hyItemsMap = new Map();
  try { const c = JSON.parse(localStorage.getItem('midad-hy-sections') || 'null'); if (c && Date.now() - c.at < 864e5 && c.list && c.list.length) hySecs = c.list; } catch {}
  async function ensureHySections() {
    if (hySecs) return hySecs;
    try {
      const d = await Cloud.invokeFn('alfeker', { action: 'hy_sections' });
      if (d && d.sections && d.sections.length) { hySecs = d.sections; try { localStorage.setItem('midad-hy-sections', JSON.stringify({ at: Date.now(), list: hySecs })); } catch {} }
    } catch {}
    return hySecs;
  }
  function renderHyChips() {
    const top = (hySecs || []).filter((s) => !s.parent).sort((a, b) => /[A-Za-z]/.test(a.label) - /[A-Za-z]/.test(b.label)); // باب اللغات الأخرى آخراً
    const chip = (s, cls = 'disc-chip') => `<button class="${cls}" data-cat="${esc(s.id)}">${esc(s.label)}${s.count ? ` <small class="dc-n">${fmtCount(s.count)}</small>` : ''}</button>`;
    chipsEl.classList.add('af');
    chipsEl.innerHTML = chip({ id: '', label: '📚 كل الكتب' }) + top.map((s) => chip(s)).join('');
    let sub = modal.querySelector('.disc-subchips');
    if (!sub) { sub = document.createElement('div'); sub.className = 'disc-subchips'; }
    chipsEl.after(sub); sub.hidden = true; sub.innerHTML = '';
    const topOf = (id) => { let s = (hySecs || []).find((x) => x.id === id); while (s && s.parent) s = hySecs.find((x) => x.id === s.parent); return s ? s.id : ''; };
    const mark = () => {
      chipsEl.querySelectorAll('.disc-chip').forEach((x) => x.classList.toggle('on', x.dataset.cat === (hyCat ? topOf(hyCat) : '')));
      sub.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x.dataset.cat === hyCat));
    };
    const showSubs = (pid, anchor) => {
      const kids = (hySecs || []).filter((x) => x.parent === pid);
      if (!kids.length) { sub.hidden = true; sub.innerHTML = ''; return; }
      // الفروع وفروعها (مستوى ثانٍ بمسافة) في صفّ واحد
      const rows = [];
      const walk = (id, depth) => (hySecs || []).filter((x) => x.parent === id).forEach((x) => { rows.push({ ...x, label: (depth ? '↳ ' : '') + x.label }); walk(x.id, depth + 1); });
      walk(pid, 0);
      const parent = hySecs.find((x) => x.id === pid);
      sub.hidden = false;
      if (sideLayout() && anchor) anchor.after(sub); else chipsEl.after(sub);
      sub.innerHTML = chip({ id: pid, label: 'كل كتب الباب', count: parent && parent.count }, 'disc-subchip') + rows.map((x) => chip(x, 'disc-subchip')).join('');
      sub.querySelectorAll('button').forEach((b) => b.onclick = () => { hyCat = b.dataset.cat; input.value = ''; mark(); search(''); });
    };
    chipsEl.querySelectorAll('.disc-chip').forEach((ch) => ch.onclick = () => {
      hyCat = ch.dataset.cat; input.value = '';
      showSubs(hyCat, ch); mark(); search('');
    });
    if (hyCat) { const t = topOf(hyCat); showSubs(t, chipsEl.querySelector(`.disc-chip[data-cat="${CSS.escape(t)}"]`)); }
    mark();
  }
  async function searchHaydarya(q, my) {
    if (!window.Cloud || !Cloud.fnReady || !Cloud.fnReady()) { if (my === curReq) needCloud(SOURCES.haydarya.name); return null; }
    const term = (q || '').trim();
    const req = term ? { action: 'hy_list', q: term } : { action: 'hy_list', cat: hyCat };
    const map = (it) => { hyItemsMap.set(it.id, it); return { source: 'haydarya', id: it.id, title: it.title, author: it.author, cover: it.cover, meta: [it.vols > 1 ? it.vols + ' مجلدات' : '', it.date].filter(Boolean).join(' · ') }; };
    const seen = new Set();
    const fresh = (l) => (l || []).filter((b) => !seen.has(b.id) && seen.add(b.id)).map(map);
    if (!hySecs) status(`<div class="disc-spin"></div> أول مرة: جارٍ فهرسة أبواب المكتبة (ثوانٍ)…`);
    const d = await Cloud.invokeFn('alfeker', req);
    if (my !== curReq) return null;
    if (!hySecs) ensureHySections().then((l) => { if (l && source === 'haydarya') renderHyChips(); });
    if (d.hasMore) { let page = d.page || 1; moreFn = async () => { page++; const dd = await Cloud.invokeFn('alfeker', { ...req, page }); if (!dd.hasMore) moreFn = null; return fresh(dd.items); }; }
    return fresh(d.items);
  }
  async function openHaydaryaDetail(ds) {
    sheet.hidden = false;
    sheet.innerHTML = `<div class="disc-sheet-box"><div class="disc-spin big"></div><p>جارٍ جلب تفاصيل الكتاب…</p></div>`;
    let d;
    try { d = await Cloud.invokeFn('alfeker', { action: 'hy_detail', id: ds.id }); }
    catch (e) { sheet.innerHTML = `<div class="disc-sheet-box"><p>تعذّر جلب التفاصيل: ${esc(e.message || e)}</p><button class="btn-ghost disc-back">رجوع</button></div>`; sheet.querySelector('.disc-back').onclick = closeSheet; return; }
    const it = { ...(hyItemsMap.get(ds.id) || {}), ...d };
    const base = (it.title || ds.title || 'بدون عنوان').trim();
    const pdfs = (it.files || []).filter((f) => f.kind === 'pdf');
    const others = (it.files || []).filter((f) => f.kind !== 'pdf');
    const multi = pdfs.length > 1;
    const short = (f, i) => (/^الجزء|^المجلد|^ج/.test(f.label) ? f.label : (multi ? `الجزء ${i + 1}` : f.label || base));
    const titleOf = (f, i) => (multi ? `${base} — ${short(f, i)}` : base);
    const facts = [it.editor ? 'تحقيق: ' + esc(it.editor) : '', it.publisher ? 'الناشر: ' + esc(it.publisher) : '', it.date ? esc(it.date) : '', it.vols > 1 ? it.vols + ' مجلدات' : ''].filter(Boolean).join('<br>');
    const [cat, sid] = String(ds.id).split(':');
    await partsSheet({
      title: base, author: it.author || ds.author, cover: it.cover || ds.cover, facts, desc: it.desc, base,
      link: `https://www.haydarya.org/?id=${encodeURIComponent(cat)}&sid=${encodeURIComponent(sid)}`, linkText: 'صفحة الكتاب في مكتبة الروضة الحيدرية',
      empty: others.length ? 'هذا الكتاب بلا PDF في الموقع — ملفه بصيغة أخرى، نزّله يدوياً من الرابط أدناه.' : 'لا يوجد ملف قابل للتنزيل لهذا الكتاب في الموقع.',
      extra: !pdfs.length && others.length ? others.map((f) => `<a class="disc-alt" href="${esc(f.url)}" target="_blank" rel="noopener">↗ ${esc(f.label || f.kind)} (${esc(f.kind.toUpperCase())})</a>`).join('') : '',
      addLabel: '📕 أضِف إلى مكتبتي (PDF)',
      parts: pdfs.map((f, i) => ({
        short: short(f, i), title: titleOf(f, i), manual: f.url,
        add: async (say) => {
          const coverP = siteCoverOnce(it.coverFull || it.cover);
          const file = await proxyFile(f.url);
          const cover = await coverP;
          say && say('جارٍ الإضافة…');
          const id = await Library.addRemoteBook({
            blob: file.blob, name: titleOf(f, i), kind: 'pdf', title: titleOf(f, i), author: it.author || '', category: 'دين', cover, expectedSize: file.size,
            series: multi ? seriesOf(base, short(f, i), i + 1, pdfs.length, 'haydarya:' + ds.id) : undefined, shelves: multi ? [base] : undefined,
          });
          if (id && cover) { try { await Store.updateBook(id, { coverFrom: 'site' }); } catch {} }
          return id;
        },
      })),
    });
  }

  /* ── مكتبة الإمام الكاظم (ع) — imamkadhim.com/book (ووردبريس؛ الفهرس والتفاصيل عبر خادمك) ── */
  let ikSecs = null, ikCatSel = '';
  const ikItems = new Map();
  try { const c = JSON.parse(localStorage.getItem('midad-ik-sections') || 'null'); if (c && Date.now() - c.at < 864e5 && c.list && c.list.length) ikSecs = c.list; } catch {}
  async function ensureIkSections() {
    if (ikSecs) return ikSecs;
    try {
      const d = await Cloud.invokeFn('alfeker', { action: 'ik_sections' });
      if (d && d.sections && d.sections.length) { ikSecs = d.sections; try { localStorage.setItem('midad-ik-sections', JSON.stringify({ at: Date.now(), list: ikSecs })); } catch {} }
    } catch {}
    return ikSecs;
  }
  function renderIkChips() {
    const chip = (s) => `<button class="disc-chip${s.label === ikCatSel || (!s.cat && !ikCatSel) ? ' on' : ''}" data-cat="${esc(s.cat || '')}">${esc(s.title || s.label)}${s.count ? ` <small class="dc-n">${fmtCount(s.count)}</small>` : ''}</button>`;
    chipsEl.classList.add('af');
    chipsEl.innerHTML = chip({ title: '📚 كل الكتب', cat: '' }) + (ikSecs || []).map((s) => chip({ ...s, cat: s.label })).join('');
    chipsEl.querySelectorAll('.disc-chip').forEach((ch) => ch.onclick = () => {
      chipsEl.querySelectorAll('.disc-chip').forEach((x) => x.classList.remove('on'));
      ch.classList.add('on'); input.value = ''; ikCatSel = ch.dataset.cat; search('');
    });
  }
  async function searchImamkadhim(q, my) {
    if (!window.Cloud || !Cloud.fnReady || !Cloud.fnReady()) { if (my === curReq) needCloud(SOURCES.imamkadhim.name); return null; }
    const term = (q || '').trim();
    const req = term ? { action: 'ik_list', q: term } : { action: 'ik_list', cat: ikCatSel };
    const map = (it) => { ikItems.set(it.id, it); return { source: 'imamkadhim', id: it.id, title: it.title, author: (it.cats || [])[0] || '', cover: it.thumb || it.cover, meta: it.date ? it.date.slice(0, 4) : '' }; };
    const seen = new Set();
    const fresh = (l) => (l || []).filter((b) => !seen.has(b.id) && seen.add(b.id)).map(map);
    const d = await Cloud.invokeFn('alfeker', req);
    if (my !== curReq) return null;
    if (!ikSecs) ensureIkSections().then((l) => { if (l && source === 'imamkadhim') renderIkChips(); });
    if (d.hasMore) { let page = d.page || 1; moreFn = async () => { page++; const dd = await Cloud.invokeFn('alfeker', { ...req, page }); if (!dd.hasMore) moreFn = null; return fresh(dd.items); }; }
    return fresh(d.items);
  }
  async function openImamkadhimDetail(ds) {
    sheet.hidden = false;
    sheet.innerHTML = `<div class="disc-sheet-box"><div class="disc-spin big"></div><p>جارٍ جلب تفاصيل الكتاب…</p></div>`;
    let d;
    try { d = await Cloud.invokeFn('alfeker', { action: 'ik_detail', id: ds.id, item: ikItems.get(ds.id) }); }
    catch (e) { sheet.innerHTML = `<div class="disc-sheet-box"><p>تعذّر جلب التفاصيل: ${esc(e.message || e)}</p><button class="btn-ghost disc-back">رجوع</button></div>`; sheet.querySelector('.disc-back').onclick = closeSheet; return; }
    // «… – ٣٠ جزءاً» / «… – ثلاثة أجزاء» في العنوان: اسم السلسلة بدونه
    const full = (d.title || ds.title || 'بدون عنوان').trim();
    const files = d.files || [];
    const multi = files.length > 1;
    const base = multi ? full.replace(/\s+[–—-]\s+[^–—-]*(جزء|أجزاء|مجلد|مجلدات)[^–—-]*$/, '').trim() : full;
    const titleOf = (f) => (multi ? `${base} — ${f.label}` : full);
    const facts = [(d.genre || []).length ? 'الباب: ' + esc((d.genre || []).join('، ')) : '', d.pages ? `${esc(String(d.pages))} صفحة` : ''].filter(Boolean).join('<br>');
    await partsSheet({
      title: full, author: d.author || '', cover: d.thumb || d.cover || ds.cover, facts, base,
      link: (ikItems.get(ds.id) || {}).link || 'https://www.imamkadhim.com/book/', linkText: 'صفحة الكتاب في مكتبة الإمام الكاظم (ع)',
      addLabel: '📕 أضِف إلى مكتبتي (PDF)',
      parts: files.map((f, i) => ({
        short: f.label, title: titleOf(f), manual: f.url, size: f.pages ? f.pages + ' ص' : '',
        add: async (say) => {
          const coverP = siteCoverOnce(d.cover);
          const file = await proxyFile(f.url);
          const cover = await coverP;
          say && say('جارٍ الإضافة…');
          const id = await Library.addRemoteBook({
            blob: file.blob, name: titleOf(f), kind: 'pdf', title: titleOf(f), author: d.author || '', category: 'دين', cover, expectedSize: file.size,
            series: multi ? seriesOf(base, f.label, i + 1, files.length, 'imamkadhim:' + ds.id) : undefined, shelves: multi ? [base] : undefined,
          });
          if (id && cover) { try { await Store.updateBook(id, { coverFrom: 'site' }); } catch {} }
          return id;
        },
      })),
    });
  }

  function closeSheet() { if (sheet) { sheet.hidden = true; sheet.innerHTML = ''; } }

  return { open, close };
})();
window.Discover = Discover;
