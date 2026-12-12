class_name WorldView
extends Node2D
## ゲームの世界を描く。絵の素材ができるまでは、夜の森の遺跡を形と色だけで描く。
## 色はキービジュアルに合わせる（中間の明るさの石畳、黒い影に光る目と紫の縁、白いフードと大剣、光るうさぎ）。

const STONE := Color("#454b5e")
const STONE_DARK := Color("#383d4f")
const GROUT := Color("#2a2e3c")
const MOSS := Color("#3d4a3f")
const LEAF := Color(0.03, 0.05, 0.08, 0.14)
const SUN := Color(1.0, 0.86, 0.6, 0.05)
const PILLAR := Color("#7c8094")
const PILLAR_TOP := Color("#9a9eb0")
const RING := Color(1.0, 0.84, 0.5, 0.14)
const COAT := Color("#d8c39c")
const COAT_DARK := Color("#b49f7a")
const FUR := Color("#f6f3ec")
const SKIN := Color("#f2d5bd")
const HAIR := Color("#5b3b2b")
const LEGS := Color("#17161e")
const BLADE := Color("#d7dde9")
const BLADE_EDGE := Color("#8f97ab")
const HILT := Color("#7a5232")
const GUARD := Color("#d9b25a")
const MUI := Color("#fbfaff")
const MUI_GLOW := Color(1.0, 0.97, 0.85, 0.16)
const INK := Color("#262b40")
const SHADOW_BODY := Color("#120c1d")
const SHADOW_RIM := Color("#7e4fd6")
const EYE := Color("#ff7a3c")
const BOSS_TINT := Color(1.25, 0.85, 1.35)
const GEM := Color("#ffd98a")
const GLOW := Color("#ffd45c")
const WORD := Color("#c8f4ff")
const WORD_LAUGH := Color("#ffb3d1")
const STRONG := Color("#ffd45c")
const HP_OK := Color("#7ddc8a")
const HP_LOW := Color("#ff7a6b")

const MAX_INST := 512
const TILE := 24.0
const CHUNK := 192.0
const FLOOR_CHUNK := 384.0

var g: Game
var back: Back
var floor_root: Node2D
var deco_root: Node2D
var chunks := {}
var mm: MultiMesh
var buf := PackedFloat32Array()


## 背景のうち毎フレーム動くもの（間合いの輪、かけら）。親より後ろに描く。
class Back extends Node2D:
	var v: WorldView

	func _draw() -> void:
		v.draw_back(self)


## 石畳と遺跡は動かないので、大きな升ごとに1度だけ描いて残す（毎フレーム描き直すと重い）。
## 床の層と飾りの層に分け、飾りが隣の升の床に隠れないようにする。
class Chunk extends Node2D:
	var v: WorldView
	var key := Vector2i.ZERO
	var deco := false

	func _draw() -> void:
		var rect := Rect2(Vector2(key) * WorldView.FLOOR_CHUNK, Vector2.ONE * WorldView.FLOOR_CHUNK)
		if deco:
			v.draw_ruins(self, rect)
		else:
			v.draw_floor(self, rect)


func _ready() -> void:
	floor_root = Node2D.new()
	floor_root.show_behind_parent = true
	add_child(floor_root)
	deco_root = Node2D.new()
	deco_root.show_behind_parent = true
	add_child(deco_root)
	back = Back.new()
	back.v = self
	back.show_behind_parent = true
	add_child(back)
	# 影は数百体いるので、形を1つ作って MultiMesh でまとめて描く
	mm = MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_2D
	mm.use_colors = true
	mm.mesh = _shadow_mesh()
	mm.instance_count = MAX_INST
	mm.visible_instance_count = 0
	buf.resize(MAX_INST * 12)
	var mmi := MultiMeshInstance2D.new()
	mmi.multimesh = mm
	mmi.show_behind_parent = true
	add_child(mmi)


