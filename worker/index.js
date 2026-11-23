// 番組の Worker（tasks/16、docs/engine-design.md の「URLとファイルの置き方」）。
// - 殻（`npm run build` の dist/）は静的アセット（env.ASSETS）から返す。`/` と `/ep/<日付>/` は同じ殻のページ。
// - `/episodes.json`、`/ep/<日付>/<ファイル>`、`/chars/<ハッシュ>/<ファイル>` は R2（env.EPISODES）から返す。音声の Range に対応する。
// - 一覧で公開になっていない回のファイルは 404 にする（URL を推測されても読めないように）。
// - すべての応答に、決まったセキュリティのヘッダーと noindex を付ける。

const DATE = /^\d{4}-\d{2}-\d{2}$/;
/** R2 のキーに使ってよいパス（英小文字、数字、. _ - / だけ。.. と // は不可）。 */
const SAFE_PATH = /^[a-z0-9][a-z0-9._-]*(\/[a-z0-9][a-z0-9._-]*)*$/;

/** 殻のページの CSP（tasks/16 の「Worker が付けるヘッダー」）。 */
const SHELL_CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "manifest-src 'self'",
  "worker-src 'self'",
  "frame-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join('; ');

/** R2 から返すファイル（HTML 以外）の CSP。SVG などを直接開かれても、このサイトの権限でスクリプトが動かないように。 */
const FILE_CSP = "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; sandbox";

const COMMON_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Robots-Tag': 'noindex, nofollow',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), usb=(), payment=()',
};

const TYPES = {
  json: 'application/json; charset=utf-8',
  mp3: 'audio/mpeg',
  webp: 'image/webp',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  svg: 'image/svg+xml',
  js: 'text/plain; charset=utf-8',
  txt: 'text/plain; charset=utf-8',
};

/** 一覧（episodes.json）を、同じ isolate の中で60秒だけ覚えておく。 */
let listCache = { at: 0, list: null };
async function publicDates(env) {
  if (Date.now() - listCache.at < 60_000 && listCache.list) return listCache.list;
  const object = await env.EPISODES.get('episodes.json');
  let dates = new Set();
  if (object) {
    try {
      const list = JSON.parse(await object.text());
      dates = new Set(list.filter((e) => e && e.public === true && DATE.test(e.date)).map((e) => e.date));
    } catch {
      dates = new Set();
    }
  }
  listCache = { at: Date.now(), list: dates };
  return dates;
}

/** 枠のページの CSP。ページの meta と同じ内容に sandbox と frame-ancestors を足す（ハッシュが変わっても追従するよう、ファイルから読む）。 */
let frameCsp = null;
async function frameHeaders(env, request) {
  if (!frameCsp) {
    const html = await (await env.ASSETS.fetch(new URL('/custom-frame-v1.html', request.url))).text();
    const meta = /http-equiv="Content-Security-Policy"\s+content="([^"]+)"/i.exec(html);
    frameCsp = `${meta ? meta[1] : "default-src 'none'"}; sandbox allow-scripts; frame-ancestors 'self'`;
  }
  return frameCsp;
}

function withHeaders(response, extra) {
  const headers = new Headers(response.headers);
  for (const [k, v] of Object.entries({ ...COMMON_HEADERS, ...extra })) headers.set(k, v);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

function notFound() {
  return withHeaders(new Response('Not Found', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }), {
    'Content-Security-Policy': FILE_CSP,
    'Cache-Control': 'no-store',
  });
}

/** Range ヘッダーを R2 の range にする（bytes=a-b、a-、-n の1区間だけ）。読めなければ undefined（全体を返す）。 */
function parseRange(header) {
  const m = /^bytes=(\d*)-(\d*)$/.exec((header ?? '').trim());
  if (!m || (m[1] === '' && m[2] === '')) return undefined;
  if (m[1] === '') return { suffix: Number(m[2]) };
  const offset = Number(m[1]);
  if (m[2] === '') return { offset };
  const end = Number(m[2]);
  return end >= offset ? { offset, length: end - offset + 1 } : undefined;
}

