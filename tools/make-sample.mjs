// 開発用のサンプル回を public/_sample/ に生成する。
// 仮のキャラクター素材（SVG）、音声（audio.mp3）、回の一覧（episodes.json）と各回（ep/<日付>/episode.json）を作る。
// 音声は、VOICEVOXで読み上げたryoponの声、muiの仮の効果音、local/bgm/ のBGMをミックスしたもの（下の「声・効果音・BGM」の節）。
// 生成物はリポジトリに入れない。
//
// キャラクター素材は、tasks/05-character-assets.md の段階1の形（感情ごとの立ち絵＋目＋口＋つつきの一枚絵）で作る。
// --layered を付けると、体・頭・腕・耳まで分けた形で作る（段階2以降の動きの確認用）。
// assets/characters/<名前>/rig.json があるキャラクターは、仮素材の代わりにそのフォルダをそのまま使う。
// 記号演出も同じで、assets/characters/emotes/emotes.json があればそちらを使う。
// local/characters/ に同じ形で置いたもの（公開しない仮素材など）は、assets/characters/ より優先する。
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  RATE, VOICE_CREDIT, beepSpeech, decodeFile, encodeMp3, encodeWav, hasFfmpeg, mix, muiSound, placeholderMusic, playLoop, speak,
} from './audio.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'public', '_sample');
const layered = process.argv.includes('--layered');
rmSync(join(out, 'chars'), { recursive: true, force: true });
rmSync(join(out, 'emotes'), { recursive: true, force: true });
const write = (path, data) => {
  const file = join(out, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, data);
};

// ---------- 仮のキャラクター素材 ----------

const INK = '#3b2f2f';
const LINE = `fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"`;
const svg = (w, h, inner) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${inner}</svg>`;

function eyes(left, right, y, s) {
  const both = (draw) => draw(left) + draw(right);
  return {
    neutral: both((x) => `<circle cx="${x}" cy="${y}" r="${s}" fill="${INK}"/>`),
    smile: both((x) => `<path d="M${x - s * 1.6} ${y + s * 0.6} Q${x} ${y - s * 1.8} ${x + s * 1.6} ${y + s * 0.6}" ${LINE}/>`),
    surprise: both((x) => `<circle cx="${x}" cy="${y}" r="${s * 1.9}" fill="#fff" stroke="${INK}" stroke-width="6"/><circle cx="${x}" cy="${y}" r="${s * 0.7}" fill="${INK}"/>`),
    cry: both((x) => `<path d="M${x - s * 1.6} ${y - s * 0.4} Q${x} ${y + s * 1.6} ${x + s * 1.6} ${y - s * 0.4}" ${LINE}/><ellipse cx="${x}" cy="${y + s * 3.2}" rx="${s * 0.8}" ry="${s * 1.4}" fill="#6bb7e8"/>`),
    void: both((x) => `<circle cx="${x}" cy="${y}" r="${s * 1.3}" fill="none" stroke="${INK}" stroke-width="5"/>`),
    jito: both((x) => `<path d="M${x - s * 1.7} ${y - s * 0.3} H${x + s * 1.7}" ${LINE}/><path d="M${x - s * 1.1} ${y} A${s * 1.1} ${s * 1.1} 0 0 0 ${x + s * 1.1} ${y} Z" fill="${INK}"/>`),
    blink: both((x) => `<path d="M${x - s * 1.5} ${y} H${x + s * 1.5}" ${LINE}/>`),
    half: both((x) => `<ellipse cx="${x}" cy="${y + s * 0.3}" rx="${s * 1.2}" ry="${s * 0.45}" fill="${INK}"/>`),
    // つつかれたときの「＞＜」。
    poke: `<path d="M${left - s * 1.3} ${y - s * 1.2} L${left + s * 1.3} ${y} L${left - s * 1.3} ${y + s * 1.2}" ${LINE} stroke-linejoin="round"/><path d="M${right + s * 1.3} ${y - s * 1.2} L${right - s * 1.3} ${y} L${right + s * 1.3} ${y + s * 1.2}" ${LINE} stroke-linejoin="round"/>`,
  };
}

function mouths(x, y, s) {
  return {
    neutral: `<path d="M${x - s} ${y} H${x + s}" ${LINE}/>`,
    smile: `<path d="M${x - s * 1.4} ${y - s * 0.3} Q${x} ${y + s * 1.4} ${x + s * 1.4} ${y - s * 0.3}" ${LINE}/>`,
    surprise: `<ellipse cx="${x}" cy="${y}" rx="${s * 0.7}" ry="${s * 0.9}" fill="${INK}"/>`,
    cry: `<path d="M${x - s * 1.3} ${y + s * 0.5} Q${x} ${y - s} ${x + s * 1.3} ${y + s * 0.5}" ${LINE}/>`,
    void: `<path d="M${x - s * 0.5} ${y} H${x + s * 0.5}" ${LINE}/>`,
    jito: `<path d="M${x - s} ${y + s * 0.3} Q${x} ${y - s * 0.5} ${x + s} ${y + s * 0.3}" ${LINE}/>`,
    half: `<ellipse cx="${x}" cy="${y}" rx="${s}" ry="${s * 0.5}" fill="${INK}"/>`,
    open: `<ellipse cx="${x}" cy="${y}" rx="${s * 1.1}" ry="${s * 1.1}" fill="${INK}"/>`,
    poke: `<path d="M${x - s * 0.8} ${y - s * 0.2} Q${x} ${y + s * 1.2} ${x + s * 0.8} ${y - s * 0.2} Z" fill="${INK}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`,
  };
}

