class_name WorldView
extends Node2D
## ゲームの世界を描く。試作なので絵は使わず、単色の形（シルエット）だけで描く。

const BG := Color("#121729")
const GRID := Color("#1c2440")
const RING := Color(1.0, 0.84, 0.36, 0.16)
const RYOPON := Color("#f3e6cc")
const MUI := Color("#f9dce6")
const INK := Color("#262b40")
const ZAZA := Color("#8d95ae")
const BOSS := Color("#a58fd0")
const GEM := Color("#6fe6f2")
const VOICE := Color("#ffd45c")
const VOICE_LAUGH := Color("#ff9ec4")
const STRONG := Color("#ffd45c")
const HP_OK := Color("#7ddc8a")
const HP_LOW := Color("#ff7a6b")
const GAUGE := Color("#ffd45c")

const MAX_INST := 512

var g: Game
var back: Back
var mm: MultiMesh
var buf := PackedFloat32Array()


## 背景（升目、電波の輪、かけら）。親より後ろに描く。
class Back extends Node2D:
	var v: WorldView

	func _draw() -> void:
		v.draw_back(self)


func _ready() -> void:
	back = Back.new()
	back.v = self
	back.show_behind_parent = true
	add_child(back)
	# ノイズは数百体いるので、形を1つ作って MultiMesh でまとめて描く
	mm = MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_2D
	mm.use_colors = true
	mm.mesh = _enemy_mesh()
	mm.instance_count = MAX_INST
	mm.visible_instance_count = 0
	buf.resize(MAX_INST * 12)
	var mmi := MultiMeshInstance2D.new()
	mmi.multimesh = mm
	mmi.show_behind_parent = true
	add_child(mmi)


## ギザギザの丸に、砂嵐の横線を2本。半径1の大きさで作り、1体ずつ拡大する。
func _enemy_mesh() -> ArrayMesh:
	var verts := PackedVector2Array()
	var cols := PackedColorArray()
	for k in 10:
		var ra := 1.0 if k % 2 == 0 else 0.72
		var rb := 1.0 if (k + 1) % 2 == 0 else 0.72
		verts.append_array(PackedVector2Array([Vector2.ZERO, Vector2.from_angle(TAU * k / 10.0) * ra, Vector2.from_angle(TAU * (k + 1) / 10.0) * rb]))
		cols.append_array(PackedColorArray([Color.WHITE, Color.WHITE, Color.WHITE]))
	for bar in [[-0.45, 0.45, -0.1], [-0.3, 0.3, 0.25]]:
		var a := Vector2(bar[0], bar[2] - 0.08)
		var b := Vector2(bar[1], bar[2] - 0.08)
		var c := Vector2(bar[1], bar[2] + 0.08)
		var d := Vector2(bar[0], bar[2] + 0.08)
		verts.append_array(PackedVector2Array([a, b, c, a, c, d]))
		for n in 6:
			cols.append(INK)
	var arr := []
	arr.resize(Mesh.ARRAY_MAX)
	arr[Mesh.ARRAY_VERTEX] = verts
	arr[Mesh.ARRAY_COLOR] = cols
	var mesh := ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
	return mesh


## 毎フレーム main から呼ぶ。ノイズの位置を MultiMesh に書き、描き直しを頼む。
func refresh() -> void:
	var n := mini(g.e_pos.size(), MAX_INST)
	var frame := int(g.time_s * 10.0)
	for i in n:
		var p := g.e_pos[i]
		var t := g.e_type[i]
		var r := g.rad[t]
		# 回転をコマ送りにして、砂嵐のようにちらつかせる
		var rot := float((i * 7 + frame) % 10) * 0.31
		var cs := cos(rot) * r
		var sn := sin(rot) * r
		var col := Color.WHITE if g.e_flash[i] > 0.0 else (BOSS if t == Game.BOSS else ZAZA)
		var o := i * 12
		buf[o] = cs
		buf[o + 1] = -sn
		buf[o + 2] = 0.0
		buf[o + 3] = p.x
		buf[o + 4] = sn
		buf[o + 5] = cs
		buf[o + 6] = 0.0
		buf[o + 7] = p.y
		buf[o + 8] = col.r
		buf[o + 9] = col.g
		buf[o + 10] = col.b
		buf[o + 11] = 1.0
	mm.buffer = buf
	mm.visible_instance_count = n
	back.queue_redraw()
	queue_redraw()


func _visible_rect() -> Rect2:
	var inv := get_viewport().get_canvas_transform().affine_inverse()
	return inv * Rect2(Vector2.ZERO, get_viewport_rect().size)


func draw_back(c: CanvasItem) -> void:
	var rect := _visible_rect()
	c.draw_rect(rect, BG)
	_draw_grid(c, rect)
	c.draw_arc(g.p_pos, Params.n("近距離の半径"), 0.0, TAU, 72, RING, 1.5, true)
	_draw_gems(c, rect.grow(48.0))


