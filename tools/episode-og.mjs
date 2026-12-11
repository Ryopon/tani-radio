// 回ごとの共有用の画像（OGP、1200×630）を img/og.jpg に書き出す（docs/share-image.md の決まり）。
// 方眼の地の真ん中に話題の物を大きく置き、台本の「つかみ」（share.hook）を物の左右か上下に大きく置く。左下にりょぽんと番組名の札。
// 立ち絵はリポジトリに入れない素材なので、画像は回のフォルダ（R2）にだけ置く。
//
// 毎朝の生成では、背景の静止画を描く道具（tools/background-still.mjs）が、静止画と一緒にこれで描く。
// 物の絵は tools/og-art.mjs が ComfyUI で描く（描けなければ、物の代わりにりょぽんの顔を置く）。
// 使い方（作り直し）: node tools/episode-og.mjs <回のフォルダ>... [--chars-dir <フォルダ>]
//   回のフォルダは episodes/<日付>/ か local/site/ep/<日付>/。episode.json の share（つかみと物の説明）で img/og.jpg を描き直す。
//   share の無い回は題名から描く。--chars-dir は立ち絵（ryopon/stand.png）のあるフォルダ。省くと public/_sample/chars/。
import { existsSync, readFileSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
// 互いに読み合うが、相手のものは呼ぶときにしか使わないので、読み込みの順は問わない。
import { openStillRenderer } from './background-still.mjs';

const ROOT = join(import.meta.dirname, '..');
export const OG_SIZE = { width: 1200, height: 630 };
/** ファイルの大きさの上限。超えたら JPEG の画質を下げて描き直す（docs/share-image.md の 7）。 */
const MAX_BYTES = 300 * 1024;
const QUALITIES = [86, 80, 72, 64];
/** 曜日ごとの地の色（日〜土。docs/share-image.md の 5）。 */
const DAY_COLORS = ['#ff9e8a', '#8ccaf7', '#a8d672', '#b9a6f5', '#ffb04d', '#6fd0c0', '#f6a3c8'];
export const dayColor = (date) => DAY_COLORS[new Date(`${date}T00:00:00Z`).getUTCDay()];

const page = `<!doctype html><html lang="ja"><head><meta charset="utf-8"><style>
  html, body { margin: 0; width: ${OG_SIZE.width}px; height: ${OG_SIZE.height}px; overflow: hidden; }
  body { position: relative; font-family: 'M PLUS Rounded 1c', sans-serif; color: #1d1f20; }
  .bg { position: absolute; inset: 0; overflow: hidden; }
  /* 地は方眼（docs/share-image.md の 5）。日替わりの色を白に 18% 混ぜ、45% の色で 32px の目。 */
  .bg { background: color-mix(in srgb, var(--day) 18%, white);
    background-image: linear-gradient(color-mix(in srgb, var(--day) 45%, white) 2px, transparent 2px), linear-gradient(90deg, color-mix(in srgb, var(--day) 45%, white) 2px, transparent 2px);
    background-size: 32px 32px; background-position: -2px -2px; }
  /* 文字のかたまり。字の太さ 800。墨の縁（線の幅 0.24em）の外に白い縁（0.40em）を重ね、縁は字の外へ 0.20em。 */
  .part { position: absolute; left: 0; top: 0; font-weight: 800; line-height: 1.1; white-space: nowrap; transform-origin: center; }
  .part.v { writing-mode: vertical-rl; text-orientation: upright; line-height: 1; }
  .part span.w, .part span.o, .part span.f { display: block; }
  .part .w { position: absolute; inset: 0; color: #fff; -webkit-text-stroke: 0.40em #fff; }
  .part .o { position: absolute; inset: 0; color: #1d1f20; -webkit-text-stroke: 0.24em #1d1f20; }
  .part .f { position: relative; color: #fff; }
  .part.em .f { color: #ffd23f; }
  .part i { font-style: normal; }
  /* 助詞は小さく（言葉のかたまりが一目でわかり、大事な語が大きく入る）。 */
  .part i.p { font-size: 0.62em; }
  .part.v i.p { font-size: 0.62em; }
  .objbox { position: absolute; display: flex; align-items: center; justify-content: center; }
  .objbox img.obj { max-width: 100%; max-height: 100%;
    filter: drop-shadow(6px 0 0 #fff) drop-shadow(-6px 0 0 #fff) drop-shadow(0 6px 0 #fff) drop-shadow(0 -6px 0 #fff) drop-shadow(0 16px 18px rgb(0 0 0 / 0.3)); }
  .objbox .face { width: 380px; height: 380px; border-radius: 50%; overflow: hidden; background: #fff8ec; box-shadow: 0 0 0 12px #fff, 0 16px 26px rgb(0 0 0 / 0.25); position: relative; }
  .objbox .face img { position: absolute; width: 560px; left: -80px; top: -40px; }
  .ryopon { position: absolute; left: -12px; top: 320px; height: 320px; filter: drop-shadow(0 10px 16px rgb(0 0 0 / 0.25)); }
  .brand { position: absolute; left: 64px; top: 532px; display: flex; gap: 8px; align-items: center; padding: 4px 8px; border-radius: 999px;
    background: rgb(255 255 255 / 0.96); font-weight: 900; font-size: 22px; line-height: 1; box-shadow: 0 4px 10px rgb(0 0 0 / 0.15); }
  .brand svg { width: 34px; height: 34px; display: block; }
  /* 赤は「いまここ」と「新しい」だけに使う（docs/design-rules.md の 3）。回の番号は墨の札にする。 */
  .brand b { padding: 4px 12px; border-radius: 999px; background: #1d1f20; color: #fff; font-size: 20px; }
</style></head><body>
<script type="module">
  import '@fontsource/m-plus-rounded-1c/900.css';
  import '@fontsource/m-plus-rounded-1c/800.css';
  import { SHOW_NAME, logo } from '/src/engine/ui.ts';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const img = (src, cls) => { const e = el('img', cls); e.src = src; e.alt = ''; return e; };
  const chars = (s) => Array.from(s).length;
  const R = (x, y, w, h) => new DOMRect(x, y, w, h);
  // 安全な範囲: 上下 48px、左右 64px（4px の倍数。docs/design-rules.md の 3 の余白）。
  const SAFE = R(64, 48, 1072, 534);
  const MIN_SIZE = 64;
  const MAX_SIZE = 200;

  /** 区画。lr は物の左右に文字、tb は上下に文字。りょぽんと番組名は左下に固定。 */
  const LAYOUTS = {
    lr: { object: R(380, 60, 460, 512), zones: [{ box: R(64, 48, 328, 264), rotate: -6, vertical: true }, { box: R(848, 48, 288, 532), rotate: 5, vertical: true }] },
    // tb は文字を対角（左上と右下）に置き、物の上下の端に少しかかってよい。
    tb: { object: R(332, 116, 536, 420), zones: [{ box: R(64, 48, 1072, 200), rotate: -4, align: 'start', valign: 'start' }, { box: R(468, 380, 668, 200), rotate: 3, align: 'end', valign: 'end' }] },
    // 文字が 1 つだけの日（題名など）。文字を上に、物をその下に置く。
    one: { object: R(420, 204, 460, 376), zones: [{ box: R(64, 48, 1072, 164), rotate: -3 }] },
  };

  /** 字詰め（em）。M PLUS Rounded 1c には palt（字幅の詰め）が無いので、字ごとに前後を詰める。 */
  const SMALL = 'ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヵヶ';
  function kern(ch) {
    if (SMALL.includes(ch)) return [-0.1, -0.1];
    if (ch === 'ー') return [-0.06, -0.06];
    if ('、。，．'.includes(ch)) return [0, -0.45];
    if ('？！?!'.includes(ch)) return [-0.12, -0.06];
    if ('「『（'.includes(ch)) return [-0.45, 0];
    if ('」』）'.includes(ch)) return [0, -0.45];
    if (ch === '・') return [-0.25, -0.25];
    if (/[ぁ-んァ-ヶ]/.test(ch)) return [-0.03, -0.03];
    return [0, 0];
  }
  /** 小さくする助詞: 漢字・カタカナ・英数字のすぐ後ろの 1 字の助詞と「って」（ひらがなの後ろは語の一部のことが多いので小さくしない）。 */
  const PARTICLES = 'のはがをにへとでもや';
  function particleMask(text) {
    const a = Array.from(text), m = a.map(() => false);
    a.forEach((c, i) => {
      if (!PARTICLES.includes(c) || i === 0) return;
      if (/[一-龠々ァ-ヶー0-9A-Za-z]/.test(a[i - 1])) m[i] = true;
    });
    // 「って」: 語の後ろの「って」を小さく。
    for (let i = 1; i + 1 < a.length; i++) if (a[i] === 'っ' && a[i + 1] === 'て' && /[一-龠々ァ-ヶー]/.test(a[i - 1])) m[i] = m[i + 1] = true;
    // 全部が小さくなる、または大きい字が 2 字より少ないときは小さくしない。
    if (m.filter((x) => !x).length < 2) return a.map(() => false);
    return m;
  }
  const kerned = (text) => {
    const box = el('span');
    const mask = particleMask(text);
    for (const [k, ch] of Array.from(text).entries()) {
      const [s, e] = kern(ch);
      const c = el('i', mask[k] ? 'p' : '', ch);
      c.style.marginInlineStart = s + 'em'; c.style.marginInlineEnd = e + 'em';
      box.append(c);
    }
    return box;
  };

  /** 表記をそろえる（docs/design-rules.md の 7）: 英数字は半角、！？は全角。 */
  const notation = (t) => t.replace(/[０-９Ａ-Ｚａ-ｚ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/!/g, '！').replace(/[?]/g, '？');
  /** 表記の決まりに合わないもの: 句点、！？の重ね、！の多用（盛らない）。 */
  const badNotation = (parts) => parts.some((t) => /。/.test(t) || /[！？]{2,}/.test(t)) || (parts.join('').match(/！/g) ?? []).length > 1;
  /** 文字を区画に分ける: つかみ（決まりに合えば）、題名を助詞で割ったもの、番組名の順。 */
  function partsOf(d) {
    if (Array.isArray(d.hook)) d = { ...d, hook: d.hook.map(notation) };
    const ok = Array.isArray(d.hook) && !badNotation(d.hook) && d.hook.length >= 1 && d.hook.length <= 2 && d.hook.every((l) => chars(l) >= 1 && chars(l) <= 7) && chars(d.hook.join('')) <= 14;
    if (ok) return { source: 'hook', parts: d.hook };
    const head = d.title.split(/と、|、/)[0];
    if (chars(head) <= 7) return { source: 'title', parts: [head] };
    if (chars(head) <= 14) {
      // 真ん中に一番近い助詞の後ろで 2 つに割る。
      const a = Array.from(head); let best = -1;
      a.forEach((c, i) => { if ('のはにがをでともへ'.includes(c) && i > 0 && i < a.length - 1 && i + 1 <= 7 && a.length - i - 1 <= 7 && (best < 0 || Math.abs(i + 1 - a.length / 2) < Math.abs(best + 1 - a.length / 2))) best = i; });
      if (best >= 0) return { source: 'title', parts: [a.slice(0, best + 1).join(''), a.slice(best + 1).join('')] };
    }
    return { source: 'show', parts: ['わくてく', 'たにらじお！'] };
  }

  /** かたまりを区画に収まる一番大きい字で置く。縁（0.12em）も区画に入れる。 */
  function fit(part, zone) {
    let size = MAX_SIZE;
    for (; size >= 44; size -= 4) {
      part.style.fontSize = size + 'px';
      part.style.left = '0px'; part.style.top = '0px';
      part.style.transform = 'rotate(' + (part.classList.contains('v') ? zone.rotate / 2 : zone.rotate) + 'deg)';
      const b = part.getBoundingClientRect(), pad = size * 0.20, box = zone.box;
      // 回したあとの枠で、区画の寄せ（左、右、真ん中）に合わせて置く。縁も区画に入れる。
      const x = zone.align === 'start' ? box.left + pad : zone.align === 'end' ? box.right - pad - b.width : box.left + (box.width - b.width) / 2;
      part.style.left = x - b.left + 'px';
      const y = zone.valign === 'start' ? box.top + pad : zone.valign === 'end' ? box.bottom - pad - b.height : box.top + (box.height - b.height) / 2;
      part.style.top = y - b.top + 'px';
      if (b.width + pad * 2 <= box.width && b.height + pad * 2 <= box.height) break;
    }
    return size;
  }

  let alpha; // 物の絵の不透明な画素（重なりを画素で数えるため）
  /** 切り抜いた絵の透明な余白を落とす。 */
  async function trim(src) {
    const image = new Image(); image.src = src; await image.decode();
    const c = document.createElement('canvas'); c.width = image.width; c.height = image.height;
    const g = c.getContext('2d'); g.drawImage(image, 0, 0);
    const a = g.getImageData(0, 0, c.width, c.height).data;
    let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (a[(y * c.width + x) * 4 + 3] > 16) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1;
    const og = o.getContext('2d'); og.drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height);
    alpha = { w: o.width, h: o.height, data: og.getImageData(0, 0, o.width, o.height).data };
    return o.toDataURL('image/png');
  }
  /** 物が無い日の顔の円。重なりを数えるため、円の形を alpha に入れる。 */
  function circleAlpha() {
    const n = 100, data = new Uint8ClampedArray(n * n * 4);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) data[(y * n + x) * 4 + 3] = (x - 49.5) ** 2 + (y - 49.5) ** 2 <= 50 * 50 ? 255 : 0;
    alpha = { w: n, h: n, data };
  }
  /** 物の絵のうち、枠 b に入る不透明な画素の割合。 */
  function covered(objRect, b) {
    if (!alpha || !b) return 0;
    let all = 0, hit = 0;
    for (let y = 0; y < alpha.h; y += 4) for (let x = 0; x < alpha.w; x += 4) {
      if (alpha.data[(y * alpha.w + x) * 4 + 3] <= 64) continue;
      all++;
      const px = objRect.left + (x / alpha.w) * objRect.width, py = objRect.top + (y / alpha.h) * objRect.height;
      if (px >= b.left && px <= b.right && py >= b.top && py <= b.bottom) hit++;
    }
    return all ? hit / all : 0;
  }

  function check(result, layout) {
    const r = (sel) => document.querySelector(sel)?.getBoundingClientRect();
    const inside = (b) => b && b.left >= SAFE.left - 0.5 && b.top >= SAFE.top - 0.5 && b.right <= SAFE.right + 0.5 && b.bottom <= SAFE.bottom + 0.5;
    const hit = (a, b) => a && b && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    const grow = (b, p) => R(b.left - p, b.top - p, b.width + p * 2, b.height + p * 2);
    const ry = r('.ryopon');
    // 顔の枠（立ち絵の幅の 20〜80%、高さの 28〜62%）と目の高さ（48%）。
    const face = ry && R(ry.left + ry.width * 0.2, ry.top + ry.height * 0.28, ry.width * 0.6, ry.height * 0.34);
    const parts = [...document.querySelectorAll('.part')].map((p, i) => grow(p.getBoundingClientRect(), result.sizes[i] * 0.20));
    const obj = r('.objbox img.obj') ?? r('.objbox .face');
    const brand = r('.brand');
    const problems = [];
    parts.forEach((p, i) => {
      const n = '文字' + (i + 1);
      if (!inside(p)) problems.push(n + 'が安全な範囲の外');
      if (hit(p, face)) problems.push(n + 'が顔に重なる');
      if (hit(p, brand)) problems.push(n + 'が番組名に重なる');
      // 文字が物の絵に重なってよいのは、絵の不透明な画素の 20% まで（端にかかるだけ。白い外縁で分かれる）。
      // 白い外縁は物にかかってよいので、重なりは墨の縁（0.12em）までで数える。
      const ink = grow(p, -result.sizes[i] * 0.08);
      const c = alpha ? covered(obj, ink) : hit(ink, obj) ? 1 : 0;
      if (c > 0.20) problems.push(n + 'が物に重なる（' + Math.round(c * 100) + '%）');
      if (result.sizes[i] < MIN_SIZE) problems.push(n + 'の字が小さい（' + result.sizes[i] + 'px）');
    });
    if (parts.length === 2 && hit(parts[0], parts[1])) problems.push('文字どうしが重なる');
    if (!inside(brand)) problems.push('番組名が安全な範囲の外');
    if (covered(obj, brand) > 0.02) problems.push('物が番組名に重なる');
    if (face && document.querySelector('.ryopon') && covered(obj, face) > 0.02) problems.push('物が顔に重なる');
    if (ry && ry.top + ry.height * 0.48 > SAFE.bottom) problems.push('目が安全な範囲の外');
    return problems;
  }

  /** 1 つの区画の組で描く。文字の向き（横か縦）は、大きく入る方を選ぶ。 */
  async function drawWith(d, p, layoutName, objSrc) {
    const layout = LAYOUTS[layoutName];
    const bg = el('div', 'bg');
    const objbox = el('div', 'objbox');
    Object.assign(objbox.style, { left: layout.object.x + 'px', top: layout.object.y + 'px', width: layout.object.width + 'px', height: layout.object.height + 'px' });
    if (objSrc) objbox.append(img(objSrc, 'obj'));
    else { const f = el('div', 'face'); f.append(img(d.ryopon)); objbox.append(f); circleAlpha(); }
    const brand = el('div', 'brand'); brand.append(logo(), el('span', '', SHOW_NAME));
    if (d.number) brand.append(el('b', '', '第' + d.number + '回'));
    const kids = [bg, objbox];
    if (objSrc) kids.push(img(d.ryopon, 'ryopon'));
    kids.push(brand);
    document.body.replaceChildren(...kids);
    await Promise.all([...document.images].map((i) => i.decode().catch(() => {})));
    await document.fonts.ready;
    const zones = layout.zones;
    const sizes = [], orient = [];
    p.parts.forEach((text, i) => {
      const zone = zones[i];
      const make = (v) => {
        const part = el('div', 'part' + (v ? ' v' : '') + (p.parts.length === 2 && i === 1 ? ' em' : ''));
        const w = kerned(text); w.className = 'w'; const o = kerned(text); o.className = 'o'; const f = kerned(text); f.className = 'f';
        part.append(w, o, f); document.body.append(part); return part;
      };
      let part = make(false), size = fit(part, zone), v = false;
      // 英数字を含む文字は縦書きにしない（縦に積むと数字が読みにくい）。
      if (zone.vertical && chars(text) >= 2 && !/[0-9A-Za-z]/.test(text)) {
        const pv = make(true), sv = fit(pv, zone);
        if (sv > size) { part.remove(); part = pv; size = sv; v = true; } else pv.remove();
      }
      sizes.push(size); orient.push(v ? '縦' : '横');
    });
    // 画像の中の文字は代替テキストにも入れる（docs/design-rules.md の 8。og:image:alt に使う）。
    const alt = p.parts.join(' ') + '（' + SHOW_NAME + (d.number ? ' 第' + d.number + '回' : '') + '）';
    const result = { layout: layoutName, hookSource: p.source, objectSource: objSrc ? 'art' : 'face', sizes, orient, alt };
    result.problems = check(result, layout);
    // 物が文字か顔に重なったら、物を 1 割ずつ（7 割まで）縮めて確かめ直す。
    const obj = objbox.querySelector('img.obj');
    for (let scale = 0.9; obj && scale >= 0.7 - 1e-9 && result.problems.some((q) => q.includes('物に重なる') || q.startsWith('物が顔')); scale -= 0.1) {
      obj.style.maxWidth = obj.style.maxHeight = Math.round(scale * 100) + '%';
      result.objectScale = Math.round(scale * 100) / 100;
      result.problems = check(result, layout);
    }
    return result;
  }

  window.__og = async (d) => {
    document.body.style.setProperty('--day', d.dayColor);
    alpha = undefined;
    const objSrc = d.object ? await trim(d.object) : undefined;
    const objAlpha = alpha;
    const p = partsOf(d);
    // 区画の組は両方試し、決まりを守れて、小さい方の文字が一番大きくなる組を選ぶ。
    const names = p.parts.length === 1 ? ['one'] : ['lr', 'tb'];
    const tried = [];
    for (const n of names) { alpha = objAlpha; tried.push(await drawWith(d, p, n, objSrc)); }
    // 物を縮めた組は、1 割ごとに小さい方の文字 16px 分だけ低く見る（物も大きく見せたい）。
    const score = (t) => (t.problems.length ? 0 : 1e6) + (Math.min(...t.sizes) - Math.round((1 - (t.objectScale ?? 1)) * 160)) * 10 + t.sizes.reduce((a, b) => a + b, 0) / 100;
    const best = tried.reduce((a, b) => (score(b) > score(a) ? b : a));
    if (best !== tried[tried.length - 1]) { alpha = objAlpha; await drawWith(d, p, best.layout, objSrc); }
    best.tried = tried.map((t) => t.layout + ':' + t.sizes.join('/') + (t.problems.length ? '×' + t.problems.join(',') : '○'));
    best.parts = p.parts;
    return best;
  };
  window.__ogReady = true;
</script></body></html>`;

/** 回ごとの共有用の画像のページを出す vite のプラグイン（/__og-episode.html）。 */
export const episodeOgPage = {
  name: 'tani-radio-episode-og',
  configureServer(server) {
    server.middlewares.use('/__og-episode.html', async (req, res) => {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.end(await server.transformIndexHtml(req.url ?? '/__og-episode.html', page));
    });
  },
};

const dataUrl = (file, type) => `data:${type};base64,${readFileSync(file).toString('base64')}`;

/**
 * 共有用の画像を描くタブを開く。serverUrl は episodeOgPage を入れた開発サーバーの頭、charsDir は立ち絵のフォルダ。
 * 返り値の draw({ date, number, title, hook, art }, file) で file に JPEG を書き、描いた結果を返す。
 * art は物の絵（透過 PNG の Buffer。無ければ、りょぽんの顔で描く）。
 * 結果: { alt（og:image:alt に使う文）, parts, hookSource（hook / title / show）, layout, sizes, problems, bytes }
 */
export async function openOgTab(browser, serverUrl, charsDir) {
  const ryopon = dataUrl(join(charsDir, 'ryopon', 'stand.png'), 'image/png');
  const tab = await browser.newPage({ viewport: OG_SIZE, deviceScaleFactor: 1 });
  tab.on('pageerror', (error) => console.error(`共有用の画像のページのエラー: ${error.message}`));
  return {
    async draw({ date, number, title, hook, art }, file) {
      // 回ごとにページを読み直す（前の回の字の大きさや画像を持ち越さない）。
      await tab.goto(`${serverUrl}__og-episode.html`);
      await tab.waitForFunction(() => window.__ogReady, null, { timeout: 30000 });
      const object = art ? `data:image/png;base64,${art.toString('base64')}` : undefined;
      const result = await tab.evaluate((d) => window.__og(d), { date, number, title, hook, object, ryopon, dayColor: dayColor(date) });
      for (const quality of QUALITIES) {
        writeFileSync(file, await tab.screenshot({ type: 'jpeg', quality, clip: { x: 0, y: 0, ...OG_SIZE } }));
        result.bytes = statSync(file).size;
        if (result.bytes <= MAX_BYTES) break;
      }
      if (result.bytes > MAX_BYTES) result.problems.push(`ファイルが大きい（${Math.round(result.bytes / 1024)}KB）`);
      return result;
    },
  };
}

// ---------- コマンドとして使うとき（作り直し） ----------
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2);
  const at = args.indexOf('--chars-dir');
  const charsDir = resolve(at >= 0 ? args[at + 1] : join(ROOT, 'public', '_sample', 'chars'));
  const dirs = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--chars-dir').map((d) => resolve(d));
  if (!dirs.length) {
    console.error('使い方: node tools/episode-og.mjs <回のフォルダ>... [--chars-dir <フォルダ>]');
    process.exit(2);
  }
  // 静止画の道具はエンジンごとに開く（og だけを使うので、エンジンは回のものでよい）。
  const byEngine = new Map();
  for (const dir of dirs) {
    const file = join(dir, 'episode.json');
    if (!existsSync(file)) throw new Error(`${file} がありません`);
    const episode = JSON.parse(readFileSync(file, 'utf8'));
    const list = byEngine.get(episode.engine) ?? [];
    list.push({ dir, file, episode });
    byEngine.set(episode.engine, list);
  }
  for (const [engine, list] of byEngine) {
    const stills = await openStillRenderer(charsDir, engine);
    try {
      for (const { dir, file, episode } of list) {
        mkdirSync(join(dir, 'img'), { recursive: true });
        const share = await stills.og(episode.date, { title: episode.title, number: episode.number, share: episode.share }, dir);
        // 代替テキストを回に持たせる（公開の道具が一覧に写し、Worker が og:image:alt に書く）。
        writeFileSync(file, JSON.stringify({ ...episode, share }, null, 1));
        console.log(`書きました: ${join(dir, 'img', 'og.jpg')}（${share.alt}）`);
      }
    } finally {
      await stills.close();
    }
  }
}