const FACES = ['neutral', 'smile', 'surprise', 'cry', 'void', 'jito'];
/** つつかれたときだけ出す表情。立ち絵は無表情のものを使う。 */
const POKE_FACE = 'poke';

/**
 * 段階1の形。感情ごとの立ち絵（目と口は描かない）に、感情ごとの目と口を重ねる。
 * まばたきの目と口パクの口は全感情で共通なので、顔の位置と大きさは全感情でそろえる。
 * つつくと、足元からぴょこっと伸びて「＞＜」の顔になる。
 */
function writeStandCharacter(name, { width, height, look, faces, stand, eyeSet, mouthSet, talk, blinkFaces }) {
  const dir = `chars/${name}/`;
  for (const face of faces) {
    write(`${dir}stand_${face}.svg`, svg(width, height, stand(face)));
    write(`${dir}eyes_${face}.svg`, svg(width, height, eyeSet[face]));
    write(`${dir}mouth_${face}.svg`, svg(width, height, mouthSet[face]));
  }
  write(`${dir}eyes_blink.svg`, svg(width, height, eyeSet.blink));
  write(`${dir}eyes_half.svg`, svg(width, height, eyeSet.half));
  if (talk) {
    write(`${dir}mouth_half.svg`, svg(width, height, mouthSet.half));
    write(`${dir}mouth_open.svg`, svg(width, height, mouthSet.open));
  }
  write(`${dir}eyes_${POKE_FACE}.svg`, svg(width, height, eyeSet[POKE_FACE]));
  write(`${dir}mouth_${POKE_FACE}.svg`, svg(width, height, mouthSet[POKE_FACE]));

  const rig = {
    width,
    height,
    look,
    // 立ち絵は少しだけ、目と口は大きく視線に付いていくので、顔が向いたように見える。
    layers: [
      { id: 'stand', depth: 0.15 },
      { id: 'eyes', depth: 1 },
      { id: 'mouth', depth: 0.9 },
    ],
    faces: {
      ...Object.fromEntries(faces.map((f) => [f, { stand: `stand_${f}.svg`, eyes: `eyes_${f}.svg`, mouth: `mouth_${f}.svg` }])),
      [POKE_FACE]: { stand: 'stand_neutral.svg', eyes: `eyes_${POKE_FACE}.svg`, mouth: `mouth_${POKE_FACE}.svg` },
    },
    talk: talk ? { layer: 'mouth', half: 'mouth_half.svg', open: 'mouth_open.svg' } : undefined,
    blink: { layer: 'eyes', image: 'eyes_blink.svg', half: 'eyes_half.svg', faces: blinkFaces },
    poses: {},
    poke: { faces: [POKE_FACE] },
  };
  write(`${dir}rig.json`, JSON.stringify(rig, null, 2));
}

