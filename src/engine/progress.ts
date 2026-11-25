// 聞いた位置の保存の決まり。エンジン（書く側）と殻のアーカイブ（進捗の線を読む側）が同じ値を使う。
// エンジンは回ごとに固定されるので、ここを変えると古いエンジンと殻で食い違う。変えない（docs/engine-design.md の「殻とエンジンのつなぎ」）。

/** 聞き終えたとみなす割合。 */
export const FINISHED = 0.97;

/** 聞いた位置（秒、整数）の保存先。 */
export const positionKey = (date: string): string => `tani-radio:position:${date}`;
