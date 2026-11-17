import { FRAGMENT } from './background-shader';
import type { Season, SceneSpec } from './types';

/** 背景を描き直す回数（コマ/秒）。キャラクターは滑らかに動かし、背景だけリミテッドアニメの手触りにする。 */
const FPS = 8;
/** 描画するピクセル数の上限。超える画面では解像度を落とす。 */
const MAX_PIXELS = 2_600_000;
/** 視差がポインタへ寄る速さ（1コマあたりの割合）。 */
const PARALLAX_EASE = 0.35;

const SEASONS: Record<Season, number> = { spring: 0, summer: 1, autumn: 2, winter: 3 };
const TIMES: Record<NonNullable<SceneSpec['time']>, number> = { morning: 0, noon: 0.5, evening: 1 };
const WEATHERS: Record<NonNullable<SceneSpec['weather']>, number> = { clear: 0, cloudy: 1, rain: 2, snow: 3 };
const UNIFORMS = ['uRes', 'uStage', 'uTime', 'uDay', 'uSeason', 'uWeather', 'uMotion', 'uPar', 'uShadow', 'uView'] as const;

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

/** 日付（YYYY-MM-DD）の月から季節を決める。3〜5月が春、6〜8月が夏、9〜11月が秋、12〜2月が冬。 */
export function seasonOf(date: string): Season {
  const month = Number(date.slice(5, 7));
  if (month >= 3 && month <= 5) return 'spring';
  if (month >= 6 && month <= 8) return 'summer';
  if (month >= 9 && month <= 11) return 'autumn';
  return 'winter';
}

/** キャラクターの足元の影。舞台座標の x, y と横半径。 */
export type Shadow = readonly [number, number, number];

/**
 * WebGL で手続き描画する背景（スタジオの室内と、窓の外の景色）。画面全体を覆うキャンバスで、舞台の位置に合わせて描く。
 * 舞台の外側にも壁と床が続くので、どんな縦横比の画面でも余白は出ない。
 * WebGL が使えないときは create が undefined を返し、舞台は静止画の背景を使う。
 */
export class ProceduralBackground {
  readonly el: HTMLCanvasElement;
  /** WebGL の描画を失ったとき（GPUのリセットなど）。舞台は静止画に切り替える。 */
  lost = false;

  private readonly uniforms: Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;
  private spec?: SceneSpec;
  private season: Season = 'spring';
  private shadows: Shadow[] = [];
  private lastKey = '';
  private readonly parallax = [0, 0];
  private readonly pointer = [0, 0];