function writeCharacter(name, { width, height, look, breath, baseLayers, eyeSet, mouthSet, talk, poses }) {
  const dir = `chars/${name}/`;
  for (const [id, { inner }] of Object.entries(baseLayers)) write(`${dir}${id}.svg`, svg(width, height, inner));
  for (const [key, inner] of Object.entries(eyeSet)) write(`${dir}eyes_${key}.svg`, svg(width, height, inner));
  for (const [key, inner] of Object.entries(mouthSet)) write(`${dir}mouth_${key}.svg`, svg(width, height, inner));

  // depth は視線でずれる割合。顔のパーツほど大きく、体は小さく、頭の後ろにある耳は逆へ動かす。
  // sway は揺れやすさ（度）。基準点を付け根にして、顔の動きやつつきに遅れて揺れる。
  const layerOrder = Object.entries(baseLayers).map(([id, { origin, after, depth, sway }]) => ({ id, origin, after, depth, sway }));
  const base = (layer) => ({ id: layer.id, image: `${layer.id}.svg`, origin: layer.origin, depth: layer.depth, sway: layer.sway });
  const layers = [];
  for (const layer of layerOrder.filter((l) => !l.after)) layers.push(base(layer));
  layers.push({ id: 'eyes', depth: 1 }, { id: 'mouth', depth: 0.9 });
  for (const layer of layerOrder.filter((l) => l.after)) layers.push(base(layer));

  const rig = {
    width,
    height,
    look,
    breath,
    layers,
    faces: Object.fromEntries([...FACES, POKE_FACE].map((f) => [f, { eyes: `eyes_${f}.svg`, mouth: `mouth_${f}.svg` }])),
    talk: talk ? { layer: 'mouth', half: 'mouth_half.svg', open: 'mouth_open.svg' } : undefined,
    blink: { layer: 'eyes', image: 'eyes_blink.svg', half: 'eyes_half.svg', faces: ['neutral', 'surprise', 'jito'] },
    poses,
    poke: { faces: [POKE_FACE] },
  };
  write(`${dir}rig.json`, JSON.stringify(rig, null, 2));
}

// 仮キャラクターの形。段階1と --layered の両方で使う。
const RYOPON = {
  width: 400,
  height: 620,
  look: { range: [16, 9], origin: [0.5, 195 / 620] },
  body: `<rect x="90" y="300" width="220" height="330" rx="70" fill="#7aa6c2"/>`,
  head: `<circle cx="200" cy="180" r="130" fill="#f6d9c0"/><path d="M70 180 A130 130 0 0 1 330 180 Q200 85 70 180Z" fill="#5a4636"/>`,
  /** 腕。肩（313, 345）を軸に rotate 度だけ回す。 */
  arm: (rotate = 0) =>
    `<rect x="285" y="320" width="56" height="210" rx="28" fill="#6a94b0"${rotate ? ` transform="rotate(${rotate} 313 345)"` : ''}/>`,
  eyeSet: eyes(155, 245, 195, 11),
  mouthSet: mouths(200, 250, 20),
};

const MUI_EARS = [['earL', 115], ['earR', 205]];
const MUI = {
  width: 320,
  height: 310,
  look: { range: [14, 8], origin: [0.5, 190 / 310] },
  /** 耳。付け根（y=160）を軸に、transform で倒したり伸ばしたりする。 */
  ear: (x, transform = '') =>
    `<g${transform ? ` transform="${transform}"` : ''}><ellipse cx="${x}" cy="85" rx="27" ry="78" fill="#fffaf2" stroke="${INK}" stroke-width="5"/><ellipse cx="${x}" cy="90" rx="12" ry="52" fill="#f7c6cf"/></g>`,
  body: `<ellipse cx="160" cy="205" rx="145" ry="100" fill="#fffaf2" stroke="${INK}" stroke-width="5"/><circle cx="85" cy="225" r="16" fill="#f7c6cf" opacity="0.7"/><circle cx="235" cy="225" r="16" fill="#f7c6cf" opacity="0.7"/>`,
  eyeSet: eyes(115, 205, 190, 9),
  mouthSet: mouths(160, 222, 10),
};

