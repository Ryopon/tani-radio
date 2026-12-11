# 台本の形式

状態: 案（2026-11-17）。本人の確認待ち（[タスク17](../tasks/17-episode-generator.md)、[タスク06](../tasks/06-character-definitions.md)）。

AI が毎朝書く台本ファイルの形式。生成ツール（`tools/make-episode.mjs`）がこれを読み、声と BGM を合わせた `audio.mp3` と、エンジンが再生する `episode.json`（[engine-design.md](engine-design.md)）を作る。誰が何を言うか、どの表情か、は [characters.md](characters.md) の決まりに従って書く。

- ファイルは JSON（UTF-8）。名前は `<日付>.script.json` を勧める。
- 台本は公開するフォルダ（`episodes/<日付>/` など、R2 に上げるもの）に置かない（運用では `local/scripts/`）。ただしセリフは字幕として `episode.json` に全文が入り、公開される。記事の写しを防ぐのは、台本を隠すことではなく [characters.md](characters.md) の「事実だけを自分の言葉で」の決まり。
- 見本（`samples/`）のニュースとおたよりは架空。見本から作った音声や録画は外に出さない（OP でも見本である旨を言う）。
- 時刻は書かない。セリフの長さは読み上げた音声から決まり、生成ツールが時刻を割り当てる。
- 見本は `samples/` にある。`npm run sample` で音声つきの回になり、開発サーバーのアーカイブから聴ける。

## 全体

```json
{
  "format": "tani-radio-script",
  "version": 1,
  "date": "2026-11-18",
  "title": "塗って作る太陽電池と、雪の結晶の話",
  "scene": { "kind": "valley", "time": "morning", "weather": "cloudy" },
  "corners": [
    { "id": "op", "lines": [ ... ] },
    { "id": "news", "topics": [ ... ] },
    { "id": "trivia", "theme": { ... }, "references": [ ... ], "topics": [ ... ] },
    { "id": "otayori", "topics": [ ... ] },
    { "id": "ed", "lines": [ ... ] }
  ]
}
```

| 項目 | 必須 | 中身 |
|---|---|---|
| `format`、`version` | ○ | `"tani-radio-script"` と `1`。形式を変えたら版を上げる |
| `date` | ○ | 放送日（`YYYY-MM-DD`）。出力のフォルダ名と `episode.json` の `date` になる |
| `title` | ○ | 回のタイトル。30字まで。アーカイブのカードと見出しに出る |
| `scene` | | 窓の外の景色（[engine-design.md](engine-design.md) の「背景の描き方」）。`kind` は今は `valley` だけ。`season` を省くと日付の季節、`time` は `morning`・`noon`・`evening`、`weather` は `clear`・`cloudy`・`rain`・`snow` |
| `share` | | 回の URL を共有したときの画像（[share-image.md](share-image.md)）。`{ "hook": ["チョコは", "何度でとける？"], "art": "a bar of milk chocolate melting and dripping" }`。`hook` はつかみの言葉で、1〜2 個、1 個 7 字まで、全体で 14 字まで。りょぽんが聞く人に言う話し言葉にし、中身にあることだけを書く。句点、！や？の重ね、2 つ以上の！は台本チェックで止まる。`art` は画像の真ん中に描く物 1 つの英語の説明（文字、ロゴ、人は描かない）。省くと題名とりょぽんの顔で描く（警告が出る） |
| `corners` | ○ | コーナーの並び。下の順で、`otayori` は省いてよい |
| `special` | | 特別回の種類。今は `"intro"`（番組の紹介の回。β版の初回で使う）だけ。下の「特別回」 |
| `note` | | 書き手のメモ。どこにも出力しない。全体、コーナー、話題に書ける |

ここに書いていない項目はエラーにする（`emotion` のような書き間違いを拾うため）。

## コーナー

コーナーは `op`、`news`、`trivia`、`otayori`、`ed` の順に並べる。おたよりが0通の日は `otayori` を省き、その分ニュースを増やす。

### 特別回

`"special": "intro"` の台本は、`op`、`intro`（この番組について）、`ed` の3つだけで作る。`intro` には `topics`（見出しとセリフ）を書く。ニュース、雑学、おたよりは置けない。長さの見積もりは1.5〜6分、仕上がりの尺は1分30秒〜6分で確かめ、mui の心の声の回数は外れても警告にとどめる。β版の初回の台本は `local/scripts/beta-intro.script.json`。

