"""ModuRadio（AM ラジオのシミュレーター、VST3）で、番組の音をラジオっぽい音質にする（tasks/20）。

pedalboard（Spotify、GPL-3.0）で VST3 を画面なしで読み込んで処理する。pedalboard と ModuRadio はリポジトリに入れない。
local/ の下に Python の仮想環境を作って pedalboard と numpy を入れ、その Python で実行する:

    python -m venv local/pyenv
    local/pyenv/Scripts/python -m pip install pedalboard numpy      （Windows 以外は local/pyenv/bin/python）

使い方:
    <python> tools/radio.py compare <声.wav> <BGM.wav> [--from 秒] [--length 秒]
        受信機の品質と受信状況を変えた聴き比べを local/radio/compare/ に書き出す。
        声と BGM は tools/make-episode.mjs の --stems で書き出したもの。
        声だけに掛けたものと、全体に掛けたものの両方を作る。開発サーバーで /local/radio/compare/index.html を開く。
    <python> tools/radio.py process <入力.wav> <出力.wav> --preset <名前>
        1本をそのまま処理する（生成ツールへの組み込みは、設定が決まってから）。

ModuRadio の場所は環境変数 MODURADIO_VST3 で変えられる（既定は local/moduradio/ の Windows 版）。
"""
import html
import json
import os
import subprocess
import sys

import numpy as np
import pedalboard

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
PLUGIN = os.environ.get(
    'MODURADIO_VST3',
    os.path.join(ROOT, 'local', 'moduradio', 'Windows', 'VST3', 'ModuRadio.vst3', 'Contents', 'x86_64-win', 'ModuRadio.vst3'),
)
RATE = 48000
PAD = RATE  # 処理の頭に足す無音。立ち上がりの雑音をここで捨てる

# 受信機の品質（帯域と低域のカット）と、受信状況（雑音、フェージング、ハム、混信）の組み合わせ。
# 値は ModuRadio の説明書（local/moduradio/readme_ja.txt）の「使い方のヒント」を目安にした。
RECEIVERS = {
    'high': {'label': '受信機 高', 'input_bandwidth_khz': 9.0, 'rf_bandwidth_khz': 10.0, 'receiver_hpf': True, 'hpf_cutoff_hz': 60.0},
    'mid': {'label': '受信機 中', 'input_bandwidth_khz': 6.0, 'rf_bandwidth_khz': 7.0, 'receiver_hpf': True, 'hpf_cutoff_hz': 120.0},
    'low': {'label': '受信機 低', 'input_bandwidth_khz': 4.0, 'rf_bandwidth_khz': 4.5, 'receiver_hpf': True, 'hpf_cutoff_hz': 150.0},
}
RECEPTIONS = {
    'good': {'label': '受信 良好', 'noise_enable': False, 'fading_enable': False, 'hum_enable': False},
    'fair': {'label': '受信 普通', 'noise_enable': True, 'noise_snr_db': 36.0, 'fading_enable': True, 'fading_rate_hz': 0.01, 'fading_depth_db': -6.0, 'hum_enable': False},
    'poor': {'label': '受信 悪い', 'noise_enable': True, 'noise_snr_db': 22.0, 'fading_enable': True, 'fading_rate_hz': 0.02, 'fading_depth_db': -18.0,
             'hum_enable': True, 'hum_depth': 3.0, 'interference_enable': True, 'interference_level_db': -30.0},
}
COMMON = {'modulation_depth': 80.0, 'pre_emphasis': True, 'stereo': False, 'bypass': False}
# 聴き比べに並べる組み合わせ（受信機, 受信状況, ステレオ）
PATTERNS = [('high', 'good', False), ('high', 'good', True), ('high', 'fair', False), ('mid', 'good', False), ('mid', 'fair', False), ('low', 'fair', False), ('mid', 'poor', False)]


def preset(receiver, reception, stereo=False):
    values = {**COMMON, **RECEIVERS[receiver], **RECEPTIONS[reception], 'stereo': stereo}
    values.pop('label')
    return values


def load_plugin(values):
    plugin = pedalboard.load_plugin(os.path.abspath(PLUGIN))
    for key, value in values.items():
        setattr(plugin, key, value)
    return plugin