if (!layered) {
  // 感情ごとに腕の位置だけ変える。顔の位置と大きさは変えない（まばたきと口パクの絵を共通にするため）。
  const ryoponArm = { surprise: -150, cry: 140 };
  const ryoponStand = (face) => RYOPON.body + RYOPON.head + RYOPON.arm(ryoponArm[face]);
  writeStandCharacter('ryopon', {
    ...RYOPON,
    faces: ['neutral', 'smile', 'surprise', 'cry', 'void'],
    stand: ryoponStand,
    talk: true,
    blinkFaces: ['neutral', 'surprise'],
  });

  // 感情ごとに耳の形を変える。驚きはぴんと立ち、泣き・虚無は垂れ、ジト目は外へ倒れる。
  const muiEars = {
    surprise: () => 'translate(0 -10)',
    cry: (side) => `rotate(${side * 70} ${side < 0 ? 115 : 205} 160)`,
    void: (side) => `rotate(${side * 95} ${side < 0 ? 115 : 205} 160)`,
    jito: (side) => `rotate(${side * 30} ${side < 0 ? 115 : 205} 160)`,
  };
  const muiStand = (face, ears = muiEars[face]) =>
    MUI_EARS.map(([, x], i) => MUI.ear(x, ears?.(i === 0 ? -1 : 1) ?? '')).join('') + MUI.body;
  writeStandCharacter('mui', {
    ...MUI,
    faces: FACES,
    stand: muiStand,
    talk: false,
    blinkFaces: ['neutral', 'surprise', 'jito'],
  });
} else {
  writeCharacter('ryopon', {
    ...RYOPON,
    // 胴体だけが伸び縮みし、頭と腕は首の高さ（y=300）で胴体に乗って上下する。
    breath: { layers: ['body'], ride: 300, amount: 0.02 },
    baseLayers: {
      body: { inner: RYOPON.body, depth: 0.1 },
      head: { inner: RYOPON.head, depth: 0.45 },
      arm: { inner: RYOPON.arm(), origin: [313 / 400, 345 / 620], after: true, depth: 0.2 },
    },
    talk: true,
    poses: {
      default: {},
      wave: { arm: { rotate: -140 } },
      point: { arm: { rotate: -90 } },
      handToMouth: { arm: { rotate: 135 } },
    },
  });

  /** mui の両耳に同じ変形をかける。 */
  const both = (pose) => ({ earL: pose, earR: pose });

  writeCharacter('mui', {
    ...MUI,
    // 体と顔がひと続きなので、体が伸び縮みし、目・口・耳は目の高さ（y=190）で体に乗って上下する。
    breath: { layers: ['body'], ride: 190, amount: 0.025 },
    baseLayers: {
      // 耳は左右を別のレイヤーにして、付け根（y=160）を基準点にする。別々に遅れて揺れる。
      ...Object.fromEntries(
        MUI_EARS.map(([id, x]) => [id, { inner: MUI.ear(x), origin: [x / 320, 160 / 310], depth: -0.25, sway: 3 }]),
      ),
      body: { inner: MUI.body, depth: 0.3 },
    },
    talk: false,
    poses: {
      default: {},
      earsUp: both({ translate: [0, -10], scale: [1, 1.15] }),
      earsDown: both({ translate: [0, 24], scale: [1, 0.55] }),
      lean: { _root: { translate: [-24, 0], rotate: -8 } },
      hop: { _root: { translate: [0, -40] }, ...both({ translate: [0, -6], scale: [1, 1.1] }) },
      turnAway: { _root: { scale: [-1, 1], rotate: 6 } },
    },
  });
}

// ---------- 仮の記号演出 ----------

// 記号はキャラクター共通。台本では記号名で指定し、emotes.json で記号名から画像を引く。
// 白い縁取りを付けて、どんな背景の上でも読めるようにする。
const EDGE = `stroke="#fff" stroke-width="14" stroke-linejoin="round" paint-order="stroke"`;
const glyph = (text, color) =>
  `<text x="100" y="150" text-anchor="middle" font-family="sans-serif" font-size="150" font-weight="800" fill="${color}" ${EDGE}>${text}</text>`;
const EMOTES = {
  exclaim: glyph('!', '#e0683a'),
  question: glyph('?', '#4f8fd1'),
  sweat: `<path d="M100 30 C130 85 150 110 150 135 A50 50 0 0 1 50 135 C50 110 70 85 100 30Z" fill="#7cc4ef" ${EDGE}/><ellipse cx="82" cy="130" rx="9" ry="16" fill="#fff" opacity="0.8"/>`,
  sparkle: `<path d="M100 20 Q112 88 180 100 Q112 112 100 180 Q88 112 20 100 Q88 88 100 20Z" fill="#f4c542" ${EDGE}/>`,
  heart: `<path d="M100 170 C40 125 25 95 25 70 A38 38 0 0 1 100 55 A38 38 0 0 1 175 70 C175 95 160 125 100 170Z" fill="#ef6f8a" ${EDGE}/>`,
  gloom: `<path d="M40 120 C20 120 20 85 45 85 C45 55 85 50 95 70 C105 45 150 50 150 80 C180 80 180 120 155 120Z" fill="#9aa0a8" ${EDGE}/><path d="M60 100 q12 -14 24 0 t24 0 t24 0" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/>`,
  idea: `<circle cx="100" cy="85" r="52" fill="#ffe27a" ${EDGE}/><rect x="78" y="132" width="44" height="34" rx="8" fill="#9aa0a8" ${EDGE}/>`,
  note: glyph('♪', '#5bb37a'),
};
for (const [name, inner] of Object.entries(EMOTES)) write(`emotes/${name}.svg`, svg(200, 200, inner));
write('emotes/emotes.json', JSON.stringify(Object.fromEntries(Object.keys(EMOTES).map((name) => [name, `${name}.svg`])), null, 2));