## 影小鬼: 紫の縁取りの光、黒い体に2本の角、光る2つの目。半径1の大きさで作り、1体ずつ拡大する。
## 当たったときは個体の色を明るくして光らせる（色は掛け算なので、体の黒にも少し色を残しておく）。
func _shadow_mesh() -> ArrayMesh:
	var verts := PackedVector2Array()
	var cols := PackedColorArray()
	var body := _blob(1.0)
	var rim := _blob(1.18)
	_fan(verts, cols, rim, Vector2(0, 0.05), SHADOW_RIM)
	_fan(verts, cols, body, Vector2(0, 0.05), SHADOW_BODY)
	for side in [-1.0, 1.0]:
		verts.append_array(PackedVector2Array([Vector2(0.28 * side, -0.62), Vector2(0.62 * side, -0.66), Vector2(0.62 * side, -1.22)]))
		cols.append_array(PackedColorArray([SHADOW_BODY, SHADOW_BODY, SHADOW_BODY]))
		var eye := Vector2(0.32 * side, -0.12)
		var pts := PackedVector2Array()
		for k in 8:
			pts.append(eye + Vector2(cos(TAU * k / 8.0) * 0.17, sin(TAU * k / 8.0) * 0.12))
		_fan(verts, cols, pts, eye, EYE)
	var arr := []
	arr.resize(Mesh.ARRAY_MAX)
	arr[Mesh.ARRAY_VERTEX] = verts
	arr[Mesh.ARRAY_COLOR] = cols
	var mesh := ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
	return mesh


## 下がふくらんだ雫形（すそが3つに分かれる）。
func _blob(s: float) -> PackedVector2Array:
	var pts := PackedVector2Array()
	for k in 18:
		var a := TAU * k / 18.0
		var r := 1.0
		if sin(a) > 0.3:
			r += 0.12 * sin(a * 3.0 + 0.5)
		pts.append(Vector2(cos(a) * 0.95, sin(a) * 1.0 - 0.05) * r * s)
	return pts


func _fan(verts: PackedVector2Array, cols: PackedColorArray, ring: PackedVector2Array, c: Vector2, col: Color) -> void:
	for k in ring.size():
		verts.append_array(PackedVector2Array([c, ring[k], ring[(k + 1) % ring.size()]]))
		cols.append_array(PackedColorArray([col, col, col]))


## 毎フレーム main から呼ぶ。影の位置を MultiMesh に書き、描き直しを頼む。
func refresh() -> void:
	var n := mini(g.e_pos.size(), MAX_INST)
	var t := g.real_t
	for i in n:
		var p := g.e_pos[i]
		var ty := g.e_type[i]
		var r := g.rad[ty]
		var hit := g.e_flash[i] > 0.0
		# ふわふわ伸び縮みし、当たると一瞬ふくらむ
		var wob := sin(t * 7.0 + float(i) * 1.7) * 0.06
		var sx := r * (1.0 - wob) * (1.25 if hit else 1.0)
		var sy := r * (1.0 + wob) * (0.85 if hit else 1.0)
		var col := Color(7.0, 6.0, 7.0) if hit else (BOSS_TINT if ty == Game.BOSS else Color.WHITE)
		var o := i * 12
		buf[o] = sx
		buf[o + 1] = 0.0
		buf[o + 2] = 0.0
		buf[o + 3] = p.x
		buf[o + 4] = 0.0
		buf[o + 5] = sy
		buf[o + 6] = 0.0
		buf[o + 7] = p.y
		buf[o + 8] = col.r
		buf[o + 9] = col.g
		buf[o + 10] = col.b
		buf[o + 11] = 1.0
	mm.buffer = buf
	mm.visible_instance_count = n
	_update_chunks()
	back.queue_redraw()
	queue_redraw()


func _visible_rect() -> Rect2:
	var inv := get_viewport().get_canvas_transform().affine_inverse()
	return inv * Rect2(Vector2.ZERO, get_viewport_rect().size)


static func _hash(x: int, y: int) -> int:
	var h := (x * 73856093) ^ (y * 19349663)
	h = (h ^ (h >> 13)) * 1274126177
	return absi(h ^ (h >> 16))


