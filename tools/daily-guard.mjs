// 毎朝の生成の AI のコマンドを、実行の直前に確かめるフック（.claude/daily-settings.json の PreToolUse）。
// 許可の設定だけでは、ls や git log のような「読むだけ」のコマンドが自動で通るので、ここで tools/daily.mjs の決まった形以外を止める。
// 終了コード 2 で止め、理由を AI に返す。
import { readFileSync } from 'node:fs';

const ALLOWED = /^node tools\/daily\.mjs (history|news collect|news read \d{1,4}|make|check)$/;

let input;
try {
  input = JSON.parse(readFileSync(0, 'utf8'));
} catch {
  console.error('フックの入力を読めないので止めます');
  process.exit(2);
}
const command = String(input?.tool_input?.command ?? '').trim();
if (!ALLOWED.test(command)) {
  console.error(`実行できるのは node tools/daily.mjs の history、news collect、news read <番号>、make、check だけです（止めたコマンド: ${command.slice(0, 120)}）`);
  process.exit(2);
}
process.exit(0);