// 本人が描いた素材があれば、仮素材の代わりにそれを使う。local/ にあればそちらを優先する。
for (const [dir, from] of [['chars/ryopon', 'ryopon/rig.json'], ['chars/mui', 'mui/rig.json'], ['emotes', 'emotes/emotes.json']]) {
  const source = ['local/characters', 'assets/characters'].find((base) => existsSync(join(root, base, from)));
  if (!source) continue;
  rmSync(join(out, dir), { recursive: true, force: true });
  cpSync(join(root, source, dirname(from)), join(out, dir), { recursive: true });
  console.log(`${dir}: ${source}/${dirname(from)} の素材を使います`);
}

// WebGL が使えないときの静止画の背景。スタジオの室内（壁、窓、床）で、窓の外に谷の景色を置く。
// 舞台（横 1000、縦 1234）より広い 3000×3000 で描き、舞台の左上が (1000, 800) に来る。
// はみ出した部分の壁と床が、縦横比の違う画面の余白を埋める。座標は舞台座標に (1000, 800) を足したもの。
const S = (x, y) => [x + 1000, y + 800];
const [wx0, wy0] = S(192, 269);
const [wx1, wy1] = S(808, 718);
const [, floorY] = S(0, 1128);
const frame = 14;
write(
  'img/bg.svg',
  svg(
    3000,
    3000,
    `<defs><linearGradient id="sky" gradientUnits="userSpaceOnUse" x1="0" y1="${wy0}" x2="0" y2="${wy1}"><stop offset="0" stop-color="#a9d8f0"/><stop offset="1" stop-color="#fdf3dc"/></linearGradient>
<clipPath id="win"><rect x="${wx0 + frame}" y="${wy0 + frame}" width="${wx1 - wx0 - frame * 2}" height="${wy1 - wy0 - frame * 2}"/></clipPath></defs>
<rect width="3000" height="3000" fill="#ece9e3"/>
<rect x="0" y="${floorY}" width="3000" height="${3000 - floorY}" fill="#d6cbbd"/>
<rect x="0" y="${floorY - 1}" width="3000" height="3" fill="#b2a89c"/>
<g clip-path="url(#win)">
<rect x="${wx0}" y="${wy0}" width="${wx1 - wx0}" height="${wy1 - wy0}" fill="url(#sky)"/>
<circle cx="${wx1 - 90}" cy="${wy0 + 90}" r="40" fill="#fff3b0"/>
<path d="M${wx0} ${wy0 + 250} Q${wx0 + 150} ${wy0 + 200} ${wx0 + 300} ${wy0 + 250} T${wx1} ${wy0 + 240} V${wy1} H${wx0}Z" fill="#c9c6d6"/>
<path d="M${wx0} ${wy0 + 320} Q${wx0 + 200} ${wy0 + 280} ${wx0 + 400} ${wy0 + 320} T${wx1} ${wy0 + 310} V${wy1} H${wx0}Z" fill="#dfd39e"/>
<rect x="${wx0}" y="${wy0 + 380}" width="${wx1 - wx0}" height="${wy1 - wy0}" fill="#dcc792"/>
</g>
<path fill="#fcfcfa" stroke="#c9c6c0" stroke-width="2.5" fill-rule="evenodd" d="M${wx0} ${wy0}H${wx1}V${wy1}H${wx0}Z M${wx0 + frame} ${wy0 + frame}V${wy1 - frame}H${wx1 - frame}V${wy0 + frame}Z"/>
<rect x="${(wx0 + wx1) / 2 - 4}" y="${wy0}" width="8" height="${wy1 - wy0}" fill="#fcfcfa"/>
<rect x="${wx0}" y="${wy0 + frame + (wy1 - wy0 - frame * 2) * 0.42 - 4}" width="${wx1 - wx0}" height="8" fill="#fcfcfa"/>
<rect x="${wx0 - 16}" y="${wy1 + 1}" width="${wx1 - wx0 + 32}" height="14" rx="3" fill="#fcfcfa" stroke="#c9c6c0" stroke-width="2.5"/>`,
  ),
);

// ---------- 台本 ----------

