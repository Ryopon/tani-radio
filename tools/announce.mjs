// 新しい回の告知を Discord の Webhook に送る（tools/publish.mjs が、本物の R2 に公開できたときに呼ぶ）。
// Webhook の URL はリポジトリ直下の .env の DISCORD_WEBHOOK_URL（.gitignore 済み、毎朝の AI は読めない）。なければ送らない。
const SITE_URL = 'https://tani-radio.gohanokawari.com';

/** 告知の本文。タイトルは AI が書くので、メンション（@everyone など）は効かないようにする。 */
export function announceBody(entry) {
  const name = entry.number ? `第${entry.number}回「${entry.title}」` : `「${entry.title}」`;
  return { content: `${name}を公開しました\n${SITE_URL}/ep/${entry.date}/`, allowed_mentions: { parse: [] } };
}

/** 送る。送れなくても公開の結果は変えない（警告を出すだけ。1回だけやり直す）。 */
export async function announce(entry, webhook) {
  if (!webhook) return false;
  const body = JSON.stringify(announceBody(entry));
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const res = await fetch(webhook, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, signal: AbortSignal.timeout(10_000) });
      if (res.ok) {
        console.log('Discord に告知しました');
        return true;
      }
      console.warn(`Discord への告知に失敗しました（${res.status}）`);
    } catch (error) {
      console.warn(`Discord への告知に失敗しました（${error.message}）`);
    }
  }
  return false;
}
