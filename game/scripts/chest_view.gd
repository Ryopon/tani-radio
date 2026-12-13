class_name ChestView
extends Control
## 宝箱を開ける画面。木・銀・金で派手さを変える。
## - 宝箱が落ちてきて3回揺れ、揺れるたびに光が漏れる（金は3回目で虹に変わる＝昇格）
## - 開くと中身が1つずつ飛び出す（木1・銀3・金5）。2つ目からはとばせる
## - 金は中心から虹が画面全体に広がり、ふちの電飾・コイン・紙ふぶき・むいちゃんが出る
## 光の安全: 画面全体を白く光らせない。虹は明るさをそろえた色で、色相を流すだけ（点滅させない）。

const SHAKE := [0.6, 1.0, 1.4]
const OPEN := 1.8
const ITEM_GAP := 0.42
const MAXR := 380.0
const INK := Color("#0b0d16")
const TEXT := Color("#f3eee4")
const GOLD := Color("#ffd45c")
const GOLD_L := Color("#fff1b0")
const GOLD_D := Color("#c8962e")
const TIER_COL := [Color("#b9bfd3"), Color("#5ec8ff"), Color("#ffc93c")]
const NAMES := ["木の宝箱", "銀の宝箱", "金の宝箱！"]

const CHEST_C := ["...kkkkkkkkkkkkkkkkkk...", "..kbbbbbbbbbbbbbbbbbbk..", ".kbllllllllllllllllllbk.", ".kbbbbbbbbbbbbbbbbbbbbk.", "kTTTTTTTTTTTTTTTTTTTTTTk", "kbbbbbbbbbkTTkbbbbbbbbbk", "kkkkkkkkkkkTTkkkkkkkkkkk", "kbbbbbbbbbkkkkbbbbbbbbbk", "kbbbbbbbbbbbbbbbbbbbbbbk", "kbbbbbbbbbbbbbbbbbbbbbbk", "kddddddddddddddddddddddk", "kTTTTTTTTTTTTTTTTTTTTTTk", "kddddddddddddddddddddddk", ".kkkkkkkkkkkkkkkkkkkkkk."]
const CHEST_O := [".kkkkkkkkkkkkkkkkkkkkkk.", "kWWWWWWWWWWWWWWWWWWWWWWk", "kbbbbbbbbbbbbbbbbbbbbbbk", "kTTTTTTTTTTTTTTTTTTTTTTk", "kbbbbbbbbbkkkkbbbbbbbbbk", "kbbbbbbbbbkTTkbbbbbbbbbk", "kbbbbbbbbbkkkkbbbbbbbbbk", "kddddddddddddddddddddddk", "kTTTTTTTTTTTTTTTTTTTTTTk", "kddddddddddddddddddddddk", ".kkkkkkkkkkkkkkkkkkkkkk."]

