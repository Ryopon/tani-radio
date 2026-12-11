# 毎朝の生成の手順

状態: 案（2026-11-17）。本人の確認待ち（[タスク09](../tasks/09-generation-pipeline.md)）。2026-11-23 に、公開（R2 への配置、`episodes.json` の更新）まで起動スクリプトに入れた。`local/auto-publish` があるときだけ公開する。

Windows のタスクスケジューラが、下の時刻に起動スクリプト `tools/daily.ps1` を動かす。スクリプトが準備と後の確かめを行い、台本づくりだけを、権限を絞った AI（`claude -p`）に任せる。AI に渡す指示は [prompts/daily.md](prompts/daily.md)。

## AI の権限（2026-11-23）

指示の文面で頼むだけでなく、設定で縛る。

- `claude -p --restricted --strict-mcp-config --settings .claude/daily-settings.json --permission-mode dontAsk` で動かす。ユーザーやプロジェクトの設定、MCP は読み込まない。
- 実行できるコマンドは `node tools/daily.mjs` の `history`、`news collect`、`news read <番号>`、`make`、`check` だけ。許可の設定だけでは `ls` や `git log` のような読むだけのコマンドが通るので、実行の直前のフック（`tools/daily-guard.mjs`）で、この形以外を止める。
- `tools/daily.mjs` が日付（起動スクリプトが `TANI_DATE` で渡す）と生成ツールのオプションを決め打ちにする。検査を外すオプション（`--sample`、`--force`、`--out`、`--allow-placeholder`、`--skip-length`、`--no-history`）は AI から渡せない。
- 書けるのは `local/scripts/` の下だけ。`local/otayori/`、`local/history.json`、`local/logs/`、`local/*.md`、`.env`、`.dev.vars`、`.claude/`、`.git/` は読めない。
- Web の検索と取得は、雑学の裏取りのために許す（取得先は絞れない。読めるファイルに秘密を置かないことで守る）。
- 最後の見直しは、道具を1つも持たせない別の `claude -p` に、字幕の全文だけを渡す（`node tools/daily.mjs review-input`）。
- 2026-11-23 に、許可していないコマンド（`ls`、`git log`、`curl`、`cat`）、読めないファイル、`local/scripts/` の外への書き込みが止まることを確かめた。
- `--restricted` のもとでは、ファイルの道具はリポジトリの外を読めない（2026-11-23 に、リポジトリの外に置いた試しのファイルを読ませて、止まることを確かめた）。`wrangler login` のログイン情報（ユーザーのフォルダにある）も読めない。
- `node tools/daily.mjs` の `state`、`reject`、`prompt`、`review-input` は起動スクリプトだけが使う。フックが AI からは通さない。公開の道具（`tools/publish.mjs`）も AI からは動かせない。

## 起動スクリプトの準備（本人の作業）

- エンジンが動いていなければ、スクリプトが起動する。winget で入れた VOICEVOX は自動で見つける。別の場所に入れたときだけ、環境変数 `VOICEVOX_RUN` にエンジンの実行ファイル（`run.exe`）の場所を入れる。
- タスクスケジューラに、6:30、8:30、10:00 の3回、`powershell -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File <リポジトリ>\tools\daily.ps1` を登録する（作業フォルダはリポジトリ）。今日の回がもう記録にあれば、2回目以降は何もしない。
  - 2026-11-23 に、タスク名 `tani-radio daily` で登録した。ログオン中だけ動く。時刻に PC が眠っていたら、起きたときに動かす（`StartWhenAvailable`）。電池でも動かし、3時間で打ち切る。前の回が動いている間は重ねて起動しない。眠っている PC は起こさない。
  - 登録の直後に手で1回動かし、その日の回がもう記録にあるときに「何もしません」とログに書いて、終了コード 0 で終わることを確かめた。
