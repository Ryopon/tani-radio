/**
 * ホーム画面に置いたときの Service Worker（public/sw.js）を登録する。決まりは tasks/23-pwa.md。
 * 開発中（npm run dev）は登録しない。置いておいた古いファイルで開発中の画面が変わらなくなるため。
 * 書体などをあとから読み込むと <link> が増えるので、それより前（src/main.ts の頭）で呼ぶ。
 */
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const url = `/sw.js?build=${buildId()}`;
  const register = (): void => {
    navigator.serviceWorker.register(url, { scope: '/', updateViaCache: 'none' }).catch(() => {
      /* 登録できなくても、サイトはそのまま使える */
    });
  };
  // 最初の表示の読み込みと取り合わないよう、ページを読み終えてから登録する。
  if (document.readyState === 'complete') register();
  else addEventListener('load', register, { once: true });
}

/**
 * このビルドの印。殻のページに書かれた /assets/ のファイル名（中身のハッシュ付き）から作る。
 * 印が変わると Service Worker の登録先の URL が変わり、新しい版に入れ替わって古い置き場所を消す。
 */
function buildId(): string {
  const names = [...document.querySelectorAll<HTMLScriptElement | HTMLLinkElement>('script[src], link[rel="stylesheet"], link[rel="modulepreload"]')]
    .map((el) => new URL(el instanceof HTMLScriptElement ? el.src : el.href, location.href).pathname)
    .filter((path) => path.startsWith('/assets/'))
    .sort()
    .join('|');
  // FNV-1a（32ビット）。印として区別できれば足りる。
  let hash = 0x811c9dc5;
  for (let i = 0; i < names.length; i++) {
    hash ^= names.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}
