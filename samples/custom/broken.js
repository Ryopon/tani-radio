// わざと壊した仕掛け。mount で例外を出す。エンジンがこの仕掛けだけを消して番組を続けるか、
// 通し再生テスト（tools/playthrough.mjs）が見つけて通常版に切り替えるかを確かめるためのもの。
export default {
  mount() {
    throw new Error('わざと壊した仕掛けです');
  },
  update() {},
  unmount() {},
};