func _draw() -> void:
	_draw_boss_bars()
	_draw_swings()
	_draw_bullets()
	_draw_mui()
	_draw_ryopon()
	_draw_fx()
	_draw_bubble()


func _draw_grid(c: CanvasItem, rect: Rect2) -> void:
	var step := 48.0
	var x := floorf(rect.position.x / step) * step
	while x < rect.end.x:
		c.draw_line(Vector2(x, rect.position.y), Vector2(x, rect.end.y), GRID, 1.0)
		x += step
	var y := floorf(rect.position.y / step) * step
	while y < rect.end.y:
		c.draw_line(Vector2(rect.position.x, y), Vector2(rect.end.x, y), GRID, 1.0)
		y += step


func _draw_gems(c: CanvasItem, cull: Rect2) -> void:
	for p in g.g_pos:
		if not cull.has_point(p):
			continue
		c.draw_colored_polygon(PackedVector2Array([p + Vector2(0, -4), p + Vector2(3, 0), p + Vector2(0, 4), p + Vector2(-3, 0)]), GEM)


func _draw_boss_bars() -> void:
	for i in g.e_pos.size():
		if g.e_type[i] != Game.BOSS:
			continue
		var p := g.e_pos[i]
		var r := g.rad[Game.BOSS]
		var bw := 60.0
		var ratio: float = clampf(g.e_hp[i] / g.e_max[i], 0.0, 1.0)
		draw_rect(Rect2(p + Vector2(-bw / 2, -r - 12), Vector2(bw, 5)), INK)
		draw_rect(Rect2(p + Vector2(-bw / 2, -r - 12), Vector2(bw * ratio, 5)), BOSS.lightened(0.3))


func _draw_swings() -> void:
	for s in g.swings:
		var a: float = 1.0 - s["t"] / s["life"]
		var base: float = s["dir"].angle()
		var half: float = s["half"]
		var reach: float = s["reach"]
		var pts := PackedVector2Array([g.p_pos])
		for k in 13:
			pts.append(g.p_pos + Vector2.from_angle(base - half + 2.0 * half * k / 12.0) * reach)
		draw_colored_polygon(pts, Color(RYOPON, 0.28 * a))
		draw_arc(g.p_pos, reach, base - half, base + half, 16, Color(RYOPON, 0.8 * a), 3.0, true)


func _draw_bullets() -> void:
	var r := Params.sub("おはようボイス", "半径")
	var col := VOICE_LAUGH if g.laugh_t > 0.0 else VOICE
	for b in g.bullets:
		var p: Vector2 = b["pos"]
		var back: Vector2 = -b["vel"].normalized()
		var side := back.orthogonal()
		draw_colored_polygon(PackedVector2Array([p + back * (r + 5.0), p + side * 3.0 + back * r * 0.5, p - side * 3.0 + back * r * 0.5]), col)
		draw_circle(p, r, col)


func _draw_ryopon() -> void:
	var p: Vector2 = g.p_pos
	var bob := sin(g.p_walk) * 1.2
	var col := RYOPON
	if g.p_inv > 0.0:
		col = Color(RYOPON, 0.45)
	draw_circle(p + Vector2(0, 5), 9.0, col)
	draw_rect(Rect2(p + Vector2(-9, 5), Vector2(18, 8)), col)
	var head := p + Vector2(0, -9 + bob)
	draw_circle(head, 8.5, col)
	_draw_face(head, g.p_face, 1.0)
	if g.state == Game.State.PLAY or g.state == Game.State.PAUSED:
		var ratio: float = clampf(g.p_hp / g.p_max_hp, 0.0, 1.0)
		draw_rect(Rect2(p + Vector2(-14, 17), Vector2(28, 4)), INK)
		draw_rect(Rect2(p + Vector2(-14, 17), Vector2(28 * ratio, 4)), HP_OK if ratio > 0.3 else HP_LOW)


func _mui_draw_pos() -> Vector2:
	return g.m_pos + Vector2(0, -absf(sin(g.m_hop)) * 3.0 - sin(g.m_jump * PI) * 8.0)


func _draw_mui() -> void:
	var p := _mui_draw_pos()
	var ears_up: bool = g.m_face != "neutral"
	var tilt := 0.15 if ears_up else 0.6
	_ellipse(p + Vector2(-3.5, -9), Vector2(2.4, 6.5), -tilt, MUI)
	_ellipse(p + Vector2(3.5, -9), Vector2(2.4, 6.5), tilt, MUI)
	draw_circle(p, 7.5, MUI)
	_draw_face(p + Vector2(0, -0.5), g.m_face, 0.75)
	var full := Params.sub("むい", "ゲージ満タン")
	var ratio: float = clampf(g.m_gauge / maxf(full, 1.0), 0.0, 1.0)
	draw_arc(p, 13.0, 0.0, TAU, 32, Color(GAUGE, 0.18), 2.0, true)
	if ratio > 0.0:
		var w := 3.5 if g.m_ready else 2.0
		draw_arc(p, 13.0, -PI / 2, -PI / 2 + TAU * ratio, 32, GAUGE if g.m_ready else Color(GAUGE, 0.7), w, true)