## 12×12 のアイコン（中身）。
const ICONS := {
	"sword": [{"k": "#0b0d16", "b": "#d7dde9", "e": "#8f97ab", "h": "#7a5232", "g": "#d9b25a"}, ["..........kk", ".........kbk", "........kbek", ".......kbek.", "......kbek..", "..k..kbek...", "..kgkbek....", "...kgek.....", "...kgk......", "..khkgk.....", ".khk.kk.....", ".kk........."]],
	"might": [{"k": "#0b0d16", "s": "#f2d5bd", "d": "#d9ae92", "r": "#ff7a6b"}, ["............", "...kkkkk....", "..ksssssk...", ".ksskskssk..", ".kssksksk...", ".kssssssk...", ".ksdssssk...", ".kdssssdk...", "..kddddk....", "...krrk.....", "...krrk.....", "...kkkk....."]],
	"word": [{"k": "#0b0d16", "w": "#c8f4ff", "y": "#ffffff"}, [".....k......", "....kwk.....", "....kwk.....", ".kkkwywkkk..", "kwwwyyywwwk.", ".kwwyyywwk..", "..kwwywwk...", "..kwkkkwk...", ".kwk...kwk..", ".kk.....kk..", "............", "............"]],
	"star": [{"k": "#0b0d16", "y": "#ffd45c", "w": "#ffffff"}, [".....k......", "....kyk.....", "....kyk.....", "kkkkywykkkk.", ".kyyywyyyk..", "..kyyyyyk...", "..kyykyyk...", ".kyyk.kyyk..", ".kyk...kyk..", ".kk.....kk..", "............", "............"]],
	"breakfast": [{"k": "#0b0d16", "w": "#ffffff", "b": "#c24a3a", "d": "#8a2f24"}, ["............", "...k.k.k....", "..k.k.k.....", "............", ".kkkkkkkkkk.", ".kwwwwwwwwk.", ".kbbbbbbbbk.", "..kbbbbbbk..", "..kddddddk..", "...kkkkkk...", "............", "............"]],
	"haste": [{"k": "#0b0d16", "g": "#d9b25a", "s": "#fff1c9", "w": "#c8f4ff"}, ["..kkkkkkkk..", "..kggggggk..", "...kwwwwk...", "...kwwwwk...", "....kwwk....", ".....kk.....", "....kssk....", "...kssssk...", "...kssssk...", "..kggggggk..", "..kkkkkkkk..", "............"]],
	"bell": [{"k": "#0b0d16", "y": "#c8f4ff", "d": "#5ec8ff", "w": "#ffffff", "r": "#ff7a6b"}, [".....kk.....", "....krrk....", "...kyyyyk...", "..kywyyyyk..", "..kywyyyyk..", "..kyyyyyyk..", ".kyyyyyyyyk.", ".kddddddddk.", "..kkkkkkkk..", ".....kk.....", "....kddk....", ".....kk....."]],
	"lantern": [{"k": "#0b0d16", "d": "#7c8094", "y": "#ffb347", "l": "#fff1b0"}, ["....kk......", "...kddk.....", "..kkkkkk....", "..kyyyyk....", ".kyylyyyk...", ".kyllyyyk...", ".kyylyyyk...", ".kyyyyyyk...", "..kkkkkk....", "...kddk.....", "..kddddk....", ".kkkkkkkk..."]],
	"arrow": [{"k": "#0b0d16", "y": "#ffd45c", "w": "#ffffff", "s": "#5ec8ff"}, ["........kkk.", ".......kwwk.", "......kwyk..", ".....kyyk...", "....kyyk....", "...kyyk.....", "..kyyk......", ".kssk.......", "kssk........", "ksk.........", "kk..........", "............"]],
	"awaken_sword": [{"k": "#0b0d16", "b": "#fff1c9", "e": "#ff9a6b", "h": "#7a5232", "g": "#ffd45c", "w": "#ffffff"}, ["..........kk", ".........kwk", "........kwbk", ".......kwbk.", "......kwek..", "..k..kwek...", "..kgkweek...", "...kgek.....", "...kgk......", "..khkgk.....", ".khk.kk.....", ".kk........."]],
	"awaken_word": [{"k": "#0b0d16", "w": "#ffffff", "y": "#ffd45c", "s": "#5ec8ff", "p": "#ffb3d1"}, [".....k......", "....kwk.....", "...kwwwk....", "..kwwywwk...", "...kwwwk..k.", "....kwk..kyk", ".....k..kyyk", "..k....kyyk.", ".ksk..kyyk..", "ksssk.kyk...", ".ksk...k....", "..k........."]],
	"boots": [{"k": "#0b0d16", "b": "#8a5a32", "l": "#b07a46", "w": "#ffffff"}, ["............", "...kkkk.....", "...kbbk.....", "...kblk.....", "...kblk.....", "...kblk.....", "...kbbkkk...", "...kbbbbbk..", "..kbbbbbbbk.", "..kwwwwwwwk.", "..kkkkkkkkk.", "............"]],
}

