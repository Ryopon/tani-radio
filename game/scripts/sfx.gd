class_name Sfx
extends Node
## 効果音。ほとんどは起動時に波形を合成して AudioStreamWAV にする。
## 撃破と回収だけは Lumina SFX で書き出した音（audio/*.wav）も持ち、F6 で合成の音と聞き比べられる。
## 音程はすべてハ長調（C）にそろえ、続けて鳴っても和音になるようにする（企画書「演出と効果音」）。

const RATE := 22050
const VOICES := 14
## ハ長調のペンタトニック（ド・レ・ミ・ソ・ラ）を C5 から2オクターブ半
const PENTA := [72, 74, 76, 79, 81, 84, 86, 88, 91, 93, 96, 98, 100]
## 拾う音の音階: ハ長調を C5 から2オクターブ、1つ拾うごとに1段上がる
const SCALE := [72, 74, 76, 77, 79, 81, 83, 84, 86, 88, 89, 91, 93, 95, 96]
## Lumina SFX で書き出した音。pick は C5 に合わせてあり、段ごとに再生の速さで音程を上げる
const SAMPLES := {"pick": "res://audio/pick.wav", "kill": "res://audio/kill.wav"}

var streams := {}
var samples := {}
var use_samples := true
## BGM（audio/bgm.ogg）。曲の頭から鳴らし、終わりまで来たら loop_offset（ループの始まり）へ戻る。
## ループの始まりは audio/bgm.json の loopStart（tools/game-bgm.mjs が書く）。
var music: AudioStreamPlayer
var music_on := false
var music_fade := 0.0
var players: Array[AudioStreamPlayer] = []
var next_player := 0
var played := {}
var enabled := true


func _ready() -> void:
	for i in VOICES:
		var p := AudioStreamPlayer.new()
		add_child(p)
		players.append(p)
	_build()
	music = AudioStreamPlayer.new()
	add_child(music)
	var ogg := load("res://audio/bgm.ogg") as AudioStreamOggVorbis
	if ogg:
		ogg.loop = true
		var f := FileAccess.open("res://audio/bgm.json", FileAccess.READ)
		if f:
			var d: Variant = JSON.parse_string(f.get_as_text())
			if d is Dictionary:
				ogg.loop_offset = float(d.get("loopStart", 0.0))
		music.stream = ogg
	for k in SAMPLES:
		var s := load(SAMPLES[k]) as AudioStream
		if s:
			samples[k] = s
	use_samples = str(Params.data.get("効果音の素材", "Lumina")) == "Lumina"


func _process(delta: float) -> void:
	played.clear()
	_update_music(delta)


## 鳴らす・止めるは main が決める（遊んでいる間は鳴らし、結果とタイトルでは止める）。止めるときは少しずつ下げる。
func set_music(on: bool) -> void:
	music_on = on


func _update_music(delta: float) -> void:
	if music.stream == null:
		return
	var want := music_on and Params.flag("音楽")
	if want and not music.playing:
		music.play()
		music_fade = 1.0
	music_fade = move_toward(music_fade, 1.0 if want else 0.0, delta / (0.3 if want else 1.0))
	if music.playing and music_fade <= 0.0:
		music.stop()
	music.volume_db = Params.n("音楽の音量") + linear_to_db(maxf(music_fade, 0.0001))


## name の音を鳴らす。同じ音は1フレームに1回まで。step は音程の段（連続撃破や回収で上がる）。
func play(name: String, step := 0, volume_db := 0.0) -> void:
	if not enabled or played.has(name) or not streams.has(name):
		return
	played[name] = true
	var s: Variant = streams[name]
	var pitch := 1.0
	if use_samples and samples.has(name):
		s = samples[name]
		# 合成の音と同じ段の高さ。回収はハ長調の音階、撃破は半音ずつ
		var semis := float(step)
		if name == "pick":
			semis = SCALE[clampi(step, 0, SCALE.size() - 1)] - SCALE[0]
		pitch = pow(2.0, semis / 12.0)
	elif s is Array:
		var arr: Array = s
		s = arr[clampi(step, 0, arr.size() - 1)]
	var p := players[next_player]
	next_player = (next_player + 1) % players.size()
	p.stream = s
	p.volume_db = volume_db
	p.pitch_scale = pitch
	p.play()


# ---- 合成 ----

static func _hz(midi: float) -> float:
	return 440.0 * pow(2.0, (midi - 69.0) / 12.0)


