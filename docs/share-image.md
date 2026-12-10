# 回ごとの共有用の画像（サムネイル）

状態: 案（2026-12-10）。本人の確認待ち（[タスク18](../tasks/18-site-shell.md) の「回ごとの共有用の画像とシェア」）。台本の形式（[script-format.md](script-format.md)）と毎朝の指示（[prompts/daily.md](prompts/daily.md)）は、この案が決まってから書き換える。

回の URL を X、LINE、Discord などに貼ったときに出る画像（`img/og.jpg`、1200×630）の決まり。毎朝、人の手を通さずに作るので、「どんな回でも崩れない型」と「毎日少しずつ違って見える中身」を分けて決める。調べたことと、そこから決めたことを分けて書く。

## 調べたこと（2026-12-10）

数字は記事ごとにばらつき、ほとんどが制作者やツール会社の経験則（研究ではない）。公式の資料と、複数の記事で一致したことだけを決まりの根拠にした。

### シリーズ物のサムネイル

- 型を固定し、中身だけを変える。固定するのはロゴの位置、枠の取り方、文字の階層、繰り返し使うモチーフ。変えるのは主題（人、物、感情）。型は 2〜3 個までにする（[Thumbnail Creator](https://www.thumbnailcreator.com/how-to/create-series-thumbnails)、[YouMind](https://youmind.com/blog/youtube-thumbnail-templates-by-niche-and-ai-customization)）。
- 回の番号は、毎回同じ隅に、下地の形を付けて置く。番組の印（ロゴ、帯、隅の印）は画面の 20〜30% までにし、残りを回ごとの中身に使う。色は 5 色を超えると散らかる（同上、[Alan Spicer](https://alanspicer.com/youtube-channel-branding-logo-banner-visual-identity/)）。
- 一方で、番号は見る人が番号で選ぶのでなければ絵から外し、題名に回す、という意見もある（[YouMind](https://youmind.com/blog/podcast-youtube-thumbnail-design-and-templates)）。YouTube 公式も「番号や番組名は題名の後ろに」と書く（[YouTube ヘルプ](https://support.google.com/youtube/answer/12340300?hl=en)）。

### 文字

- 文字は短く。5〜6語を超えるとフィードの大きさでは読めない（[vidIQ](https://vidiq.com/blog/post/youtube-thumbnail-tips/)）。日本語では 3〜13 字、15 字以内などの目安がある（[freedoor](https://freedoor.co.jp/blog/youtube-thumbnail-design-tips/)、[hiroboonext](https://hiroboonext.net/youtube-thumbnail-design-guide-for-more-views/)）。
- 2 行にするときは文節で改行し、行の長さに差を付けてメリハリを出す（[freedoor](https://freedoor.co.jp/blog/youtube-thumbnail-design-tips/)、[ブイプロ](https://vst-consulting.co.jp/video-subtitle-design/)）。文節の区切りは BudouX（Chrome の `word-break: auto-phrase` も同じ仕組み）で機械的に決められる（[BudouX](https://github.com/google/budoux)）。
- 背景に埋もれないよう、縁取りか座布団（文字の後ろの帯）を付ける。縁取りや影を強くしすぎると逆に読みにくい（[ラッコキーワード](https://rakkokeyword.com/techo/youtube-thumbnail-design-free-tools/)、[kakeru-gouriki](https://www.kakeru-gouriki.com/archives/3254)）。
- 大きさの目安は記事によって 60〜110pt（1280×720 に対して）と幅がある。決め手は「実際の大きさに縮めて読めるか」で、どの記事もそれを勧める（[CTRpilot](https://ctrpilot.com/blog/youtube-thumbnail-legibility-guide)、[Loomly](https://loomly.com/blog/youtube-thumbnails/)）。
- 明暗の差は、大きい文字なら 3:1 以上（WCAG 1.4.3。18pt 以上、太字なら 14pt 以上を大きい文字とする）（[W3C](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)）。白黒にして確かめる方法がよく勧められる。

### 顔、物、構図

- 顔の入ったサムネイルは、伸びた動画ほど多い。強い明暗差は、伸び方とあまり関係がなかった（[vidIQ の調査](https://vidiq.com/research/youtube-thumbnail-study/)）。顔は物より早く目を引き、視線の向きで文字へ目を誘える（[Toptal](https://www.toptal.com/creator/post/thumbnail-for-youtube-guide)）。
- 見せるものは 3 つまで（文字、顔、物）。三分割で置く。複雑にしない（[YouTube ヘルプ](https://support.google.com/youtube/answer/12340300?hl=en)、[CTRpilot](https://ctrpilot.com/blog/youtube-thumbnail-mobile-optimization)）。
- 見る時間は約 3.5 秒とされる（[stock-sun](https://stock-sun.com/column/thumbnail/)）。

### 正直さ

- 題名やサムネイルで、中身と違うものだと思わせることは YouTube の規約違反（[スパム、欺瞞行為、詐欺に関するポリシー](https://support.google.com/youtube/answer/2801973)）。中身が約束を果たさない「ひどい釣り」の取り締まりも強めている（[Google](https://blog.google/intl/en-in/products/platforms/strengthening-enforcement-against-egregious-clickbait-on-youtube/)）。この番組は YouTube には出さないが、同じ考えで作る。

### SNS での出方

- 共通の大きさは 1200×630（1.91:1）。X の大きいカードは 2:1 で、真ん中から切る（上下が少し欠ける）（[X の旧ドキュメント](https://dev.twitter.com/cards/types/summary-large-image)、[urlpipe](https://urlpipe.dev/guides/open-graph-image-sizes)）。iMessage は角を丸め、端を少し欠く（[DEV](https://dev.to/wane_hong_ff200a8f78f5d46/the-2026-open-graph-image-size-cheat-sheet-1200x630-safe-margins-file-limits-912)）。LINE と Discord の切り方は公式に書かれていない（[antigravitylab](https://antigravitylab.net/articles/tips/ogp-image-cropped-logo-link-preview-check-before-export)、[Discord](https://docs.discord.com/developers/link-previews/overview)）。
- 安全な範囲の目安は、真ん中の 1000×500 から 600×315 まで記事で幅がある。文字、顔、ロゴを端に寄せない。
- 容量は、いちばん厳しい WhatsApp の約 300KB を目安にする記事がある（裏付けは取れていない）。
- 題名（`og:title`）は、どの SNS でも画像の下か横に文字で出る。画像に題名を全部書くと二重になる。

## 決まり

### 1. 型（毎回同じ）

- 大きさは 1200×630。型は1つ。中身が足りない日の型（下の 6）だけ別に持つ。
- 置き場所を決めた区画に分ける。区画は毎回同じで、中身だけが変わる。

  | 区画 | 位置（左上の x, y と幅×高さ） | 中身 |
  |---|---|---|
  | 札 | (60, 50) から | 「第18回」（赤）と「12/10（木）」（黒）。番号は回の目印なので外さない（毎日聞く人が並べて見る） |
  | つかみ | (80, 150) 幅 530、高さ 290 まで（縁がはみ出す分、左を 20px 空ける） | 短い言葉（下の 2） |
  | 物 | (650, 76) 320×330 の枠に収める。文字とは縁の外で 16px 空ける | 話題の物の絵（下の 4） |
  | りょぽん | 右下。高さ 640 で右へ 80px、下へはみ出す。目（立ち絵の高さの 48%）は安全な範囲に入れる | 毎回同じ立ち絵、同じ向き（左＝つかみの方を向く） |
  | 番組名 | 左下 (60, 522) | ロゴのマークと「わくてく たにらじお！」。白い札に小さく |

- 安全な範囲: 上下 50px、左右 60px の内側（1080×530）。文字、札、番組名、りょぽんの目はこの中に置く。X の 2:1 の切り取りと iMessage の角丸で欠けない。
- 番組の印（札、番組名、りょぽん）は画面の 3 割まで。
- 書体は 2 つだけ。つかみは M PLUS Rounded 1c の 900、札と番組名は M PLUS Rounded 1c の 900 と IBM Plex Sans JP の 700。

### 2. つかみの言葉

- 台本を書く AI が、その回の話題から 1 つ選んで書く。回の題名は画像に書かない（SNS が文字で出す）。
- 1〜2 行。1 行 7 字まで、全体で 14 字まで（7 字が幅 530 に 64px 以上で入る上限）。2 行のときは 2 行目を強める（大きく、黄色）。改行は AI が文節の区切りで決め、道具は確かめるだけにする。
- 中身に書いてあることだけを書く。疑問の形（「〜のわけは？」）は、その回で答えを話すときだけ。「!?」「衝撃」「ヤバい」のような煽りは使わない。数字は字幕に出たものだけ。
- 確かめ方: 道具が字数と行数を、見直しの AI が字幕と照らして「言い過ぎていないか」を見る（[props.md](props.md) の絵の見直しと同じ流れ）。

### 3. 文字の見た目

- 塗りは白、強める行は黄色（`#ffd23f`）。縁は墨色（`#1d1f20`）で、字の大きさの 18% の太さ。影は付けない（縁だけで背景から切り離す）。
- 大きさは、つかみが 64〜104px（区画に収まる一番大きい大きさ。強める行はその 1.15 倍）、札が 32px。4〜5 字なら 100px 前後、7 字で 64px になる。
- 縮めた見本（幅 300px）で、つかみが 1 秒で読めること。白黒にしても文字と背景が分かれること（縁があるので、背景の色によらず 3:1 を超える）。

### 4. 物の絵

- 話題の小物と同じ作り方（klein 4B ＋ BiRefNet、[props.md](props.md) の `art`）で、つかみの話題の物を 1 つだけ描く。小物の絵がある回はそれを使い、新しく描かない。
- 切り抜いた絵の透明な余白を落としてから、枠いっぱいに置く（余白のままだと物が小さくなる）。
- 白いふち（5px）と、下に落ちる影を付けて切り抜きに見せる。
- 文字、ロゴ、人の入った絵は使わない（小物の見直しと同じ）。

### 5. 日替わりの色

- 地の色を 1 色だけ毎日変える。同じ曜日は同じ色にして、並べたときに日ごとの区別が付くようにする（色は下の表）。
- 地の色は、明るい画面でも暗い画面でも縁が埋もれないよう、真っ白と真っ黒を避けた中くらいの明るさにする。黄色は強める文字と重なるので地に使わない。
- 地の作りは次の 3 つの候補から 1 つに決める（本人の確認待ち）。区画、文字、りょぽん、札、番組名はどれも同じ。

  | 候補 | 地 | 向き |
  |---|---|---|
  | 1 集中線 | 日替わりの色の放射状の線。物の後ろを白く明るくする | 一番 YouTube らしく、小さくしても物に目が行く |
  | 2 色地と円 | 日替わりの色に白い点の模様。物の後ろに白い円 | 落ち着いていて、物の形がはっきりする |
  | 3 窓の景色と色帯 | 右に窓の外の景色（その回の背景シェーダ）、左に日替わりの色の帯 | 回の季節や天気が分かる。物の後ろがうるさくなりやすい |

  | 日 | 月 | 火 | 水 | 木 | 金 | 土 |
  |---|---|---|---|---|---|---|
  | 珊瑚 `#ff9e8a` | 空 `#8ccaf7` | 若葉 `#a8d672` | 薄紫 `#b9a6f5` | 橙 `#ffb04d` | 青緑 `#6fd0c0` | 桃 `#f6a3c8` |

- 使う色は、墨、白、赤（札）、黄（強める文字）と、その日の地の色の 5 色まで。

### 6. 中身が足りない日

毎朝の生成は止めない。足りないものに応じて、型を崩さずに外す。

| 足りないもの | どうするか |
|---|---|
| 物の絵（作れなかった、見直しで落ちた） | 物の区画に窓の外の景色（その回の背景シェーダ）を丸く切って置く |
| 物が文字か顔に重なる（横長の絵など） | 物を 1 割ずつ、7 割まで縮めて確かめ直す |
| つかみの言葉（無い、決まりに合わない） | 題名を「と、」か「、」で割った前半を、切らずに使う。7 字を超えたら文節で 2 行に（`word-break: auto-phrase`）。14 字を超えたら「わくてく／たにらじお！」にする |
| 画像そのもの | Worker が番組共通の `og.png` を出す（今と同じ） |

### 7. 道具が確かめること

描いたあと、ページの中の位置から次を確かめ、外れたら上の 6 の形で描き直す。

- つかみ、札、番組名が安全な範囲に入っている。
- つかみが物とりょぽんの顔に重なっていない。
- つかみの字の大きさが下限以上。
- ファイルが 300KB 以下（JPEG の画質を下げて収める）。
- 幅 300px に縮めた見本と白黒の見本を、生成の記録に残す（見直しの AI と人が見る）。

## 試した結果（2026-12-10）

公開済みの 7 回（11/23、11/24、12/4、12/5、12/8、12/9、12/10）を、3 つの候補で描いた（試しの道具と画像は `local/og-yt/`。立ち絵が入るのでリポジトリには入れない）。つかみは台本を書く AI の代わりに手で書き、12/8 はわざと決まりに合わない長さ、11/23 はつかみも物も無い形にした。

- 21 枚すべてで、上の 7 の確かめに通った。12/9 の鳩（横長の絵）は物が文字に重なり、9 割に縮めて通った。12/8 と 11/23 は題名から作った。
- 容量は 72〜115KB（JPEG の画質 86）。
- 幅 300px でつかみは読める。札と番組名は読めないが、毎回同じ場所と色なので目印にはなる。白黒にしても、縁でつかみが地から分かれる。
- 3 の窓の景色は、物が無い日に窓の景色を丸く置くと景色が二重になる。3 にするなら、物が無い日はりょぽんを大きくするなど別の形が要る。