- 共有用の画像の物の絵（[share-image.md](share-image.md) の 4）は ComfyUI で描く。動いていなければスクリプトが環境変数 `COMFYUI_RUN` に書いた起動の bat（ComfyUI のフォルダにあるもの）で起動する。`COMFYUI_RUN` が無い、起動できないときも回は作り、画像は物の代わりにりょぽんの顔で描く。ComfyUI に klein 4B（`flux-2-klein-4b-fp8`、`qwen_3_4b`、`flux2-vae`）と BiRefNet のモデルが要る。
- `claude` にログインしておく（スクリプトは対話なしで動く）。
- 自動で公開するときは、`local/auto-publish` という空のファイルを置く（中身は見ない）。消せば、合格しても公開せずに止まる（手で `node tools/publish.mjs <日付>`）。
- その日の回に頼みたいこと（雑学のテーマなど）があれば、`local/requests/<日付>.md` に書く。`node tools/daily.mjs prompt` が、指示の最後に「今日のリクエスト」として足す（2026-11-25）。毎朝の AI はこのフォルダに書けない。
- 公開は `wrangler login` のログインで動く。無人で動かすなら、権限を絞った API トークン（番組のバケットの R2 の書き込み）を作り、リポジトリ直下の `.env` に `CLOUDFLARE_API_TOKEN=…` と `CLOUDFLARE_ACCOUNT_ID=…` を書く（[16](../tasks/16-cloudflare-and-domain.md) の「秘密情報」）。公開の道具だけが読んで wrangler に渡す。毎朝の AI は `.env` を読めない。
- 新しい回を公開できたら、Discord に告知する。チャンネルの設定の「連携サービス」で Webhook を作り、その URL を `.env` に `DISCORD_WEBHOOK_URL=…` で書く。書かなければ送らない。送れなくても公開は失敗にしない（`tools/announce.mjs`）。

## 時刻

| 時刻 | すること |
|---|---|
| 6:30 | 1回目の生成を始める。おたよりの締切もこの時刻 |
| 7:50 | ここまでに公開前のチェックに合格すれば、8時ごろに公開 |
| 8:30、10:00 | 1回目が失敗した、または PC が起きていなかったときの再試行 |
| 12:00 | ここまでにできなければ、その日は休止 |

- 再試行は、記録（`local/history.json`）のその日の回の `status` を見て決める。
  - 記録にない: 作るところから始める（12時を過ぎていたら作らない）。
  - `built`（作ったが公開していない。公開で失敗したときなど）: 公開前のチェックからやり直す。
  - `published`、`unpublished`: 何もしない（非公開にした回を、再試行で公開し直さない）。
  - `rejected`（公開前のチェックか見直しで落ちた）: 何もしない。見直しの AI を引き直して通さないため。
  - 二重生成は、記録の確認と、生成ツールの日付ごとの鍵で防ぐ。タスクスケジューラも、前の回が動いている間は次を起動しない。
- 6:30 の回が8時より前に合格したら、8時まで待ってから公開する。12時を過ぎてから合格した回は公開しない（`built` のまま残る。手で公開できる）。
- 休止の日は何も作らない。サイトには、`/episodes.json` に日付だけの行を入れて「お休みでした」と出す（デプロイの作業）。

## 手順

1. **準備**（起動スクリプト）: 今日の回の記録を見る（上の「時刻」の再試行）。VOICEVOX エンジンが動いていなければ起動する（[17](../tasks/17-episode-generator.md) の「VOICEVOXエンジン」）。
2. **ニュースを集める**: `node tools/news.mjs collect` で、`tools/news-sources.json` の RSS から、許すパスの記事で公開3日以内、過去回で扱っていないものを `local/news/<日付>/candidates.json` に集める。候補の見出しから選び、記事は `node tools/news.mjs read <候補の番号>` で1回だけ読む（URL は渡せない。robots.txt と、同じホストへ1秒あけることは道具が守る）。[news-sources.md](news-sources.md) のチェックリストで選ぶ。おたよりがある日は2〜3本、ない日は2〜4本。
3. **雑学のテーマを決めて裏取りする**: [trivia.md](trivia.md) の手順。過去回のテーマとジャンルを記録から読み、重ならないものを選ぶ。
4. **おたよりを読む**: β版では止めている（[11](../tasks/11-otayori.md)）。この手順を飛ばし、おたより0通の日として作る。再開したら、締切までのものを [otayori.md](otayori.md) の1段目と2段目で判定し、最大2通を選ぶ。
5. **台本を書く**: [characters.md](characters.md) と [script-format.md](script-format.md) に従って、`local/scripts/<日付>.script.json` に書く。台本は公開するフォルダに置かない。
6. **台本チェックと尺の見積もり**: `node tools/make-episode.mjs local/scripts/<日付>.script.json` を実行する。台本チェックや尺の見積もりで止まったら、出たメッセージに従って台本を直し、もう一度実行する（最大3回。3回で通らなければ失敗として扱う）。
   - 生成ツールは、そのまま読み上げ、ミックス、背景の静止画、形式チェック、尺のチェックまで行い、`episodes/<日付>/` に書く。
   - `node tools/daily.mjs make` は、`episode.json` の `engine` に、出したエンジン（`engines/release.json`。[engine-design.md](engine-design.md) の「エンジンの固定」）を書く。背景の静止画も、そのエンジンのシェーダで描く。`engines/release.json` が無ければ止まる。
   - 尺のチェック（9〜11分）で止まったら、表に出たコーナーの字数を増減して直す。
