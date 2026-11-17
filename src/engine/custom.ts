import { STAGE_H, STAGE_W } from './stage-size';
import type { CustomSeg, Who } from './types';

/**
 * その回だけの仕掛け（tracks.custom）を、sandbox 付きの iframe の中で動かす（docs/engine-design.md の「その回だけの仕掛け」）。
 *
 * - iframe は allow-scripts だけを許す。allow-same-origin、allow-popups、allow-top-navigation*、allow-forms、allow-modals は
 *   付けない（付けると、親のページ、保存、ポップアップ、ページの移動に手が届く）。
 * - 枠のページ（public/custom-frame-v1.html）は固定のファイルで、仕掛けのコードと画像は親が読んで渡す。枠からは外へ通信できない。
 * - 枠とのやりとりは MessageChannel のポートだけにし、決まった形のメッセージだけを受ける。
 * - 壊れたら（例外、読み込みの失敗、別のページへの移動）その仕掛けを消し、同じ回では二度と出さない。番組は続ける。
 *   遅いだけかもしれない時間切れも消すが、エラーとは分けて記録する。
 * - 無限ループは、枠が親と同じスレッドで動くと親も止まるので、再生中には防げない。公開前の通し再生テスト（tools/playthrough.mjs）で落とす。
 */

/** 枠のページ。中身を変えるときは版を上げて新しいファイルにする（過去回の仕掛けを壊さないため）。 */
const FRAME_URL = '/custom-frame-v1.html';
/** 区間の何秒前から枠を用意しておくか。 */
const PREPARE = 2;
/** 読み込みから ready までの時間切れ（ミリ秒）。画面が裏にあるあいだは数えない。 */
const READY_TIMEOUT = 5000;
/** update への応答（alive）が途切れたとみなす時間（ミリ秒）。 */
const ALIVE_TIMEOUT = 3000;
/** 表情の一時的な指示の最長（ミリ秒）と、1秒あたりの依頼の上限。 */
const FACE_MAX = 5000;
const REQUESTS_PER_SECOND = 8;
/** 反応音の、1秒あたりの上限。 */
const SOUNDS_PER_SECOND = 2;

export interface CustomError {
  module: string;
  kind: 'error' | 'timeout' | 'navigation' | 'load';
  message: string;
}

/** 通し再生テストが読む、仕掛けのエラーの記録。 */
declare global {
  interface Window {
    __taniRadio?: { customErrors: CustomError[] };
  }
}

export interface CustomHost {
  /** 枠を置く要素（舞台座標で拡縮される舞台の中）。 */
  layer: HTMLElement;
  /** その回のフォルダ。仕掛けのコードと画像はここから読む。 */
  base: URL;
  /** キャラクターの表情とポーズの名前（リグにあるものだけを受ける）。 */
  faces: Record<Who, string[]>;
  face(who: Who, face: string, until: number): void;
  sound(who: Who): void;
  clearFaces(): void;
}

interface Running {
  seg: CustomSeg;
  frame: HTMLIFrameElement;
  port?: MessagePort;
  /** 枠に渡したポート。ready が来たら port として使い始める。 */
  pending?: MessagePort;
  loads: number;
  /** 枠のページを読み込んだ時刻。準備の時間切れはここから数える（読み込む前は undefined）。 */
  loadedAt?: number;
  hiddenFor: number;
  lastAlive: number;
  mounted: boolean;
  requests: number[];
  sounds: number[];
}

const record = (error: CustomError): void => {
  window.__taniRadio ??= { customErrors: [] };
  window.__taniRadio.customErrors.push(error);
  console.warn(`その回だけの仕掛け（${error.module}）を止めました: ${error.kind} ${error.message}`);
};

export class CustomLayer {
  private running?: Running;
  /** 壊れた仕掛け。同じ回では二度と出さない。 */
  private readonly broken = new Set<string>();
  private readonly sources = new Map<string, Promise<{ source: string; images: Record<string, Blob> }>>();
  private hiddenSince = 0;

  constructor(
    private readonly segs: readonly CustomSeg[],
    private readonly host: CustomHost,
  ) {
    document.addEventListener('visibilitychange', this.onVisibility);
  }

  private readonly onVisibility = (): void => {
    const run = this.running;
    if (document.hidden) this.hiddenSince = performance.now();
    else if (run && this.hiddenSince) {
      // 裏にあったあいだは、時間切れの時計を止めていたことにする（枠を読み込む前の分は数えない）。
      const away = performance.now() - Math.max(this.hiddenSince, run.loadedAt ?? Infinity);
      this.hiddenSince = 0;
      if (!(away > 0)) return;
      run.hiddenFor += away;
      run.lastAlive += away;
    }
  };

  destroy(): void {
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.stop();
  }

  /** 毎フレーム呼ぶ。t は再生位置。区間に入ったら用意し、出たら片付ける。 */
  render(t: number, playing: boolean): void {
    const seg = this.segs.find((s) => !this.broken.has(s.module) && t >= s.start - PREPARE && t < s.end);
    if (this.running && this.running.seg !== seg) this.stop();
    if (!seg) return;
    if (!this.running) this.start(seg);
    const run = this.running;
    if (!run?.port) {
      if (run?.loadedAt !== undefined && !document.hidden && performance.now() - run.loadedAt - run.hiddenFor > READY_TIMEOUT) this.fail(run, 'timeout', '準備が時間内に終わりませんでした');
      return;
    }
    if (t < seg.start) return;
    if (!run.mounted) {
      run.mounted = true;
      run.frame.style.visibility = 'visible';
      run.lastAlive = performance.now();
      run.port.postMessage({ type: 'mount' });
    }
    run.port.postMessage({ type: 'update', t: t - seg.start });
    if (playing && !document.hidden && performance.now() - run.lastAlive > ALIVE_TIMEOUT) this.fail(run, 'timeout', '応答が止まりました');
  }