  static create(): ProceduralBackground | undefined {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false, depth: false, powerPreference: 'low-power' });
    if (!gl) return undefined;
    const program = link(gl);
    return program ? new ProceduralBackground(canvas, gl, program) : undefined;
  }

  private constructor(
    canvas: HTMLCanvasElement,
    private readonly gl: WebGLRenderingContext,
    program: WebGLProgram,
  ) {
    this.el = canvas;
    canvas.className = 'stage-bg-gl';
    canvas.setAttribute('aria-hidden', 'true');
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.uniforms = Object.fromEntries(UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)])) as typeof this.uniforms;

    canvas.addEventListener('webglcontextlost', (event) => {
      event.preventDefault();
      this.lost = true;
    });
    document.addEventListener('pointermove', this.track, { passive: true });
  }

  private readonly track = (event: PointerEvent): void => {
    // 視差はマウスだけ。指の動き（画面を下へスワイプして閉じる途中など）で景色がずれないようにする。
    if (event.pointerType !== 'mouse') return;
    this.pointer[0] = (event.clientX / innerWidth - 0.5) * 2;
    this.pointer[1] = (event.clientY / innerHeight - 0.5) * 2;
  };

  /** 片付けて、WebGL の描画を手放す。 */
  destroy(): void {
    document.removeEventListener('pointermove', this.track);
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
    this.lost = true;
  }

  /**
   * 窓の外の景色だけを、width×height の静止画に描いて data URL で返す。アーカイブのサムネイルに使う。
   * 線のゆれと粒の動きは止める。
   */
  snapshot(spec: SceneSpec, date: string, width: number, height: number): string {
    const gl = this.gl;
    const u = this.uniforms;
    this.el.width = width;
    this.el.height = height;
    gl.viewport(0, 0, width, height);
    gl.uniform2f(u.uRes, width, height);
    gl.uniform3f(u.uStage, 0, 0, width);
    gl.uniform1f(u.uTime, 0);
    gl.uniform1f(u.uDay, TIMES[spec.time ?? 'morning']);
    gl.uniform1f(u.uSeason, SEASONS[spec.season ?? seasonOf(date)]);
    gl.uniform1f(u.uWeather, WEATHERS[spec.weather ?? 'clear']);
    gl.uniform1f(u.uMotion, 0);
    gl.uniform2f(u.uPar, 0, 0);
    gl.uniform3fv(u.uShadow, new Float32Array(6));
    gl.uniform1f(u.uView, 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.lastKey = '';
    return this.el.toDataURL('image/jpeg', 0.85);
  }

  /**
   * WebGL が使えないとき用の背景の静止画（スタジオの室内と窓の外）を size×size の WebP（data URL）で描く。
   * 生成ツールが画面なしの Chrome で呼び、回のフォルダに書き出す（tools/background-still.mjs）。
   * 舞台（横 1000）の左上が stage[0], stage[1] に来るように描く（docs/engine-design.md の「背景の描き方」）。線のゆれと粒の動きは止める。
   */
  still(spec: SceneSpec, date: string, size: number, stage: readonly [number, number, number], shadows: readonly Shadow[]): string {
    const gl = this.gl;
    const u = this.uniforms;
    this.el.width = size;
    this.el.height = size;
    gl.viewport(0, 0, size, size);
    gl.uniform2f(u.uRes, size, size);
    gl.uniform3f(u.uStage, stage[0], stage[1], stage[2]);
    gl.uniform1f(u.uTime, 0);
    gl.uniform1f(u.uDay, TIMES[spec.time ?? 'morning']);
    gl.uniform1f(u.uSeason, SEASONS[spec.season ?? seasonOf(date)]);
    gl.uniform1f(u.uWeather, WEATHERS[spec.weather ?? 'clear']);
    gl.uniform1f(u.uMotion, 0);
    gl.uniform2f(u.uPar, 0, 0);
    const shadow = new Float32Array(6);
    shadows.slice(0, 2).forEach((s, i) => shadow.set(s, i * 3));
    gl.uniform3fv(u.uShadow, shadow);
    gl.uniform1f(u.uView, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.lastKey = '';
    return this.el.toDataURL('image/webp', 0.82);
  }

  /** 描く場面。season を省くと date の季節にする。 */
  set(spec: SceneSpec, date: string, shadows: Shadow[]): void {
    this.spec = spec;
    this.season = spec.season ?? seasonOf(date);
    this.shadows = shadows;
  }

  /**
   * 毎フレーム呼ぶ。コマが変わったとき、舞台の位置や場面が変わったときだけ描き直す。
   * stage は舞台の位置（CSSピクセル、画面座標）。
   */
  render(stage: DOMRect, now: number): void {
    if (this.lost || !this.spec || stage.width === 0) return;
    const still = reducedMotion.matches;
    const step = still ? 0 : Math.floor((now / 1000) * FPS);
    const width = this.el.clientWidth;
    const height = this.el.clientHeight;
    const spec = this.spec;
    const key = `${step}|${stage.left}|${stage.top}|${stage.width}|${width}|${height}|${this.season}|${spec.time}|${spec.weather}|${this.shadows.join()}`;
    if (key === this.lastKey) return;
    this.lastKey = key;

    let dpr = Math.min(devicePixelRatio || 1, 2);
    if (width * height * dpr * dpr > MAX_PIXELS) dpr = Math.sqrt(MAX_PIXELS / (width * height));
    const w = Math.round(width * dpr);
    const h = Math.round(height * dpr);
    if (this.el.width !== w || this.el.height !== h) {
      this.el.width = w;
      this.el.height = h;
    }

    for (let i = 0; i < 2; i++) this.parallax[i] += ((still ? 0 : this.pointer[i]) - this.parallax[i]) * PARALLAX_EASE;
    const shadow = new Float32Array(6);
    this.shadows.slice(0, 2).forEach((s, i) => shadow.set(s, i * 3));

    const gl = this.gl;
    const u = this.uniforms;
    const canvasRect = this.el.getBoundingClientRect();
    // 親が拡縮されているとき（スワイプで閉じる途中など）、画面座標は拡縮後の値になる。キャンバスの中の座標（拡縮前）に戻す。
    const k = canvasRect.width / width || 1;
    gl.viewport(0, 0, w, h);
    gl.uniform2f(u.uRes, w, h);
    gl.uniform3f(u.uStage, ((stage.left - canvasRect.left) / k) * dpr, ((stage.top - canvasRect.top) / k) * dpr, (stage.width / k) * dpr);
    gl.uniform1f(u.uTime, step / FPS);
    gl.uniform1f(u.uDay, TIMES[spec.time ?? 'morning']);
    gl.uniform1f(u.uSeason, SEASONS[this.season]);
    gl.uniform1f(u.uWeather, WEATHERS[spec.weather ?? 'clear']);
    gl.uniform1f(u.uMotion, still ? 0 : 1);
    gl.uniform2f(u.uPar, this.parallax[0], this.parallax[1]);
    gl.uniform3fv(u.uShadow, shadow);
    gl.uniform1f(u.uView, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}

function link(gl: WebGLRenderingContext): WebGLProgram | undefined {
  const compile = (type: number, source: string): WebGLShader | undefined => {
    const shader = gl.createShader(type);
    if (!shader) return undefined;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
    console.warn('背景シェーダのコンパイルに失敗しました', gl.getShaderInfoLog(shader));
    return undefined;
  };
  const vertex = compile(gl.VERTEX_SHADER, 'attribute vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }');
  const fragment = compile(gl.FRAGMENT_SHADER, FRAGMENT);
  const program = gl.createProgram();
  if (!vertex || !fragment || !program) return undefined;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.bindAttribLocation(program, 0, 'a');
  gl.linkProgram(program);
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : undefined;
}