const PALS := [
	{"k": "#0b0d16", "b": "#8a5a32", "l": "#b07a46", "d": "#5a3a20", "T": "#c9a06a", "W": "#2a1a0a"},
	{"k": "#0b0d16", "b": "#8f97ab", "l": "#d7dde9", "d": "#5a6070", "T": "#5ec8ff", "W": "#1a2030"},
	{"k": "#0b0d16", "b": "#c8962e", "l": "#ffe08a", "d": "#8a6420", "T": "#ffffff", "W": "#3a2a0a"},
]

var g: Game
var font: Font
var tier := 0
var items: Array = []
var bonus := 0.0
var t := 0.0
var fr := 0
var active := false
var notes := {}
var parts: Array = []
var coins: Array = []
var conf: Array = []
var last_unit := -1
var stamp := -9.0
var rainbow: ColorRect
var mat: ShaderMaterial
var btn: Button


func _init(game: Game) -> void:
	g = game
	set_anchors_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	visible = false
	PixelFx.setup()
	rainbow = ColorRect.new()
	rainbow.set_anchors_preset(Control.PRESET_FULL_RECT)
	rainbow.mouse_filter = Control.MOUSE_FILTER_IGNORE
	# 虹と暗がりは宝箱や文字の後ろに描く
	rainbow.show_behind_parent = true
	mat = ShaderMaterial.new()
	mat.shader = load("res://scripts/rainbow.gdshader")
	var img := Image.create(PixelFx.N, 6, false, Image.FORMAT_RGBA8)
	var rows := ["a", "b", "w", "ca", "cb", "cw"]
	for j in rows.size():
		var p: PackedColorArray = PixelFx.RB[rows[j]]
		for i in PixelFx.N:
			img.set_pixel(i, j, p[i])
	mat.set_shader_parameter("pal", ImageTexture.create_from_image(img))
	rainbow.material = mat
	add_child(rainbow)
	btn = Button.new()
	btn.set_anchors_preset(Control.PRESET_CENTER_BOTTOM)
	btn.offset_left = -60
	btn.offset_right = 60
	btn.offset_top = -64
	btn.offset_bottom = -32
	btn.pressed.connect(_on_button)
	add_child(btn)


func start(chest_tier: int, chest_items: Array, chest_bonus: float) -> void:
	tier = chest_tier
	items = chest_items
	bonus = chest_bonus
	t = 0.0
	fr = 0
	notes.clear()
	parts.clear()
	coins.clear()
	conf.clear()
	last_unit = -1
	stamp = -9.0
	active = true
	visible = true
	btn.text = "とばす"
	btn.visible = false
	btn.grab_focus()


func end_time() -> float:
	return OPEN + 0.45 + ITEM_GAP * (items.size() - 1) + (1.6 if tier == 2 else 0.8)


func done() -> bool:
	return t >= end_time()


func skip() -> void:
	if t < OPEN:
		t = OPEN
	t = maxf(t, end_time())


func _on_button() -> void:
	if not done():
		skip()
	else:
		g.close_chest()


func stop() -> void:
	active = false
	visible = false


func _calm() -> bool:
	return g.calm()


func _once(k: String, fn: Callable) -> void:
	if not notes.has(k):
		notes[k] = true
		fn.call()


func _process(dt: float) -> void:
	if not active:
		return
	t += dt
	fr += 1
	btn.visible = t > OPEN + 0.45 + ITEM_GAP
	if done():
		btn.text = "つづく"
	_step_parts(dt)
	_update_shader()
	queue_redraw()


func _update_shader() -> void:
	var iris := 0.0
	var dim := 0.0
	var rain_end := end_time() - 0.3
	if tier == 2:
		var cap := 92.0 if _calm() else MAXR
		if t >= OPEN and t < rain_end:
			iris = _ease((t - OPEN) / 0.55) * cap
		elif t >= rain_end and t < rain_end + 0.5:
			iris = (1.0 - _ease((t - rain_end) / 0.5)) * cap
	# まわりはディザで暗くする（段で増やす）
	dim = minf(10.0, floorf(t / 0.1) * 2.0)
	mat.set_shader_parameter("size", size)
	mat.set_shader_parameter("center", _chest_pos())
	mat.set_shader_parameter("iris", iris)
	mat.set_shader_parameter("tt", t - OPEN)
	mat.set_shader_parameter("dim", dim)
	mat.set_shader_parameter("calm", _calm())