func _buf(dur: float) -> PackedFloat32Array:
	var b := PackedFloat32Array()
	b.resize(int(dur * RATE))
	return b


## 1音を足し込む。wave: sine / tri / square / saw。f0 から f1 へ音程が動き、出だしは attack 秒、そのあと curve で減衰する。
func _tone(buf: PackedFloat32Array, at: float, dur: float, f0: float, f1: float, wave: String, vol: float, attack := 0.004, curve := 2.0) -> void:
	var start := int(at * RATE)
	var n := int(dur * RATE)
	var phase := 0.0
	for i in n:
		var k := start + i
		if k >= buf.size():
			break
		var t := float(i) / n
		var f := lerpf(f0, f1, t)
		phase = fmod(phase + f / RATE, 1.0)
		var s := 0.0
		match wave:
			"sine":
				s = sin(phase * TAU)
			"tri":
				s = 4.0 * absf(phase - 0.5) - 1.0
			"square":
				s = 0.6 if phase < 0.5 else -0.6
			"saw":
				s = 2.0 * phase - 1.0
		var ta := float(i) / RATE
		var env := minf(1.0, ta / attack) * pow(1.0 - t, curve)
		buf[k] += s * env * vol


## ノイズを足し込む。lp は 0〜1 の簡単な低域通過（小さいほどこもる）。lp_end へ向けて動く。
func _noise(buf: PackedFloat32Array, at: float, dur: float, vol: float, lp := 0.5, lp_end := -1.0, curve := 2.0) -> void:
	var start := int(at * RATE)
	var n := int(dur * RATE)
	var y := 0.0
	var r := RandomNumberGenerator.new()
	r.seed = 7
	if lp_end < 0.0:
		lp_end = lp
	for i in n:
		var k := start + i
		if k >= buf.size():
			break
		var t := float(i) / n
		y += (r.randf_range(-1.0, 1.0) - y) * lerpf(lp, lp_end, t)
		buf[k] += y * pow(1.0 - t, curve) * vol * minf(1.0, float(i) / (RATE * 0.003))


func _wav(buf: PackedFloat32Array) -> AudioStreamWAV:
	var bytes := PackedByteArray()
	bytes.resize(buf.size() * 2)
	for i in buf.size():
		bytes.encode_s16(i * 2, int(clampf(buf[i], -1.0, 1.0) * 30000.0))
	var w := AudioStreamWAV.new()
	w.format = AudioStreamWAV.FORMAT_16_BITS
	w.mix_rate = RATE
	w.stereo = false
	w.data = bytes
	return w


