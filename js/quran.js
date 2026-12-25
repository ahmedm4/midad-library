/* ═══════ مِداد — التعرّف على الآيات القرآنية ═══════
   يعمل على الجهاز وحده: نص القرآن من مشروع «تنزيل» (tanzil.net، CC BY 3.0) في data/quran.txt كما هو.
   الفكرة: كل كلمة تُختزل إلى صورة بلا تشكيل ولا فروق همزات، ثم يُبحث عن تسلسل من كلمات الكتاب
   يطابق تسلسلاً من كلمات المصحف. العبارة القصيرة الشائعة لا تُعدّ آية إلا إن كانت بين قوسين. */
const Quran = (() => {
  const NAMES = 'الفاتحة|البقرة|آل عمران|النساء|المائدة|الأنعام|الأعراف|الأنفال|التوبة|يونس|هود|يوسف|الرعد|إبراهيم|الحجر|النحل|الإسراء|الكهف|مريم|طه|الأنبياء|الحج|المؤمنون|النور|الفرقان|الشعراء|النمل|القصص|العنكبوت|الروم|لقمان|السجدة|الأحزاب|سبأ|فاطر|يس|الصافات|ص|الزمر|غافر|فصلت|الشورى|الزخرف|الدخان|الجاثية|الأحقاف|محمد|الفتح|الحجرات|ق|الذاريات|الطور|النجم|القمر|الرحمن|الواقعة|الحديد|المجادلة|الحشر|الممتحنة|الصف|الجمعة|المنافقون|التغابن|الطلاق|التحريم|الملك|القلم|الحاقة|المعارج|نوح|الجن|المزمل|المدثر|القيامة|الإنسان|المرسلات|النبأ|النازعات|عبس|التكوير|الانفطار|المطففين|الانشقاق|البروج|الطارق|الأعلى|الغاشية|الفجر|البلد|الشمس|الليل|الضحى|الشرح|التين|العلق|القدر|البينة|الزلزلة|العاديات|القارعة|التكاثر|العصر|الهمزة|الفيل|قريش|الماعون|الكوثر|الكافرون|النصر|المسد|الإخلاص|الفلق|الناس'.split('|');
  const MARKS = /[\u0610-\u061A\u0640\u064B-\u065F\u0670\u06D6-\u06ED]/g;
  const WORD = /[\u0621-\u064A\u0610-\u061A\u064B-\u065F\u0670-\u06D3\u06D5-\u06DC\u06DF-\u06E8\u06EA-\u06ED\uFB50-\uFBFF\uFDF2\uFE70-\uFEFC]+/g;
  const PRES = /[\uFB50-\uFEFC]/;

  function norm(w) {
    if (PRES.test(w)) w = w.normalize('NFKC').replace(/\s/g, '');
    return w.replace(MARKS, '').replace(/[أإآٱ]/g, 'ا').replace(/[ىیئ]/g, 'ي').replace(/[ةھہە]/g, 'ه').replace(/ؤ/g, 'و').replace(/ک/g, 'ك').replace(/ء/g, '');
  }
  // الرسم العثماني يحذف ألفات («ٱلۡعَٰلَمِينَ»): يُقارَن بعد إسقاط الألفات والهمزات من الطرفين
  const isUth = (w) => /[\u0670\u0671\u06E5\u06E6\u0654]/.test(w);
  function skel(w) {
    if (PRES.test(w)) w = w.normalize('NFKC').replace(/\s/g, '');
    return w.replace(/و\u0670/g, '').replace(/ى\u0670(?=[\u0621-\u064A])/g, '').replace(MARKS, '')
      .replace(/[اأإآٱءؤئ]/g, '').replace(/[ىی]/g, 'ي').replace(/[ةھہە]/g, 'ه').replace(/ک/g, 'ك');
  }

  let D = null, loading = null;
  function build(raw) {
    const ay = [], qw = [], ids = new Map(), freq = [], sk = [], bySk = new Map();
    for (const line of raw.split(/\r?\n/)) {
      const m = /^(\d+)\|(\d+)\|(.+)$/.exec(line); if (!m) continue;
      const s = +m[1], a = +m[2];
      let words = m[3].trim().split(/\s+/);
      if (a === 1 && s !== 1 && s !== 9) words = words.slice(4); // البسملة في أول السورة ليست من الآية الأولى
      const ai = ay.length; ay.push({ s, a, words, from: qw.length, to: 0 });
      for (let i = 0; i < words.length; i++) {
        let w = words[i], n = 1;
        if (/^(يا|ها)$/.test(norm(w)) && i + 1 < words.length && (norm(w) === 'يا' || norm(words[i + 1]) === 'انتم')) { w += words[i + 1]; n = 2; }
        const k = norm(w); if (!k) continue;
        let id = ids.get(k);
        if (id === undefined) { id = ids.size; ids.set(k, id); freq.push(0); const q = skel(w); sk.push(q); if (!bySk.has(q)) bySk.set(q, []); bySk.get(q).push(id); }
        freq[id]++;
        qw.push({ id, ai, w: i, n }); i += n - 1;
      }
      ay[ai].to = qw.length;
    }
    const M = ids.size, tri = new Map(), pos = Array.from({ length: M }, () => []);
    for (let i = 0; i < qw.length; i++) {
      pos[qw[i].id].push(i);
      if (i + 2 < qw.length && ay[qw[i].ai].s === ay[qw[i + 2].ai].s) {
        const k = (qw[i].id * M + qw[i + 1].id) * M + qw[i + 2].id;
        const l = tri.get(k); if (l) l.push(i); else tri.set(k, [i]);
      }
    }
    const bits = freq.map((f) => Math.log2(qw.length / f));
    return { ay, qw, ids, sk, bySk, bits, M, tri, pos };
  }
  function load() {
    if (D) return Promise.resolve(D);
    if (!loading) loading = fetch('data/quran.txt').then((r) => { if (!r.ok) throw new Error('quran ' + r.status); return r.text(); })
      .then((t) => (D = build(t))).catch((e) => { loading = null; throw e; });
    return loading;
  }

  const OLD = { 'الصلوه': 'الصلاه', 'الزكوه': 'الزكاه', 'الحيوه': 'الحياه', 'النجوه': 'النجاه', 'التوريه': 'التوراه' };
  // كلمات النص مع مواضعها
  function tokens(text) {
    const out = []; let m; WORD.lastIndex = 0;
    while ((m = WORD.exec(text))) {
      let w = m[0], end = m.index + w.length;
      const k0 = norm(w); if (!k0) continue;
      if (k0 === 'يا' || k0 === 'ها') { // «يا أيها» كلمة واحدة في الرسم العثماني
        const at = WORD.lastIndex, nx = WORD.exec(text);
        if (nx && /^\s*$/.test(text.slice(end, nx.index)) && (k0 === 'يا' || norm(nx[0]) === 'انتم')) { w += nx[0]; end = nx.index + nx[0].length; } else WORD.lastIndex = at;
      }
      const id = D.ids.get(norm(w));
      const alt = /[\u0670]/.test(w) ? null : OLD[norm(w).replace(/^(و|ف|ب|ل|وب|فب)?(?=ال)/, '')]; // «الصلوة» بالرسم القديم بلا علامات
      if (alt) { const pre = norm(w).slice(0, -Object.keys(OLD).find((k) => OLD[k] === alt).length), j = D.ids.get(pre + alt); if (j !== undefined) { out.push({ s: m.index, e: end, c: [j] }); continue; } }
      const cand = isUth(w) || id === undefined ? [...new Set([...(id === undefined ? [] : [id]), ...(D.bySk.get(skel(w)) || [])])] : (id === undefined ? [] : [id]);
      out.push({ s: m.index, e: end, c: cand });
    }
    return out;
  }
  const eq = (t, q) => t.c.length === 1 ? t.c[0] === q.id : t.c.includes(q.id);

  // أطول امتداد من كلمة الكتاب i وموضع المصحف p (يتسامح مع كلمة مختلفة إن عاد التطابق بعدها ثلاث كلمات، أو حتى آخر الآية)
  function extend(T, i, p, lim) {
    const sura = D.ay[D.qw[p].ai].s, errs = [];
    let n = 0, b = 0;
    const ok = (k) => i + k < lim && p + k < D.qw.length && D.ay[D.qw[p + k].ai].s === sura && eq(T[i + k], D.qw[p + k]);
    for (;;) {
      if (ok(n)) { b += D.bits[D.qw[p + n].id]; n++; continue; }
      if (n >= 4 && errs.length < 1 + n / 10 && ok(n + 1) && ok(n + 2) && (ok(n + 3) || D.ay[D.qw[p + n].ai].to === p + n + 3)) { errs.push(n); n++; continue; }
      break;
    }
    return { p, n, b, errs };
  }
  function seeds(T, i) {
    const out = [], M = D.M;
    for (const a of T[i].c) for (const b of T[i + 1].c) for (const c of T[i + 2].c) { const l = D.tri.get((a * M + b) * M + c); if (l) out.push(...l); }
    return out;
  }
  function best(T, i, lim) {
    if (i >= lim || !T[i].c.length) return null;
    let ps = [];
    if (lim - i >= 3) ps = seeds(T, i);
    else { for (const c of T[i].c) ps.push(...D.pos[c]); }
    let top = null, all = [];
    for (const p of ps) {
      const r = extend(T, i, p, lim), sc = r.n - 2 * r.errs.length;
      if (!top || sc > top.sc) { top = { ...r, sc }; all = [r]; } else if (sc === top.sc) all.push(r);
    }
    return top ? { ...top, all } : null;
  }

  // نصوص بين أقواس: ﴿﴾ و{} قرآنية غالباً، وسائرها يُشترط أن يكون ما بينها كله قرآناً
  const SEG = [[/[﴿﴾]([^﴿﴾]{2,2500})[﴿﴾]/g, 1], [/\{([^{}]{2,2500})\}/g, 1], [/«([^«»]{6,1500})»/g, 0], [/“([^“”]{6,1500})”/g, 0], [/"([^"\n]{6,1500})"/g, 0], [/\(([^()]{6,1500})\)/g, 0]];
  function segments(text) {
    const out = [];
    for (const [re, strong] of SEG) { let m; re.lastIndex = 0; while ((m = re.exec(text))) out.push({ s: m.index, e: m.index + m[0].length, strong }); }
    return out;
  }
  // اسم السورة المذكور بعد الآية يرجّح الموضع حين تتكرر العبارة في أكثر من سورة
  function pickByRef(text, end, all) {
    if (all.length < 2) return all;
    const near = norm(text.slice(end, end + 70).replace(/[^\u0600-\u06FF0-9٠-٩]+/g, ' '));
    const num = (near.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).match(/\d+/g) || []).map(Number);
    const sc = (r) => { const y = D.ay[D.qw[r.p].ai]; return ((' ' + near + ' ').includes(' ' + norm(NAMES[y.s - 1]) + ' ') ? 2 : 0) + (num.includes(y.a) ? 1 : 0); };
    return all.map((r) => [sc(r), r]).sort((a, b) => b[0] - a[0] || a[1].p - b[1].p).map((x) => x[1]);
  }
  function result(text, T, i, r) {
    const end = T[i + r.n - 1].e, all = pickByRef(text, end, r.n < 3 && r.all.some(isFull) ? r.all.filter(isFull) : r.all), f = all[0];
    const places = [], seen = new Set();
    for (const x of all) { const a = D.qw[x.p].ai; if (!seen.has(a)) { seen.add(a); places.push(ref(a)); } }
    return { start: T[i].s, end, p: f.p, n: f.n, places,
      diffs: f.errs.map((k) => ({ book: text.slice(T[i + k].s, T[i + k].e), q: qText(f.p + k) })).filter((d) => skel(d.book.replace(/\s+/g, '')) !== skel(d.q.replace(/\s+/g, ''))) };
  }
  const qText = (p) => { const q = D.qw[p]; return D.ay[q.ai].words.slice(q.w, q.w + q.n).join(' '); };
  const ref = (ai) => ({ s: D.ay[ai].s, a: D.ay[ai].a, name: NAMES[D.ay[ai].s - 1] });

  /* كل آيات نصٍّ ما ⇒ [{start,end,p,n,diffs,places}] مرتّبة غير متداخلة. لا تجمّد الواجهة: تتنفّس كل ٨ م.ث */
  async function find(text) {
    await load();
    const T = tokens(text), used = new Uint8Array(T.length), out = [];
    let t0 = performance.now();
    const breathe = async () => { if (performance.now() - t0 > 8) { await new Promise((r) => setTimeout(r)); t0 = performance.now(); } };
    const idxAt = (o) => { let a = 0, b = T.length; while (a < b) { const m = (a + b) >> 1; if (T[m].s < o) a = m + 1; else b = m; } return a; };
    const take = (i, r) => { for (let k = 0; k < r.n; k++) used[i + k] = 1; out.push(result(text, T, i, r)); };
    for (const g of segments(text).sort((a, b) => b.strong - a.strong)) {
      await breathe();
      const a = idxAt(g.s), b = idxAt(g.e); if (b <= a) continue;
      for (let i = a; i < b;) {
        if (used[i]) { i++; continue; }
        const r = best(T, i, b), whole = r && r.n === b - a;
        const good = r && (g.strong ? (r.n >= 3 || (whole && (r.n === 2 || fullAyah(r)))) : (whole && r.n >= 3 && r.b >= 22 && r.n - r.errs.length >= 3));
        if (good) { take(i, r); i += r.n; } else i++;
        if (!g.strong && !good) break;
      }
    }
    for (let i = 0; i + 4 < T.length;) {
      if ((i & 63) === 0) await breathe();
      if (used[i] || !T[i].c.length || !T[i + 1].c.length || !T[i + 2].c.length) { i++; continue; }
      const r = best(T, i, T.length);
      if (r && r.p === 0 && r.n < 11) { i += r.n; continue; } // «بسم الله… الحمد لله رب العالمين» افتتاح كتب لا اقتباس
      if (r) trimTail(r);
      if (r && r.n - r.errs.length >= 5 && r.b >= 40) { let k = 0; while (k < r.n && !used[i + k]) k++; if (k === r.n) { take(i, r); i += r.n; continue; } }
      i++;
    }
    return out.sort((x, y) => x.start - y.start);
  }
  // «…لا يشعرون». ثمّ» : كلمة أو كلمتان وافقتا أول الآية التالية صدفةً ⇒ نقف عند نهاية الآية
  function trimTail(r) {
    const last = D.ay[D.qw[r.p + r.n - 1].ai], extra = r.p + r.n - last.from;
    if (last.from > r.p && extra < 3 && last.to !== r.p + r.n) { r.n -= extra; r.errs = r.errs.filter((k) => k < r.n); r.all = r.all.map((x) => ({ ...x, n: r.n, errs: x.errs.filter((k) => k < r.n) })); }
  }
  const isFull = (x) => { const y = D.ay[D.qw[x.p].ai]; return y.from === x.p && y.to === x.p + x.n; };
  const fullAyah = (r) => r.all.some(isFull);

  // نص حدّده القارئ بيده: يكفي أقل من ذلك، ونأخذ أطول مطابقة فيه
  async function lookup(text) {
    await load();
    const T = tokens(text); let top = null, at = 0;
    for (let i = 0; i < T.length; i++) { const r = best(T, i, T.length); if (r && (!top || r.sc > top.sc)) { top = r; at = i; } }
    if (!top || top.n < 2 || top.n < T.length * 0.5) return null;
    return result(text, T, at, top);
  }
  // الآيات التي يغطيها الموضع، وكلماتها المذكورة في الكتاب
  function verses(p, n) {
    const out = [], a0 = D.qw[p].ai, a1 = D.qw[p + n - 1].ai;
    for (let ai = a0; ai <= a1; ai++) {
      const y = D.ay[ai], hit = new Set();
      for (let i = Math.max(p, y.from); i < Math.min(p + n, y.to); i++) for (let k = 0; k < D.qw[i].n; k++) hit.add(D.qw[i].w + k);
      out.push({ ...ref(ai), ai, words: y.words, hit });
    }
    return out;
  }
  const verse = (ai) => (D && D.ay[ai] ? { ...ref(ai), ai, words: D.ay[ai].words, hit: new Set() } : null);
  const indexOf = (s, a) => D.ay.findIndex((y) => y.s === s && y.a === a);

  /* ── التفسير: متون شيعية من مكتبة رافد، يُنزَّل مجلد السورة مرة واحدة إلى الجهاز ثم يعمل بلا اتصال.
     vols: [رقم الكتاب في رافد، أول سورة فيه، عدد صفحاته] */
  const TAFSIR = {
    mubin: { label: 'المبين', full: 'التفسير المبين — محمد جواد مغنية', vols: [['4412', 1, 830]] },
    wajiz: { label: 'الوجيز', full: 'الوجيز في تفسير القرآن العزيز — علي بن الحسين بن أبي جامع العاملي', vols: [['3840', 1, 528], ['3841', 9, 538], ['3842', 33, 584]] },
    safi: { label: 'الصافي', full: 'تفسير الصافي — الفيض الكاشاني', vols: [['3028', 1, 528], ['3029', 5, 479], ['3034', 12, 452], ['3035', 25, 412], ['3040', 45, 400]] },
  };
  // «٤١ ـ ٤٢ ـ» أو «[٧] ـ» أو «(٢٠٦)» في أول الفقرة
  const MARK = /^[\s(\[«]*([٠-٩]{1,3})[\s)\]»]*(?:[ـ\-–,،و\s]+[(\[]?([٠-٩]{1,3})[)\]]?(?=\s*[ـ\-–)\]]))?/;
  const num = (t) => +t.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
  /* يقسّم فقرات المجلد على الآيات ⇒ مقاطع [{s, from, to, text}]. الرقم وحده لا يكفي (القوائم والحواشي مرقّمة
     أيضاً): يُطابَق لفظ الآية المقتبس بعده بنصّ المصحف، ثم تُختار أطول سلسلة مواضع متصاعدة في المجلد كله،
     فلا يضلّ التقسيم إن سقطت آيات أو اقتُبست آية من سورة أخرى. */
  function splitTafsir(paras, s0, s1 = 115) {
    const lo = D.ay.findIndex((y) => y.s === s0), hiAt = D.ay.findIndex((y) => y.s === s1), hi = hiAt < 0 ? D.ay.length : hiAt;
    const byA = new Map();
    for (let ai = lo; ai < hi; ai++) { const y = D.ay[ai]; if (!y.sk) y.sk = skel(y.words.join('')); const l = byA.get(y.a); if (l) l.push(ai); else byA.set(y.a, [ai]); }
    const items = [];
    for (let t of paras) {
      if (t[0] === '+') { t = t.slice(1); const l = items[items.length - 1]; if (l && !MARK.test(t)) { l.t += ' ' + t; continue; } }
      const it = { t, ai: -1, c: null, n: 0 }; items.push(it);
      // البسملة آية في الفاتحة، وفاصل بين السور في غيرها
      if (s0 === 1 && items.length < 400 && !items.some((x) => x.bas) && /^[^\u0621-\u064A]*بسم الله الرحمن الرحيم/.test(t.replace(MARKS, '')) && /[٠-٩]/.test(t.slice(0, 6))) { it.bas = true; it.c = [[0, 3]]; it.n = 1; it.cut = (MARK.exec(t) || [''])[0].length; continue; }
      if (t[0] === '#' || (t.length < 60 && /^﴿?\s*بسم الله الرحمن الرحيم/.test(t.replace(MARKS, '')))) { it.stop = true; continue; }
      const m = MARK.exec(t); if (!m) continue;
      it.n = num(m[1]); it.cut = m[0].length;
      const q = /^[^﴿]{0,40}﴿([^﴾]+)﴾/.exec(t.slice(it.cut)); if (!q) continue;
      it.c = [];
      const qs = skel(q[1].replace(/[^\u0621-\u06FF]/g, '')).slice(0, 14);
      if (qs.length > 1) for (let d = -2; d <= 2; d++) for (const ai of byA.get(it.n + d) || []) {
        const v = D.ay[ai].sk, w = v.startsWith(qs) ? (d ? 1.5 : 3) : qs.length > 3 && v.includes(qs) ? (d ? 0.5 : 1) : 0;
        if (w) it.c.push([ai, w]);
      }
    }
    // أثقل سلسلة متصاعدة (شجرة فنويك على موضع الآية)
    const N = hi - lo, tree = new Array(N + 1).fill(null), nodes = [];
    const top = (i) => { let b = null; for (; i > 0; i -= i & -i) if (tree[i] && (!b || tree[i].w > b.w)) b = tree[i]; return b; };
    for (const it of items) if (it.c && it.c.length) {
      const add = it.c.map(([ai, w]) => { const pv = top(ai - lo); return { it, ai, pv, w: w + (pv ? pv.w : 0) }; });
      for (const nd of add) for (let i = nd.ai - lo + 1; i <= N; i += i & -i) if (!tree[i] || tree[i].w < nd.w) tree[i] = nd;
    }
    for (let nd = top(N); nd; nd = nd.pv) { nd.it.ai = nd.ai; nodes.push(nd); }
    // لفظ فيه خطأ طباعة، لكن رقمه هو التالي تماماً وما بعده لا يخالفه
    let nextAi = hi; const lim = items.map(() => 0);
    for (let i = items.length - 1; i >= 0; i--) { lim[i] = nextAi; if (items[i].ai >= 0) nextAi = items[i].ai; }
    const out = []; let cur = lo - 1, seg = null, open = false;
    items.forEach((it, i) => {
      if (it.stop) { open = false; return; }
      if (it.ai < 0 && it.c && cur + 1 < lim[i] && D.ay[cur + 1].a === it.n) it.ai = cur + 1;
      if (it.ai >= 0) {
        const y = D.ay[it.ai];
        seg = { s: y.s, from: y.a, to: 0, text: it.t.slice(it.cut).replace(/^[\s)\]ـ\-–]+/, '') };
        out.push(seg); cur = it.ai; open = true;
      } else if (open) seg.text += '\n' + it.t;
    });
    const len = {}; for (const y of D.ay) len[y.s] = y.a;
    out.forEach((g, i) => { const nx = out[i + 1]; g.to = nx && nx.s === g.s ? nx.from - 1 : len[g.s]; });
    return out;
  }
  const vols = new Map(); // رقم المجلد ⇒ وعد بمقاطعه
  const volOf = (src, s) => { const l = TAFSIR[src].vols, i = l.findLastIndex ? l.findLastIndex((x) => x[1] <= s) : l.length - 1 - [...l].reverse().findIndex((x) => x[1] <= s); return [...l[i], l[i + 1] ? l[i + 1][1] : 115]; };

  // صفحات المجلد من مكتبة رافد (عبر الخادم الوسيط). الموقع يفشل إن طُلبت مئات الصفحات دفعةً، ويتخطى الناقص عنده
  // حين يعدّ الدفعة ⇒ دفعات متداخلة، تُشطر إن فشلت، وتُسقط الصفحة التي سبق نصّها
  async function rafedPages(id, pages) {
    const get = async (a, b) => {
      const r = await Cloud.invokeFnRaw('alfeker', { action: 'fetch', url: `https://lib.rafed.net/print.php?type=p_book&book=${id}&from=${a}&to=${b}` });
      const t = r.ok ? await r.text() : ''; if (!t.includes('pgcontent')) throw new Error('tafsir'); return t;
    };
    const range = async (a, b) => {
      try { return [await get(a, b)]; }
      catch (e) { if (b - a < 80 || navigator.onLine === false) throw e; const m = (a + b) >> 1; return [...await range(a, m), ...await range(Math.max(a, m - 40), b)]; }
    };
    const starts = []; for (let f = 1; f === 1 || pages - f >= 40; f += 260) starts.push(f);
    const got = await Promise.all(starts.map((f) => range(f, Math.min(pages, f + 299))));
    const seen = new Set(), out = [];
    for (const h of got.flat()) for (const ch of h.split('class="page booksize"').slice(1)) {
      const body = (/<div class="pgcontent">([\s\S]*?)<\/div>/.exec(ch) || [])[1] || '';
      if (body.length > 200) { if (seen.has(body)) continue; seen.add(body); }
      out.push(body);
    }
    return out;
  }
  const ENT = { amp: '&', quot: '"', lt: '<', gt: '>', nbsp: ' ' };
  const plain = (h) => h.replace(/<[^>]+>/g, '').replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&(amp|quot|lt|gt|nbsp);/g, (_, k) => ENT[k]);
  /* متن التفسير فقراتٍ: عناوين السور «# …»، والآيات بين ﴿﴾، وما بعد خط الصفحة (حواشي المحقق) محذوف.
     «+» في أول الفقرة: تكملة فقرة انقطعت بنهاية الصفحة. */
  function tafsirParas(pages) {
    const out = [];
    for (let body of pages) {
      const line = body.search(/<p\s+class=["']?rfdLine/); if (line >= 0) body = body.slice(0, line);
      let first = true;
      for (const m of body.matchAll(/<p(?:\s+class=["']?([\w-]+)["']?)?[^>]*>([\s\S]*?)<\/p>/g)) {
        const cls = m[1] || ''; if (/^rfdFootnote/.test(cls)) continue;
        const t = plain(m[2].replace(/<br\s*\/?>/gi, ' ')
          .replace(/<span class=["']?rfdFootnotenum["']?>[\s\S]*?<\/span>/g, ' ')
          .replace(/(?:<span class=["']?rfdAlaem["']?>\(<\/span>)?\s*<span class=["']?rfdAie["']?>([\s\S]*?)<\/span>\s*(?:<span class=["']?rfdAlaem["']?>\)<\/span>)?/g, ' ﴿$1﴾ '))
          .replace(/﴿\s*﴾/g, '').replace(/\s+/g, ' ').replace(/﴿\s+/g, '﴿').replace(/\s+﴾/g, '﴾').replace(/ ([.،؛:؟!])(?=\s|$)/g, '$1').trim();
        if (!t || /\.{8,}/.test(t)) continue; // أسطر الفهرس المنقّطة
        if (/Bold|Center|Heading/i.test(cls) && t.length < 140 && !t.includes('﴿')) { if (/سور|فهرس/.test(t.replace(MARKS, ''))) out.push('# ' + t); continue; }
        out.push((first ? '+' : '') + t); first = false;
      }
    }
    return out;
  }
  function volume([id, s0, pages, s1]) {
    if (!vols.has(id)) vols.set(id, (async () => {
      await load();
      let paras = null; try { paras = await Store.getMisc('tafsir', id); } catch {}
      if (!Array.isArray(paras) || !paras.length) {
        if (!window.Cloud || !Cloud.fnReady || !Cloud.fnReady()) throw new Error('offline');
        paras = tafsirParas(await rafedPages(id, pages)); if (paras.length < 50) throw new Error('tafsir');
        try { await Store.putMisc('tafsir', id, paras); } catch {}
      }
      return splitTafsir(paras, s0, s1);
    })().catch((e) => { vols.delete(id); throw e; }));
    return vols.get(id);
  }
  // مقطع التفسير الذي يشمل الآية، أو null إن لم يفسّرها الكتاب
  async function tafsir(src, s, a) {
    const g = (await volume(volOf(src, s))).find((x) => x.s === s && x.from <= a && a <= x.to);
    return g || null;
  }

  const enabled = () => { try { return localStorage.getItem('midad-ayat') !== '0'; } catch { return true; } };
  return { load, find, lookup, verses, verse, indexOf, tafsir, TAFSIR, enabled, NAMES, _split: splitTafsir, _paras: tafsirParas, _pages: rafedPages, _build: (t) => (D = build(t)) };
})();
window.Quran = Quran;
