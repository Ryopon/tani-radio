// サイトの殻を端末に置いておく Service Worker（tasks/23-pwa.md）。
// - 殻のページ（/ と /ep/<日付>/）は、まずネットから取り、つながらないときだけ置いておいた / を返す。
// - Vite が書き出す /assets/ のファイルは名前にハッシュが付いて中身が変わらないので、置いておいたものを先に使う。
// - 全回の一覧（episodes.json）は、まずネットから取り、つながらないときだけ前に取ったものを返す。
// - 各回のフォルダ（/ep/<日付>/ の episode.json、音声、画像）、エンジン、キャラクター素材、その回だけの仕掛けの枠には手を出さない。
//   非公開にした回が端末に残り続けないように、音声のシーク（Range の要求）を壊さないように、ブラウザにそのまま任せる。
// 置き場所の名前はビルドごとに変わる（登録するときの ?build=。src/site/pwa.ts）。新しい版が動き出したら、古い置き場所は消す。
// やめたくなったら、このファイルを self.registration.unregister() を呼ぶだけの中身に差し替えて配る（tasks/23-pwa.md）。

const PREFIX = 'tani-radio-';
const BUILD = new URL(self.location.href).searchParams.get('build') || 'unknown';
const CACHE = `${PREFIX}${BUILD}`;
const SHELL = '/';

/** 殻のページの URL か。/ はアーカイブ、/ep/<日付>/ はその回（src/site/shell.ts の routeOf と同じ形）。 */
const isShellPath = (path) => path === '/' || path === '/index.html' || /^\/ep\/\d{4}-\d{2}-\d{2}\/?$/.test(path);

/** リダイレクトを経た応答は、ページの読み込みに返すと Safari が受け付けないので、中身だけの応答に作り直す。 */
async function clean(response) {
  if (!response.redirected) return response;
  return new Response(await response.blob(), { status: response.status, statusText: response.statusText, headers: response.headers });
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      const response = await fetch(SHELL, { cache: 'no-cache' });
      if (!response.ok) throw new Error(`殻のページを読めませんでした（${response.status}）`);
      const html = await response.clone().text();
      await cache.put(SHELL, await clean(response));
      // 殻が最初に読む JS と CSS。あとから読む分（書体など）は、使ったときに置く。
      const assets = [...new Set([...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((match) => match[1]))];
      await cache.addAll(assets);
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith(PREFIX) && key !== CACHE) await caches.delete(key);
      }
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || request.headers.has('range')) return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.destination === 'audio' || request.destination === 'video' || url.pathname.endsWith('.mp3')) return;

  if (request.mode === 'navigate') {
    // 枠（その回だけの仕掛けの iframe）の読み込みには手を出さない。CSP のヘッダーをそのまま届ける。
    if (request.destination === 'document' && isShellPath(url.pathname)) event.respondWith(shellPage(event, url));
    return;
  }
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(cacheFirst(request));
    return;
  }
  if (url.pathname.endsWith('/episodes.json')) {
    event.respondWith(networkFirst(request));
  }
});

/** 殻のページ。ネットから取れたらそれを返し、/ なら置き直す。つながらないときだけ置いておいた殻を返す。 */
async function shellPage(event, url) {
  try {
    const response = await fetch(event.request);
    if (response.ok && url.pathname === SHELL && response.type === 'basic') {
      const copy = response.clone();
      event.waitUntil(caches.open(CACHE).then(async (cache) => cache.put(SHELL, await clean(copy))));
    }
    return response;
  } catch (error) {
    const cached = await caches.match(SHELL, { cacheName: CACHE });
    if (cached) return cached;
    throw error;
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok && response.type === 'basic') await cache.put(request, response.clone());
  return response;
}

/** ネットから取れたらそれを返して置き直す。つながらないときだけ前に取ったものを返す。404 などはそのまま返す。 */
async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put(request, response.clone());
    else if (response.status === 404 || response.status === 410) await cache.delete(request);
    return response;
  } catch (error) {
    const cached = await cache.match(request);
    if (cached) return cached;
    throw error;
  }
}