## 見えている範囲の升だけ置き、外れた升は消す。
func _update_chunks() -> void:
	var rect := _visible_rect().grow(64.0)
	var a := Vector2i(floori(rect.position.x / FLOOR_CHUNK), floori(rect.position.y / FLOOR_CHUNK))
	var b := Vector2i(floori(rect.end.x / FLOOR_CHUNK), floori(rect.end.y / FLOOR_CHUNK))
	var want := {}
	for y in range(a.y, b.y + 1):
		for x in range(a.x, b.x + 1):
			want[Vector2i(x, y)] = true
	for key in chunks.keys():
		if not want.has(key):
			for node in chunks[key]:
				node.queue_free()
			chunks.erase(key)
	for key in want.keys():
		if chunks.has(key):
			continue
		var pair: Array = []
		for deco in [false, true]:
			var ch := Chunk.new()
			ch.v = self
			ch.key = key
			ch.deco = deco
			(deco_root if deco else floor_root).add_child(ch)
			pair.append(ch)
		chunks[key] = pair


func draw_back(c: CanvasItem) -> void:
	var rect := _visible_rect()
	c.draw_arc(g.p_pos, Params.n("近距離の半径"), 0.0, TAU, 72, RING, 1.5, true)
	_draw_gems(c, rect.grow(48.0))


## 石畳。1段ごとに半分ずらし、石ごとに明るさを少し変え、ところどころ苔むさせる。
func draw_floor(c: CanvasItem, rect: Rect2) -> void:
	c.draw_rect(rect, GROUT)
	var y0 := floori(rect.position.y / TILE)
	var y1 := ceili(rect.end.y / TILE)
	var x0 := floori(rect.position.x / TILE) - 1
	var x1 := ceili(rect.end.x / TILE)
	for ty in range(y0, y1):
		var shift := TILE * 0.5 if ty % 2 != 0 else 0.0
		for tx in range(x0, x1):
			var h := _hash(tx, ty)
			var col := STONE.lerp(STONE_DARK, float(h % 7) / 7.0)
			if h % 23 == 0:
				col = MOSS
			elif h % 31 == 0:
				continue
			var pos := Vector2(tx * TILE + shift + 1.0, ty * TILE + 1.0)
			c.draw_rect(Rect2(pos, Vector2(TILE - 2.0, TILE - 2.0)), col)
			if h % 11 == 0:
				c.draw_line(pos + Vector2(4, 5), pos + Vector2(12, 14), GROUT, 1.0)


## 遺跡のかけら。大きな升ごとに、倒れた柱・折れた柱・木の影・木漏れ日を置く（升の番号から決まるので毎回同じ）。
func draw_ruins(c: CanvasItem, rect: Rect2) -> void:
	var cx0 := floori(rect.position.x / CHUNK)
	var cx1 := floori(rect.end.x / CHUNK) - 1
	var cy0 := floori(rect.position.y / CHUNK)
	var cy1 := floori(rect.end.y / CHUNK) - 1
	for cy in range(cy0, cy1 + 1):
		for cx in range(cx0, cx1 + 1):
			var h := _hash(cx + 1000, cy - 1000)
			var base := Vector2(cx, cy) * CHUNK + Vector2(float(h % 120) + 36.0, float((h >> 8) % 120) + 36.0)
			match h % 6:
				0:
					# 倒れた柱
					var ang := float((h >> 4) % 628) / 100.0
					var d := Vector2.from_angle(ang)
					var s := d.orthogonal()
					var a := base - d * 34.0
					var b := base + d * 34.0
					c.draw_colored_polygon(PackedVector2Array([a + s * 9 + Vector2(3, 5), b + s * 9 + Vector2(3, 5), b - s * 9 + Vector2(3, 5), a - s * 9 + Vector2(3, 5)]), Color(0, 0, 0, 0.3))
					c.draw_colored_polygon(PackedVector2Array([a + s * 9, b + s * 9, b - s * 9, a - s * 9]), PILLAR)
					for k in 3:
						var m := a.lerp(b, 0.25 + 0.25 * k)
						c.draw_line(m + s * 9, m - s * 9, PILLAR.darkened(0.25), 1.5)
					c.draw_circle(b, 9.5, PILLAR_TOP)
				1:
					# 折れて立っている柱
					c.draw_circle(base + Vector2(4, 6), 15.0, Color(0, 0, 0, 0.3))
					c.draw_circle(base, 14.0, PILLAR)
					c.draw_circle(base, 10.0, PILLAR_TOP)
					c.draw_arc(base, 10.0, 0.0, TAU, 20, PILLAR.darkened(0.3), 1.5)
				2:
					# 頭上の木の影
					# 縁をぼかすため、少しずつ小さい円を重ねる
					for k in 4:
						c.draw_circle(base, 76.0 - k * 9.0, LEAF)
						c.draw_circle(base + Vector2(46, 24), 54.0 - k * 8.0, LEAF)
				3:
					# 木漏れ日
					var p := base
					c.draw_circle(p, 34.0, SUN)
					c.draw_circle(p + Vector2(10, -6), 18.0, SUN)
				_:
					pass