  private load(seg: CustomSeg): Promise<{ source: string; images: Record<string, Blob> }> {
    let loading = this.sources.get(seg.module);
    if (!loading) {
      const get = async (path: string): Promise<Response> => {
        const response = await fetch(new URL(path, this.host.base));
        if (!response.ok) throw new Error(`${path} を読めません（${response.status}）`);
        return response;
      };
      loading = (async () => {
        const source = await (await get(seg.module)).text();
        const images: Record<string, Blob> = {};
        for (const name of seg.images ?? []) images[name] = await (await get(name)).blob();
        return { source, images };
      })();
      this.sources.set(seg.module, loading);
    }
    return loading;
  }

  private start(seg: CustomSeg): void {
    const frame = document.createElement('iframe');
    // src を決めてから DOM に入れる（あとから src を変えると、履歴が増えることがある）。
    frame.setAttribute('sandbox', 'allow-scripts');
    frame.setAttribute('referrerpolicy', 'no-referrer');
    frame.setAttribute('aria-hidden', 'true');
    frame.setAttribute('tabindex', '-1');
    frame.className = 'custom-frame';
    frame.src = FRAME_URL;
    const [x, y, w, h] = seg.rect ?? [0, 0, STAGE_W, STAGE_H];
    Object.assign(frame.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px`, visibility: 'hidden' });
    // 指の操作は、タップを使うと台本で決めた仕掛けだけが受ける。それ以外はつつきや視線のために下へ通す。
    frame.style.pointerEvents = seg.interactive ? 'auto' : 'none';
    const run: Running = { seg, frame, loads: 0, hiddenFor: 0, lastAlive: performance.now(), mounted: false, requests: [], sounds: [] };
    this.running = run;
    frame.addEventListener('load', () => {
      run.loads++;
      // 2回目の load は、枠が自分で別のページへ移ったということ。
      if (run.loads > 1) {
        this.fail(run, 'navigation', '枠が別のページへ移りました');
        return;
      }
      run.loadedAt = performance.now();
      this.load(seg).then(
        ({ source, images }) => {
          if (this.running !== run || !frame.contentWindow) return;
          const channel = new MessageChannel();
          channel.port1.onmessage = (event) => this.onMessage(run, event.data);
          // 枠はオリジンが不透明なので、送り先は '*' になる。届け先は自分で作った枠の window だけ。
          frame.contentWindow.postMessage({ type: 'init', source, images, stage: { width: w, height: h } }, '*', [channel.port2]);
          run.pending = channel.port1;
        },
        (error: unknown) => this.fail(run, 'load', String(error instanceof Error ? error.message : error)),
      );
    });
    this.host.layer.append(frame);
  }

  private onMessage(run: Running, data: unknown): void {
    if (this.running !== run || typeof data !== 'object' || data === null) return;
    const message = data as Record<string, unknown>;
    const type = message.type;
    if (type === 'ready') {
      run.port = run.pending;
      return;
    }
    if (type === 'alive') {
      run.lastAlive = performance.now();
      return;
    }
    if (type === 'error') {
      this.fail(run, 'error', String(message.message ?? '').slice(0, 300));
      return;
    }
    // ここから先は依頼。回数に上限を付け、名前はリグにあるものだけを受ける。
    const now = performance.now();
    run.requests = run.requests.filter((at) => now - at < 1000);
    if (run.requests.length >= REQUESTS_PER_SECOND) return;
    run.requests.push(now);
    const who = message.who;
    if (who !== 'ryopon' && who !== 'mui') return;
    if (type === 'face') {
      const face = String(message.face ?? '');
      const ms = Math.min(Math.max(Number(message.ms) || 0, 0), FACE_MAX);
      if (this.host.faces[who].includes(face)) this.host.face(who, face, now + ms);
    } else if (type === 'sound') {
      // 番組の音声とは別に鳴らすのは、操作への反応音だけ（設計の柱2）。タップを受ける仕掛けで、押された直後だけ鳴らす。
      const activation = (navigator as Navigator & { userActivation?: { isActive: boolean } }).userActivation;
      run.sounds = run.sounds.filter((at) => now - at < 1000);
      if (!run.seg.interactive || !activation?.isActive || run.sounds.length >= SOUNDS_PER_SECOND) return;
      run.sounds.push(now);
      this.host.sound(who);
    }
  }

  private fail(run: Running, kind: CustomError['kind'], message: string): void {
    this.broken.add(run.seg.module);
    record({ module: run.seg.module, kind, message });
    if (this.running === run) this.stop();
  }

  private stop(): void {
    const run = this.running;
    if (!run) return;
    this.running = undefined;
    // 枠ごと消すことが片付けになる（仕掛けの unmount は待たない。シークで戻ったときに古い枠と重ならないように）。
    run.frame.remove();
    (run.port ?? run.pending)?.close();
    this.host.clearFaces();
  }
}