const script = [
  { chapter: { id: 'op', title: 'オープニング' } },
  { who: 'ryopon', text: 'おはようございます。わくてく たにらじお！ サンプル放送です。', face: 'smile', pose: 'wave' },
  { who: 'mui', text: '（おはよう！）', face: 'smile', pose: 'hop', emote: 'note' },
  { who: 'ryopon', text: 'この回は、再生エンジンの動作確認用に作ったものです。' },

  { chapter: { id: 'news', title: 'ニュース' } },
  { item: 'サンプルニュース その1', card: { title: '会話枠と番組表が音声に合わせて動く', body: '画面の状態は、音声の再生位置から毎フレーム計算しています。' } },
  { who: 'ryopon', text: '最初のニュースです。会話枠と番組表が、音声に合わせて動きます。', pose: 'point' },
  { who: 'mui', text: '（いいね！）', face: 'smile', pose: 'earsUp', emote: 'exclaim' },
  { who: 'ryopon', text: '番組表の行を押すと、その場所へ移れます。' },
  { item: 'サンプルニュース その2', card: { title: 'キャラクターをつつける', body: 'つつくと反応します。番組の進行には影響しません。' } },
  { who: 'ryopon', text: '次のニュースです。キャラクターをつつくと、反応します。', emote: 'idea' },
  { who: 'mui', text: '（ほんとだ）', pose: 'lean', emote: 'heart' },
  { who: 'ryopon', text: 'つついても、番組の進行は変わりません。', face: 'smile', emote: 'sparkle' },

  { chapter: { id: 'trivia', title: '知らないことを知ろう' } },
  { who: 'ryopon', text: '続いて、知らないことを知ろうのコーナーです。', pose: 'handToMouth' },
  { who: 'ryopon', text: 'うさぎの耳は、音を聞くだけでなく、体温の調節にも使われています。' },
  { who: 'mui', text: '（そうなの？）', face: 'surprise', pose: 'earsUp', emote: 'question' },
  { who: 'ryopon', text: 'ちょっと適当に言いました。', face: 'void', emote: 'sweat' },
  { who: 'mui', text: '（……）', face: 'jito', pose: 'turnAway', emote: 'gloom' },
  { who: 'ryopon', text: 'すみません、これは本当の話です。', face: 'cry' },

  { chapter: { id: 'ed', title: 'エンディング' } },
  { who: 'ryopon', text: '以上、サンプル放送でした。また明日。', face: 'smile', pose: 'wave' },
  { who: 'mui', text: '（またね！）', face: 'smile', pose: 'hop', emote: 'note' },
];

// ---------- 声・効果音・BGMと時刻の割り当て ----------
// ryoponの声は VOICEVOX（tools/voice.config.json の声）で読み上げる。エンジンが動いていなければ、
// local/cache/voice/ に残っている読み上げを使い、それも無いセリフは電子音で代用する。
// BGMは local/bgm/ のループ済みの曲（tools/make-bgm.mjs で生成し、tools/bgm-loop.mjs でループにしたもの）を使い、
// 無い曲は合成音で代用する。

const GAP = 0.3; // セリフ間の間（VOICEVOXの音声には前後に0.1秒ずつ無音がある）
const MUI_LINE = 1.1;
const INTRO = 4.5; // 最初のセリフまで、OPの曲だけが流れる時間
const OUTRO = 7; // 最後のセリフのあと、EDの曲を流す時間
const BUMPER = 2; // コーナーの頭で、セリフの前に曲だけを聞かせる時間
const XFADE = 1.2; // 章が変わるとき、BGMの音量を移す時間
const round = (n) => Math.round(n * 1000) / 1000;

const ffmpeg = hasFfmpeg();
const loadMusic = (name) => {
  const file = join(root, 'local', 'bgm', `${name}.loop.flac`);
  const info = join(root, 'local', 'bgm', `${name}.loop.json`);
  if (!ffmpeg || !existsSync(file) || !existsSync(info)) return null;
  return { audio: decodeFile(file), ...JSON.parse(readFileSync(info, 'utf8')) };
};
// 番組の頭から終わりまで、1曲（tools/make-bgm.mjs の CUES の名前）を途切れさせずに流し続ける。
// コーナーが変わっても曲は替えず、音量だけを変える。
const BGM = 'morning1';
const OPENING = new Set(['op', 'ed']); // 話していないときは大きめに流す章
const generated = { [BGM]: loadMusic(BGM) };