func _ellipse(c: Vector2, size: Vector2, rot: float, col: Color) -> void:
	var pts := PackedVector2Array()
	for k in 12:
		var a := TAU * k / 12.0
		pts.append(c + Vector2(cos(a) * size.x, sin(a) * size.y).rotated(rot))
	draw_colored_polygon(pts, col)


## 表情。番組と同じ5種（むいちゃんは驚き・笑い・無表情を使う）。
func _draw_face(c: Vector2, face: String, s: float) -> void:
	var l := c + Vector2(-3.2, -0.5) * s
	var r := c + Vector2(3.2, -0.5) * s
	match face:
		"smile":
			draw_arc(l, 1.8 * s, PI * 1.1, PI * 1.9, 6, INK, 1.4, true)
			draw_arc(r, 1.8 * s, PI * 1.1, PI * 1.9, 6, INK, 1.4, true)
			draw_arc(c + Vector2(0, 2.2) * s, 2.2 * s, PI * 0.15, PI * 0.85, 6, INK, 1.4, true)
		"surprise":
			draw_circle(l, 1.9 * s, INK)
			draw_circle(r, 1.9 * s, INK)
			draw_circle(c + Vector2(0, 3.6) * s, 1.5 * s, INK)
		"cry":
			draw_line(l + Vector2(-1.6, -0.8) * s, l + Vector2(1.6, 0.6) * s, INK, 1.4)
			draw_line(r + Vector2(1.6, -0.8) * s, r + Vector2(-1.6, 0.6) * s, INK, 1.4)
			draw_circle(l + Vector2(0, 2.6) * s, 1.0 * s, Color("#6fb8f2"))
		"void":
			draw_line(l + Vector2(-1.6, 0) * s, l + Vector2(1.6, 0) * s, INK, 1.4)
			draw_line(r + Vector2(-1.6, 0) * s, r + Vector2(1.6, 0) * s, INK, 1.4)
			draw_line(c + Vector2(-1.5, 3.4) * s, c + Vector2(1.5, 3.4) * s, INK, 1.2)
		_:
			draw_circle(l, 1.3 * s, INK)
			draw_circle(r, 1.3 * s, INK)


func _draw_fx() -> void:
	var font: Font = g.font if g.font else ThemeDB.fallback_font
	for f in g.fx:
		var k: float = f["t"] / f["life"]
		var p: Vector2 = f["pos"]
		match f["kind"]:
			"hit":
				var strong: bool = f["strong"]
				var col := STRONG if strong else Color.WHITE
				var ln := (11.0 if strong else 6.0) * (0.5 + k)
				for n in 4:
					var dir := Vector2.from_angle(PI / 4.0 + n * PI / 2.0 + (0.3 if strong else 0.0))
					draw_line(p + dir * ln * 0.4, p + dir * ln, Color(col, 1.0 - k), 2.0 if strong else 1.5)
				if strong:
					draw_arc(p, 4.0 + 8.0 * k, 0.0, TAU, 16, Color(INK, 0.8 * (1.0 - k)), 2.0)
			"pop":
				draw_arc(p, 3.0 + 10.0 * k, 0.0, TAU, 16, Color(ZAZA, 1.0 - k), 1.5)
			"boom":
				if k < 0.2:
					draw_circle(p, 34.0, Color(1, 1, 1, 0.8))
				draw_arc(p, 30.0 + 60.0 * k, 0.0, TAU, 48, Color(BOSS, 1.0 - k), 4.0)
				draw_circle(p, 26.0 * (1.0 - k), Color(INK, 0.6))
			"wave":
				var rr: float = f["r"]
				draw_arc(g.p_pos, rr * (0.3 + 0.7 * k), 0.0, TAU, 64, Color(MUI, 1.0 - k), 5.0, true)
			"notes":
				for n in 3:
					var q := p + Vector2(-10 + n * 10, -14 - 26 * k - n * 4)
					draw_string(font, q, "♪", HORIZONTAL_ALIGNMENT_CENTER, -1, 14, Color(VOICE_LAUGH, 1.0 - k))


func _draw_bubble() -> void:
	if g.m_bubble_t <= 0.0 or g.m_bubble == "":
		return
	var font: Font = g.font if g.font else ThemeDB.fallback_font
	var size := 13
	var text: String = g.m_bubble
	var w := font.get_string_size(text, HORIZONTAL_ALIGNMENT_LEFT, -1, size).x
	var p := _mui_draw_pos() + Vector2(0, -30)
	var box := Rect2(p + Vector2(-w / 2 - 6, -15), Vector2(w + 12, 21))
	draw_rect(box, Color(1, 1, 1, 0.92))
	draw_colored_polygon(PackedVector2Array([p + Vector2(-4, 6), p + Vector2(4, 6), p + Vector2(0, 11)]), Color(1, 1, 1, 0.92))
	draw_string(font, Vector2(box.position.x + 6, p.y), text, HORIZONTAL_ALIGNMENT_LEFT, -1, size, INK)