static func _ease(k: float) -> float:
	return 1.0 - pow(1.0 - clampf(k, 0.0, 1.0), 3.0)


func _chest_pos() -> Vector2:
	return Vector2(floorf(size.x / 2.0), floorf(size.y * 0.5))


# ---- 粒（画面の座標） ----

func _burst(pos: Vector2, n: int, cols: Array, speed: float, up: float, life: float, sz := 1, grav := 120.0) -> void:
	if _calm():
		n = maxi(1, n / 2)
	for i in n:
		var a := randf() * TAU
		var v := randf_range(speed * 0.3, speed)
		parts.append({"p": pos, "v": Vector2.from_angle(a) * v - Vector2(0, up), "t": 0.0, "life": randf_range(life * 0.6, life), "c": cols[i % cols.size()], "s": sz, "g": grav})


func _step_parts(dt: float) -> void:
	var keep: Array = []
	for p in parts:
		p["t"] += dt
		p["v"] += Vector2(0, p["g"]) * dt
		p["p"] += p["v"] * dt
		if p["t"] < p["life"]:
			keep.append(p)
	parts = keep
	var c := _chest_pos()
	var big := not _calm()
	if tier == 2 and t > OPEN and t < OPEN + 2.6:
		for i in (2 if big else 1):
			if randf() < (0.9 if big else 0.35):
				coins.append({"p": c + Vector2(randf_range(-5, 5), -6), "v": Vector2(randf_range(-90, 90), randf_range(-230, -120)), "ph": randf() * 3.0})
	var kc: Array = []
	for co in coins:
		co["v"] += Vector2(0, 330) * dt
		co["p"] += co["v"] * dt
		co["ph"] += dt * 12.0
		if co["p"].y < size.y + 4:
			kc.append(co)
	coins = kc
	if tier == 2 and t > OPEN + 0.1 and t < end_time() - 0.6 and randf() < (1.0 if big else 0.25):
		for i in (2 if big else 1):
			conf.append({"x": randf_range(0, size.x), "y": -4.0, "vy": randf_range(25, 55), "ph": randf() * 6.0, "h": randi() % PixelFx.N})
	var kf: Array = []
	for cf in conf:
		cf["y"] += cf["vy"] * dt
		cf["ph"] += dt * 5.0
		if cf["y"] < size.y + 4:
			kf.append(cf)
	conf = kf


# ---- 描く ----

func _r(x: float, y: float, w: float, h: float, col: Color) -> void:
	draw_rect(Rect2(roundf(x), roundf(y), roundf(w), roundf(h)), col)