const tracks = { subtitle: [], ryoponMouth: [], ryoponFace: [], ryoponPose: [], muiFace: [], muiPose: [], emote: [], scene: [], card: [] };
const chapters = [];
const lines = []; // { who, start, end, face, pose }
const voices = []; // { at, pcm }
const beds = []; // { chapter, start, end } 章ごとのBGMの音量の区間
const voiceUsed = { voicevox: 0, beep: 0 };
let openCard = null;
let t = INTRO;

for (const entry of script) {
  if (entry.chapter) {
    if (openCard) { openCard.end = round(t); openCard = null; }
    const first = chapters.length === 0;
    const chapterStart = first ? 0 : t;
    chapters.push({ ...entry.chapter, start: round(chapterStart) });
    if (!first) {
      // 同じ曲のまま、前の章の音量から次の章の音量へ XFADE 秒かけて移し、セリフの前に少し曲だけを聞かせる。
      beds[beds.length - 1].end = t + XFADE / 2;
      t += BUMPER;
    }
    beds.push({ chapter: entry.chapter.id, start: first ? 0 : chapterStart - XFADE / 2, end: 0 });
    continue;
  }
  if (entry.item) {
    const chapter = chapters[chapters.length - 1];
    (chapter.items ??= []).push({ title: entry.item, start: round(t) });
    if (openCard) openCard.end = round(t);
    openCard = { start: round(t), end: 0, kind: 'news', ...entry.card, image: null, source: { name: 'サンプル', url: 'https://example.com/' } };
    tracks.card.push(openCard);
    continue;
  }

  const start = t;
  if (entry.who === 'ryopon') {
    let speech = await speak(entry.text);
    if (speech) voiceUsed.voicevox++;
    else { speech = beepSpeech(entry.text); voiceUsed.beep++; }
    voices.push({ at: start, pcm: speech.pcm });
    for (const seg of speech.mouth) tracks.ryoponMouth.push({ start: round(start + seg.start), end: round(start + seg.end), shape: seg.shape });
    t += speech.pcm.length / RATE;
  } else {
    voices.push({ at: start + 0.05, pcm: muiSound(entry), gain: 0.5 });
    t += MUI_LINE;
  }
  tracks.subtitle.push({ start: round(start), end: round(t), who: entry.who, text: entry.text });
  lines.push({ who: entry.who, start, end: t, face: entry.face, pose: entry.pose });
  if (entry.emote) tracks.emote.push({ start: round(start), end: round(start + 1.6), who: entry.who, symbol: entry.emote });
  t += GAP;
}
const duration = round(t - GAP + OUTRO);
if (openCard) openCard.end = duration;
beds[beds.length - 1].end = duration;
// WebGLで描く背景。WebGLが使えない環境では bg.svg を出す。
tracks.scene.push({
  start: 0,
  end: duration,
  background: 'img/bg.svg',
  procedural: { kind: 'valley', time: 'morning', weather: 'clear' },
});

// 表情とポーズは、同じ話者の次のセリフが始まるまで保つ（最長でセリフ終了の6秒後まで）。
for (const who of ['ryopon', 'mui']) {
  const own = lines.filter((l) => l.who === who);
  own.forEach((line, i) => {
    const until = Math.min(own[i + 1]?.start ?? duration, line.end + 6);
    if (line.face) tracks[`${who}Face`].push({ start: round(line.start), end: round(until), face: line.face });
    if (line.pose) tracks[`${who}Pose`].push({ start: round(line.start), end: round(until), pose: line.pose });
  });
}

// 曲はイントロから最後まで1本で鳴らし、章ごとに切り出して音量を変える。
// OPとEDは話していないときに大きく、コーナーは小さく流す。どちらも声の間は下げる。
// 隣の章の区間は同じ音を XFADE 秒重ねて切り替えるので、曲は途切れず音量だけが移る。
// 声の下では、どちらも声よりおよそ21dB小さくなる（2026-11-14、うるさいので半分に下げた）。
const BED_GAIN = { theme: 0.55, corner: 0.225 }; // theme は OP と ED。morning2 を 0.46 で流していたときと同じ大きさになるよう、曲の音量の差で合わせた
const BED_DUCK = { theme: 0.15, corner: 0.4 };
const placeholderLoop = () => {
  const audio = placeholderMusic(12, [220.0, 277.2, 329.6, 277.2]);
  return { audio, loopStart: 0, loopEnd: audio[0].length / RATE };
};
const [bgmLeft, bgmRight] = playLoop(generated[BGM] ?? placeholderLoop(), duration, true);
const music = beds.map((bed, i) => {
  const role = OPENING.has(bed.chapter) ? 'theme' : 'corner';
  const from = Math.max(0, Math.round(bed.start * RATE));
  const to = Math.min(bgmLeft.length, Math.round(bed.end * RATE));
  const last = i === beds.length - 1;
  return { at: from / RATE, audio: [bgmLeft.slice(from, to), bgmRight.slice(from, to)], gain: BED_GAIN[role], fadeIn: i === 0 ? 0 : XFADE, fadeOut: last ? 3 : XFADE, duck: BED_DUCK[role] };
});