func _draw() -> void:
	_draw_boss_bars()
	_draw_bullets()
	_draw_mui()
	_draw_ryopon()
	_draw_swings()
	_draw_fx()
	_draw_bubble()


func _draw_gems(c: CanvasItem, cull: Rect2) -> void:
	var t := g.real_t
	var k := 0
	for p in g.g_pos:
		k += 1
		if not cull.has_point(p):
			continue
		var tw := 0.75 + 0.25 * sin(t * 9.0 + k)
		c.draw_circle(p, 6.0, Color(GEM, 0.18 * tw))
		c.draw_colored_polygon(PackedVector2Array([p + Vector2(0, -4.5), p + Vector2(3, 0), p + Vector2(0, 4.5), p + Vector2(-3, 0)]), GEM * Color(1, 1, 1, tw))


func _draw_boss_bars() -> void:
	for i in g.e_pos.size():
		if g.e_type[i] != Game.BOSS:
			continue
		var p := g.e_pos[i]
		var r := g.rad[Game.BOSS]
		var bw := 64.0
		var ratio: float = clampf(g.e_hp[i] / g.e_max[i], 0.0, 1.0)
		draw_rect(Rect2(p + Vector2(-bw / 2, -r - 18), Vector2(bw, 5)), INK)
		draw_rect(Rect2(p + Vector2(-bw / 2, -r - 18), Vector2(bw * ratio, 5)), SHADOW_RIM.lightened(0.3))


## 大剣の振り。三日月の形がすばやく弧を描き、残光が消えていく。
func _draw_swings() -> void:
	for s in g.swings:
		var k: float = s["t"] / s["life"]
		var sweep := minf(1.0, k / 0.4)
		var fade := 1.0 - maxf(0.0, (k - 0.4) / 0.6)
		var base: float = s["dir"].angle()
		var half: float = s["half"]
		var reach: float = s["reach"]
		var flip: float = s["flip"]
		var a0 := base - half * flip
		var a1 := lerpf(a0, base + half * flip, sweep)
		var outer := PackedVector2Array()
		var inner := PackedVector2Array()
		var steps := 14
		for n in steps + 1:
			var a := lerpf(a0, a1, float(n) / steps)
			var thick := sin(PI * float(n) / steps)
			outer.append(g.p_pos + Vector2.from_angle(a) * reach)
			inner.append(g.p_pos + Vector2.from_angle(a) * reach * (0.92 - 0.42 * thick))
		inner.reverse()
		var poly := outer + inner
		if poly.size() >= 3:
			draw_colored_polygon(poly, Color(0.8, 0.92, 1.0, 0.45 * fade))
			draw_polyline(outer, Color(1, 1, 1, 0.95 * fade), 2.5, true)
			if int(s["hits"]) > 0:
				draw_polyline(outer, Color(GLOW, 0.5 * fade), 5.0, true)