7. **その回だけの仕掛け**（β版では作らない。2026-11-23、脆弱性の審査で、静的チェックを抜ける書き方が見つかったため。再開は本人が決める）: 作るなら、台本を書いたあとで、ニュースの記事やおたよりの本文を見ずに、台本の話題の見出しと決まった材料だけから書く（[engine-design.md](engine-design.md) の「その回だけの仕掛け」）。`local/scripts/custom/` に置き、台本の話題に `custom` を書いてから 6 をやり直す。
8. **公開前のチェック**: `node tools/check-episode.mjs episodes/<日付>/`（下の「公開前の自動チェック」）。公開の直前には `--publish` を付け、見本の素材（`/_sample/`）を指していないことも確かめる。
   - 終了コード 0: 合格。2: 仕掛けを外した通常版で合格。1: 不合格（直せなければ、その日は休止）。
   - 起動スクリプトが、AI の報告とは別にこのチェックと最後の見直しを通す。どちらかで落ちたら、記録を `rejected` にしてその日は休止。
9. **公開**（起動スクリプト。`local/auto-publish` があるときだけ）: `node tools/publish.mjs <日付>`。公開の道具がもう一度チェックを通してから、`episodes/<日付>/` を R2 に置き、`/episodes.json` に足し、記録の `status` を `published` にする。失敗したら `built` のまま残り、次の再試行で公開前のチェックからやり直す。

### 失敗したとき

- どの手順で、なぜ止まったかを `local/logs/<日付>.log` に残す（生成ツールのメッセージをそのまま）。
- 本人への知らせ方は [19](../tasks/19-launch-checklist.md) で決める。
- 公開済みの回を作り直さない（生成ツールは `--force` なしでは止まる）。

## 公開前の自動チェック

`tools/check-episode.mjs` がまとめて行う。

| 項目 | 中身 | 道具 |
|---|---|---|
| 形式 | 必須項目、時刻の順序と重なり、参照するファイルの有無、URL、クレジット | `tools/validate-episode.mjs` |
| 尺 | 全体9〜11分、コーナーごとの目安との差 | 同上 |
| 再生できるか | 画面なしの Chrome で16倍速で最後まで。仕掛けが壊れていたら通常版に切り替える | `tools/playthrough.mjs --fallback` |
| 避けたい話題 | 字幕の全文を、NG ワードの `politics`、`religion`、`abuse`、`adult` の節で調べる（当たったら不合格にして、人の判断を待つ） | `tools/check-episode.mjs` |
| ニュースの出典 | ニュースのカードの出典が許可リスト（`tools/news-sources.json`）の媒体の記事か（生成ツールの検査は `--sample` で外せるので、ここでもう一度見る） | `tools/check-episode.mjs` |
| 画像の出典 | カードの画像に出典（権利者）が書かれているか。今は画像を使わないので、画像があれば不合格 | `tools/check-episode.mjs` |
| 仕掛けのコード | 静的チェック（生成ツールでも行う） | `tools/custom-check.mjs` |

避けたい話題は、機械的な語の判定のほかに、台本を書いた AI とは別の AI に、字幕の全文を「扱わない話題」の一覧と照らして判定させる（[prompts/daily.md](prompts/daily.md) の「最後の見直し」）。どちらかで引っかかったら公開しない。