func _draw() -> void:
	if not active:
		return
	var c := _chest_pos()
	var big := not _calm()
	var tt := t - OPEN
	# 落ちてくる → 揺れる
	var cy := c.y
	if t < 0.45:
		var k := t / 0.45
		cy = roundf(-20.0 + (c.y + 20.0) * k * k)
	elif t < 0.6:
		cy = c.y - roundf(sin((t - 0.45) / 0.15 * PI) * 4.0)
	var sx := 0.0
	for i in SHAKE.size():
		var s: float = SHAKE[i]
		if t > s and t < s + 0.2:
			sx = (1.0 if (fr >> 1) & 1 else -1.0) * (i + 1)
		if t >= s:
			_once("s%d" % i, func():
				var promo := tier == 2 and i == 2
				var cols: Array = _rainbow_cols() if promo else ([GOLD, GOLD_L, Color.WHITE] if tier == 2 else [TIER_COL[tier], Color.WHITE])
				_burst(c + Vector2(0, -6), (i + 1) * (10 if big else 5), cols, 50.0 + i * 20.0, 30.0, 0.6 + i * 0.15, 1, 90.0)
				g.sfx.play("chest_shake", i + (2 if promo else 0), -3.0))
	# 揺れの間、光の筋がのびる（金は3回目で虹に）
	if t > 0.5 and t < OPEN:
		var n := int(t / 0.4)
		var w := 5 if n >= 3 else (3 if n >= 2 else 1)
		var top := maxf(0.0, c.y - 6.0 - floorf((t - 0.5) * 160.0))
		var lead: Color = TIER_COL[tier] if tier < 2 else GOLD
		for y in range(int(top), int(c.y - 6.0)):
			var col := PixelFx.hue(y / 3.0 + t * 30.0) if (tier == 2 and n >= 3) else (lead if (y + fr) % 4 != 0 else Color.WHITE)
			_r(c.x - floorf(w / 2.0) + sx, y, w, 1, col)
		for i in SHAKE.size():
			var k: float = (t - SHAKE[i]) / 0.35
			if k > 0.0 and k < 1.0:
				var rc: Color = PixelFx.hue(k * 12.0) if (tier == 2 and i == 2) else lead
				PixelFx.ring(self, c, 10.0 + k * 30.0, rc)
	# 開く瞬間: 閃光の代わりに、ドットの輪が広がる
	if t >= OPEN:
		_once("open", func():
			var cols: Array = _rainbow_cols() if tier == 2 else [TIER_COL[tier], Color.WHITE]
			_burst(c + Vector2(0, -4), [16, 34, 70][tier], cols, [80.0, 110.0, 140.0][tier], 40.0, 1.2, 2 if tier == 2 else 1, 60.0)
			g.sfx.play("chest_open", tier)
			g.shake = maxf(g.shake, [2.0, 4.0, 7.0][tier]))
	if tt > 0.0 and tt < 1.0:
		var r1 := tt * (380.0 if tier == 2 else 160.0)
		PixelFx.ring(self, c, r1, Color.WHITE)
		PixelFx.ring(self, c, r1 - 3.0, GOLD_L if tier == 2 else TIER_COL[tier])
		if tier == 2 and big:
			PixelFx.ring(self, c, r1 * 0.7, func(a: float) -> Color: return PixelFx.hue(a * 4.0 + tt * 40.0))
	if tier == 2 and t >= OPEN and t < end_time():
		for r in [18.0, 22.0, 27.0]:
			var rr: float = r
			PixelFx.ring(self, c, rr, func(a: float) -> Color: return PixelFx.hue(a / TAU * PixelFx.N + rr + tt * 8.0, "w"))
	# 画面ふちの電飾: 色だけが回る（点けたり消したりしない）
	if tier == 2 and big and t > OPEN + 0.2 and t < end_time():
		_marquee(int(floorf(tt * 14.0)))
	# 宝箱
	var rows: Array = CHEST_O if t >= OPEN else CHEST_C
	var pal := {}
	for k in PALS[tier]:
		pal[k] = Color(PALS[tier][k])
	PixelFx.grid(self, rows, pal, Vector2(c.x - 12.0 + sx, cy - (6.0 if t >= OPEN else 8.0)))
	# コインと紙ふぶき
	for co in coins:
		var k := int(co["ph"]) % 4
		var w: int = [2, 1, 2, 2][k]
		var q: Vector2 = (co["p"] as Vector2).floor()
		_r(q.x - 1, q.y - 1, w + 2, 4, INK)
		_r(q.x, q.y, w, 2, GOLD_L if k == 1 else (GOLD_D if k == 3 else GOLD))
	for cf in conf:
		var x: float = cf["x"] + sin(cf["ph"]) * 6.0
		var v := int(floorf(cf["ph"] * 1.3)) & 1
		_r(x, cf["y"], 1 if v else 2, 2 if v else 1, PixelFx.hue(cf["h"]))
	# 中身
	_draw_items(c, big)
	# 粒
	for p in parts:
		var k: float = p["t"] / p["life"]
		var q: Vector2 = (p["p"] as Vector2).floor()
		if not PixelFx.keep(int(q.x), int(q.y), (k - 0.45) / 0.55):
			continue
		_r(q.x, q.y, p["s"], p["s"], p["c"])
	# 見出しと明かりの数え上げ
	if t > OPEN + 0.1:
		var k := minf(1.0, (t - OPEN - 0.1) / 0.2)
		var y := roundf(-24.0 + 58.0 * k)
		if tier == 2:
			_rainbow_text(NAMES[tier], Vector2(c.x, y), 16, -t * 14.0)
		else:
			_text(NAMES[tier], Vector2(c.x, y), 16, TIER_COL[tier])
	if t > OPEN + 0.2:
		var dur := 3.4 if tier == 2 else 1.2
		var k := minf(1.0, (t - OPEN - 0.2) / dur)
		var v := bonus * (1.0 - pow(1.0 - k, 2.0))
		var u := _unit_of(v)
		if u != last_unit:
			if last_unit >= 0 and u > last_unit:
				stamp = t
				_burst(Vector2(c.x + 40, size.y - 110), 24 if big else 10, [GOLD, GOLD_L, Color.WHITE], 70.0, 30.0, 0.6, 1, 80.0)
				g.sfx.play("best", 0, -6.0)
			last_unit = u
		if fr % 2 == 0 and k < 1.0:
			g.sfx.play("tick", mini(int(k * 14.0), Sfx.PENTA.size() - 1), -10.0)
		var s := "明かり ＋%s" % Upgrades.num(v)
		var y := size.y - 100.0 + (-2.0 if t - stamp < 0.05 else 0.0)
		_r(c.x - 96, size.y - 104, 192, 24, INK)
		if k >= 1.0 and tier == 2:
			_rainbow_text(s, Vector2(c.x, y), 16, -t * 10.0)
		else:
			_text(s, Vector2(c.x, y), 16, GOLD)
		if t - stamp < 0.9:
			var lbl := "大台！ %s" % ["", "万", "億", "兆", "京"][clampi(last_unit, 0, 4)]
			_text(lbl, Vector2(c.x, size.y - 130.0 - minf(6.0, floorf((t - stamp) * 40.0))), 16, TIER_COL[2])
	# 金: むいちゃんのカットイン（右から4ドット刻みで）
	if tier == 2:
		var cin := OPEN + 0.45 + ITEM_GAP * (items.size() - 1) + 0.3
		if t > cin and t < cin + 1.9:
			var k := t - cin
			var xo := 0.0
			if k < 0.25:
				xo = roundf((1.0 - k / 0.25) * 80.0 / 4.0) * 4.0
			elif k > 1.6:
				xo = roundf((k - 1.6) / 0.3 * 90.0 / 4.0) * 4.0
			g.view.draw_sprite(self, "mui_cutin", 0, Vector2(size.x - 40.0 + xo, size.y - 150.0), false)


