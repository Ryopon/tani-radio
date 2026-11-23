# 16 Cloudflareアカウントとドメインの設定

状態: 進行中（2026-11-23、β版を公開した。`https://tani-radio.gohanokawari.com/` で第1回が再生できる。HSTS と、無人で公開するための API トークンが残り）

## 決まっていること

- Cloudflareアカウントを新規に作る。
- ドメインは、お名前.comで取得済みのものを使う。

## 前提

Workerに独自ドメインを割り当てるには、そのドメインのDNSをCloudflareで管理する必要がある。ドメインの登録はお名前.comのままで、ネームサーバーだけをCloudflareに向ける。

そのドメインをメールや別のサイトで使っている場合は、既存のDNSレコードをCloudflareへ移す必要がある。Cloudflareが自動で読み込むが、漏れがないか確認する。

## 決定事項（2026-11-12）

- 番組のURLは `tani-radio.gohanokawari.com`。
- `gohanokawari.com` は他の用途で使っていない。既存DNSレコードの移行は不要。
- Cloudflareに追加するのは親ドメインの `gohanokawari.com`。ネームサーバーをCloudflareに向けるので、今後このドメインのDNSはCloudflareで管理することになる。

## β版の範囲（2026-11-23）

- おたよりは止める（[11](11-otayori.md)）。D1 と Turnstile はβ版では作らない。
- その回だけの仕掛け（`custom`）は作らない（[09](09-generation-pipeline.md)。脆弱性の審査で、静的チェックを抜ける書き方が見つかったため）。
- これまで試しに作った回（`episodes/` にある 2026-11-17 などの回）は公開しない。公開するのは、β版の初回（紹介の回、`local/scripts/beta-intro.script.json`）とそれ以降だけ。
  - 初回の前に `local/history.json` を `local/history-prebeta.json` に移して、記録を空から始める（番号を第1回から振り直すため）。試しの回の `episodes/` も `local/prebeta/` などに移し、公開の処理が拾わないようにする。
  - 2026-11-23 に済ませた。試しの回は `local/prebeta/episodes/`、記録は `local/history-prebeta.json`。初回（第1回、2026-11-23、2分32秒）を本番の形で作り、`check-episode --publish` と手元の Worker で確かめた。
- PWA の対応を入れてからデプロイする（[23](23-pwa.md)）。

## 作りの全体（β版）

| 置き場所 | 中身 | キャッシュ |
|---|---|---|
| Worker の静的アセット | `npm run build` の `dist/`（殻、`/assets/*`、`/custom-frame-v1.html`、アイコン、マニフェスト）。ビルドが `public/_sample/` を除く（`vite.config.ts`） | 殻は `no-cache`、`/assets/*` は `max-age=31536000, immutable` |
| R2 | `/episodes.json`、`/ep/<日付>/`（`episode.json`、`audio.mp3`、`img/*`）、`/chars/<ハッシュ>/`（キャラクター素材とリグ、記号の素材） | `episodes.json` は `max-age=60`、各回とハッシュ付きフォルダは長め |
| Worker のコード | `/`、`/ep/<日付>/` に殻を返す。`/episodes.json` と `/ep/*`、`/chars/*` を R2 から返す（Range 対応）。全応答にヘッダーを付ける | — |

- エンジンを回ごとに固定する仕組み（`/engine/<ハッシュ>/`。[engine-design.md](../docs/engine-design.md)）は、β版では作らない。殻と番組の画面は同じ版のコードで動く。β版の間にエンジンを変えるときは、過去回が再生できるかを通し再生テストで確かめる。
- 置き場の形: R2 のキーと同じ形で `local/site/` に並べる（`chars/<ハッシュ>/chars/{ryopon,mui}/`、`chars/<ハッシュ>/emotes/`、`ep/<日付>/`、`episodes.json`）。
- 費用: Workers の無料枠（1日10万リクエスト）と R2 の無料枠（保存10GB、転送料なし）に収まる見込み。1回分の音声と画像を合わせて10MB前後なら、1年で4GB弱。

## Worker が付けるヘッダー（2026-11-23 の脆弱性の審査から）

- **殻のページ**（`/`、`/ep/<日付>/`）の CSP: `default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; font-src 'self' data:; connect-src 'self'; manifest-src 'self'; worker-src 'self'; frame-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`
  - `style-src` に `'unsafe-inline'` が要るかは、本番の URL で確かめる（ロゴの style 属性はクラスに移した。JS からの `el.style` は CSP の対象外）。
  - `worker-src 'self'` は PWA の Service Worker のため（[23](23-pwa.md)）。
  - `font-src data:` は Vite が小さなフォントを埋め込む場合のため。要らなければ外す。
- **枠のページ**（`/custom-frame-v1.html`）: 殻の CSP は付けず、meta と同じ CSP に `sandbox allow-scripts; frame-ancestors 'self'` を足したものだけ（[engine-design.md](../docs/engine-design.md) の「隔離のしかた」）。β版では仕掛けを使わないが、ファイルは残る。
- **全応答**: `X-Content-Type-Options: nosniff`、`Referrer-Policy: strict-origin-when-cross-origin`、`X-Robots-Tag: noindex, nofollow`、`Cross-Origin-Opener-Policy: same-origin`、`Cross-Origin-Resource-Policy: same-origin`、`Permissions-Policy: camera=(), microphone=(), geolocation=(), usb=(), payment=()`。HSTS は Cloudflare の設定で有効にする。
- **R2 から返すもの**: 同じオリジンから返し、CORS のヘッダーは付けない。HTML 以外には `Content-Security-Policy: default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; sandbox` を付ける（SVG を直接開かれても、サイトの権限でスクリプトが動かないように）。`custom/*.js` は `text/plain` で返す。音声は Range リクエストに対応する。
- **非公開の回**: `episodes.json` で `public: false` の回は、Worker が `/ep/<日付>/*` そのものを 404 にする（今は画面の側で一覧から外しているだけで、URL を推測すれば読める）。
- **回ごとの共有画像**（[18](18-site-shell.md)）: タイトルなどを殻に差し込むときは HTMLRewriter の `setAttribute` を使い、文字列をつなげない。
- **削除の依頼**: 回を非公開にしたら、Cloudflare のキャッシュをその回の URL で消す（purge）。手順を公開の道具に入れる。

