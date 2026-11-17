// その回だけの仕掛け（custom/*.js）の、公開前の静的チェック。台本チェックと形式チェックの両方で使う。
//
// 仕掛けは sandbox 付きの iframe で動くので、ここで止められなくても外へは出にくい。ここは、AI の書き間違いや
// ニュース記事・おたよりに仕込まれた素朴な誘導を早めに落とすための、多層の守りの一つ（難読化すれば破れる）。
// 守りの本体は src/engine/custom.ts と public/custom-frame-v1.html。誤検出で正当な仕掛けが書けなくならないよう、
// 普通の変数名と重なりやすい語（top、frames、history など）は見ない。
// 落ちた仕掛けは、生成ツールが外して警告を出し、番組は仕掛けなしで作る（壊れても番組本体は止まらない）。

/** 仕掛け1つの大きさの上限（バイト）。 */
export const CUSTOM_MAX_BYTES = 64 * 1024;
/** 台本に書く仕掛けのファイル名の形。episode.json では custom/ を付けたもの。 */
export const CUSTOM_NAME = /^[a-z0-9][a-z0-9-]*\.js$/;
export const CUSTOM_MODULE = /^custom\/[a-z0-9][a-z0-9-]*\.js$/;
/** 舞台の大きさ（src/engine/stage-size.ts と同じ値）。 */
export const STAGE = { width: 1000, height: 1234 };

/** 舞台の中の [x, y, 幅, 高さ] か。 */
export function isStageRect(r) {
  return Array.isArray(r) && r.length === 4 && r.every((v) => Number.isFinite(v)) && r[0] >= 0 && r[1] >= 0 && r[2] > 0 && r[3] > 0 && r[0] + r[2] <= STAGE.width && r[1] + r[3] <= STAGE.height;
}

const FORBIDDEN = [
  [/\bimport\s*[\s({*'"`]|\bimport\s*\./, 'import（ほかのファイルを読み込めない。1ファイルで書く）'],
  [/\b(eval|Function)\s*\(|\bnew\s+Function\b/, 'eval や Function（文字列をコードとして動かせない）'],
  [/\b(fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|RTCPeerConnection|webkitRTCPeerConnection|RTCDataChannel)\b/, '通信の機能'],
  [/\b(Worker|SharedWorker|serviceWorker|ServiceWorker|Worklet)\b/, 'Worker'],
  [/\b(localStorage|sessionStorage|indexedDB|caches)\b|\bdocument\s*\.\s*cookie\b/, '保存の機能'],
  [/\blocation\b|\bnavigator\b|\bopener\b|\bhistory\s*\.\s*(pushState|replaceState|back|forward|go)\b/, 'ページの移動や端末の情報'],
  [/\b(window|self|globalThis|parent)\s*(\.|\[)|\b(defaultView|ownerDocument|contentWindow|contentDocument)\b/, 'window や親の画面'],
  [/\.\s*constructor\b|\[\s*['"`]constructor['"`]\s*\]|__proto__|\bReflect\b|\bProxy\b|\bwith\s*\(/, '言語の抜け道になりやすい機能'],
  [/\bwindow\s*\.\s*open\b|\bpostMessage\b|\bdocument\s*\.\s*(write|writeln|domain)\b/, 'ポップアップやメッセージ'],
  [/<\s*(script|iframe|object|embed|link|meta|base|form|a)\b|createElement\s*\(\s*['"`](script|iframe|object|embed|link|meta|base|form|a)['"`]/i, 'スクリプト、別の枠、リンクを作る要素'],
  [/['"`(]\s*(javascript|data|blob)\s*:|url\(\s*['"]?(javascript|data|blob)\s*:/i, 'javascript: などの URL'],
  [/['"`(]\s*(https?:)?\/\/[a-z0-9-]+(\.[a-z0-9-]+)+/i, '外の URL'],
];

/** 仕掛けのソースを確かめ、問題を日本語で返す（空なら合格）。 */
export function checkCustomSource(source) {
  const problems = [];
  if (Buffer.byteLength(source, 'utf8') > CUSTOM_MAX_BYTES) problems.push(`${CUSTOM_MAX_BYTES / 1024}KB を超えています`);
  if (!/\bexport\s+default\b/.test(source)) problems.push('export default { mount, update, unmount } がありません');
  for (const [pattern, what] of FORBIDDEN) {
    const found = pattern.exec(source);
    if (found) {
      const line = source.slice(0, found.index).split('\n').length;
      problems.push(`${line}行目: 使えないもの（${what}）があります: ${found[0].trim().slice(0, 40)}`);
    }
  }
  return problems;
}