func _draw_items(c: Vector2, big: bool) -> void:
	var n := items.size()
	for i in n:
		var at := OPEN + 0.45 + i * ITEM_GAP
		if t < at:
			continue
		var it: Dictionary = items[i]
		var it_tier: int = it["tier"]
		var legend: bool = it["legend"]
		var k := minf(1.0, (t - at) / 0.32)
		var tx := c.x + (i - (n - 1) / 2.0) * 76.0
		var ty := 118.0 + absf(i - (n - 1) / 2.0) * 6.0
		var x := roundf(c.x + (tx - c.x) * k)
		var y := roundf(c.y - 8.0 + (ty - c.y + 8.0) * k - sin(k * PI) * 36.0)
		_r(x - 11, y - 11, 22, 22, INK)
		_r(x - 10, y - 10, 20, 20, Color("#2a2414") if legend else Color("#1d2233"))
		for j in mini(it_tier + 1, 3):
			var rect := Rect2i(int(x) - 11 + j, int(y) - 11 + j, 22 - j * 2, 22 - j * 2)
			if legend:
				PixelFx.edge(self, rect, func(q: int) -> Color: return PixelFx.hue(q / 2.0 - t * 16.0))
			else:
				var ec: Color = TIER_COL[it_tier]
				PixelFx.edge(self, rect, func(_q: int) -> Color: return ec)
		var ic: Array = ICONS.get(it["key"], ICONS["star"])
		var pal := {}
		for key in ic[0]:
			pal[key] = Color(ic[0][key])
		PixelFx.grid(self, ic[1], pal, Vector2(x - 6, y - 6))
		if k >= 1.0:
			_once("i%d" % i, func():
				_burst(Vector2(x, y), (30 if big else 12) if it_tier >= 2 else 8, _rainbow_cols() if legend else [TIER_COL[it_tier], Color.WHITE], 90.0 if it_tier >= 2 else 50.0, 10.0, 0.7, 1, 40.0)
				g.sfx.play("chest_item", mini(i, 4), -4.0))
			if legend:
				_rainbow_text(it["label"], Vector2(x, y + 14), 12, -t * 12.0)
			else:
				_text(it["label"], Vector2(x, y + 14), 12, TEXT if it_tier == 0 else TIER_COL[it_tier])


