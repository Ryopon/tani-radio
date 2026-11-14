import './style.css';
import { startApp } from './app';
import type { Episode } from './types';

const SUPPORTED_SCHEMA = 1;

// 書体はどれも SIL Open Font License。日本語の書体は字の範囲ごとに分けたファイルで、画面に出た字の分だけ読み込まれる。
// 字の範囲の一覧だけでも大きいので、後から読み込んで最初の表示を待たせない（届くまでは端末の書体で出す）。
void Promise.all([
  import('@fontsource/m-plus-rounded-1c/500.css'),
  import('@fontsource/m-plus-rounded-1c/800.css'),
  import('@fontsource/ibm-plex-mono/latin-400.css'),
  import('@fontsource/ibm-plex-mono/latin-500.css'),
  import('@fontsource/ibm-plex-sans-jp/700.css'),
]).catch(() => {});

async function boot(): Promise<void> {
  const root = document.getElementById('app');
  if (!root) throw new Error('#app が見つかりません');
  const base = new URL(document.body.dataset.episode ?? './', location.href);
  const response = await fetch(new URL('episode.json', base));
  if (!response.ok) throw new Error(`episode.json を読めませんでした（${response.status}）`);
  const episode = (await response.json()) as Episode;
  if (episode.schema !== SUPPORTED_SCHEMA) throw new Error(`対応していない形式です（schema ${episode.schema}）`);
  document.title = `${episode.title} | 谷ラジオ`;
  const { archive, episodes } = document.body.dataset;
  await startApp(root, episode, base, { archive, episodes });
}

boot().catch((error: unknown) => {
  console.error(error);
  const message = document.createElement('p');
  message.className = 'fatal';
  message.textContent = `番組を読み込めませんでした。${error instanceof Error ? error.message : ''}`;
  document.body.replaceChildren(message);
});