def read_wav(path, start=0.0, length=None):
    cmd = ['ffmpeg', '-v', 'error', '-ss', str(start)] + (['-t', str(length)] if length else []) + ['-i', path, '-f', 'f32le', '-ac', '2', '-ar', str(RATE), '-']
    raw = subprocess.run(cmd, capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).T.copy()


def write_audio(path, audio, codec=('-codec:a', 'libmp3lame', '-b:a', '160k')):
    data = np.clip(audio, -1, 1).T.astype(np.float32).tobytes()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', str(RATE), '-i', '-', *codec, path], input=data, check=True)


def loudness(audio):
    """音のある部分（10ms ごとの RMS が -45dB を超える部分）の RMS。tools/audio.mjs の mix と同じ数え方。"""
    block = RATE // 100
    n = audio.shape[1] // block
    blocks = np.sqrt(np.mean(audio[:, : n * block].reshape(2, n, block) ** 2, axis=(0, 2)))
    loud = blocks[blocks > 0.0056]
    return float(np.sqrt(np.mean(loud ** 2))) if len(loud) else 0.0


def match_level(audio, reference):
    """reference と同じ聞こえの大きさにそろえ、はみ出したピークだけを抑える。"""
    gain = loudness(reference) / max(loudness(audio), 1e-9)
    out = audio * gain
    knee, room = 0.6, 0.15
    over = np.abs(out) > knee
    out[over] = np.sign(out[over]) * (knee + room * np.tanh((np.abs(out[over]) - knee) / room))
    return out


