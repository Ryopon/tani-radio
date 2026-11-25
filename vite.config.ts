import { existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

/**
 * 本番のビルドに見本の回を入れない（tasks/19）。
 * - public/_sample/（npm run sample の出力。公開しない仮素材やモックを含む）を dist から消す。
 * - index.html の data-episodes と data-episode-base（開発中に見本の一覧を読ませる指定）を外し、本番の /episodes.json と /ep/ を読ませる。
 *   data-dev-engine（見本の回を作業中のエンジンで再生する指定）も外す。
 */
function noSamples(): Plugin {
  let outDir = 'dist';
  return {
    name: 'tani-radio:no-samples',
    apply: 'build',
    configResolved(config) {
      outDir = join(config.root, config.build.outDir);
    },
    transformIndexHtml(html) {
      return html.replace(/\s+data-episodes="[^"]*"/, '').replace(/\s+data-episode-base="[^"]*"/, '').replace(/\s+data-dev-engine(="[^"]*")?(?=[\s>])/, '');
    },
    closeBundle() {
      const sample = join(outDir, '_sample');
      rmSync(sample, { recursive: true, force: true });
      if (existsSync(sample)) throw new Error(`${sample} を消せませんでした。公開物に見本の回が入ります`);
    },
  };
}

export default defineConfig({
  plugins: [noSamples()],
});
