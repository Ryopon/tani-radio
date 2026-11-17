// その回だけの仕掛けを動かす枠（sandbox 付きの iframe）の中の橋渡し。
// tools/make-frame.mjs が、このファイルを public/custom-frame-v1.html の中に書き込み、ハッシュで CSP に許す。
// 書き換えたら `node tools/make-frame.mjs` を実行する。メッセージの形を変えるときは、過去回を壊さないよう
// ファイル名の版（v1）を上げて新しい枠を作る（docs/engine-design.md の「その回だけの仕掛け」）。
//
// 守りの要は、この橋渡しではなく、iframe の sandbox（allow-scripts のみ）、枠のページの CSP、親（src/engine/custom.ts）の検査。
// 仕掛けのコードはこの橋渡しと同じ環境で動くので、ここで消した関数は取り戻せる。ここでの手当ては多層の守りの一つにすぎない。
(() => {
  'use strict';
  // sandbox の中（オリジンが不透明）で、どこかに埋め込まれているときだけ動く。直接開かれたら何もしない。
  if (self.origin !== 'null' || window.parent === window) return;

  let port = null;
  let mod = null;
  let started = false;
  let lastAlive = 0;
  const root = document.getElementById('root');
  const fail = (message) => {
    try {
      port?.postMessage({ type: 'error', message: String(message).slice(0, 300) });
    } catch {
      /* 親に届かなくても、親の監視が時間切れで消す */
    }
  };
  addEventListener('error', (event) => fail(event.message));
  addEventListener('unhandledrejection', (event) => fail(event.reason?.message ?? event.reason));

  // 外への抜け道をふさいでおく（多層の守り）。
  for (const name of ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'RTCPeerConnection', 'webkitRTCPeerConnection', 'Worker', 'SharedWorker', 'open']) {
    try {
      Object.defineProperty(window, name, { value: undefined, configurable: false, writable: false });
    } catch {
      /* 消せないものは CSP と sandbox に任せる */
    }
  }

  addEventListener('message', async (event) => {
    if (port || event.source !== window.parent || event.data?.type !== 'init' || !event.ports[0]) return;
    port = event.ports[0];
    const { source, images, stage } = event.data;
    const urls = {};
    for (const [name, blob] of Object.entries(images ?? {})) if (blob instanceof Blob) urls[name] = URL.createObjectURL(blob);
    try {
      const url = URL.createObjectURL(new Blob([String(source)], { type: 'text/javascript' }));
      mod = (await import(url)).default;
      URL.revokeObjectURL(url);
      if (!mod || typeof mod.mount !== 'function') throw new Error('仕掛けの default export に mount がありません');
    } catch (error) {
      fail(error?.message ?? error);
      return;
    }
    const ctx = Object.freeze({
      stage: Object.freeze({ width: Number(stage?.width) || 0, height: Number(stage?.height) || 0 }),
      image: (name) => urls[name] ?? null,
      face: (who, face, ms) => port.postMessage({ type: 'face', who: String(who), face: String(face), ms: Number(ms) }),
      sound: (who) => port.postMessage({ type: 'sound', who: String(who) }),
    });
    port.onmessage = (message) => {
      const data = message.data;
      try {
        if (data?.type === 'mount' && !started) {
          started = true;
          mod.mount(root, ctx);
        } else if (data?.type === 'update' && started) {
          mod.update?.(Number(data.t));
          const now = performance.now();
          if (now - lastAlive > 500) {
            lastAlive = now;
            port.postMessage({ type: 'alive' });
          }
        } else if (data?.type === 'unmount' && started) {
          started = false;
          mod.unmount?.();
        }
      } catch (error) {
        fail(error?.message ?? error);
      }
    };
    port.postMessage({ type: 'ready' });
  });
})();