| 項目 | 中身 |
|---|---|
| `id` | 上の5つのどれか |
| `title` | 番組表に出す名前。省くと「オープニング」「ニュース」「知らないことを知ろう」「おたより」「エンディング」 |
| `lines` | コーナーの頭のセリフ（話題に入る前の前置き）。OP と ED はここだけに書く |
| `topics` | 話題の並び。番組表の行と、前後の話題への移動の単位になる |

`trivia` だけ、次の2つも書く。

| 項目 | 必須 | 中身 |
|---|---|---|
| `theme` | ○ | `{ "name": "雪の結晶", "genre": "自然科学" }`。過去回との重なりを避けるのに使う（[12](../tasks/12-trivia-corner.md)） |
| `references` | ○ | 裏取りに使ったソース。2つ以上。形は下の `source` と同じ。「免責事項とクレジット」のこの回の出典に載る |

### 話題（topics の1つ）

| 項目 | 必須 | 中身 |
|---|---|---|
| `title` | ○ | 番組表といまの話題の帯に出す見出し。30字まで。ニュースでは記事の見出しを写さず、自分の言葉で書く |
| `lines` | ○ | セリフの並び |
| `source` | ニュースは○ | 元記事。`{ "title": "記事名", "name": "媒体名", "url": "https://…" }`。番組表の話題の下に「出典 媒体名」として、「免責事項とクレジット」に記事名つきで出る。記事名をそのまま出すのはここだけ |
| `card` | | 舞台に出すカード（置き場所は未定。[ui-design.md](ui-design.md) の「決めていないこと」）。`{ "title": "…", "body": "…", "image": "img/…" }`。見出しと本文も記事を写さず、自分の言葉で書く。省くと、ニュースでは `title` と出典だけのカードを作る |
| `custom` | | その回だけの仕掛け。`{ "module": "stars.js", "images": ["img/star.png"], "interactive": true, "rect": [x, y, 幅, 高さ] }`。その話題のあいだ、舞台の上で動く。`module` は台本と同じフォルダの `custom/` に置いたファイルの名前、`rect` は省くと舞台全体、`interactive` は枠がタップを受けるか（省くと受けない）。書き方は [engine-design.md](engine-design.md) の「その回だけの仕掛け」 |
| `prop` | | 小物（[props.md](props.md)）。その話題のあいだ舞台に出る。文字は出さない。動く小物は `{ "id": "drone", "kind": "roam", "images": ["img/drone.png", "img/drone-2.png"], "area": "window" }`（2コマを入れ替えながら範囲の中を動き回り、キャラクターが目で追う。`area` は `window`（窓の前を飛ぶ）か `sill`（窓辺を歩く））。静かな小物は `{ "id": "camera", "kind": "toggle", "images": ["img/camera.png", "img/camera-2.png"], "spot": "windowsill" }`（タップで2つの状態が切り替わる。`spot` は `windowsill`、`wall-left`、`wall-right`。絵が1枚なら `"flip": "rotate"` か `"mirror"` で2つ目の状態を作る）。`size` は幅（舞台座標、60〜400）で、省くと範囲や置き場所の既定の幅。画像は台本と同じフォルダの `img/` に置く |
| `letter` | おたよりは○ | `{ "slot": 1 }`（1通目）か `{ "slot": 2 }`。台本を書く AI はおたよりの本文を見ず、枠だけを置く。生成ツールが、おたよりを選ぶ道具の結果（`--letters`）から、受付番号、ニックネーム、見出し、セリフを差し込む（[otayori.md](otayori.md) の「流れ」）。このとき `title` と `lines` は書かなくてよい。見本（`samples/`）だけは、`{ "id", "nickname" }` と `lines` を直接書いている（`--allow-placeholder` のときだけ通る）。受付番号は `episode.json` に書き出さない。おたよりの話題には `source`、`custom`、`prop`、`card.image` を書けない |

`card.image` は、その回のフォルダの `img/` に置いた画像の名前（`img/英数字.png` の形。`png`、`jpg`、`webp`、`svg`）。使ってよい画像の条件は [10](../tasks/10-news-sources-and-images.md)。迷ったら `null` にする。

URL から、`utm_` で始まるものなど計測用の引数は、生成ツールが取り除く。

## セリフ（lines の1つ）

```json
{ "who": "ryopon", "text": "おはようございます。", "face": "smile", "pose": "wave", "emote": "note" }
{ "who": "mui", "text": "（おはよう！）", "face": "smile", "emote": "note", "sound": "yes" }
{ "pause": 1.5 }
```

