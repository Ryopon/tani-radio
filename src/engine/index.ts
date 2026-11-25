// エンジンの束の入口（tools/engine.mjs が engines/<ハッシュ>/engine.js に書き出す。docs/engine-design.md の「エンジンの固定」）。
// 殻はこのモジュールを回ごとに dynamic import する。殻が使うのは ENGINE_API と mountPlayer だけ。
// ProceduralBackground と shadowsFor は、生成ツールが背景の静止画を、回が指すエンジンと同じシェーダで描くために出す（tools/background-still.mjs）。

/**
 * 殻とのつなぎの版。PlayerHost、Player、Symbol.for のキー、殻が用意するもの（書体など）の約束を変えたら上げる。
 * 殻は、それまでに出したすべての版を動かし続ける。
 */
export const ENGINE_API = 1;

export { mountPlayer } from './player';
export type { Player, PlayerHost } from './player';
export { ProceduralBackground } from './background';
export { shadowsFor } from './stage';