func _build() -> void:
	# 撃破: 出だしの強い短い音。連続で倒すと半音ずつ上がる（0〜12段）
	var kills: Array = []
	for st in 13:
		var b := _buf(0.09)
		var f := _hz(76 + st)
		_tone(b, 0.0, 0.08, f, f * 0.62, "square", 0.22, 0.002, 2.5)
		_tone(b, 0.0, 0.06, f * 2.0, f * 1.5, "sine", 0.18, 0.002, 2.0)
		_noise(b, 0.0, 0.02, 0.2, 0.9)
		kills.append(_wav(b))
	streams["kill"] = kills

	# 灯のかけらの回収: 拾うごとに音階を1つずつ上がる「ぽぽぽ」
	var picks: Array = []
	for m in SCALE:
		var b := _buf(0.07)
		_tone(b, 0.0, 0.065, _hz(m), _hz(m) * 1.05, "sine", 0.28, 0.002, 1.6)
		_tone(b, 0.0, 0.04, _hz(m + 12), _hz(m + 12), "tri", 0.06, 0.002, 2.0)
		picks.append(_wav(b))
	streams["pick"] = picks

	# 結果画面の数え上げ
	var ticks: Array = []
	for m in PENTA:
		var b := _buf(0.05)
		_tone(b, 0.0, 0.045, _hz(m + 12), _hz(m + 12), "tri", 0.16, 0.001, 2.0)
		ticks.append(_wav(b))
	streams["tick"] = ticks

	var b := _buf(0.16)
	_noise(b, 0.0, 0.14, 0.45, 0.15, 0.6, 1.5)
	_tone(b, 0.0, 0.06, 160.0, 70.0, "sine", 0.35)
	streams["slash"] = _wav(b)

	b = _buf(0.14)
	_tone(b, 0.0, 0.13, 1975.0, 1900.0, "sine", 0.16, 0.001, 3.0)
	_tone(b, 0.0, 0.1, 2960.0, 2900.0, "sine", 0.1, 0.001, 3.0)
	streams["strong"] = _wav(b)

	b = _buf(0.06)
	_tone(b, 0.0, 0.055, _hz(84), _hz(91), "sine", 0.14, 0.003, 1.5)
	streams["voice"] = _wav(b)

	b = _buf(0.18)
	_tone(b, 0.0, 0.16, 240.0, 110.0, "square", 0.28, 0.002, 1.5)
	_noise(b, 0.0, 0.08, 0.3, 0.5)
	streams["hurt"] = _wav(b)

	# 一度に大量撃破: 低音の「ドン」と、ド・ミ・ソ・ドの和音
	b = _buf(0.6)
	_tone(b, 0.0, 0.4, 95.0, 38.0, "sine", 0.75, 0.002, 1.6)
	_noise(b, 0.0, 0.12, 0.35, 0.25)
	for m in [60, 64, 67, 72]:
		_tone(b, 0.02, 0.55, _hz(m), _hz(m), "tri", 0.13, 0.01, 1.4)
	streams["big"] = _wav(b)

	# レベルアップ: ド・ミ・ソ・ドの駆け上がり
	b = _buf(0.5)
	var arp := [72, 76, 79, 84]
	for i in arp.size():
		_tone(b, i * 0.065, 0.22, _hz(arp[i]), _hz(arp[i]), "tri", 0.22, 0.003, 1.8)
		_tone(b, i * 0.065, 0.12, _hz(arp[i] + 12), _hz(arp[i] + 12), "sine", 0.08, 0.003, 2.0)
	streams["levelup"] = _wav(b)

	# カードが1枚出るたびの「タン」と、新しい武器の札
	b = _buf(0.08)
	_tone(b, 0.0, 0.07, _hz(84), _hz(84), "tri", 0.22, 0.001, 2.5)
	_noise(b, 0.0, 0.015, 0.2, 0.9)
	streams["card"] = _wav(b)
	b = _buf(0.3)
	_tone(b, 0.0, 0.07, _hz(84), _hz(84), "tri", 0.22, 0.001, 2.5)
	for i in 3:
		_tone(b, 0.04 + i * 0.05, 0.16, _hz(96 + [0, 4, 7][i]), _hz(96 + [0, 4, 7][i]), "sine", 0.1, 0.002, 2.0)
	streams["card_new"] = _wav(b)
	# レジェンダリーの札: 低い「ドン」から、きらきらと5つ駆け上がる
	b = _buf(0.9)
	_tone(b, 0.0, 0.25, _hz(48), _hz(36), "sine", 0.35, 0.002, 1.5)
	_noise(b, 0.0, 0.05, 0.25, 0.8)
	var sparkle := [84, 88, 91, 96, 100, 103]
	for i in sparkle.size():
		_tone(b, 0.06 + i * 0.055, 0.35, _hz(sparkle[i]), _hz(sparkle[i]), "tri", 0.16, 0.002, 1.8)
		_tone(b, 0.06 + i * 0.055, 0.2, _hz(sparkle[i] + 12), _hz(sparkle[i] + 12), "sine", 0.06, 0.002, 2.2)
	streams["card_legend"] = _wav(b)

	# 宝箱が揺れる「ゴトッ」。揺れるたびに音が上がる（4・5番目は金の昇格）
	var shakes: Array = []
	for i in 5:
		b = _buf(0.2)
		_tone(b, 0.0, 0.12, _hz(48 + i * 4), _hz(40 + i * 4), "square", 0.18, 0.002, 2.0)
		_noise(b, 0.0, 0.05, 0.3, 0.7)
		_tone(b, 0.02, 0.14, _hz(72 + i * 4), _hz(72 + i * 4), "tri", 0.1 + 0.02 * i, 0.002, 2.0)
		shakes.append(_wav(b))
	streams["chest_shake"] = shakes
	# 開く音: 木は短く、銀は和音、金は長い駆け上がり
	var opens: Array = []
	for t in 3:
		var notes: Array = [[72, 79], [72, 76, 79, 84], [72, 76, 79, 84, 88, 91, 96]][t]
		b = _buf(0.4 + 0.3 * t)
		_noise(b, 0.0, 0.06, 0.25, 0.8)
		for i in notes.size():
			_tone(b, i * 0.05, 0.3, _hz(notes[i]), _hz(notes[i]), "square" if t == 2 else "tri", 0.07 if t == 2 else 0.14, 0.002, 1.6)
		opens.append(_wav(b))
	streams["chest_open"] = opens
	# 中身が1つ出るたびの音（ペンタトニックで上がる）
	var its: Array = []
	for i in 5:
		b = _buf(0.18)
		var m: int = [76, 79, 81, 84, 88][i]
		_tone(b, 0.0, 0.16, _hz(m), _hz(m), "tri", 0.18, 0.002, 2.0)
		_tone(b, 0.0, 0.1, _hz(m + 12), _hz(m + 12), "sine", 0.07, 0.002, 2.0)
		its.append(_wav(b))
	streams["chest_item"] = its

	# 鈴の結界: 高い「りん」（ミとソの重なり）
	b = _buf(0.35)
	_tone(b, 0.0, 0.3, _hz(88), _hz(88), "sine", 0.12, 0.001, 1.4)
	_tone(b, 0.0, 0.25, _hz(91), _hz(91), "sine", 0.08, 0.001, 1.6)
	_tone(b, 0.0, 0.05, _hz(100), _hz(100), "tri", 0.06, 0.001, 2.0)
	streams["bell"] = _wav(b)

	b = _buf(0.22)
	_noise(b, 0.0, 0.18, 0.3, 0.1, 0.7, 1.2)
	_tone(b, 0.0, 0.2, _hz(79), _hz(84), "tri", 0.2, 0.004, 1.5)
	streams["choose"] = _wav(b)

	# むいちゃん: ゲージ満タン、まだ早いとき、驚き（笑わせたときは音を出さない。むいちゃんは喋らない）
	b = _buf(0.5)
	_tone(b, 0.0, 0.45, _hz(91), _hz(91), "sine", 0.22, 0.002, 2.2)
	_tone(b, 0.06, 0.4, _hz(98), _hz(98), "sine", 0.14, 0.002, 2.2)
	streams["ready"] = _wav(b)
	b = _buf(0.1)
	_tone(b, 0.0, 0.09, 620.0, 480.0, "sine", 0.22, 0.003, 1.5)
	streams["poke_no"] = _wav(b)
	b = _buf(0.45)
	_tone(b, 0.0, 0.35, 220.0, 55.0, "sine", 0.6, 0.002, 1.5)
	_noise(b, 0.0, 0.3, 0.4, 0.5, 0.05, 1.5)
	_tone(b, 0.0, 0.12, _hz(88), _hz(100), "tri", 0.15, 0.002, 1.5)
	streams["poke_surprise"] = _wav(b)

	# ボス: 出てくる、倒した
	b = _buf(1.0)
	_tone(b, 0.0, 0.95, 55.0, 48.0, "saw", 0.25, 0.05, 1.2)
	_tone(b, 0.0, 0.95, 82.5, 72.0, "saw", 0.15, 0.05, 1.2)
	streams["boss_come"] = _wav(b)
	b = _buf(1.4)
	_noise(b, 0.0, 0.7, 0.5, 0.6, 0.05, 1.8)
	_tone(b, 0.0, 0.7, 80.0, 30.0, "sine", 0.7, 0.002, 1.5)
	for m in [60, 64, 67, 72, 76]:
		_tone(b, 0.25, 1.1, _hz(m), _hz(m), "tri", 0.11, 0.02, 1.3)
	streams["boss_kill"] = _wav(b)

	# 結果: 自己ベストのファンファーレ、やられたとき
	b = _buf(1.0)
	var fan := [72, 76, 79, 84, 88]
	for i in fan.size():
		var long := 0.6 if i == fan.size() - 1 else 0.16
		_tone(b, i * 0.09, long, _hz(fan[i]), _hz(fan[i]), "tri", 0.2, 0.003, 1.6)
		_tone(b, i * 0.09, long, _hz(fan[i] - 12), _hz(fan[i] - 12), "square", 0.05, 0.003, 1.6)
	streams["best"] = _wav(b)
	b = _buf(0.6)
	var down := [67, 64, 60]
	for i in down.size():
		_tone(b, i * 0.13, 0.3, _hz(down[i]), _hz(down[i]) * 0.97, "tri", 0.22, 0.003, 1.6)
	streams["lose"] = _wav(b)
