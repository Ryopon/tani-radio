# どぱがき！ヤバイバー（試作）

たにらじおサイトに隠すミニゲームの試作です。企画書のステップ1にあたります。ゲーム全体をドット絵にそろえていて、キャラは [tools/art/sprites.py](../tools/art/sprites.py) で作る2コマの絵、床と遺跡と演出は形を描いています。効果音はほとんど起動時に合成しています（[scripts/sfx.gd](scripts/sfx.gd)）。撃破と回収の音だけは [Lumina SFX](https://github.com/LuminaBench/lumina-sfx) で書き出した音（[audio/](audio/)）を使います。Lumina SFX の音はゲームに入れて配ってよく、クレジットも要りません（音だけを素材集として配り直すのは不可）。BGM（[audio/bgm.ogg](audio/bgm.ogg)）は ComfyUI の YuE2 で作った曲で、[tools/make-bgm.mjs](../tools/make-bgm.mjs) の game1〜game6 から選んで [tools/game-bgm.mjs](../tools/game-bgm.mjs) で写します。YuE2 の利用条件は [tasks/03-bgm.md](../tasks/03-bgm.md) にまとめています。Godot 4.8 と GDScript で作り、Web 向けに書き出します。

## ドットの大きさをそろえる仕組み

- 画面全体を基準の 480 の縦横で描いてから、窓の大きさへ最近傍で拡大する（project.godot の stretch を viewport にする）。UI と文字はこの1ドットで描く
- 世界（床、キャラ、影、演出）はカメラで1.5倍に寄せる。絵の1ドット = 世界の1単位 = 基準の1.5ピクセル。カメラもキャラも世界の座標では丸めず、画面のピクセルへの丸めは描くとき1回だけにする（世界の1単位で丸めるとカメラとずれ、歩くとガクガクする）。スプライトは拡大縮小せず、左右反転だけにする。大きい敵は大きいまま描く
- 文字はぼかさない（書体のアンチエイリアスを切る）。枠は8ドットの絵を9分割で伸ばす。寄りの倍率は main.gd の ZOOM で決める
- 確かめ方: 下の `--shot` で撮り、[tools/art/dot_check.py](../tools/art/dot_check.py) にかける

## 中身

設定とルールの全体は [DESIGN.md](DESIGN.md) にあります。

- りょぽんは夜な夜な影を払い、落ちた銭で稼ぐ（稼ぎの単位は文）。夜が明けたら（倒れても）小判を持ち帰る
- 武器20種とパッシブ20種。枠は武器6・パッシブ6で、画面の下にアイコンとレベルを出す。表は [scripts/upgrades.gd](scripts/upgrades.gd)、アイコンは [scripts/icons.gd](scripts/icons.gd)、武器の動きは [scripts/arsenal.gd](scripts/arsenal.gd)
- 伝説は50種（装備ごとに1つ、装備に付かないもの10）。印（火・雷・氷・風・光・月・銭・鉄）が2つ以上そろうと、その印の攻撃が掛け算で強くなる。状態（燃焼・感電・凍結・浮き・照らし）どうしも掛け合わさる
- 影は小鬼のほか、こうもりの群れ、だるま、狐火（弾を撃つ）、影ぐも（倒すと分かれる）、いのしし（予告して突進）、呪い師（まわりを強くする）。中影は変異が1つ付き、3:00 に大影、4:30 に夜叉影。動きは [scripts/foes.gd](scripts/foes.gd)
- 急ぎの依頼（倒す、近くで倒す、動かずに耐える、品を拾って届ける、当たらない、賞金首、賽銭箱を守る、銭を集める）。ふつう・レア・レジェンダリーがあり、上ほど難しくごほうびが大きい。[scripts/quests.gd](scripts/quests.gd)
- むいちゃんはアシスト役。装備（12種、最大Lv3、枠2）は宝箱と依頼で手に入り、ひとりでに働く。覚醒が2つそろうと、宝箱で自動で共鳴する。[scripts/mui_gear.gd](scripts/mui_gear.gd)
- 店（タイトルと結果から入る）: 小判で強化を買い、装備を解放する。夜をまたいで残る。[scripts/meta.gd](scripts/meta.gd)
- 落とし物（おにぎり、銭袋、星のしずく、招き猫、夜明けの鐘）と、壊すと出る賽銭箱
- 演出と効果音: 続けて倒すと半音ずつ上がる撃破音、音階が上がる回収音、一度に大量に倒すと「×24！」、レベルアップの一瞬のスロー、ボス撃破のスロー、結果の数え上げと自己ベストの紙吹雪
- 一時停止の画面で、音楽・効果音・画面のゆれ・ゆっくり演出・演出ひかえめを切り替えられる（設定は残る）。店の記録もここで消せる

調整したい数値は [data/params.json](data/params.json) にまとめてあり、キーは企画書の【】の名前と同じです。

## 動かし方

Godot 4.8 の実行ファイルを環境変数 `GODOT` で指定します。Web 書き出しには Godot 4.8 の書き出しテンプレートが要ります。

```powershell
npm.cmd run game:font
```

```powershell
npm.cmd run game:build
```

```powershell
npm.cmd run game:serve
```

- `game:font`: ゲームの文に出てくる文字を含む書体ファイルを `fonts/` に写す。文を書き換えたら実行する
- `game:build`: `build/web/` に書き出し、ファイルの大きさを出す
- `game:serve`: 書き出したものを http://localhost:8060/ で開く

## 操作

| 操作 | キーボード | タッチ | ゲームパッド |
| --- | --- | --- | --- |
| 動く | WASD、矢印キー | 画面をなぞる | 左スティック、十字キー |
| 一時停止 | Esc、P | 一時停止ボタン | スタート |
| カードを選ぶ | 1〜4、矢印キーとEnter | タップ | 十字キーとA |
| 引き直す・封じる（店で買ったとき） | R・B | ボタン | — |

## 確かめる用の機能

| キー | 内容 |
| --- | --- |
| F1 | 無敵の切り替え |
| F2 | 30秒すすめる |
| F3 | レベルアップ |
| F4 | 負荷テスト（影を上限まで出し続ける）の切り替え |
| F5 | params.json を読み直す |
| F6 | 撃破と回収の音を、Lumina の音と合成の音とで切り替える |
| F7 | 依頼をひとつ始める |
| F8 | むいちゃんの装備をひとつ足す |

左下に fps、1フレームの処理時間、影の数を出しています。

エディターを開かずに、ひとりでに遊ばせることもできます（`--fixed-fps 60` で時間を早回しする）。

```powershell
& $env:GODOT --headless --path game --fixed-fps 60 -- --autoplay --invincible
```

10秒ごとに、りょぽんの威力の倍率（power）、影の硬さの倍率（hp_scale）とその比（ratio）、稼ぎを書きます（`--quiet` で止める）。夜の終わりには、カードのレアリティが何枚出たか、伝説、むいちゃんの装備、依頼の数も書きます。`--endless` を足すと5:00の夜明けで延長戦に進み、`--until 秒` でその秒に終えます（数字の伸びを確かめるとき）。

`--prof` を付けると、10秒ごとに1フレームの処理を区切りごと（敵の移動、武器、世界の描画、HUD など）の平均ミリ秒で書き、床の銭や粒の数も書きます。重くなったときにどこが効いているかを見る用です。

難しさは `--runs 夜の数` で何夜も続けて測ります。終わりに、倒れた秒の中央値と、夜明けまで生き延びた割合を書きます。`--meta none|half|full` で店の強化と解放を「なし・半分・ぜんぶ」にして遊びます（このときは記録を書きません）。

```powershell
& $env:GODOT --headless --path game --fixed-fps 60 -- --autoplay --quiet --meta none --runs 10
```

窓を出して動かし、起動から決めた秒の画面を PNG に書き出すこともできます（`--shot 秒 パス`）。基準の解像度の絵と、窓に映った絵（`*_window.png`）の2枚を書きます。`--screen title|shop|levelup|legendary|dawn|dawn2|chest|chest1|chest2|awaken|weapons|weapons2|foes|quest|pause|result|boss|cutin|cutin2` を足すと、その画面を出してから（boss は大影を近くに呼んでから、legendary は3つのレアリティのカードを並べてから、chest・chest1・chest2 は金・銀・木の宝箱を開けてから、dawn は夜明けの光の帯の途中、dawn2 は続けるかを聞く画面、awaken は大剣を最大にして金の宝箱で覚醒させてから。weapons と weapons2 は始めから武器をたくさん最大にして戦わせる。foes は影の種類をひととおり並べる。quest は届ける依頼を始める。shop は小判を持たせて店を開く）撮ります。撮るときは店の強化なしで遊びます。窓に映った絵は画面から読むので、撮る間はゲームの窓の上にほかの窓を重ねないでください。

```powershell
& $env:GODOT --path game --audio-driver Dummy --fixed-fps 60 --resolution 960x960 -- --autoplay --invincible --shot 30 shot.png
```

```powershell
python tools/art/dot_check.py shot_window.png
```