/** R2 のファイルを返す。Range と If-None-Match に対応する。 */
async function fromR2(env, request, key, cacheControl) {
  const range = request.method === 'GET' ? parseRange(request.headers.get('range')) : undefined;
  let object;
  try {
    object = await env.EPISODES.get(key, { ...(range ? { range } : {}), onlyIf: request.headers });
  } catch {
    // ファイルの外を指す範囲など。
    return withHeaders(new Response(null, { status: 416, headers: { 'Content-Security-Policy': FILE_CSP } }), {});
  }
  if (!object) return notFound();
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  const ext = key.split('.').pop().toLowerCase();
  // 置いたときの型より、拡張子で決めた型を優先する（仕掛けの .js は text/plain にして、殻で読み込めないように）。
  headers.set('Content-Type', TYPES[ext] ?? 'application/octet-stream');
  headers.set('ETag', object.httpEtag);
  headers.set('Accept-Ranges', 'bytes');
  headers.set('Cache-Control', cacheControl);
  headers.set('Content-Security-Policy', FILE_CSP);
  if (!('body' in object) || !object.body) {
    // onlyIf に当たった（If-None-Match が一致した）。
    return withHeaders(new Response(null, { status: 304, headers }), {});
  }
  if (request.method === 'HEAD') {
    headers.set('Content-Length', String(object.size));
    return withHeaders(new Response(null, { status: 200, headers }), {});
  }
  if (range) {
    let offset;
    let length;
    if ('suffix' in range) {
      length = Math.min(range.suffix, object.size);
      offset = object.size - length;
    } else {
      offset = range.offset;
      length = Math.min(range.length ?? object.size - offset, object.size - offset);
    }
    if (offset >= object.size || length <= 0) {
      headers.set('Content-Range', `bytes */${object.size}`);
      return withHeaders(new Response(null, { status: 416, headers }), {});
    }
    headers.set('Content-Range', `bytes ${offset}-${offset + length - 1}/${object.size}`);
    headers.set('Content-Length', String(length));
    return withHeaders(new Response(object.body, { status: 206, headers }), {});
  }
  headers.set('Content-Length', String(object.size));
  return withHeaders(new Response(object.body, { status: 200, headers }), {});
}

async function shell(env, request) {
  const response = await env.ASSETS.fetch(new URL('/index.html', request.url));
  return withHeaders(response, { 'Content-Security-Policy': SHELL_CSP, 'Cache-Control': 'no-cache' });
}

export default {
  async fetch(request, env) {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return withHeaders(new Response('Method Not Allowed', { status: 405, headers: { Allow: 'GET, HEAD' } }), { 'Content-Security-Policy': FILE_CSP });
    }
    const url = new URL(request.url);
    const path = url.pathname;

    // 殻のページ
    if (path === '/' || path === '/index.html') return shell(env, request);
    const ep = /^\/ep\/(\d{4}-\d{2}-\d{2})(\/(.*))?$/.exec(path);
    if (ep) {
      const [, date, slash, rest] = ep;
      if (!DATE.test(date)) return notFound();
      if (!slash) return Response.redirect(new URL(`/ep/${date}/`, url).href + url.search, 301);
      if (!rest) return shell(env, request);
      if (!SAFE_PATH.test(rest)) return notFound();
      if (!(await publicDates(env)).has(date)) return notFound();
      // 音声は大きいので端末に長めに、ほかは非公開にしたときに早く消えるよう短めに置く（tasks/23）。
      const cache = rest === 'audio.mp3' ? 'public, max-age=86400' : 'public, max-age=3600';
      return fromR2(env, request, `ep/${date}/${rest}`, cache);
    }
    if (path === '/episodes.json') return fromR2(env, request, 'episodes.json', 'no-cache');
    // 共有用の画像。立ち絵入りの画像はリポジトリに入れないので R2 に置く（tools/publish.mjs og）。なければビルドに入っている仮の画像を返す。
    if (path === '/og.png' && (await env.EPISODES.head('og.png'))) return fromR2(env, request, 'og.png', 'public, max-age=3600');
    const chars = /^\/chars\/([a-f0-9]{8,64})\/(.+)$/.exec(path);
    if (chars) {
      if (!SAFE_PATH.test(chars[2])) return notFound();
      return fromR2(env, request, `chars/${chars[1]}/${chars[2]}`, 'public, max-age=31536000, immutable');
    }

    // 静的アセット（dist/）
    const response = await env.ASSETS.fetch(request);
    if (response.status === 404) return notFound();
    if (path === '/custom-frame-v1.html') {
      return withHeaders(response, { 'Content-Security-Policy': await frameHeaders(env, request), 'Cache-Control': 'public, max-age=31536000, immutable' });
    }
    const extra = { 'Content-Security-Policy': FILE_CSP };
    if (path.startsWith('/assets/')) extra['Cache-Control'] = 'public, max-age=31536000, immutable';
    else if (path === '/sw.js') {
      extra['Cache-Control'] = 'no-cache';
      extra['Content-Type'] = 'text/javascript; charset=utf-8';
      // Service Worker の CSP は、その中の通信にも効く。殻、/assets/、episodes.json を読めるよう self を許す。
      extra['Content-Security-Policy'] = "default-src 'self'";
    } else if (path === '/manifest.webmanifest') {
      extra['Cache-Control'] = 'no-cache';
      extra['Content-Type'] = 'application/manifest+json';
    } else extra['Cache-Control'] = 'public, max-age=3600';
    return withHeaders(response, extra);
  },
};
