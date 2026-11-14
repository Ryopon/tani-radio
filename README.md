# わくてく たにらじお！

毎朝配信する、約10分のインタラクティブなラジオ番組です。人間のryoponと、しゃべらないうさぎのmuiがお届けします。

- 番組サイト: https://tani-radio.gohanokawari.com （準備中）
- コンセプト: [CONCEPT.md](CONCEPT.md)
- 残タスク: [tasks/](tasks/README.md)

番組の内容はAIが自動生成します。

## 開発

Node.js が必要です。

```bash
npm install
```

```bash
npm run dev
```

`npm run dev` は、仮の素材と音声でサンプル回を `public/_sample/` に生成してから開発サーバーを起動します。設計は [docs/engine-design.md](docs/engine-design.md) にあります。

サンプル回の音声は、次のものがあれば本物に近い形になります。無いものは電子音や合成音で代用します。

- ryoponの声: VOICEVOX を起動しておくと、`tools/voice.config.json` の声で読み上げます。読み上げた結果は `local/cache/voice/` に残るので、2回目からはエンジンが無くても使えます。
- BGM: ComfyUI（YuE2）を起動して `node tools/make-bgm.mjs` を実行すると `local/bgm/` に曲を作り、続けて `node tools/bgm-loop.mjs` でループにします。試聴ページは `/local/bgm/index.html` です。
- MP3への書き出しと曲の読み込みには ffmpeg を使います。無ければ WAV を書き出し、生成した曲は使いません。

検証用に、アーカイブ画面から番組の再生が終わるまでを音声つきで録画できます。Chrome と ffmpeg が必要です。

```bash
npm run record
```

サンプル回を作り直してから、画面に出さない Chrome で録画し、`local/recordings/` に MP4 を書き出します。録画中の音はスピーカーから出ません。録画はリポジトリにもサイトにも入れません。オプションは [tools/record.mjs](tools/record.mjs) の先頭にあります。

## ライセンス

| 対象 | ライセンス |
|---|---|
| ソースコードとドキュメント | [MIT](LICENSE) |
| ryoponとmuiのキャラクター素材・名前、番組名とロゴ | [権利を留保](assets/characters/LICENSE.md)。再利用はできません |

BGM、効果音、生成済みの各回はこのリポジトリに含まれません。
