# 23 ホーム画面に置けるようにする（PWA）

状態: 進行中（2026-11-23 に manifest、Service Worker、ロック画面の表示を入れた。Worker のヘッダーと CSP はデプロイの作業、実機の確認は [19](19-launch-checklist.md)）

スマホのホーム画面に「たにらじお」として置き、アプリのように全画面で開けるようにする。毎朝開く番組なので、ブラウザを開いてURLを探す手間をなくすのがねらい。

## 調べたこと（2026-11-23）

### 置けるようになる条件

- **Chrome（Android、PC）**: HTTPS、manifest に `name` か `short_name`、192px と 512px のアイコン、`start_url`、`display` が `standalone` などであること。Service Worker の fetch の処理は、メニューから入れるだけなら Chrome 108（スマホ）、112（PC）から要らなくなった。ただし、Chrome が自分から「インストール」を勧める表示を出す判定には、今も fetch の処理が要る。
- **iPhone（Safari）**: 共有メニューの「ホーム画面に追加」で置く。iOS 26 からは、どのサイトも既定で「Webアプリとして開く」になった（切り替えは追加の画面で選べる）。アイコンは `apple-touch-icon`、名前は `apple-mobile-web-app-title` を使う。iOS 16.4 から manifest の `id` を読み、同じアプリかどうかの判定に使う。
- ホーム画面の Web アプリは、Safari とは別の保存場所を持つ。Safari の「7日使わないと消える」制限は、ホーム画面のアプリ自身を使った日で数えるので、使っていれば消えない。その代わり、Safari で聞いた位置（続きから再生）はホーム画面のほうには引き継がれない。

### iPhone の全画面表示での音声

- 画面を消したり別のアプリへ移ったりすると音が止まる不具合は、iOS 15.4 で直った（WebKit bug 198277）。ロック画面の操作も出る。
- iOS 26 で、ホーム画面のアプリを閉じて開き直すと `<audio>` が鳴らない不具合が報告されていて、まだ直っていない（WebKit bug 295518）。再生のたびに `src` を入れ直すと鳴るという報告がある。この番組は回を開くたびに `src` を入れ直し、押した操作の中で無音を鳴らしてから渡している（[docs/engine-design.md](../docs/engine-design.md) の「殻とのつなぎ」）ので、当たりにくいはずだが、実機で確かめる。
- ロック画面の操作が、しばらく止めたあとに効かなくなるという報告もある（Apple Developer Forums）。これも実機で確かめる。
- 自動再生の制限はホーム画面でも Safari と同じ。押す操作なしには音を出せない。

### Service Worker の落とし穴

- 音声は Range の要求（途中から読む）で取られ、206 の応答が返る。Service Worker が横取りして置いておくと、シークできなくなったり、途中までの音声を置いてしまったりする。音声には手を出さず、ブラウザにそのまま任せるのが一番安全。
- 一度置いたものをずっと返すと、非公開にした回が端末に残り続ける。各回のフォルダには手を出さない。
- Service Worker のファイル自体の更新の確認は、既定で HTTP のキャッシュを通らない（ブラウザがバイト単位で比べる）。それでも `/sw.js` には `Cache-Control: no-cache` を付けておく。
- Cloudflare Workers の静的アセットは、既定で `Cache-Control: public, max-age=0, must-revalidate` と ETag を付ける。`_headers` ファイルで変えられるが、Worker のコードが返した応答には効かない。

### プッシュ通知（「朝8時に新しい回が届きました」）

- **Android の Chrome**: ホーム画面に置かなくても、許可をもらえば届けられる。
- **iPhone**: iOS 16.4 から。ホーム画面に置いたアプリだけで、許可を求めるのは押す操作の中だけ。`display` は `standalone` が要る。
- **費用**: 送信は各ブラウザの配信サービス（Apple、Google、Mozilla）が無料で受ける。こちらで要るのは、購読の情報（送り先の URL と鍵）の保存と、VAPID の署名とペイロードの暗号化（RFC 8291）をして送ること。Workers の無料枠で、Cron Triggers は5つまで、1回の要求で外への要求は50まで、CPU は10ミリ秒まで。保存は D1 か KV の無料枠に収まる。予算の中でできる。
- **手間**: 購読と解除の口、送信の処理（Cron か、毎朝の生成の最後に呼ぶ）、通知を受ける Service Worker の `push` と `notificationclick` を作る。購読が50件を超えたら、1回の要求に収まらないので分けて送る。今回は調べただけで入れていない。

### 出典