def process(audio, values):
    """ModuRadio を通す。頭に無音を足して立ち上がりの雑音を捨て、遅延のぶんを詰めて、元と同じ長さで返す。"""
    plugin = load_plugin(values)
    padded = np.concatenate([np.zeros((2, PAD), dtype=np.float32), audio, np.zeros((2, RATE // 10), dtype=np.float32)], axis=1)
    out = plugin.process(padded, RATE, buffer_size=4096, reset=True)
    lag = measure_latency(values)
    return out[:, PAD + lag : PAD + lag + audio.shape[1]], lag


_latency = {}


def measure_latency(values):
    """雑音のかたまりを通して、出力との相互相関から遅れ（サンプル数）を測る。雑音やフェージングは切って測る。"""
    key = json.dumps({k: values[k] for k in ('input_bandwidth_khz', 'rf_bandwidth_khz', 'receiver_hpf', 'hpf_cutoff_hz', 'stereo')}, sort_keys=True)
    if key in _latency:
        return _latency[key]
    clean = {**values, 'noise_enable': False, 'fading_enable': False, 'hum_enable': False, 'interference_enable': False}
    plugin = load_plugin(clean)
    x = np.zeros((2, RATE * 3), dtype=np.float32)
    burst = np.random.default_rng(1).standard_normal(RATE // 2).astype(np.float32) * 0.3
    x[:, RATE : RATE + len(burst)] = burst
    y = plugin.process(x, RATE, buffer_size=4096, reset=True)
    n = x.shape[1]
    corr = np.fft.irfft(np.fft.rfft(y[0], 2 * n) * np.conj(np.fft.rfft(x[0], 2 * n)))
    lag = int(np.argmax(np.abs(corr[: RATE // 10])))
    _latency[key] = lag
    return lag


def trial_check(values):
    """150秒の無音を通し、音が出る区間がないか（体験版の案内音声が入らないか）を確かめる。"""
    plugin = load_plugin({**values, 'noise_enable': False, 'fading_enable': False, 'hum_enable': False, 'interference_enable': False})
    y = plugin.process(np.zeros((2, RATE * 150), dtype=np.float32), RATE, buffer_size=4096, reset=True)
    half = RATE // 2
    loud = [i / 2 for i in range(1, y.shape[1] // half) if 20 * np.log10(np.sqrt(np.mean(y[:, i * half : (i + 1) * half] ** 2)) + 1e-12) > -60]
    return loud


def compare(voice_path, music_path, start, length):
    out_dir = os.path.join(ROOT, 'local', 'radio', 'compare')
    os.makedirs(out_dir, exist_ok=True)
    voice = read_wav(voice_path, start, length)
    music = read_wav(music_path, start, length)
    original = voice + music
    write_audio(os.path.join(out_dir, 'original.mp3'), original)
    loud = trial_check(preset('high', 'good'))
    rows = []
    for receiver, reception, stereo in PATTERNS:
        values = preset(receiver, reception, stereo)
        name = f'{receiver}-{reception}{"-stereo" if stereo else ""}'
        whole, lag = process(original, values)
        write_audio(os.path.join(out_dir, f'{name}-whole.mp3'), match_level(whole, original))
        voiced, _ = process(voice, values)
        write_audio(os.path.join(out_dir, f'{name}-voice.mp3'), match_level(voiced + music * (loudness(voiced) / max(loudness(voice), 1e-9)), original))
        label = f'{RECEIVERS[receiver]["label"]}・{RECEPTIONS[reception]["label"]}{"・AMステレオ" if stereo else ""}'
        rows.append((name, label, lag, values))
        print(f'{label}: 遅れ {lag} サンプル（{lag / RATE * 1000:.2f} ミリ秒）')
    write_page(out_dir, rows, start, length, loud)
    print(f'聴き比べページ: {os.path.join(out_dir, "index.html")}（開発サーバーでは /local/radio/compare/index.html）')


def write_page(out_dir, rows, start, length, loud):
    esc = html.escape
    items = []
    for name, label, lag, values in rows:
        settings = '、'.join(f'{k}={v}' for k, v in values.items() if k not in COMMON)
        items.append(
            f'<section><h2>{esc(label)}</h2><p class="meta">遅れ {lag} サンプル（{lag / RATE * 1000:.2f} ミリ秒）／{esc(settings)}</p>'
            f'<div class="pair"><figure><figcaption>全体に掛けた</figcaption><audio controls preload="none" src="{name}-whole.mp3"></audio></figure>'
            f'<figure><figcaption>声だけに掛けた</figcaption><audio controls preload="none" src="{name}-voice.mp3"></audio></figure></div></section>'
        )
    trial = '150秒の無音を通して、案内音声らしい音は出ませんでした（製品版として動いている）。' if not loud else f'無音を通したのに音が出た区間があります（{loud[:10]} 秒）。体験版の案内音声の可能性があります。'
    page = f"""<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>ラジオ音質の聴き比べ</title>
<style>body{{font-family:system-ui,sans-serif;max-width:760px;margin:0 auto;padding:16px;background:#f2f2f0;color:#1d1f20}}
section{{background:#fff;border-radius:14px;padding:12px 16px;margin:12px 0}}h1{{font-size:20px}}h2{{font-size:16px;margin:0 0 4px}}
.meta{{color:#6b6f6e;font-size:12px;margin:0 0 8px;word-break:break-all}}.pair{{display:flex;gap:12px;flex-wrap:wrap}}figure{{margin:0;flex:1 1 300px}}
figcaption{{font-size:13px;margin-bottom:4px}}audio{{width:100%}}</style></head><body>
<h1>ラジオ音質の聴き比べ（tasks/20）</h1>
<p>台本サンプル 2026-11-18 の {start:.0f}〜{start + length:.0f} 秒。どれも元の音と同じ聞こえの大きさにそろえてある。生成物なのでリポジトリには入れない。</p>
<p>{esc(trial)}</p>
<section><h2>元の音（加工なし）</h2><audio controls preload="none" src="original.mp3"></audio></section>
{''.join(items)}
<p class="meta">決めること: どの設定にするか、全体に掛けるか声だけにするか、元の音も選べるようにするか。</p>
</body></html>"""
    with open(os.path.join(out_dir, 'index.html'), 'w', encoding='utf-8') as f:
        f.write(page)


def main(argv):
    sys.stdout.reconfigure(encoding="utf-8")
    if len(argv) >= 3 and argv[0] == 'compare':
        opt = lambda name, default: float(argv[argv.index(name) + 1]) if name in argv else default
        compare(argv[1], argv[2], opt('--from', 25.0), opt('--length', 75.0))
    elif len(argv) >= 3 and argv[0] == 'process' and '--preset' in argv:
        receiver, reception = argv[argv.index('--preset') + 1].split('-')[:2]
        audio = read_wav(argv[1])
        out, lag = process(audio, preset(receiver, reception))
        write_audio(argv[2], match_level(out, audio), codec=('-codec:a', 'pcm_s16le'))
        print(f'書き出しました: {argv[2]}（遅れ {lag} サンプルを詰めた）')
    else:
        print(__doc__)
        return 2
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