| 項目 | 必須 | 中身 |
|---|---|---|
| `who` | ○ | `ryopon` か `mui` |
| `text` | ○ | 会話枠に出す文。ryopon は60字まで、mui は全角の（ ）で囲み、（ ）を含めて12字まで |
| `read` | | 読み上げに使う文（ryopon だけ。mui に書くとエラー）。省くと `text` を読む。下の「読み方」 |
| `face` | | 表情。[characters.md](characters.md) の「表情、ポーズ、記号」。そのセリフから、同じ人の次のセリフが始まるまで続く（長くてもセリフの6秒後まで）。続けたいときは次のセリフにも書く |
| `pose` | | ポーズ。素材にないポーズは無視される（警告だけ出す） |
| `emote` | | 頭の横に出す記号。セリフの頭から1.6秒 |
| `sound` | | mui の効果音の名前（[02](../tasks/02-mui-sound-effects.md)）。省くと表情と記号から選ぶ |

`{ "pause": 秒 }` は、セリフの間に置く無音（0.3〜3秒）。雑学の問いかけのあとなどに使う。BGM は流れたまま。

### 読み方

VOICEVOX は英字の略語、固有名詞、数字の単位を読み誤ることがある。そのときは `read` にかなで書く。会話枠には `text` が出る。

```json
{ "who": "ryopon", "text": "JAXAの探査機が、", "read": "ジャクサの探査機が、" }
```

## 尺

全体で約10分（9〜11分）。生成ツールは、読み上げる前に字数から長さを見積もり、大きく外れていれば（8〜12分の外）その場で止める。音声を作ったあとで、全体とコーナーごとの長さを確かめる。全体が外れたら止まり、どのコーナーが目安からどれだけ外れたかを出す。コーナーだけが外れたときは警告にとどめる。

| コーナー | 目安 | 許す幅 |
|---|---|---|
| OP | 30秒 | 15〜50秒 |
| ニュース | 3分（おたよりなしの日は4分） | 2〜4分（おたよりなしの日は3〜5分） |
| 雑学 | 5分 | 4〜6分 |
| おたより | 1〜2分 | 40秒〜2分30秒 |
| ED | 30秒 | 15〜50秒 |

読み上げの速さは、今の声の設定（話速1.2）でおよそ1秒に7字。セリフとセリフの間は0.7秒、1つのセリフの中の文と文の間（「。」の区切り）は0.4秒の無音を置く（話す速さは変えずに余白を持たせる。`tools/script.mjs` の `LINE_GAP`、`SENTENCE_GAP`）。10分の番組で、ryopon のセリフの字数は合わせて2700〜3200字が目安になる。

## 台本チェック

生成ツールは、音声を作る前に台本を確かめ、問題があれば何も書き出さずに止まる。項目は `tools/script.mjs` にある。主なもの:

- 字数は文字（コードポイント）で数える。
- 必須の項目があるか、知らない項目がないか、日付が実在するか、コーナーの順番と数（ニュース2〜3本、おたよりなしの日は2〜4本、おたより2通まで）。
- 表情、記号、効果音の名前が一覧にあるか。`poke` を使っていないか。
- セリフの字数（ryopon 60字、mui 12字）、タイトルと見出しの字数（30字）。
- mui の心の声の回数（10〜36回）と、2つ続いていないか。ryopon が mui に触れる回数（5回まで）。
- ryopon のセリフに「によると」が入っていないか（出典は声で言わない）。
- ニュースの出典と雑学の参考ソース（2つ以上）があるか。URL が `https://` か `http://` で始まるか。
- `card.image` が `img/` の下の画像の名前の形か（フォルダの外を指せない）。
- 文字列に、制御文字、文字の向きを変える制御文字、幅のない文字が入っていないか。

## episode.json への対応

| 台本 | episode.json |
|---|---|
| `title`、`date` | `title`、`date` |
| コーナー | `chapters[]`（`id`、`title`、`start`） |
| 話題 | `chapters[].items[]`（`title`、`start`） |
| セリフ | `tracks.subtitle`、`ryoponMouth`、`ryoponFace`、`ryoponPose`、`muiFace`、`muiPose`、`emote` |
| 話題の `card` と `source` | `tracks.card` |
| ニュースの `source` と雑学の `references` | `sources` |
| `scene` | `tracks.scene`（静止画の背景は生成時に書き出す） |
| おたよりの `letter.nickname` | 話題の見出しと台詞に出るだけ。`letter.id` は書き出さない |
| `trivia` の `theme` | 書き出さない。過去回の記録（`episodes/history.json`）に残す |
| `note` | 書き出さない |
| `share` | `img/og.jpg`（共有用の画像）と `share`（`hook`、`art`、画像の代替テキスト `alt`） |
| （生成ツールが付ける） | `duration`、`audio`、`characters`、`emotes`、`credits`、`number`（`--number` で渡す。省くと過去回の記録から次の番号） |