## 秘密情報

- wrangler の API トークンは、リポジトリ直下の `.env`（`.gitignore` 済み）に `CLOUDFLARE_API_TOKEN` と `CLOUDFLARE_ACCOUNT_ID` で置く（2026-11-23。`tools/publish.mjs` が読んで wrangler に渡す。`.dev.vars` は Worker の手元の実行に渡るので使わない）。リポジトリには入れない。
- Discord の告知の Webhook の URL も、同じ `.env` に `DISCORD_WEBHOOK_URL` で置く（2026-11-23。URL を知っていれば誰でもそのチャンネルに書けるので、トークンと同じに扱う）。
- 公開だけなら、R2 の番組のバケットへの書き込みがあればよい（Worker のデプロイは手で `wrangler login` のログインで行う）。
- 権限は、そのアカウントの Workers の編集と、番組のバケットの R2 の読み書きだけにする。毎朝の生成の AI が動く環境では、公開の道具だけがトークンを使い、AI にトークンを読ませない（公開の道具は、チェックに合格した回のフォルダだけを上げる）。

## やること（本人の作業）

アカウント作成とネームサーバー変更は本人が行う。

- [x] Cloudflareアカウントを作る（2段階認証を有効にする）
- [x] Cloudflareにドメイン `gohanokawari.com` を追加する（Free プラン）
- [x] お名前.comでネームサーバーをCloudflare指定の2つに変更する（2026-11-23、反映を確かめた）
- [x] R2を有効にする（2026-11-23、`wrangler r2 bucket list` が通ることを確かめた）
- [x] `npx.cmd wrangler login` でログインする（2026-11-23。無人で公開するときの API トークンは、スケジュールに公開を入れるときに発行する）
- [ ] SSL/TLS が「フル（厳密）」、「常に HTTPS を使用」がオンになっているか確かめる
- [ ] 「エッジ証明書」の最小 TLS バージョンを 1.2 にする（1.0 と 1.1 は廃止済み。今のブラウザはどれも 1.2 以上に対応）。TLS 1.3 はオンのまま
- [ ] 予算の通知を設定する（請求が発生したら知らせる）

## やること（Claude Code側）

本人の作業のあと、本人に確かめながら進める（デプロイは公開の作業なので、各段階で確認をとる）。

- [x] `wrangler.jsonc` と Worker のコード（`worker/index.js`）を書く。殻と静的アセット、R2 の配信、Range、ETag、ヘッダー、非公開の回の 404、`X-Robots-Tag`（2026-11-23）
- [x] Worker を手元（`wrangler dev`、`.claude/launch.json` の `worker`）で動かして確かめる（2026-11-23。各 URL の応答とヘッダー、Range の 206 と 416、ETag の 304、POST の 405、アーカイブから回を開いて再生、キャラクター素材、Service Worker の登録、CSP 違反なし、非公開にした回の 404）
- [x] R2 バケット `tani-radio` を作る（2026-11-23。R2 を有効にしたときに作られていた `taniradio` バケットと、それを `tani-radio.gohanokawari.com` で直接公開する設定は、本人が消した。バケットを直接公開すると Worker のヘッダーと非公開の 404 を通らないので、使わない）
- [x] 公開の道具を作る（`tools/publish.mjs`）: `check-episode.mjs --publish` に合格した回だけを R2 に上げ、`episodes.json` を最後に更新し、記録の `status` を `published` にする。`--unpublish` で非公開。`--local` で手元の R2 に上げて試せる。Worker の応答は Cloudflare の配信網にキャッシュしないので、非公開にするときの purge は要らない
- [x] 生成ツールの書き出しを本番の素材の URL に向ける（`tools/site-assets.mjs` が `local/site/chars/<ハッシュ>/` に素材を置き、`tools/daily.mjs make` が `--chars-url /chars/<ハッシュ>/chars/` などを渡す）
- [x] Worker に `tani-radio.gohanokawari.com` を割り当てる（Custom Domain。2026-11-23、`npx wrangler deploy`）
- [x] 本番の URL で確かめる（2026-11-23。各 URL の応答とヘッダー、http から https への転送、音声の 206、公開していない回の 404、ブラウザでアーカイブから第1回を開いて再生、キャラクター素材、Service Worker の登録、CSP 違反なし。ただし Cloudflare の Web Analytics が自動で差し込むスクリプトを CSP が止めている。下の「本人の判断が要ること」）
- [ ] 本番の URL で、ヘッダーと CSP を確かめる（securityheaders.com などで見るのは本人の判断）

## 本人の判断が要ること

- **Cloudflare の Web Analytics**: 切る（2026-11-23、本人の判断）。ゾーンの設定で、ページに `static.cloudflareinsights.com` のスクリプトが自動で差し込まれ、CSP で止まっていた（番組は動くが、コンソールにエラーが出る）。ダッシュボードの Web Analytics で自動の設定を切る（本人の作業）。
- **HSTS**: 本番の表示を確かめたので、SSL/TLS の「エッジ証明書」で有効にしてよい（max-age は短めから）。

## 完了条件

番組用のURLでβ版の初回が再生でき、ローカルから公開の道具1回で新しい回を足せる。
