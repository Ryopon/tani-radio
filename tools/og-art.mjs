// 共有用の画像（docs/share-image.md の 4）の真ん中に置く物の絵を、起動中の ComfyUI で描く。
// FLUX.2 [klein] 4B で白い地に描き、BiRefNet で切り抜いた透過 PNG を返す（docs/props.md の小物と同じ作り方）。
// ComfyUI に届かない、描けなかったときは undefined を返す（画像は、物の代わりにりょぽんの顔で描く。docs/share-image.md の 6）。
// ComfyUI の場所は環境変数 COMFYUI_URL で変えられる（既定は http://127.0.0.1:8188）。
const COMFY = process.env.COMFYUI_URL ?? 'http://127.0.0.1:8188';
/** 1 枚を描くのを待つ長さ（ミリ秒）。初めて読み込むときはモデルの読み込みに時間がかかる。 */
const TIMEOUT = 10 * 60 * 1000;

// 番組のキャラ素材（太くて濃い茶色の線、くすんだ淡い色のベタ塗り、ちびキャラ）に寄せる言い方。
const STYLE =
  'Cute chibi sticker illustration with thick dark brown outlines, flat muted pastel colors and simple cel shading, hand-drawn kawaii look';

/** 台本の share.art から、ComfyUI に渡す絵の組み立て（klein 4B ＋ BiRefNet）を作る。seed は日付から決める（作り直しで同じ絵になる）。 */
function graph(art, seed) {
  const text = `${STYLE}. ${art}, a single object centered, isolated on a plain pure white background, no shadow, no text.`;
  return {
    unet: { class_type: 'UNETLoader', inputs: { unet_name: 'flux-2-klein-4b-fp8.safetensors', weight_dtype: 'default' } },
    clip: { class_type: 'CLIPLoader', inputs: { clip_name: 'qwen_3_4b.safetensors', type: 'flux2' } },
    vae: { class_type: 'VAELoader', inputs: { vae_name: 'flux2-vae.safetensors' } },
    pos: { class_type: 'CLIPTextEncode', inputs: { clip: ['clip', 0], text } },
    neg: { class_type: 'ConditioningZeroOut', inputs: { conditioning: ['pos', 0] } },
    guider: { class_type: 'CFGGuider', inputs: { model: ['unet', 0], positive: ['pos', 0], negative: ['neg', 0], cfg: 1 } },
    noise: { class_type: 'RandomNoise', inputs: { noise_seed: seed } },
    sampler: { class_type: 'KSamplerSelect', inputs: { sampler_name: 'euler' } },
    sigmas: { class_type: 'Flux2Scheduler', inputs: { steps: 4, width: 1024, height: 1024 } },
    latent: { class_type: 'EmptyFlux2LatentImage', inputs: { width: 1024, height: 1024, batch_size: 1 } },
    sample: {
      class_type: 'SamplerCustomAdvanced',
      inputs: { noise: ['noise', 0], guider: ['guider', 0], sampler: ['sampler', 0], sigmas: ['sigmas', 0], latent_image: ['latent', 0] },
    },
    decode: { class_type: 'VAEDecode', inputs: { samples: ['sample', 0], vae: ['vae', 0] } },
    // 白い地を BiRefNet で切り抜く（ComfyUI 標準の Remove Background と同じつなぎ方）。
    bgModel: { class_type: 'LoadBackgroundRemovalModel', inputs: { bg_removal_name: 'birefnet.safetensors' } },
    bgMask: { class_type: 'RemoveBackground', inputs: { bg_removal_model: ['bgModel', 0], image: ['decode', 0] } },
    bgInv: { class_type: 'InvertMask', inputs: { mask: ['bgMask', 0] } },
    cut: { class_type: 'JoinImageWithAlpha', inputs: { image: ['decode', 0], alpha: ['bgInv', 0] } },
    save: { class_type: 'SaveImage', inputs: { images: ['cut', 0], filename_prefix: 'tani-radio-og/art' } },
  };
}

async function request(path, init) {
  const response = await fetch(`${COMFY}${path}`, { ...init, signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error(`${path} が失敗しました（${response.status}）`);
  return response;
}

/** 日付（YYYY-MM-DD）から絵の種を決める。 */
const seedOf = (date) => Number(date.replaceAll('-', '')) % 2147483647;

/**
 * 物の絵を描いて、透過 PNG の Buffer を返す。描けなければ undefined（理由は log に書く）。
 * art は台本の share.art（英語の説明。script.mjs が確かめたもの）。
 */
export async function drawOgArt(art, date, log = console.log) {
  try {
    await request('/system_stats');
  } catch {
    log(`  共有用の画像: ComfyUI に届かないので、物の代わりにりょぽんの顔で描きます（${COMFY}）`);
    return undefined;
  }
  try {
    const body = JSON.stringify({ prompt: graph(art, seedOf(date)) });
    const { prompt_id: id } = await (await request('/prompt', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body })).json();
    const until = Date.now() + TIMEOUT;
    while (Date.now() < until) {
      await new Promise((r) => setTimeout(r, 1000));
      const history = (await (await request(`/history/${id}`)).json())[id];
      if (!history) continue;
      if (history.status?.status_str === 'error') {
        const message = history.status.messages?.find(([kind]) => kind === 'execution_error')?.[1];
        throw new Error(message?.exception_message ?? '不明なエラー');
      }
      const saved = history.outputs?.save?.images?.[0];
      if (!saved) continue;
      const query = new URLSearchParams({ filename: saved.filename, subfolder: saved.subfolder, type: saved.type });
      return Buffer.from(await (await request(`/view?${query}`)).arrayBuffer());
    }
    throw new Error(`${TIMEOUT / 60000}分待っても描けませんでした`);
  } catch (error) {
    log(`  共有用の画像: 物の絵を描けなかったので、りょぽんの顔で描きます（${error.message}）`);
    return undefined;
  }
}