func _marquee(ph: int) -> void:
	var i := 0
	var w := size.x
	var h := size.y
	var pts: Array[Vector2] = []
	var x := 4.0
	while x < w - 4.0:
		pts.append(Vector2(x, 3))
		x += 8.0
	var y := 11.0
	while y < h - 4.0:
		pts.append(Vector2(w - 6.0, y))
		y += 8.0
	x = w - 12.0
	while x >= 4.0:
		pts.append(Vector2(x, h - 5.0))
		x -= 8.0
	y = h - 13.0
	while y >= 11.0:
		pts.append(Vector2(3, y))
		y -= 8.0
	for p in pts:
		_r(p.x - 1, p.y - 1, 4, 4, INK)
		_r(p.x, p.y, 2, 2, PixelFx.hue(i * 2 + ph, "w"))
		i += 1


func _rainbow_cols() -> Array:
	var out: Array = []
	for i in range(0, PixelFx.N, 2):
		out.append(PixelFx.hue(i))
	return out


## 文字（中央そろえ、黒の縁取り）。y は文字の上端。
func _text(s: String, at: Vector2, sz: int, col: Color) -> void:
	var f := font if font else ThemeDB.fallback_font
	var w := f.get_string_size(s, HORIZONTAL_ALIGNMENT_LEFT, -1, sz).x
	var p := Vector2(roundf(at.x - w / 2.0), roundf(at.y + sz))
	draw_string_outline(f, p, s, HORIZONTAL_ALIGNMENT_LEFT, -1, sz, 4, INK)
	draw_string(f, p, s, HORIZONTAL_ALIGNMENT_LEFT, -1, sz, col)


## 1文字ずつ色を流す虹の文字。
func _rainbow_text(s: String, at: Vector2, sz: int, phase: float) -> void:
	var f := font if font else ThemeDB.fallback_font
	var w := f.get_string_size(s, HORIZONTAL_ALIGNMENT_LEFT, -1, sz).x
	var p := Vector2(roundf(at.x - w / 2.0), roundf(at.y + sz))
	draw_string_outline(f, p, s, HORIZONTAL_ALIGNMENT_LEFT, -1, sz, 4, INK)
	var x := p.x
	for i in s.length():
		var ch := s[i]
		draw_string(f, Vector2(x, p.y), ch, HORIZONTAL_ALIGNMENT_LEFT, -1, sz, PixelFx.hue(i * 2 + phase))
		x += f.get_string_size(ch, HORIZONTAL_ALIGNMENT_LEFT, -1, sz).x


static func _unit_of(v: float) -> int:
	var u := 0
	for lim in [1e4, 1e8, 1e12, 1e16]:
		if v >= lim:
			u += 1
	return u
