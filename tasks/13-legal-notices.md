# 13 免責事項・AI生成の明記・クレジット

状態: 進行中（クレジット、表示文、免責事項、連絡先は確定。おたよりの部分は11の決め直し待ち）

## 決まっていること

- ニュースなど番組の内容がAI生成であることを明記する。
- 情報の真偽について責任を負わない旨の免責事項を載せる。
- 不特定多数が閲覧できるサイトとして公開する。
- 音声の中では AI 生成に触れない。表示は画面、サイト、MP3 のタグだけ（2026-11-18）。

## やること

- [x] AI生成であることの表示文と表示場所の案を作る（サイト共通、各回の画面。[docs/legal-text.md](../docs/legal-text.md)、`src/site/notices.ts`）
- [x] 免責事項の文面の案を書く
- [x] クレジット一覧を作る（音声 [01](01-voice-ryopon.md)、BGM [03](03-bgm.md)。画像の出典は [10](10-news-sources-and-images.md) で画像を使うときに、カードと「この回の出典」に出す）
  - muiの効果音は自作の合成音なので、クレジットは要らない（[02](02-mui-sound-effects.md)）。
- [x] 声のクレジット（[01](01-voice-ryopon.md) で選んだ声の書式）を、各回の画面とサイト共通のクレジットに入れる（2026-11-17）
- [x] アイコン（lucide、ISC License）のライセンス表記をクレジットに入れる（2026-11-17。書体の SIL Open Font License とあわせて全文を `public/third-party-licenses.txt` に載せた）
- [x] おたよりの取り扱い方針の案を書く（公開範囲、削除依頼の受け方）
- [x] 本人が AI 生成の表示、免責事項、権利、運営者、連絡先の文面を確認する（2026-11-18、今の案で確定）
- [ ] 本人がおたよりの部分の文面を確認する（[11](11-otayori.md) でおたよりの使い方を決め直してから）
- [x] 権利者からの連絡窓口を用意する（2026-11-18、X の DM。`src/site/notices.ts` の `CONTACT`）

## クレジット（2026-11-17）

- 各回: 生成ツールが `episode.json` の `credits` に、使った声（「声: VOICEVOX もち子さん(cv明日葉よもぎ)」）と BGM（「BGM: YuE2 で生成」）を書く。表記は `tools/audio.mjs` の `VOICE_CREDIT`。電子音や仮の曲で作った回は公開できない（形式チェックで止まる）。
- サイト共通: 「免責事項とクレジット」の面に、声、BGM、アイコン（Lucide、ISC License）、書体（SIL Open Font License）を出す（`src/site/shell.ts` の `SITE_CREDITS`）。番組の画面から開いたときは、その回の `credits` と重ならないように並べる。
- ライセンスの全文: アイコンと書体は、配布物に著作権表示と許諾文を含めることが条件なので、`node tools/make-licenses.mjs` で `public/third-party-licenses.txt` にまとめ、面からリンクした。Lucide のうち Feather 由来のアイコン（`x`、`search`、`info`、`chevron-down` など）は MIT で、その表記も同じファイルに入っている。
- muiの効果音とつつきの音は自作の合成音なので載せない（[02](02-mui-sound-effects.md)）。
- ModuRadio は、使うと決まってから足す（[20](20-radio-sound.md)）。
- 再生エンジンの視線などの動かし方を参考にした myradio（MIT）は、コードを写していないので載せていない（[docs/engine-design.md](../docs/engine-design.md)）。

## 完了条件

サイトに免責事項、AI生成の表示、クレジットが載っている。公開前に必須。
