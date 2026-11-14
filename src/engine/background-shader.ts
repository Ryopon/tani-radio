/**
 * 手続き描画の背景「谷」のフラグメントシェーダ（WebGL1 / GLSL ES 1.0）。
 *
 * 絵づくりの決まり（キャラクターを前に出すため）:
 * - 線は色トレス（塗りを暗くした色）で、キャラクターの主線より細い。遠景は線なし。
 * - 塗りはベタ、影1段、ハイライト帯1本。グラデーションは空だけで、4段に区切る。
 * - 彩度とコントラストはキャラクターより一段下げ、遠いものほど空の色に溶かす。
 * - 動きはコマ数を落として（エンジン側で 8コマ/秒）、コマごとに線をわずかに震わせる。
 *
 * 画面は放送スタジオの室内。壁と窓と床を舞台座標（横 1000、y は下向き、docs/ui-design.md の「舞台の配置」）で描き、
 * 窓の中に谷の景色を描く。谷の景色は 2800×2800 の景色座標で組んであり、窓にはその一部を切り取って映す。
 */
export const FRAGMENT = /* glsl */ `
precision highp float;
uniform vec2 uRes;      // 描画ピクセル
uniform vec3 uStage;    // 舞台の左、上（上端から）、一辺（描画ピクセル）
uniform float uTime;    // コマ数で区切った秒
uniform float uDay;     // 0 朝, 0.5 昼, 1 夕方
uniform float uSeason;  // 0 春, 1 夏, 2 秋, 3 冬
uniform float uWeather; // 0 晴れ, 1 くもり, 2 雨, 3 雪
uniform float uMotion;  // 0 で線のゆれを止める
uniform vec2 uPar;      // 視差（-1〜1）
uniform vec3 uShadow[2];// キャラクターの足元の影（舞台座標の x, y, 横半径）
uniform float uView;    // 1 なら室内を描かず、窓の外の景色だけを画面いっぱいに描く（サムネイル）

vec3 col;
float AA;

vec3 C(float r, float g, float b) { return vec3(r, g, b) / 255.; }
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * noise(p); p *= 2.03; a *= .5; } return s; }
float sdCircle(vec2 p, float r) { return length(p) - r; }
float sdBox(vec2 p, vec2 b) { vec2 d = abs(p) - b; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
float sdSeg(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h); }
float smin(float a, float b, float k) { float h = clamp(.5 + .5 * (b - a) / k, 0., 1.); return mix(b, a, h) - k * h * (1. - h); }
float sdTri(vec2 p, vec2 p0, vec2 p1, vec2 p2) {
  vec2 e0 = p1 - p0, e1 = p2 - p1, e2 = p0 - p2;
  vec2 v0 = p - p0, v1 = p - p1, v2 = p - p2;
  vec2 q0 = v0 - e0 * clamp(dot(v0, e0) / dot(e0, e0), 0., 1.);
  vec2 q1 = v1 - e1 * clamp(dot(v1, e1) / dot(e1, e1), 0., 1.);
  vec2 q2 = v2 - e2 * clamp(dot(v2, e2) / dot(e2, e2), 0., 1.);
  float s = sign(e0.x * e2.y - e0.y * e2.x);
  vec2 d = min(min(vec2(dot(q0, q0), s * (v0.x * e0.y - v0.y * e0.x)),
                   vec2(dot(q1, q1), s * (v1.x * e1.y - v1.y * e1.x))),
                   vec2(dot(q2, q2), s * (v2.x * e2.y - v2.y * e2.x)));
  return -sqrt(d.x) * sign(d.y);
}

// 手描きの線のゆれ。コマが変わるたびに種が変わり、形がわずかに震える。
vec2 boil(vec2 p, float amp) {
  float s = floor(uTime * 8.);
  return p + (vec2(noise(p * .012 + s * 3.1), noise(p * .012 + s * 5.7 + 9.)) - .5) * amp * uMotion;
}

vec3 lineOf(vec3 fill) { return mix(fill * vec3(.62, .57, .58), C(90., 70., 64.), .25); }
void fill(float d, vec3 c) { col = mix(col, c, 1. - smoothstep(-AA, AA, d)); }
void stroke(float d, vec3 c, float w) { col = mix(col, c, 1. - smoothstep(w * .5 - AA, w * .5 + AA, abs(d))); }
void shape(float d, vec3 c, float w) { fill(d, c); stroke(d, lineOf(c), w); }
// 塗りの内側、表面から band だけ明るくする（ハイライト帯）。
void rim(float d, vec3 c, float band) { fill(max(d, -d - band), c); }

vec3 pFar, pHill1, pHill2, pGround, pCanopy, pCanopy2, pPart1, pPart2;
void palette() {
  if (uSeason < .5) {         // 春
    pFar = C(185., 201., 220.); pHill1 = C(200., 226., 170.); pHill2 = C(170., 212., 149.); pGround = C(185., 220., 154.);
    pCanopy = C(246., 204., 213.); pCanopy2 = C(233., 169., 186.); pPart1 = C(249., 215., 222.); pPart2 = C(242., 184., 198.);
  } else if (uSeason < 1.5) { // 夏
    pFar = C(166., 192., 218.); pHill1 = C(169., 217., 145.); pHill2 = C(141., 203., 123.); pGround = C(162., 210., 136.);
    pCanopy = C(134., 197., 111.); pCanopy2 = C(102., 171., 90.); pPart1 = C(255., 246., 200.); pPart2 = C(255., 246., 200.);
  } else if (uSeason < 2.5) { // 秋
    pFar = C(196., 195., 209.); pHill1 = C(223., 211., 158.); pHill2 = C(208., 187., 126.); pGround = C(220., 199., 146.);
    pCanopy = C(239., 171., 108.); pCanopy2 = C(217., 132., 79.); pPart1 = C(239., 160., 96.); pPart2 = C(231., 194., 92.);
  } else {                    // 冬
    pFar = C(207., 216., 228.); pHill1 = C(239., 242., 245.); pHill2 = C(226., 232., 239.); pGround = C(244., 245., 247.);
    pCanopy = C(231., 236., 241.); pCanopy2 = C(211., 219., 229.); pPart1 = C(255., 255., 255.); pPart2 = C(255., 255., 255.);
  }
}

float hFar(float x) { return 960. + 60. * sin(x * .0021 + 1.) + 35. * sin(x * .0053 + 2.) - 90. * fbm(vec2(x * .003, 1.3)); }
float hBack(float x) { return 1075. + 45. * sin(x * .0027 + .3) + 22. * sin(x * .0071 + 1.7); }
float hFront(float x) { return 1255. + 14. * sin(x * .0041 + .8) + 8. * sin(x * .011); }
// 高さの関数から表面までのおおよその距離を出す（傾きで割って、線の太さをそろえる）。
#define SURF(fn, p) ((fn(p.x) - p.y) / sqrt(1. + pow((fn(p.x + 1.) - fn(p.x - 1.)) * .5, 2.)))

float cloudSD(vec2 p, float s) {
  float d = sdCircle(p - vec2(0, -42) * s, 68. * s);
  d = smin(d, sdCircle(p - vec2(-82, -8) * s, 46. * s), 18. * s);
  d = smin(d, sdCircle(p - vec2(80, -14) * s, 54. * s), 18. * s);
  d = smin(d, sdCircle(p - vec2(-34, -78) * s, 44. * s), 18. * s);
  return max(d, p.y - 12. * s);
}
void cloud(vec2 p, vec2 c, float s, vec3 skyTop) {
  vec2 q = boil(p, 3.) - c;
  if (abs(q.x) > 200. * s || abs(q.y) > 160. * s) return;
  float d = cloudSD(q, s);
  vec3 w = C(255., 253., 248.);
  vec3 sh = mix(w, skyTop, .28);
  fill(d, w);
  fill(max(d, -(q.y + 14. * s)), sh);
  stroke(d, lineOf(sh), 3.);
}

float canopySD(vec2 p, vec2 c) {
  float d = sdCircle(p - c, 150.);
  d = smin(d, sdCircle(p - c - vec2(-120., 60.), 100.), 40.);
  d = smin(d, sdCircle(p - c - vec2(130., 50.), 110.), 40.);
  d = smin(d, sdCircle(p - c - vec2(40., -110.), 105.), 40.);
  d = smin(d, sdCircle(p - c - vec2(-80., -80.), 90.), 40.);
  return uSeason > 2.5 ? d + 30. : d;
}

void particles(vec2 p, float t, float cell, float size, float speed, float seed, float density) {
  vec2 q = p; q.y -= t * speed; q.x -= t * speed * .35;
  vec2 id = floor(q / cell);
  vec2 f = q - (id + .5) * cell;
  float h = hash(id + seed);
  if (h > density) return;
  f -= (vec2(hash(id + 3.1 + seed), hash(id + 7.7 + seed)) - .5) * cell * .4;
  f.x -= sin(t * 1.4 + h * 30.) * cell * .08;
  float a = t * (1. + h) + h * 20.;
  vec2 r = mat2(cos(a), -sin(a), sin(a), cos(a)) * f;
  vec3 c = mix(pPart1, pPart2, step(.5, fract(h * 13.)));
  if (uWeather > 2.5) {
    shape(sdCircle(f, size * .6), C(255., 255., 255.), 2.);
  } else if (uSeason > .5 && uSeason < 1.5) {
    fill((abs(f.x) + abs(f.y) * .7 - size * .5) * .7, mix(c, col, .3)); // 夏: きらきら
  } else {
    shape((length(r / vec2(size, size * .5)) - 1.) * size * .5, c, 2.); // 花びら、落ち葉
  }
}
void rain(vec2 p, float t) {
  vec2 q = p; q.y -= t * 1400.; q.x += q.y * .18;
  vec2 id = floor(q / vec2(46., 220.));
  vec2 f = q - (id + .5) * vec2(46., 220.);
  if (hash(id) > .45) return;
  f.y -= (hash(id + 2.) - .5) * 120.;
  float d = sdSeg(f, vec2(0, -26), vec2(0, 26)) - 1.5;
  col = mix(col, C(233., 238., 245.), (1. - smoothstep(-AA, AA, d)) * .8);
}

// 窓の外の谷。p は景色座標。col に描く。
void valley(vec2 p, float wGray) {
  float t = uTime;

  // 空（4段に区切ったグラデーション）
  vec3 mTop = C(165., 212., 239.), mBot = C(253., 240., 214.);
  vec3 nTop = C(140., 198., 236.), nBot = C(230., 243., 247.);
  vec3 eTop = C(154., 148., 200.), eBot = C(247., 187., 140.);
  vec3 skyTop = uDay < .5 ? mix(mTop, nTop, uDay * 2.) : mix(nTop, eTop, uDay * 2. - 1.);
  vec3 skyBot = uDay < .5 ? mix(mBot, nBot, uDay * 2.) : mix(nBot, eBot, uDay * 2. - 1.);
  skyTop = mix(skyTop, C(185., 192., 203.), wGray); skyBot = mix(skyBot, C(228., 228., 226.), wGray);
  float sy = clamp((p.y - 100.) / 1000., 0., 1.);
  sy = (floor(sy * 4.) + smoothstep(0., .06, fract(sy * 4.)) - .5) / 3.;
  col = mix(skyTop, skyBot, clamp(sy, 0., 1.));

  // 太陽（輪を重ねた、段のある光）
  float sunVis = uWeather < .5 ? 1. : (uWeather > 2.5 ? .25 : 0.);
  vec2 sunP = vec2(mix(2150., 650., uDay), 600. - sin(uDay * 3.1416) * 260.);
  float ds = length(p + uPar * 4. - sunP);
  vec3 sunC = mix(C(255., 243., 189.), C(255., 214., 160.), smoothstep(.6, 1., uDay));
  col = mix(col, mix(col, sunC, .35), (1. - smoothstep(170. - AA, 170. + AA, ds)) * sunVis);
  col = mix(col, mix(col, sunC, .5), (1. - smoothstep(118. - AA, 118. + AA, ds)) * sunVis);
  col = mix(col, sunC, (1. - smoothstep(72. - AA, 72. + AA, ds)) * sunVis);

  // 雲（大きいものほど速く流れる）
  vec2 pc = p + uPar * 6.;
  float cn = uWeather > .5 ? 1. : 0.;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float s = .7 + .5 * hash(vec2(fi, 2.)) + cn * .25;
    float x = mod(hash(vec2(fi, 1.)) * 3600. + t * (6. + 10. * s), 3600.) - 400.;
    float y = 180. + 640. * hash(vec2(fi, 3.)) * (.6 + .4 * s);
    if (fi < 4. || cn > .5) cloud(pc, vec2(x, y), s, skyTop);
  }

  // 遠くの山（線なし、空の色に溶かす）
  vec2 pf = p + uPar * 10.;
  float dFar = SURF(hFar, pf);
  vec3 farC = mix(pFar, skyBot, .35);
  fill(dFar, farC);
  if (uSeason > 2.5) fill(max(dFar, pf.y - hFar(pf.x) - 26.), mix(farC, vec3(1.), .55));

  // 奥の丘と、放送小屋
  vec2 pb = boil(p + uPar * 18., 2.5);
  float dBack = SURF(hBack, pb);
  shape(dBack, pHill1, 3.);
  rim(dBack, mix(pHill1, vec3(1.), .28), 12.);

  vec2 hut = vec2(1795., hBack(1795.) - 34.);
  vec3 wall = C(243., 230., 211.);
  vec3 roof = uSeason > 2.5 ? C(246., 248., 251.) : C(169., 140., 122.);
  shape(sdBox(pb - hut, vec2(42., 34.)), wall, 3.);
  shape(sdTri(pb, hut + vec2(-56., -30.), hut + vec2(56., -30.), hut + vec2(0., -78.)), roof, 3.);
  shape(sdBox(pb - hut - vec2(-14., 2.), vec2(11., 10.)), mix(C(255., 242., 196.), C(255., 216., 143.), uDay), 2.);
  shape(sdBox(pb - hut - vec2(20., 12.), vec2(9., 22.)), roof * .9, 2.);
  vec2 aTop = hut + vec2(24., -150.);
  stroke(sdSeg(pb, hut + vec2(24., -50.), aTop), lineOf(roof), 3.);
  float blink = step(.5, fract(t * .8));
  shape(sdCircle(pb - aTop, 6.), mix(C(227., 165., 138.), C(216., 112., 76.), blink), 2.);
  // 電波（キャラ絵の動きの記号と同じ、短い弧）
  for (int i = 0; i < 2; i++) {
    float r = mod(t * 26. + float(i) * 34., 68.) + 14.;
    vec2 v = pb - aTop;
    float arc = abs(length(v) - r) - 1.6;
    float side = smoothstep(.2, .45, abs(v.x) / max(length(v), 1.)) * step(v.y, -2.);
    col = mix(col, lineOf(pHill1), (1. - smoothstep(-AA, AA, arc)) * side * (1. - r / 82.));
  }

  // 手前の木（舞台の左端にかかる）
  vec2 pt = boil(p, 3.);
  vec3 trunk = C(164., 130., 106.);
  shape(sdBox(pt - vec2(800., 1180.), vec2(26., 140.)) - 6., trunk, 4.);
  float dBranch = sdSeg(pt, vec2(810., 1110.), vec2(880., 1040.)) - 7.;
  stroke(dBranch, lineOf(trunk), 4.);
  fill(dBranch, trunk);
  vec2 cc = vec2(800., 900.);
  vec2 pk = pt - vec2(sin(t * .9) * 4. * (1180. - pt.y) / 300., 0.);
  float dC = canopySD(pk, cc);
  // セル影: 光の来る左上へずらした形と重なる所だけ明るく、残りを影色にする
  float dL = canopySD(pk + vec2(34., 30.), cc);
  fill(dC, pCanopy2);
  fill(max(dC, dL), pCanopy);
  rim(dC, mix(pCanopy, vec3(1.), .25), 10.);
  stroke(dC, lineOf(pCanopy2), 4.);

  // 手前の地面（キャラクターが立つ面）
  vec2 pg = boil(p, 2.);
  float dG = SURF(hFront, pg);
  shape(dG, pGround, 4.);
  rim(dG, mix(pGround, vec3(1.), .3), 16.);
  // 草の「ハ」の字
  if (pg.y > 1290. && pg.y < 1560.) {
    vec2 cell = vec2(130., 90.);
    vec2 id = floor(pg / cell);
    vec2 f = pg - (id + .5) * cell;
    if (hash(id + 11.) < .5) {
      f -= (vec2(hash(id + 1.), hash(id + 2.)) - .5) * cell * .5;
      float d = min(sdSeg(f, vec2(-7., 0.), vec2(-12., -14.)), sdSeg(f, vec2(5., 0.), vec2(11., -12.)));
      stroke(d, lineOf(pGround), 3.);
    }
  }

  // 天気と季節の粒
  vec2 pp = p - uPar * 8.;
  if (uWeather > 1.5 && uWeather < 2.5) rain(pp, t);
  else if (uWeather > 2.5) { particles(pp, t, 140., 9., 70., 5., .55); particles(pp * 1.3 + 50., t, 140., 7., 50., 9., .5); }
  else if (uSeason < .5 || (uSeason > 1.5 && uSeason < 2.5)) particles(pp, t, 260., 14., 60., 1., .28);
  else if (uSeason < 1.5) particles(pp, t, 300., 14., 10., 3., .25);
}

// 室内の決まり（舞台座標）。窓の外枠、窓枠の太さ、床の高さ。
const vec2 WIN_MIN = vec2(192., 269.);
const vec2 WIN_MAX = vec2(808., 718.);
const float WIN_FRAME = 14.;
const float FLOOR_Y = 1128.;
// 窓に映す景色の範囲（景色座標）。左上と幅。
const vec2 VIEW_MIN = vec2(1050., 560.);
const float VIEW_W = 1100.;

void main() {
  vec2 sp = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 p = (sp - uStage.xy) / uStage.z * 1000.;
  float px = 1000. / uStage.z;
  AA = px * .8;
  palette();
  float wGray = uWeather > .5 ? (uWeather > 2.5 ? .45 : (uWeather > 1.5 ? .75 : .6)) : 0.;

  if (uView > .5) {
    // 窓に映す範囲を横幅に合わせ、上下の中央をそろえて描く。
    float k = VIEW_W / uRes.x;
    float viewH = VIEW_W * (WIN_MAX.y - WIN_MIN.y - WIN_FRAME * 2.) / (WIN_MAX.x - WIN_MIN.x - WIN_FRAME * 2.);
    vec2 q = vec2(VIEW_MIN.x + sp.x * k, VIEW_MIN.y + (viewH - uRes.y * k) * .5 + sp.y * k);
    AA = k * .8;
    valley(q, wGray);
    col = mix(col, col * vec3(1., .88, .84), smoothstep(.6, 1., uDay) * .35);
    col = mix(col, vec3(dot(col, vec3(.3, .59, .11))), wGray * .25);
    gl_FragColor = vec4(col, 1.);
    return;
  }

  // 壁。上ほどわずかに明るい2段。
  vec3 wallC = C(236., 233., 227.);
  col = mix(wallC * 1.012, wallC, step(560., p.y));
  // 床と、壁との境の細い線
  vec3 floorC = C(214., 203., 189.);
  if (p.y > FLOOR_Y) {
    col = floorC;
    // 板の継ぎ目。奥ほど詰まって見えるように、下へ行くほど間隔を広げる。
    float k = log(max(p.y - FLOOR_Y + 40., 1.)) * 6.;
    float seam = abs(fract(k) - .5) * 2.;
    col = mix(col, col * .955, 1. - smoothstep(.0, .12, 1. - seam));
  }
  stroke(p.y - FLOOR_Y, C(178., 168., 156.), 3.);
  // 窓の下の、壁に落ちる淡い影
  float dWinShadow = sdBox(p - (WIN_MIN + WIN_MAX) * .5 - vec2(0., 18.), (WIN_MAX - WIN_MIN) * .5 + vec2(10., 6.));
  if (p.y < FLOOR_Y) col = mix(col, col * .95, (1. - smoothstep(-10., 26., dWinShadow)) * .8);

  // 窓
  vec2 inMin = WIN_MIN + WIN_FRAME, inMax = WIN_MAX - WIN_FRAME;
  if (p.x > inMin.x && p.x < inMax.x && p.y > inMin.y && p.y < inMax.y) {
    float k = VIEW_W / (inMax.x - inMin.x);
    vec2 q = VIEW_MIN + (p - inMin) * k;
    float aaRoom = AA;
    AA = aaRoom * k;
    valley(q, wGray);
    AA = aaRoom;
    // 窓枠の上と左が、ガラスの内側に落とす影
    float edge = min(p.y - inMin.y, p.x - inMin.x);
    col = mix(col * .9, col, smoothstep(0., 16., edge));
  }
  // 窓枠と桟（白）
  vec3 frameC = C(252., 252., 250.);
  vec2 wc = (WIN_MIN + WIN_MAX) * .5, wh = (WIN_MAX - WIN_MIN) * .5;
  float dOuter = sdBox(p - wc, wh);
  float dInner = sdBox(p - (inMin + inMax) * .5, (inMax - inMin) * .5);
  float dBars = min(sdBox(p - vec2(wc.x, wc.y), vec2(4., wh.y)), sdBox(p - vec2(wc.x, mix(inMin.y, inMax.y, .42)), vec2(wh.x, 4.)));
  float dFrame = min(max(dOuter, -dInner), max(dBars, dOuter));
  shape(dFrame, frameC, 2.5);
  // 窓台
  shape(sdBox(p - vec2(wc.x, WIN_MAX.y + 8.), vec2(wh.x + 16., 7.)), frameC, 2.5);

  // キャラクターの足元の影
  for (int i = 0; i < 2; i++) {
    vec3 s = uShadow[i];
    if (s.z <= 0.) continue;
    float dSh = (length((p - s.xy) / vec2(s.z, 16.)) - 1.) * 16.;
    col = mix(col, col * vec3(.84, .82, .8), 1. - smoothstep(-5., 5., dSh));
  }

  // 時間と天気による色かぶり
  col = mix(col, col * vec3(1., .88, .84), smoothstep(.6, 1., uDay) * .35);
  col = mix(col, vec3(dot(col, vec3(.3, .59, .11))), wGray * .25);

  // 紙の質感（画面に固定。動かすとちらつく）
  col *= 1. + (hash(floor(sp / 1.5)) - .5) * .045 + (fbm(sp * .02) - .5) * .05;

  gl_FragColor = vec4(col, 1.);
}
`;