func _draw_bullets() -> void:
	var r := Params.sub("言霊の光弾", "半径")
	var col := WORD_LAUGH if g.laugh_t > 0.0 else WORD
	for b in g.bullets:
		var p: Vector2 = b["pos"]
		var back_dir: Vector2 = -b["vel"].normalized()
		draw_circle(p, r * 2.2, Color(col, 0.18))
		draw_line(p, p + back_dir * (r + 9.0), Color(col, 0.5), r * 1.2)
		draw_circle(p, r, col)
		draw_circle(p, r * 0.5, Color.WHITE)


## りょぽん: 黒い脚、ベージュのコート、白いファーのフード、焦げ茶の髪に白いひと房、身の丈ほどの大剣。
func _draw_ryopon() -> void:
	var p: Vector2 = g.p_pos
	var face_left := g.p_dir.x < -0.1
	var fl := -1.0 if face_left else 1.0
	var step := sin(g.p_walk)
	var bob := absf(step) * 1.2
	var a := 0.45 if g.p_inv > 0.0 and int(g.real_t * 20.0) % 2 == 0 else 1.0
	draw_set_transform(Vector2.ZERO)
	# 足もとの影
	_ellipse(p + Vector2(0, 14), Vector2(11, 4), 0.0, Color(0, 0, 0, 0.35))
	# 背中の大剣（振っていないとき）
	var swinging := not g.swings.is_empty()
	if not swinging:
		_draw_sword(p + Vector2(-3 * fl, -2 - bob), Vector2(fl * 0.55, -1.0).normalized(), 30.0, a)
	# 脚
	draw_rect(Rect2(p + Vector2(-5, 6 + step * 1.5), Vector2(4, 8)), Color(LEGS, a))
	draw_rect(Rect2(p + Vector2(1, 6 - step * 1.5), Vector2(4, 8)), Color(LEGS, a))
	# コート
	var top := p + Vector2(0, -6 - bob)
	draw_colored_polygon(PackedVector2Array([top + Vector2(-6, 0), top + Vector2(6, 0), p + Vector2(9, 9), p + Vector2(-9, 9)]), Color(COAT, a))
	draw_line(top + Vector2(fl * 1.5, 1), p + Vector2(fl * 2.0, 9), Color(COAT_DARK, a), 1.2)
	# フード（白いファー）と顔
	var head := p + Vector2(0, -11 - bob)
	draw_circle(head, 8.5, Color(FUR, a))
	draw_circle(head + Vector2(fl * 1.5, 0.5), 5.6, Color(SKIN, a))
	draw_colored_polygon(PackedVector2Array([head + Vector2(-5.5, -1.5), head + Vector2(5.5, -1.5), head + Vector2(4.5, -5.5), head + Vector2(-4.5, -5.5)]), Color(HAIR, a))
	draw_line(head + Vector2(-1.5 * fl, -5.2), head + Vector2(-0.5 * fl, -1.5), Color(FUR, a), 1.6)
	draw_set_transform(head + Vector2(fl * 1.5, 1.2), 0.0, Vector2(0.62, 0.62))
	draw_face(self, Vector2.ZERO, g.p_face, 1.0)
	draw_set_transform(Vector2.ZERO)
	# 振っているときの大剣は、振りの弧に合わせて回す
	if swinging:
		var s: Dictionary = g.swings[-1]
		var k: float = minf(1.0, s["t"] / s["life"] / 0.4)
		var half: float = s["half"]
		var flip: float = s["flip"]
		var ang: float = s["dir"].angle() + lerpf(-half * flip, half * flip, k)
		_draw_sword(p + Vector2(0, -3), Vector2.from_angle(ang), float(s["reach"]) * 0.85, a)
	if g.state == Game.State.PLAY or g.state == Game.State.PAUSED or g.state == Game.State.LEVELUP:
		var ratio: float = clampf(g.p_hp / g.p_max_hp, 0.0, 1.0)
		draw_rect(Rect2(p + Vector2(-14, 18), Vector2(28, 4)), INK)
		draw_rect(Rect2(p + Vector2(-14, 18), Vector2(28 * ratio, 4)), HP_OK if ratio > 0.3 else HP_LOW)


