// 番組の Worker（tasks/16、docs/engine-design.md の「URLとファイルの置き方」）。
// - 殻（`npm run build` の dist/）は静的アセット（env.ASSETS）から返す。`/` と `/ep/<日付>/` は同じ殻のページ。
// - `/episodes.json`、`/ep/<日付>/<ファイル>`、`/chars/<ハッシュ>/<ファイル>` は R2（env.EPISODES）から返す。音声の Range に対応する。
// - `/engine/<ハッシュ>/engine.js`（回ごとに固定したエンジン）も R2 から返す。R2 のファイルのうち、スクリプトとして返すのはこれだけ。
// - 一覧で公開になっていない回のファイルは 404 にする（URL を推測されても読めないように）。
// - `/game/` は隠しミニゲーム（game/、tools/publish-game.mjs）。R2 の game/current.json が指す `/game/<ハッシュ>/` へ転送し、
//   そのフォルダの決まったファイルだけを R2 から返す。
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

/**
 * ミニゲームのページの CSP。Godot は WebAssembly を動かすので 'wasm-unsafe-eval' だけを足す。
 * ページの中のスクリプトと見た目は、上げるときに boot.js と boot.css に出してある（tools/publish-game.mjs）。
 */
const GAME_CSP = [
  "default-src 'none'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self'",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join('; ');

/** ミニゲームのフォルダから返してよいファイルと型（tools/publish-game.mjs の FILES と同じ）。 */
const GAME_FILES = {
  'index.html': 'text/html; charset=utf-8',
  'boot.css': 'text/css; charset=utf-8',
  'boot.js': 'text/javascript; charset=utf-8',
  'index.js': 'text/javascript; charset=utf-8',
  'index.audio.worklet.js': 'text/javascript; charset=utf-8',
  'index.audio.position.worklet.js': 'text/javascript; charset=utf-8',
  'index.wasm': 'application/wasm',
  'index.pck': 'application/octet-stream',
  'index.png': 'image/png',
  'index.icon.png': 'image/png',
  'index.apple-touch-icon.png': 'image/png',
};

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

/** 一覧（episodes.json）の公開している回（日付 → 一覧の行）を、同じ isolate の中で60秒だけ覚えておく。 */
let listCache = { at: 0, list: null };
async function publicEpisodes(env) {
  if (Date.now() - listCache.at < 60_000 && listCache.list) return listCache.list;
  const object = await env.EPISODES.get('episodes.json');
  let episodes = new Map();
  if (object) {
    try {
      const list = JSON.parse(await object.text());
      episodes = new Map(list.filter((e) => e && e.public === true && DATE.test(e.date)).map((e) => [e.date, e]));
    } catch {
      episodes = new Map();
    }
  }
  listCache = { at: Date.now(), list: episodes };
  return episodes;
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

/** R2 のファイルを返す。Range と If-None-Match に対応する。type を渡すと、拡張子から決める型の代わりにそれを使う。 */
async function fromR2(env, request, key, cacheControl, type, csp = FILE_CSP) {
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
  headers.set('Content-Type', type ?? TYPES[ext] ?? 'application/octet-stream');
  headers.set('ETag', object.httpEtag);
  headers.set('Accept-Ranges', 'bytes');
  headers.set('Cache-Control', cacheControl);
  headers.set('Content-Security-Policy', csp);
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

const SHOW_NAME = 'わくてく たにらじお！';
const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'];

/** 殻のページ。回の URL なら、共有したときにその回のタイトルと画像が出るよう、タイトルと OGP を書き換える。 */
async function shell(env, request, date) {
  const response = await env.ASSETS.fetch(new URL('/index.html', request.url));
  const headers = { 'Content-Security-Policy': SHELL_CSP, 'Cache-Control': 'no-cache' };
  const entry = date ? (await publicEpisodes(env)).get(date) : undefined;
  if (!entry || typeof entry.title !== 'string') return withHeaders(response, headers);
  const title = entry.title.slice(0, 80);
  const [, m, d] = date.split('-').map(Number);
  const day = `${m}/${d}（${WEEKDAYS[new Date(`${date}T00:00:00Z`).getUTCDay()]}）`;
  const label = Number.isInteger(entry.number) ? `第${entry.number}回・${day}` : day;
  const description = `${label}の放送。毎朝8時ごろに届く、約10分のラジオ番組。`;
  const origin = `https://${new URL(request.url).host}`;
  const url = `${origin}/ep/${date}/`;
  // 回ごとの共有用の画像（一覧の og。tools/episode-og.mjs）。決まった形のときだけ使い、なければ番組共通の og.png のまま。
  const image = entry.og === `ep/${date}/img/og.jpg` ? `${origin}/${entry.og}` : undefined;
  // 値は setAttribute と setInnerContent で入れる（HTML として解釈させない）。
  const meta = (attr, name, value) => [`meta[${attr}="${name}"]`, { element: (el) => el.setAttribute('content', value) }];
  const rewriter = new HTMLRewriter()
    .on('title', { element: (el) => el.setInnerContent(`${title} | ${SHOW_NAME}`) })
    .on(...meta('property', 'og:title', title))
    .on(...meta('property', 'og:description', description))
    .on(...meta('name', 'description', description))
    .on(...meta('property', 'og:type', 'article'))
    .on('head', { element: (el) => el.append(`<meta property="og:url" content="${url}" />`, { html: true }) });
  // 画像の代替テキストは、画像の中の文字（つかみと番組名と回。一覧の ogAlt）。古い回は題名と日付。
  const alt = typeof entry.ogAlt === 'string' && entry.ogAlt.trim() ? entry.ogAlt.slice(0, 120) : `${title}（${label}）`;
  if (image) rewriter.on(...meta('property', 'og:image', image)).on(...meta('property', 'og:image:alt', alt));
  return withHeaders(rewriter.transform(response), headers);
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
      if (!rest) return shell(env, request, date);
      if (!SAFE_PATH.test(rest)) return notFound();
      if (!(await publicEpisodes(env)).has(date)) return notFound();
      // 音声は大きいので端末に長めに、ほかは非公開にしたときに早く消えるよう短めに置く（tasks/23）。
      const cache = rest === 'audio.mp3' ? 'public, max-age=86400' : 'public, max-age=3600';
      return fromR2(env, request, `ep/${date}/${rest}`, cache);
    }
    if (path === '/episodes.json') return fromR2(env, request, 'episodes.json', 'no-cache');
    // 共有用の画像。立ち絵入りの画像はリポジトリに入れないので R2 に置く（tools/publish.mjs og）。なければビルドに入っている仮の画像を返す。
    if (path === '/og.png' && (await env.EPISODES.head('og.png'))) return fromR2(env, request, 'og.png', 'public, max-age=3600');
    // 回ごとに固定したエンジン（tools/engine.mjs、docs/engine-design.md の「エンジンの固定」）。殻が dynamic import する。
    // 中身は変わらないので長く置く。この形の engine.js だけを text/javascript で返し、/engine/ のほかのものは返さない。
    const engine = /^\/engine\/([a-f0-9]{16})\/engine\.js$/.exec(path);
    if (engine) return fromR2(env, request, `engine/${engine[1]}/engine.js`, 'public, max-age=31536000, immutable', 'text/javascript; charset=utf-8');
    if (path.startsWith('/engine/')) return notFound();
    // 隠しミニゲーム。/game/ は今の版のフォルダへ転送する。フォルダの中身は変わらないので長く置く。
    if (path === '/game') return Response.redirect(new URL('/game/', url).href, 301);
    if (path === '/game/') {
      const object = await env.EPISODES.get('game/current.json');
      let id;
      try {
        id = object ? JSON.parse(await object.text()).id : undefined;
      } catch {
        id = undefined;
      }
      if (typeof id !== 'string' || !/^[a-f0-9]{16}$/.test(id)) return notFound();
      return withHeaders(new Response(null, { status: 302, headers: { Location: `/game/${id}/` } }), { 'Cache-Control': 'no-store', 'Content-Security-Policy': FILE_CSP });
    }
    const game = /^\/game\/([a-f0-9]{16})\/(.*)$/.exec(path);
    if (game) {
      const name = game[2] || 'index.html';
      if (!Object.hasOwn(GAME_FILES, name)) return notFound();
      const csp = name === 'index.html' ? GAME_CSP : FILE_CSP;
      return fromR2(env, request, `game/${game[1]}/${name}`, 'public, max-age=31536000, immutable', GAME_FILES[name], csp);
    }
    if (path.startsWith('/game/')) return notFound();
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
