// 番組の画面の CSS は、エンジンが自分の shadow root に付ける（src/engine/player.ts）。殻は自分の分だけを読む。
import './site/base.css';
import './site/site.css';
import { registerServiceWorker } from './site/pwa';
import { startSite } from './site/shell';

// ホーム画面に置いたとき用。書体の読み込みでページの <link> が増える前に呼ぶ（src/site/pwa.ts）。
registerServiceWorker();

// 書体は殻が読み込み、固定したエンジンもこれを使う（shadow root の中からも document の書体が使える）。
// 族と太さと字の範囲は、殻とエンジンのつなぎの約束なので減らさない（docs/engine-design.md）。
// 書体はどれも SIL Open Font License。日本語の書体は字の範囲ごとに分けたファイルで、画面に出た字の分だけ読み込まれる。
// 字の範囲の一覧だけでも大きいので、後から読み込んで最初の表示を待たせない（届くまでは端末の書体で出す）。
void Promise.all([
  import('@fontsource/m-plus-rounded-1c/500.css'),
  import('@fontsource/m-plus-rounded-1c/800.css'),
  import('@fontsource/ibm-plex-mono/latin-400.css'),
  import('@fontsource/ibm-plex-mono/latin-500.css'),
  import('@fontsource/ibm-plex-sans-jp/700.css'),
]).catch(() => {});

const root = document.getElementById('app');
if (!root) throw new Error('#app が見つかりません');
const { episodes = '/episodes.json', episodeBase = '/ep/', devEngine } = document.body.dataset;
startSite(root, { episodes, episodeBase, devEngine: devEngine !== undefined });
