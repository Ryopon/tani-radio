# 16 Cloudflareアカウントとドメインの設定

状態: 進行中（2026-11-23、β版の公開に向けた作業計画を書いた。アカウント作成とネームサーバー変更は本人の作業待ち）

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
- PWA の対応を入れてからデプロイする（[23](23-pwa.md)）。

## 作りの全体（β版）

| 置き場所 | 中身 | キャッシュ |
|---|---|---|
| Worker の静的アセット | `npm run build` の `dist/`（殻、`/assets/*`、`/custom-frame-v1.html`、アイコン、マニフェスト）。ビルドが `public/_sample/` を除く（`vite.config.ts`） | 殻は `no-cache`、`/assets/*` は `max-age=31536000, immutable` |
| R2 | `/episodes.json`、`/ep/<日付>/`（`episode.json`、`audio.mp3`、`img/*`）、`/chars/<ハッシュ>/`（キャラクター素材とリグ、記号の素材） | `episodes.json` は `max-age=60`、各回とハッシュ付きフォルダは長め |
| Worker のコード | `/`、`/ep/<日付>/` に殻を返す。`/episodes.json` と `/ep/*`、`/chars/*` を R2 から返す（Range 対応）。全応答にヘッダーを付ける | — |

- エンジンを回ごとに固定する仕組み（`/engine/<ハッシュ>/`。[engine-design.md](../docs/engine-design.md)）は、β版では作らない。殻と番組の画面は同じ版のコードで動く。β版の間にエンジンを変えるときは、過去回が再生できるかを通し再生テストで確かめる。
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

- wrangler の API トークンは、生成用の PC の環境変数か `.dev.vars`（`.gitignore` 済み）に置く。リポジトリには入れない。
- 権限は、そのアカウントの Workers の編集と、番組のバケットの R2 の読み書きだけにする。毎朝の生成の AI が動く環境では、公開の道具だけがトークンを使い、AI にトークンを読ませない（公開の道具は、チェックに合格した回のフォルダだけを上げる）。

## やること（本人の作業）

アカウント作成とネームサーバー変更は本人が行う。

- [ ] Cloudflareアカウントを作る（2段階認証を有効にする）
- [ ] Cloudflareにドメイン `gohanokawari.com` を追加する（Free プラン）。読み込まれたDNSレコードを確認する
- [ ] お名前.comでネームサーバーをCloudflare指定の2つに変更する（反映に数時間〜1日）
- [ ] R2を有効にする（支払い方法の登録を求められる。無料枠の中なら請求は0円）
- [ ] wrangler 用のAPIトークンを発行し、ローカルに設定する（権限は上の「秘密情報」。発行の画面は本人が操作する）
- [ ] 予算の通知を設定する（請求が発生したら知らせる）

## やること（Claude Code側）

本人の作業のあと、本人に確かめながら進める（デプロイは公開の作業なので、各段階で確認をとる）。

- [ ] `wrangler.toml` と Worker のコード（`worker/`）を書く。殻と静的アセット、R2 の配信、Range、ヘッダー、非公開の回の 404、`X-Robots-Tag`
- [ ] Worker をローカル（`wrangler dev`）で動かし、通し再生テスト（`tools/playthrough.mjs`）を本番と同じヘッダーのもとで通す
- [ ] R2 バケットを作る（例: `tani-radio`）
- [ ] 公開の道具を作る（`tools/publish.mjs`）: `check-episode.mjs --publish` に合格した回だけを R2 に上げ、`episodes.json` を更新し、記録の `status` を `published` にする。非公開化（`public: false` と purge）も同じ道具で行う
- [ ] 生成ツールの書き出しを本番の素材の URL（`/chars/<ハッシュ>/`）に向ける（`--chars-url`、`--emotes-url`）。キャラクター素材をハッシュ付きのフォルダで R2 に上げる
- [ ] Worker に `tani-radio.gohanokawari.com` を割り当てる（Custom Domain）
- [ ] 本番の URL で通し再生テストを1回通す（[19](19-launch-checklist.md)）
- [ ] 本番の URL で、ヘッダーと CSP を確かめる（securityheaders.com などで見るのは本人の判断）

## 完了条件

番組用のURLでβ版の初回が再生でき、ローカルから公開の道具1回で新しい回を足せる。
