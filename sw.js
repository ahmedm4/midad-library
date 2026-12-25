/* ═══════ مِداد — عامل الخدمة (عمل بلا إنترنت) ═══════ */
const VERSION = 'midad-v158';
const SHELL = [
  './', 'index.html',
  'css/main.css', 'css/reader.css',
  'js/store.js', 'js/config.js', 'js/telemetry.js', 'js/ai-direct.js', 'js/drive.js', 'js/cloud.js', 'js/ocr-local.js', 'js/arfix.js', 'js/quran.js', 'data/quran.txt', 'js/studio.js', 'js/library.js', 'js/reader.js', 'js/discover.js', 'js/a11y.js', 'js/app.js', 'vendor/awake.mp4', 'vendor/awake.webm',
  'vendor/pdf.min.js', 'vendor/pdf.worker.min.js', 'vendor/fflate.min.js',
  'icon.svg', 'manifest.webmanifest',
];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(VERSION);
    // تجاهل أي ملف يفشل تحميله حتى لا يفشل التثبيت كله
    await Promise.all(SHELL.map((u) => c.add(u).catch(() => {})));
    // لا نُفعّل فوراً: ننتظر موافقة المستخدم عبر شريط «تحديث الآن» (تحديث بإعادة تحميل واحدة)
  })());
});

// تفعيل العامل الجديد عند ضغط المستخدم «تحديث الآن»
self.addEventListener('message', (e) => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)));
    self.clients.claim();
  })());
});

// «مشاركة إلى مِداد» من تطبيقات الهاتف: نحفظ الملفات مؤقتاً ثم نفتح التطبيق ليضيفها
async function receiveShare(req) {
  try {
    const fd = await req.formData();
    const c = await caches.open('midad-share');
    for (const k of await c.keys()) await c.delete(k);
    let i = 0;
    for (const f of fd.getAll('book')) {
      if (!f || typeof f === 'string') continue;
      await c.put(`./__shared/${i++}`, new Response(f, { headers: { 'Content-Type': f.type || 'application/octet-stream', 'X-Name': encodeURIComponent(f.name || 'كتاب') } }));
    }
    const link = fd.get('url') || ((String(fd.get('text') || '').match(/https?:\/\/\S+/) || [])[0]) || '';
    if (link) await c.put('./__shared/link', new Response(String(link)));
  } catch {}
  return Response.redirect('./?open=shared', 303);
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method === 'POST' && new URL(req.url).pathname.endsWith('/share-target')) { e.respondWith(receiveShare(req)); return; }
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // لا نتدخّل في نداءات Supabase (المزامنة تحتاج الشبكة دائماً)
  if (/supabase\.co$/.test(url.hostname)) return;

  const sameOrigin = url.origin === self.location.origin;

  // تصفّح الصفحة: شبكة أولاً، ثم القشرة المخزّنة عند انقطاع الإنترنت
  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      try {
        const net = await fetch(req, { cache: 'no-cache' });
        // نحفظ الصفحة الرئيسية فقط باسم index.html (لا لوحة التحكم ولا غيرها — كانت تُخزَّن مكانها خطأً)
        if (net.ok && /\/(index\.html)?$/.test(url.pathname)) { const c = await caches.open(VERSION); c.put('index.html', net.clone()); }
        return net;
      } catch { return (/\/admin\.html$/.test(url.pathname) && await caches.match(req)) || (await caches.match('index.html')) || (await caches.match('./')); }
    })());
    return;
  }

  // أصول التطبيق (نفس الأصل): الشبكة أولاً لضمان تطابق كل الملفات معاً،
  // ثم الكاش عند انقطاع الإنترنت فقط (يمنع خلط نسخة قديمة بأخرى جديدة)
  if (sameOrigin) {
    e.respondWith((async () => {
      try {
        // no-cache: يتحقّق من الخادم كل مرة (ردّ 304 خفيف إن لم يتغيّر) — بدونه قد يقدّم المتصفح
        // نسخة قديمة من ذاكرته لعشر دقائق بعد النشر، فيحتاج المستخدم لإعادة التحميل مرتين
        const net = await fetch(req, { cache: 'no-cache' });
        if (net && net.ok) { const c = await caches.open(VERSION); c.put(req, net.clone()); }
        return net;
      } catch {
        const cached = await caches.match(req);
        return cached || new Response('', { status: 504 });
      }
    })());
    return;
  }

  // الخطوط والمكتبات الخارجية: خزّنها عند أول جلب (stale-while-revalidate)
  if (/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname) || /cdn\.jsdelivr\.net$/.test(url.hostname)) {
    e.respondWith((async () => {
      const cached = await caches.match(req);
      const net = fetch(req).then((res) => {
        // استنسخ فوراً (تزامنياً) قبل استهلاك الجسم عند الإرجاع
        if (res && (res.ok || res.type === 'opaque')) {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      }).catch(() => null);
      return cached || (await net) || new Response('', { status: 504 });
    })());
  }
});