- [Revisiting Chrome's installability criteria](https://developer.chrome.com/blog/update-install-criteria)（Chrome 108 と 112 で fetch の処理が要らなくなった）
- [What does it take to be installable?](https://web.dev/articles/install-criteria)（Chrome の条件）
- [News from WWDC25: WebKit in Safari 26 beta](https://webkit.org/?p=16993)（iOS 26 でホーム画面に追加したサイトが Web アプリとして開く）
- [Web Push for Web Apps on iOS and iPadOS](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)（iOS 16.4 のプッシュ通知と manifest の `id`）
- [Full Third-Party Cookie Blocking and More](https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/)（ホーム画面のアプリの保存の扱い）
- [WebKit bug 198277](https://bugs.webkit.org/show_bug.cgi?id=198277)（全画面表示で裏に回ると音が止まる。iOS 15.4 で修正）
- [WebKit bug 295518](https://bugs.webkit.org/show_bug.cgi?id=295518)（iOS 26 で開き直すと `<audio>` が鳴らない。未修正）
- [iOS Audio Lockscreen Problem in PWA](https://developer.apple.com/forums/thread/762582)（ロック画面の操作が効かなくなる報告）
- [Serving cached audio and video](https://developer.chrome.com/docs/workbox/serving-cached-audio-and-video)（Range の要求と 206）
- [The service worker lifecycle](https://web.dev/articles/service-worker-lifecycle)（更新の確認と HTTP のキャッシュ）
- [MediaSession: setPositionState()](https://developer.mozilla.org/en-US/docs/Web/API/MediaSession/setPositionState)
- [Cloudflare Workers: Headers（静的アセット）](https://developers.cloudflare.com/workers/static-assets/headers/)、[Limits](https://developers.cloudflare.com/workers/platform/limits/)
- [RFC 8291 Message Encryption for Web Push](https://www.rfc-editor.org/rfc/rfc8291)

## 決まっていること

- **manifest**（`public/manifest.webmanifest`）: `id` と `start_url` と `scope` は `/`、`display` は `standalone`、地とテーマの色はサイトの地の色 `#f2f2f0`。アイコンは `npm run icons` で作る 192px と 512px の PNG を、`any` と `maskable` の両方に使う（地まで塗った正方形で、マークは中央62%なので丸く切り抜かれても欠けない）。細い線のファビコン（`favicon.svg`）はアプリのアイコンに選ばれないよう manifest から外した。
- **Service Worker**（`public/sw.js`、手書き。ライブラリは使わない）。`src/site/pwa.ts` から登録し、`src/main.ts` の頭で呼ぶ。開発中（`npm run dev`）は登録しない。

  | 要求 | 扱い |
  |---|---|
  | 殻のページ（`/`、`/ep/<日付>/`） | まずネット。つながらないときだけ置いておいた `/` を返す。`/` が取れたら置き直す |
  | `/assets/`（Vite のハッシュ付きのファイル） | 置いてあればそれを使う。なければネットから取って置く。入れるときに殻が最初に読む JS と CSS を置く |
  | `episodes.json` | まずネット。つながらないときだけ前に取ったものを返す。404 なら置いたものを消す |
  | 音声、Range の要求 | 手を出さない |
  | 各回のフォルダ（`episode.json`、画像）、`/engine/`、`/chars/` | 手を出さない（非公開にした回を残さないため。HTTP のキャッシュに任せる） |
  | その回だけの仕掛けの枠（`/custom-frame-v1.html`）、ほかのサイト、GET 以外 | 手を出さない |

- **置き場所の名前と更新**: 登録するとき、殻のページに書かれた `/assets/` のファイル名から作った印を `/sw.js?build=<印>` として渡す。デプロイで JS か CSS が変わると印が変わり、新しい Service Worker が入る。新しい版は、開いているタブがなくなってから動き出し（`skipWaiting` はしない。古いタブが読みかけのファイルを失わないように）、動き出したら古い置き場所を消す。殻のページは毎回まずネットから取るので、更新を知らせるボタンは要らない。
- **やめるとき**: `/sw.js` の中身を、置き場所を消して `self.registration.unregister()` を呼ぶだけのものに差し替えて配る。`/sw.js` を消して 404 にするだけでも、次の更新の確認で登録が外れる。
- **つながらないとき**: 殻とアーカイブ（前に取った一覧）は出る。回を開こうとすると「つながっていません」の面を出す（`src/site/shell.ts`）。音声を端末に置いて聞けるようにはしない。
- **ロック画面**（`src/engine/player.ts`、Media Session）: 番組名、回のタイトル、回と日付、絵はサイトのアイコン。再生、一時停止、10秒戻る・進む（端末が秒数を指定すればそれに従う）、位置を指定して移る、前後のコーナー。再生位置のバーと再生中かどうかを、再生、一時停止、シーク、速度の変更のたびに伝える。回を閉じたら片付ける（次の回を開いてから前の回を閉じるので、まだその回のときだけ）。

## Worker で付けるもの（デプロイの作業、[16](16-cloudflare-and-domain.md) 以降）

- `/sw.js`: 静的アセットとして本物のファイルを返す（殻のページを返さない）。`Content-Type: text/javascript`、`Cache-Control: no-cache`。サイトの頭に置くので `Service-Worker-Allowed` は要らない。
- `/manifest.webmanifest`: `Content-Type: application/manifest+json`。
- `/assets/*`: `Cache-Control: public, max-age=31536000, immutable`（ファイル名にハッシュが付く）。
- `/` と `/ep/<日付>/`（殻）: `Cache-Control: no-cache`（既定の `max-age=0, must-revalidate` でもよい）。
- `/episodes.json`: `Cache-Control: no-cache` か、長くても `max-age=60`。毎朝変わり、非公開の切り替えもすぐ効かせたい。
- `/ep/<日付>/`の中身: 書き換えないが、非公開にすることがあるので `immutable` にはしない。端末の HTTP キャッシュに残る長さが、非公開にしたあとも見えうる長さになる（下の「本人の判断が要ること」）。
- CSP: ページ全体の案の `worker-src 'none'` を `worker-src 'self'` に変える（[docs/engine-design.md](../docs/engine-design.md) の案は直した）。`manifest-src` は `default-src 'self'` で足りる。その回だけの仕掛けの枠の CSP（`default-src 'none'`、Worker は不可）はそのまま。
- 開発中の `index.html` の `data-episodes` と `data-episode-base` は本番では省く（今のビルドには残る）。残っていても Service Worker は `.../episodes.json` で終わる要求を同じに扱う。

## やること

- [x] 置ける条件、iPhone の音声の不具合、Service Worker の落とし穴、プッシュ通知を調べる
- [x] manifest に `id`、`dir`、`categories` を足し、アイコンの `purpose` を分ける
- [x] Service Worker を書き、本番のビルドでだけ登録する
- [x] ロック画面の絵、位置を指定して移る操作、再生位置のバー、閉じたときの片付けを足す
- [x] つながらないときに回を開いたら「つながっていません」と出す
- [x] 画面なしの Chrome で確かめる（`npm run build` のあと `npx vite preview`。登録、manifest にエラーなし、インストールの条件にエラーなし、2回目からは殻と `/assets/` が Service Worker から出る、音声は 206 で Service Worker を通らずシークできる、つながらないときに `/` と `/ep/<日付>/` が開く、印を変えると新しい版に入れ替わって古い置き場所が消える）
- [ ] Worker に上のヘッダーと CSP を付ける
- [ ] 本番の URL で、Chrome の DevTools の Application から manifest と Service Worker を確かめる
- [ ] 実機で確かめる（[19](19-launch-checklist.md)）。iPhone: ホーム画面に追加、全画面で開く、画面を消しても続く、ロック画面の表示と操作、アプリを閉じて開き直しても鳴る（iOS 26 の不具合）。Android: インストール、ロック画面の操作、アイコンの切り抜き

## 本人の判断が要ること

- **プッシュ通知を入れるか**: 予算の中でできるが、購読の保存と送信を Worker に足す。iPhone ではホーム画面に置いた人だけ。入れるなら、通知の文面と時刻（生成と公開が終わったとき）、許可を求めるボタンの置き場所を決める。
- **各回の中身を端末に残す長さ**: 非公開にしたあと、すでに開いた人の端末に残りうる長さ。案は `episode.json` と画像が `max-age=3600`、音声が `max-age=86400`（どれも ETag 付き）。Cloudflare の配信網のキャッシュは、非公開にするときに消す手順を [09](09-generation-pipeline.md) に入れる。
- **つながらなくても番組を聞けるようにするか**: 今はしない。1回の音声が約10MBあり、端末の容量と、非公開にした回を消す仕組みが要る。
- **インストールを勧めるボタンを出すか**: 今は出さない（Chrome の `beforeinstallprompt` は Android と PC だけで、iPhone は共有メニューから手で追加する）。出すなら、メニューの中に「ホーム画面に追加」の説明を置く案。
- **ダークのときの上端の色**: `theme-color` はライトの地の色だけ。アーカイブとメニューはダークにも対応しているので、`media="(prefers-color-scheme: dark)"` 付きの `theme-color` を足すか（番組の画面はライトのまま）。

## 完了条件

本番の URL で、iPhone と Android のホーム画面に置け、全画面で開いて番組を最後まで聞け、ロック画面から操作できる。非公開にした回が、つながっている端末では見えなくなる。