const audio = mix({ duration, voices, music });
rmSync(join(out, 'audio.wav'), { force: true });
rmSync(join(out, 'audio.mp3'), { force: true });
const audioFile = ffmpeg ? 'audio.mp3' : 'audio.wav';
if (ffmpeg) encodeMp3(audio, join(out, audioFile));
else write(audioFile, encodeWav(audio));

const credits = [];
if (voiceUsed.voicevox) credits.push(`声: ${VOICE_CREDIT}`);
if (Object.entries(generated).some(([, v]) => v)) credits.push('BGM: YuE2 で生成');
credits.push('仮の素材と効果音は tools/make-sample.mjs で生成');
const audioNote = [
  `声: VOICEVOX ${voiceUsed.voicevox}行${voiceUsed.beep ? `、電子音 ${voiceUsed.beep}行（VOICEVOXに接続できず、読み上げのキャッシュも無い）` : ''}`,
  `BGM: ${Object.entries(generated).map(([name, v]) => `${name} ${v ? '生成' : '仮'}`).join('、')}${ffmpeg ? '' : '（ffmpegが無いので生成曲は使えない）'}`,
];

// ---------- 回の一覧と各回 ----------
// 同じ音声と素材を使い回して、タイトル・日付・天気だけ違う回を並べる。アーカイブの確認用。
// 一覧は episodes.json、各回は ep/<日付>/episode.json（音声と素材は2つ上のフォルダを指す）。
rmSync(join(out, 'ep'), { recursive: true, force: true });
rmSync(join(out, 'episode.json'), { force: true });
const EPISODES = [
  ['月の裏側から初の生中継', 'clear'],
  ['月が消えた？ 月食のしくみ', 'clear'],
  ['段ボールの自転車と、カラスの記憶力', 'cloudy'],
  ['雨音を集める研究と、傘の歴史', 'rain'],
  ['世界一細い糸と、クモの話', 'clear'],
  ['霜の結晶と、冬眠する動物', 'cloudy'],
  ['古い地図をAIで読む話', 'cloudy'],
  ['ハチの数学と、六角形の理由', 'clear'],
  null,
  ['勤労感謝の日に、ロボットの働き方', 'clear'],
  ['宇宙のごみ掃除と、ほうきの歴史', 'rain'],
  ['深海の光る生き物', 'cloudy'],
  ['紙飛行機の世界記録', 'clear'],
  ['チョウの羽の色は、色じゃない？', 'clear'],
  ['音で冷やす冷蔵庫', 'cloudy'],
  null,
  ['月末なので、暦の話', 'cloudy'],
  ['12月の星座と、望遠鏡のレンズ', 'snow'],
  ['しゃべる植物？ 植物の音を聞く研究', 'clear'],
  ['雪国の発電と、つららの形', 'snow'],
];
const up = (path) => `../../${path}`;
const list = [];
let number = 0;
EPISODES.forEach((item, i) => {
  const day = new Date(Date.UTC(2026, 10, 14 + i));
  const date = day.toISOString().slice(0, 10);
  if (!item) {
    list.push({ date }); // 休止の日
    return;
  }
  number += 1;
  const [title, weather] = item;
  const scene = { kind: 'valley', time: 'morning', weather };
  list.push({ date, number, title, duration, public: true, scene });
  write(
    `ep/${date}/episode.json`,
    JSON.stringify(
      {
        schema: 1,
        date,
        number,
        title,
        duration,
        audio: up(audioFile),
        characters: { ryopon: up('chars/ryopon/'), mui: up('chars/mui/') },
        emotes: up('emotes/'),
        chapters,
        tracks: { ...tracks, scene: tracks.scene.map((seg) => ({ ...seg, background: up(seg.background), procedural: scene })) },
        sources: [{ title: 'サンプルの出典', name: 'サンプル', url: 'https://example.com/' }],
        credits,
      },
      null,
      1,
    ),
  );
});
write('episodes.json', JSON.stringify(list, null, 1));

console.log(`サンプル回を生成しました: ${out}（${number}回、各${duration}秒）`);
for (const note of audioNote) console.log(`  ${note}`);