func _draw_sword(hand: Vector2, dir: Vector2, length: float, a: float) -> void:
	var side := dir.orthogonal()
	var grip := hand - dir * 5.0
	var guard := hand + dir * 1.0
	var tip := guard + dir * length
	draw_line(grip, guard, Color(HILT, a), 3.0)
	draw_line(guard - side * 5.0, guard + side * 5.0, Color(GUARD, a), 2.5)
	draw_colored_polygon(PackedVector2Array([guard + side * 3.2, tip - dir * 5.0 + side * 3.0, tip, tip - dir * 5.0 - side * 3.0, guard - side * 3.2]), Color(BLADE, a))
	draw_line(guard, tip - dir * 3.0, Color(BLADE_EDGE, a), 1.0)


func _mui_draw_pos() -> Vector2:
	return g.m_pos + Vector2(0, -absf(sin(g.m_hop)) * 3.0 - sin(g.m_jump * PI) * 8.0)


func _draw_mui() -> void:
	var p := _mui_draw_pos()
	var ears_up: bool = g.m_face != "neutral"
	var tilt := 0.15 if ears_up else 0.6
	var glow := 1.0 + (0.6 if g.m_ready else 0.0) * (0.5 + 0.5 * sin(g.real_t * 6.0))
	_ellipse(g.m_pos + Vector2(0, 8), Vector2(7, 2.5), 0.0, Color(0, 0, 0, 0.3))
	draw_circle(p, 16.0 * glow, MUI_GLOW)
	draw_circle(p, 10.0 * glow, MUI_GLOW)
	_ellipse(p + Vector2(-3.5, -9), Vector2(2.4, 6.5), -tilt, MUI)
	_ellipse(p + Vector2(3.5, -9), Vector2(2.4, 6.5), tilt, MUI)
	draw_circle(p, 7.5, MUI)
	draw_face(self, p + Vector2(0, -0.5), g.m_face, 0.75)
	var full := Params.sub("むい", "ゲージ満タン")
	var ratio: float = clampf(g.m_gauge / maxf(full, 1.0), 0.0, 1.0)
	draw_arc(p, 13.0, 0.0, TAU, 32, Color(GLOW, 0.18), 2.0, true)
	if ratio > 0.0:
		var w := 3.5 if g.m_ready else 2.0
		draw_arc(p, 13.0, -PI / 2, -PI / 2 + TAU * ratio, 32, GLOW if g.m_ready else Color(GLOW, 0.7), w, true)


func _ellipse(c: Vector2, size: Vector2, rot: float, col: Color) -> void:
	draw_colored_polygon(ellipse_points(c, size, rot), col)


static func ellipse_points(c: Vector2, size: Vector2, rot: float) -> PackedVector2Array:
	var pts := PackedVector2Array()
	for k in 12:
		var a := TAU * k / 12.0
		pts.append(c + Vector2(cos(a) * size.x, sin(a) * size.y).rotated(rot))
	return pts


