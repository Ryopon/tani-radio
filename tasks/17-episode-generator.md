# 17 番組生成ツールの実装

状態: 進行中（台本ファイルから1回分を作る生成ツールができた。台本の形式は本人の確認待ち）

台本から、エンジンが再生できる1回分（`episode.json` と音声）を作る道具。[09](09-generation-pipeline.md) は毎朝の運用手順、こちらはその中で呼ぶ道具そのもの。今あるのはサンプル回を作る `tools/make-sample.mjs` と、その音声の部品 `tools/audio.mjs`（読み上げ、口パク、効果音、ミックス、MP3の書き出し）。生成ツールは `tools/audio.mjs` をそのまま使える。

## 前提

- 声は [01](01-voice-ryopon.md) で決める。PoCはもち子さん（`tools/voice.config.json`）で作る。公開までに声が替わることがあるので、声の名前は設定ファイルから読み、コードに書かない。
- 効果音は [02](02-mui-sound-effects.md)、BGMは [03](03-bgm.md)。
- 出力の形式は [docs/engine-design.md](../docs/engine-design.md) の `episode.json`。

## 生成ツール（2026-11-17）

```bash
node tools/make-episode.mjs local/scripts/2026-11-18.script.json
```

台本チェック → 声・効果音・BGM のミックスと `episode.json` → 形式チェック → 尺のチェック、の順に進む。どこかで失敗したら、何が起きたか（台本のどの行か、どのコーナーが何秒外れたか）を出して終了コード1で止まる。オプションはファイルの先頭にある。

| ファイル | 役目 |
|---|---|
| `tools/make-episode.mjs` | コマンド。一時フォルダに作り、チェックが通ったときだけ書き出し先に置く。書き出し先がすでにあれば `--force` なしでは止まる |
| `tools/script.mjs` | 台本の読み込みと台本チェック（[docs/script-format.md](../docs/script-format.md) の「台本チェック」）。読み上げる前に字数から長さを見積もる |
| `tools/episode.mjs` | 台本から音声と `episode.json` を組み立てる（もとは `tools/make-sample.mjs` にあった処理） |
| `tools/validate-episode.mjs` | `episode.json` の形式チェックと尺のチェック。単独でも使える（`node tools/validate-episode.mjs <回のフォルダ>`） |
| `tools/audio.mjs` | 読み上げ、口パク、効果音、ミックス、MP3 の書き出し |

- 本番では、VOICEVOX（とキャッシュ）が使えないセリフや、BGM の曲が見つからないときは止まる。電子音や合成の仮の曲で代用するのは `--allow-placeholder` を付けたときだけ（サンプル回はこれで作る）。
- サンプル回（`npm run sample`）も、`samples/` の台本からこのツールの処理で作る。見本の台本はニュースの出典が架空（example.com）で許可リストにないので、コマンドで作るときは `--sample --allow-placeholder --no-history` を付ける。
- 背景の静止画（`img/bg.webp`）とサムネイル（`img/thumb.jpg`）も書く（[14](14-backgrounds-and-props.md)）。Chrome が要る。
- ニュースの出典は、許可リスト（`tools/news-sources.json`）の媒体でないと止まる（[10](10-news-sources-and-images.md)）。
- 字数から見積もった長さは、実際の長さより10〜20秒ほど長く出る（2026-11-17、サンプル3本で確認）。

## VOICEVOXエンジン

生成ツールは、VOICEVOX エンジンの HTTP API（既定は `http://127.0.0.1:50021`）で読み上げる。

1. VOICEVOX を入れる。Windows なら [公式サイト](https://voicevox.hiroshiba.jp/) のインストーラか、`winget install HiroshibaKazuyuki.VOICEVOX`。エンジンだけを使う場合は [voicevox_engine のリリース](https://github.com/VOICEVOX/voicevox_engine/releases) から、使う OS 向けのものを入れる。
2. 起動する。アプリを起動すると、エンジンも一緒に立ち上がる。エンジンだけなら、入れたフォルダの `run`（Windows は `run.exe`）を実行する。winget で入れた場合、エンジンは `%LOCALAPPDATA%MicrosoftWinGetPackagesHiroshibaKazuyuki.VOICEVOX_<ID>VOICEVOXv-engineun.exe` にある。PowerShell なら `Start-Process -FilePath <run.exe> -WindowStyle Hidden` で、画面を出さずに起動できる。
3. 動いているか確かめる。`curl http://127.0.0.1:50021/version` で版の番号が返ればよい。
4. 声の設定は `tools/voice.config.json`。声の名前とスタイルがエンジンに無いと、生成ツールはその旨を出して止まる。
5. 別の場所のエンジンを使うときは、環境変数 `VOICEVOX_URL` で URL を変える。

- 一度読み上げたセリフは `local/cache/voice/` に残る。同じ文、同じ声の設定なら、エンジンなしでも使い回す。
- 応答が60秒ないと、そのセリフで止まる。
- 毎朝の生成では、生成を始める前にエンジンを起動しておく（[09](09-generation-pipeline.md)）。

## やること

- [x] 台本の形式を決める（AIが書く入力。セリフ、話者、表情、ポーズ、記号、コーナー、カード、出典）→ 案を [docs/script-format.md](../docs/script-format.md) に書いた（本人の確認待ち）
- [x] VOICEVOXエンジンの導入と起動の手順を用意する（上の節）
- [x] セリフごとに音声を作り、1本につなぐ（`tools/audio.mjs` の `speak` と `mix`）
- [x] 音素の時刻から口パクのトラックを作る（`speak` が返す `mouth`）
- [x] muiの効果音とBGMを重ね、音量をそろえてMP3に書き出す（`mix` と `encodeMp3`。サンプル回で使用）
- [ ] 書き出しの前にラジオ音質の処理を通す（[20](20-radio-sound.md)。設定が決まってから）
- [x] 台本と音声の時刻から `episode.json` を組み立てる（`tools/episode.mjs`）
- [x] `episode.json` の形式チェックを作る（必須項目、時刻の順序、区間の重なり、参照する画像の有無。`tools/validate-episode.mjs`）
- [x] 全体の尺が約10分に収まるかを確認し、外れたらどのコーナーがどれだけ外れたかを出す（AIに直させる流れは [09](09-generation-pipeline.md)）
- [x] 手動で1回分を最後まで通し、エンジンで再生する（サンプル3本。通し再生のテストは [08](08-episode-engine.md)）

## 完了条件

台本ファイル1つから、コマンド1回で再生できる1回分ができる。