## 表情。番組と同じ5種（むいちゃんは驚き・笑い・無表情を使う）。HUD の大きな顔からも呼ぶ。
static func draw_face(ci: CanvasItem, c: Vector2, face: String, s: float) -> void:
	var l := c + Vector2(-3.2, -0.5) * s
	var r := c + Vector2(3.2, -0.5) * s
	var w := 1.4 * maxf(1.0, s * 0.8)
	match face:
		"smile":
			ci.draw_arc(l, 1.8 * s, PI * 1.1, PI * 1.9, 6, INK, w, true)
			ci.draw_arc(r, 1.8 * s, PI * 1.1, PI * 1.9, 6, INK, w, true)
			ci.draw_arc(c + Vector2(0, 2.2) * s, 2.2 * s, PI * 0.15, PI * 0.85, 6, INK, w, true)
		"surprise":
			ci.draw_circle(l, 1.9 * s, INK)
			ci.draw_circle(r, 1.9 * s, INK)
			ci.draw_circle(c + Vector2(0, 3.6) * s, 1.5 * s, INK)
		"cry":
			ci.draw_line(l + Vector2(-1.6, -0.8) * s, l + Vector2(1.6, 0.6) * s, INK, w)
			ci.draw_line(r + Vector2(1.6, -0.8) * s, r + Vector2(-1.6, 0.6) * s, INK, w)
			ci.draw_circle(l + Vector2(0, 2.6) * s, 1.0 * s, Color("#6fb8f2"))
		"void":
			ci.draw_line(l + Vector2(-1.6, 0) * s, l + Vector2(1.6, 0) * s, INK, w)
			ci.draw_line(r + Vector2(-1.6, 0) * s, r + Vector2(1.6, 0) * s, INK, w)
			ci.draw_line(c + Vector2(-1.5, 3.4) * s, c + Vector2(1.5, 3.4) * s, INK, w)
		_:
			ci.draw_circle(l, 1.3 * s, INK)
			ci.draw_circle(r, 1.3 * s, INK)


func _draw_fx() -> void:
	var font: Font = g.font if g.font else ThemeDB.fallback_font
	var calm := g.calm()
	for f in g.fx:
		var k: float = f["t"] / f["life"]
		var p: Vector2 = f["pos"]
		match f["kind"]:
			"hit":
				var strong: bool = f["strong"]
				var col := STRONG if strong else Color.WHITE
				var ln := (12.0 if strong else 6.0) * (0.5 + k)
				for n in 4:
					var dir := Vector2.from_angle(PI / 4.0 + n * PI / 2.0 + (0.3 if strong else 0.0))
					draw_line(p + dir * ln * 0.4, p + dir * ln, Color(col, 1.0 - k), 2.5 if strong else 1.5)
			"pop":
				# 影が灯のかけらに弾ける: 紫の煙の輪と、外へ飛ぶ光の粒
				var e := 1.0 - pow(1.0 - k, 3.0)
				draw_arc(p, 3.0 + 12.0 * e, 0.0, TAU, 14, Color(SHADOW_RIM, 0.8 * (1.0 - k)), 2.0)
				var n_shards := 3 if calm else 6
				var sd: float = f["seed"]
				for n in n_shards:
					var dir := Vector2.from_angle(sd + TAU * n / n_shards)
					var q := p + dir * (4.0 + 22.0 * e)
					draw_line(q, q - dir * 4.0 * (1.0 - k), Color(GEM, 1.0 - k), 2.0)
			"boom":
				if f["flash"] and k < 0.12:
					draw_circle(p, 40.0, Color(1, 1, 1, 0.75))
				var e2 := 1.0 - pow(1.0 - k, 2.0)
				draw_arc(p, 30.0 + 90.0 * e2, 0.0, TAU, 48, Color(SHADOW_RIM, 1.0 - k), 5.0)
				draw_arc(p, 20.0 + 60.0 * e2, 0.0, TAU, 48, Color(GLOW, 0.8 * (1.0 - k)), 3.0)
				for n in 16:
					var dir2 := Vector2.from_angle(TAU * n / 16.0 + 0.2)
					draw_line(p + dir2 * (20.0 + 70.0 * e2), p + dir2 * (32.0 + 100.0 * e2), Color(GEM, 1.0 - k), 2.5)
			"ring":
				var rr: float = f["r"]
				var col2: Color = f["col"]
				var e3 := 1.0 - pow(1.0 - k, 2.0)
				draw_arc(p, rr * (0.2 + 0.8 * e3), 0.0, TAU, 64, Color(col2, 0.9 * (1.0 - k)), 4.0 * (1.0 - k) + 1.0, true)
			"notes":
				for n in 3:
					var q := p + Vector2(-10 + n * 10, -14 - 26 * k - n * 4)
					draw_string(font, q, "♪", HORIZONTAL_ALIGNMENT_CENTER, -1, 14, Color(WORD_LAUGH, 1.0 - k))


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
