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
const BLADE := Color("#d7dde9")
const BLADE_EDGE := Color("#8f97ab")
const HILT := Color("#7a5232")
const GUARD := Color("#d9b25a")
const MUI := Color("#fbfaff")
const MUI_GLOW := Color(1.0, 0.97, 0.85, 0.16)
const INK := Color("#262b40")
const SHADOW_RIM := Color("#7e4fd6")
const GEM := Color("#ffd98a")
const GLOW := Color("#ffd45c")
const WORD := Color("#c8f4ff")
const WORD_LAUGH := Color("#ffb3d1")
const STRONG := Color("#ffd45c")
const HP_OK := Color("#7ddc8a")
const HP_LOW := Color("#ff7a6b")
const STAR_COL := Color("#ffd45c")
const DAWN_COL := Color("#ff9a6b")

const MAX_INST := 512
const TILE := 16.0
const CHUNK := 192.0
const FLOOR_CHUNK := 384.0

var g: Game
var back: Back
var floor_root: Node2D
var deco_root: Node2D
var chunks := {}
## 影小鬼は数百体いるので、2コマそれぞれを MultiMesh でまとめて描く。
var mm: Array[MultiMesh] = []
var bufs: Array[PackedFloat32Array] = []
## 床の銭も数百粒あるので MultiMesh でまとめて描く（1粒ずつ描くと後半に重くなる）。
const GEM_MAX := 600
const GEM_ART := ["..d..", ".dld.", "dlwld", "dllld", ".dld.", "..d.."]
var gem_mm: MultiMesh
var gem_buf := PackedFloat32Array()
var sprites := {}


## 背景のうち毎フレーム動くもの（間合いの輪、かけら）。親より後ろに描く。
class Back extends Node2D:
	var v: WorldView

	func _draw() -> void:
		var t0 := Time.get_ticks_usec()
		v.draw_back(self)
		v.g.prof_add("back._draw", t0)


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
	_load_sprites()
	var gem_tex := PixelFx.texture(GEM_ART, {"d": Color("#c8962e"), "l": GEM, "w": Color.WHITE})
	gem_mm = MultiMesh.new()
	gem_mm.transform_format = MultiMesh.TRANSFORM_2D
	gem_mm.use_colors = true
	gem_mm.mesh = _quad(5.0, 6.0)
	gem_mm.custom_aabb = AABB(Vector3(-1.0e6, -1.0e6, -1.0), Vector3(2.0e6, 2.0e6, 2.0))
	gem_mm.instance_count = GEM_MAX
	gem_mm.visible_instance_count = 0
	gem_buf.resize(GEM_MAX * 12)
	var gmi := MultiMeshInstance2D.new()
	gmi.multimesh = gem_mm
	gmi.texture = gem_tex
	gmi.show_behind_parent = true
	add_child(gmi)
	for f in 2:
		var m := MultiMesh.new()
		m.transform_format = MultiMesh.TRANSFORM_2D
		m.use_colors = true
		m.mesh = _frame_quad("imp", f)
		# 影は毎フレーム動くのに、まとめた絵の範囲は作ったときのまま残り、範囲が画面から外れると
		# 半分の影がまとめて消えてしまう。範囲を広く決めておき、隠れないようにする
		m.custom_aabb = AABB(Vector3(-1.0e6, -1.0e6, -1.0), Vector3(2.0e6, 2.0e6, 2.0))
		m.instance_count = MAX_INST
		m.visible_instance_count = 0
		var b := PackedFloat32Array()
		b.resize(MAX_INST * 12)
		mm.append(m)
		bufs.append(b)
		var mmi := MultiMeshInstance2D.new()
		mmi.multimesh = m
		mmi.texture = sprites["imp"]["tex"]
		mmi.show_behind_parent = true
		add_child(mmi)


## game/art の絵（tools/art/sprites.py が書く）を読む。1枚に2コマが横に並んでいる。
func _load_sprites() -> void:
	var f := FileAccess.open("res://art/sprites.json", FileAccess.READ)
	var info: Variant = JSON.parse_string(f.get_as_text()) if f else null
	if not info is Dictionary:
		push_error("art/sprites.json を読めません")
		return
	for name in info["sprites"].keys():
		var d: Dictionary = info["sprites"][name]
		sprites[name] = {"tex": load("res://art/%s.png" % name), "w": int(d["frame_w"]), "h": int(d["frame_h"]), "frames": int(d["frames"])}


## 絵1枚ぶんの四角（中心が原点）。
func _quad(w: float, h: float) -> ArrayMesh:
	var x0 := -floorf(w / 2.0)
	var y0 := -floorf(h / 2.0)
	var verts := PackedVector2Array([Vector2(x0, y0), Vector2(x0 + w, y0), Vector2(x0 + w, y0 + h), Vector2(x0, y0), Vector2(x0 + w, y0 + h), Vector2(x0, y0 + h)])
	var uvs := PackedVector2Array([Vector2(0, 0), Vector2(1, 0), Vector2(1, 1), Vector2(0, 0), Vector2(1, 1), Vector2(0, 1)])
	var arr := []
	arr.resize(Mesh.ARRAY_MAX)
	arr[Mesh.ARRAY_VERTEX] = verts
	arr[Mesh.ARRAY_TEX_UV] = uvs
	var mesh := ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
	return mesh


## 1コマぶんの四角。頂点はドットの大きさのまま（拡大しない）。
func _frame_quad(name: String, frame: int) -> ArrayMesh:
	var s: Dictionary = sprites[name]
	var w: float = s["w"]
	var h: float = s["h"]
	var n: float = s["frames"]
	var x0 := -floorf(w / 2.0)
	var y0 := -floorf(h / 2.0)
	var u0 := frame / n
	var u1 := (frame + 1) / n
	var verts := PackedVector2Array([Vector2(x0, y0), Vector2(x0 + w, y0), Vector2(x0 + w, y0 + h), Vector2(x0, y0), Vector2(x0 + w, y0 + h), Vector2(x0, y0 + h)])
	var uvs := PackedVector2Array([Vector2(u0, 0), Vector2(u1, 0), Vector2(u1, 1), Vector2(u0, 0), Vector2(u1, 1), Vector2(u0, 1)])
	var arr := []
	arr.resize(Mesh.ARRAY_MAX)
	arr[Mesh.ARRAY_VERTEX] = verts
	arr[Mesh.ARRAY_TEX_UV] = uvs
	var mesh := ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
	return mesh


## 絵を1コマ描く。flip で左右反転するだけで、拡大縮小はしない（ドットの大きさをそろえるため）。
func draw_sprite(ci: CanvasItem, name: String, frame: int, center: Vector2, flip := false, modulate := Color.WHITE) -> void:
	if not sprites.has(name):
		return
	var s: Dictionary = sprites[name]
	var w: float = s["w"]
	var h: float = s["h"]
	# 丸めない（寄せた世界の1単位は画面の1.5ピクセルなので、ここで丸めるとカメラとずれてガクガクする）。
	# ピクセルへの丸めは project の snap 設定で、画面のピクセルに1回だけ行う
	var pos := center
	ci.draw_set_transform(pos, 0.0, Vector2(-1.0 if flip else 1.0, 1.0))
	ci.draw_texture_rect_region(s["tex"], Rect2(-floorf(w / 2.0), -floorf(h / 2.0), w, h), Rect2(frame * w, 0, w, h), modulate)
	ci.draw_set_transform(Vector2.ZERO)


## 毎フレーム main から呼ぶ。影の位置を MultiMesh に書き、描き直しを頼む。
func refresh() -> void:
	var t := g.real_t
	var counts := [0, 0]
	for i in mini(g.e_pos.size(), MAX_INST):
		if g.e_type[i] != Game.IMP:
			continue
		var p := g.e_pos[i]
		# 2コマを交互に。体ごとに少しずらして、そろって動かないようにする
		var f := (int(t * 4.0) + i) % 2
		var hit := g.e_flash[i] > 0.0
		var col := Color(2.6, 2.4, 2.8) if hit else status_tint(i)
		var flip := -1.0 if g.e_pos[i].x > g.p_pos.x else 1.0
		var b := bufs[f]
		var o: int = counts[f] * 12
		counts[f] += 1
		b[o] = flip
		b[o + 1] = 0.0
		b[o + 2] = 0.0
		b[o + 3] = p.x
		b[o + 4] = 0.0
		b[o + 5] = 1.0
		b[o + 6] = 0.0
		b[o + 7] = p.y - (1.0 if hit else 0.0) - (3.0 if g.e_flt[i] > 0.0 else 0.0)
		b[o + 8] = col.r
		b[o + 9] = col.g
		b[o + 10] = col.b
		b[o + 11] = 1.0
	for f in 2:
		mm[f].buffer = bufs[f]
		mm[f].visible_instance_count = counts[f]
	_fill_gems(t)
	_update_chunks()
	back.queue_redraw()
	queue_redraw()


## 状態の色（凍結は青、燃焼は橙、照らしは黄、感電はまたたき、まじないは紫）。
func status_tint(i: int) -> Color:
	if g.e_frz[i] > 0.0:
		return Color(0.7, 1.1, 1.6)
	if g.e_fire[i] > 0.0:
		return Color(1.7, 0.9, 0.5) if (int(g.real_t * 10.0) + i) % 2 else Color(1.4, 0.7, 0.4)
	if g.e_lit[i] > 0.0:
		return Color(1.5, 1.4, 0.9)
	if g.e_shock_t[i] > 0.0 and (int(g.real_t * 14.0) + i) % 3 == 0:
		return Color(1.3, 1.3, 0.7)
	if g.e_buff[i] > 0.0:
		return Color(1.3, 0.8, 1.6)
	return Color.WHITE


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
	c.draw_arc(g.p_pos, Params.n("近距離の半径"), 0.0, TAU, 72, RING, 1.5, false)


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
			# 石1つ: 上と左の縁を明るく、下と右の縁を暗くして、ドット絵の石畳にする
			var pos := Vector2(tx * TILE + shift + 1.0, ty * TILE + 1.0)
			var size := TILE - 2.0
			c.draw_rect(Rect2(pos, Vector2(size, size)), col)
			c.draw_rect(Rect2(pos, Vector2(size, 1)), col.lightened(0.12))
			c.draw_rect(Rect2(pos, Vector2(1, size)), col.lightened(0.06))
			c.draw_rect(Rect2(pos + Vector2(0, size - 1), Vector2(size, 1)), col.darkened(0.22))
			c.draw_rect(Rect2(pos + Vector2(size - 1, 0), Vector2(1, size)), col.darkened(0.15))
			if h % 11 == 0:
				for k in 4:
					c.draw_rect(Rect2(pos + Vector2(4 + k, 4 + k + (k >> 1)), Vector2(1, 1)), GROUT)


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
	var t0 := Time.get_ticks_usec()
	_draw_world()
	g.prof_add("view._draw", t0)


func _draw_world() -> void:
	var t__draw_loot := Time.get_ticks_usec()
	_draw_loot()
	g.prof_add("v_draw_loot", t__draw_loot)
	var t__draw_chests := Time.get_ticks_usec()
	_draw_chests()
	g.prof_add("v_draw_chests", t__draw_chests)
	var t__draw_quest := Time.get_ticks_usec()
	_draw_quest()
	g.prof_add("v_draw_quest", t__draw_quest)
	var t__draw_ground := Time.get_ticks_usec()
	_draw_ground()
	g.prof_add("v_draw_ground", t__draw_ground)
	var t__draw_foes := Time.get_ticks_usec()
	_draw_foes()
	g.prof_add("v_draw_foes", t__draw_foes)
	var t__draw_boss_bars := Time.get_ticks_usec()
	_draw_boss_bars()
	g.prof_add("v_draw_boss_bars", t__draw_boss_bars)
	var t__draw_bullets := Time.get_ticks_usec()
	_draw_bullets()
	g.prof_add("v_draw_bullets", t__draw_bullets)
	var t__draw_enemy_bullets := Time.get_ticks_usec()
	_draw_enemy_bullets()
	g.prof_add("v_draw_enemy_bullets", t__draw_enemy_bullets)
	var t__draw_mui := Time.get_ticks_usec()
	_draw_mui()
	g.prof_add("v_draw_mui", t__draw_mui)
	var t__draw_foxes := Time.get_ticks_usec()
	_draw_foxes()
	g.prof_add("v_draw_foxes", t__draw_foxes)
	var t__draw_ryopon := Time.get_ticks_usec()
	_draw_ryopon()
	g.prof_add("v_draw_ryopon", t__draw_ryopon)
	var t__draw_swings := Time.get_ticks_usec()
	_draw_swings()
	g.prof_add("v_draw_swings", t__draw_swings)
	var t__draw_orbits := Time.get_ticks_usec()
	_draw_orbits()
	g.prof_add("v_draw_orbits", t__draw_orbits)
	var t__draw_air := Time.get_ticks_usec()
	_draw_air()
	g.prof_add("v_draw_air", t__draw_air)
	var t__draw_fx := Time.get_ticks_usec()
	_draw_fx()
	g.prof_add("v_draw_fx", t__draw_fx)
	var t__draw_pointers := Time.get_ticks_usec()
	_draw_pointers()
	g.prof_add("v_draw_pointers", t__draw_pointers)


## 見えている銭だけを MultiMesh に書く。きらめきは明るさを4段で変えるだけ。まとめた粒は白っぽく光る。
func _fill_gems(t: float) -> void:
	var cull := _visible_rect().grow(16.0)
	var n := 0
	var b := gem_buf
	for k in g.g_pos.size():
		if n >= GEM_MAX:
			break
		var p := g.g_pos[k]
		if not cull.has_point(p):
			continue
		p = p.round()
		var tw := 0.8 + 0.1 * float((int(t * 8.0) + k) % 4)
		var big := g.g_val[k] > 1
		var o := n * 12
		b[o] = 1.0
		b[o + 1] = 0.0
		b[o + 2] = 0.0
		b[o + 3] = p.x
		b[o + 4] = 0.0
		b[o + 5] = 1.0
		b[o + 6] = 0.0
		b[o + 7] = p.y
		b[o + 8] = tw * (1.3 if big else 1.0)
		b[o + 9] = tw * (1.3 if big else 1.0)
		b[o + 10] = tw * (1.6 if big else 1.0)
		b[o + 11] = 1.0
		n += 1
	gem_mm.buffer = b
	gem_mm.visible_instance_count = n


## 中影: 小鬼の絵に金の縁の輪をまとわせ、HP の棒を付ける。
func _draw_elites() -> void:
	for i in g.e_pos.size():
		if g.e_type[i] != Game.ELITE:
			continue
		var p := g.e_pos[i].round()
		var hit := g.e_flash[i] > 0.0
		var r := g.rad[Game.ELITE] + 4.0
		var t := g.real_t
		PixelFx.ring(self, p, r + (1.0 if int(t * 4.0) % 2 else 0.0), func(a: float) -> Color: return GEM if posmod(int(a * 4.0 + t * 6.0), 2) == 0 else SHADOW_RIM)
		# 変異ごとに色を変える（速い: 水色、硬い: 鉛、分かれる: 緑、仲間を呼ぶ: 紫）
		var ec: Color = [Color(1.25, 1.1, 0.8), Color(1.0, 1.4, 1.6), Color(0.8, 0.8, 1.0), Color(1.2, 1.4, 0.8), Color(1.5, 0.8, 1.4)][g.e_mut[i]]
		draw_sprite(self, "imp", int(t * 4.0) % 2, p, p.x > g.p_pos.x, Color(2.2, 2.0, 2.4) if hit else ec * status_tint(i))
		var bw := 24.0
		var ratio: float = clampf(g.e_hp[i] / g.e_max[i], 0.0, 1.0)
		var at := (p + Vector2(-bw / 2, -r - 6)).round()
		draw_rect(Rect2(at, Vector2(bw, 3)), INK)
		draw_rect(Rect2(at, Vector2(roundf(bw * ratio), 3)), GEM)


## 床の落とし物（ゆっくり上下）と賽銭箱、灯籠の火（回る火の玉）。
func _draw_loot() -> void:
	var t := g.real_t
	var cull := _visible_rect().grow(16.0)
	for i in g.d_pos.size():
		if not cull.has_point(g.d_pos[i]):
			continue
		var bob := -1.0 if int(t * 3.0 + i) % 2 else 0.0
		var p := g.d_pos[i].round() + Vector2(-6, -6 + bob)
		draw_rect(Rect2(p + Vector2(1, 12), Vector2(10, 1)), Color(0, 0, 0, 0.35))
		draw_texture(_grid_tex("loot_" + g.d_kind[i]), p)
	for i in g.sb_pos.size():
		var p := g.sb_pos[i].round()
		if not cull.has_point(p):
			continue
		PixelFx.ring(self, p + Vector2(0, -2), 14.0 + (1.0 if int(t * 2.0) % 2 else 0.0), Color(1.0, 0.85, 0.3, 0.35))
		draw_texture(_grid_tex("box%d" % (int(t * 2.0 + i) % 2)), p + Vector2(-5, -10))
	var flames := g.arsenal.lantern_points()
	for k in flames.size():
		draw_texture(_grid_tex("flame%d" % (int(t * 10.0 + k) % 2)), flames[k].round() - Vector2(2, 2))


## 何度も描く小さな絵は、1度だけテクスチャにして使い回す（1ドットずつ描くと重い）。
var grid_cache := {}


func _grid_tex(key: String) -> Texture2D:
	if grid_cache.has(key):
		return grid_cache[key]
	var tex: Texture2D
	if key.begins_with("loot_"):
		var ic: Array = Loot.ICONS[key.substr(5)]
		tex = PixelFx.texture(ic[1], Loot.pal_of(ic[0]))
	elif key.begins_with("box"):
		tex = PixelFx.texture(Loot.BOX[int(key.substr(3))], Loot.pal_of(Loot.BOX_PAL))
	else:
		var rows: Array = [["..y..", ".yly.", "yllly", "ylwly", ".yly."], [".y...", ".yly.", "yllly", "ylwly", ".yly."]][int(key.substr(5))]
		tex = PixelFx.texture(rows, {"y": Color("#ff9a3c"), "l": Color("#ffd45c"), "w": Color.WHITE})
	grid_cache[key] = tex
	return tex


## 床の宝箱: 光の柱を立て、画面の外なら端に向きの印を出す。
func _draw_chests() -> void:
	var t := g.real_t
	var pals := ChestView.PALS
	for i in g.c_pos.size():
		var p := g.c_pos[i].round()
		var tier := g.c_tier[i]
		var col: Color = ChestView.TIER_COL[tier] if tier < 2 else Color("#ffd45c")
		for y in range(0, 40):
			if PixelFx.keep(int(p.x), int(p.y) - y, float(y) / 40.0):
				var cc := PixelFx.hue(y / 3.0 + t * 20.0) if tier == 2 else col
				draw_rect(Rect2(p.x - 1, p.y - 8 - y, 3 if y < 20 else 1, 1), cc)
		var pal := {}
		for k in pals[tier]:
			pal[k] = Color(pals[tier][k])
		var bob := -1.0 if int(t * 3.0) % 2 else 0.0
		PixelFx.grid(self, ChestView.CHEST_C, pal, p + Vector2(-12, -7 + bob))
	var rect := _visible_rect().grow(-14.0)
	for i in g.c_pos.size():
		var p := g.c_pos[i]
		if rect.has_point(p):
			continue
		var q := Vector2(clampf(p.x, rect.position.x, rect.end.x), clampf(p.y, rect.position.y, rect.end.y)).round()
		var dir := (p - g.p_pos).normalized()
		var col2: Color = ChestView.TIER_COL[g.c_tier[i]]
		for k in 5:
			var b := q - dir * k
			draw_rect(Rect2(b.round() - Vector2(k / 2, k / 2), Vector2(k + 1, k + 1)), INK if k == 4 else col2)


func _draw_boss_bars() -> void:
	_draw_elites()
	for i in g.e_pos.size():
		var bt := g.e_type[i]
		if bt != Game.BOSS and bt != Game.YASHA:
			continue
		var p := g.e_pos[i]
		var hit := g.e_flash[i] > 0.0
		var bc := status_tint(i)
		if bt == Game.YASHA:
			# 夜叉影: 赤い大影に白い角。突進の予告は点滅
			bc = Color(2.4, 1.4, 1.0) if g.e_st[i] == 1 and int(g.real_t * 12.0) % 2 else Color(1.5, 0.6, 0.5)
		draw_sprite(self, "boss", int(g.real_t * 3.0) % 2, p, p.x > g.p_pos.x, Color(2.2, 2.0, 2.4) if hit else bc)
		if bt == Game.YASHA:
			draw_texture(g.foes.tex["horns"], (p + Vector2(-7, -24)).round())
		var r := g.rad[bt]
		var bw := 40.0
		var ratio: float = clampf(g.e_hp[i] / g.e_max[i], 0.0, 1.0)
		var at := (p + Vector2(-bw / 2, -r - 8)).round()
		draw_rect(Rect2(at, Vector2(bw, 4)), INK)
		draw_rect(Rect2(at, Vector2(roundf(bw * ratio), 4)), SHADOW_RIM.lightened(0.3))

## 大剣の振り。三日月の形がすばやく弧を描き、残光が消えていく。
func _draw_swings() -> void:
	for s in g.arsenal.swings:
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
			var o: Vector2 = s["origin"]
			outer.append(o + Vector2.from_angle(a) * reach)
			inner.append(o + Vector2.from_angle(a) * reach * (0.92 - 0.42 * thick))
		inner.reverse()
		var poly := outer + inner
		if not s["own"]:
			fade *= 0.5
		if poly.size() >= 3:
			draw_colored_polygon(poly, Color(0.8, 0.92, 1.0, 0.45 * fade))
			draw_polyline(outer, Color(1, 1, 1, 0.95 * fade), 2.5, false)
			if int(s["hits"]) > 0:
				draw_polyline(outer, Color(GLOW, 0.5 * fade), 5.0, false)


func _draw_bullets() -> void:
	var r := Params.sub("言霊の光弾", "半径")
	var col := WORD_LAUGH if g.laugh_t > 0.0 else WORD
	var t := g.real_t
	for b in g.arsenal.bullets:
		var p: Vector2 = b["pos"]
		var d: Vector2 = (b["vel"] as Vector2).normalized()
		match b.get("kind", ""):
			"arrow":
				# 星屑の矢: 金の尾と、白く光る菱形の先
				_trail(p, d, 14, 1.0, STAR_COL)
				PixelFx.grid(self, [".w.", "wyw", ".w."], {"w": Color.WHITE, "y": STAR_COL}, p.floor() - Vector2(1, 1))
				continue
			"crescent":
				# 夜明けの三日月: 進む向きに開いたドットの弧を3重に
				var a0: float = d.angle()
				for k in 3:
					var rr := 12.0 - k * 2.0
					var cc: Color = [Color("#fff1c9"), DAWN_COL, GLOW][k]
					for s in 13:
						var aa := a0 - 1.2 + 2.4 * s / 12.0
						draw_rect(Rect2((p - d * 6.0 + Vector2.from_angle(aa) * rr).floor(), Vector2(2, 2)), cc)
				continue
			"shuriken":
				# 手裏剣: 4枚の刃がくるくる回り、残像の輪を引く
				_trail(p, d, 8, 1.5, Color(BLADE, 0.7))
				var a := t * 24.0
				for k in 4:
					var dir := Vector2.from_angle(a + k * PI / 2.0)
					var side := dir.orthogonal()
					for j in range(1, 7):
						draw_rect(Rect2((p + dir * j).floor(), Vector2(1, 1)), Color.WHITE if j >= 5 else BLADE)
					draw_rect(Rect2((p + dir * 4.0 + side).floor(), Vector2(1, 1)), BLADE_EDGE)
					draw_rect(Rect2((p + dir * 3.0 + side).floor(), Vector2(1, 1)), BLADE_EDGE)
				PixelFx.ring(self, p.floor(), 7.0, Color(BLADE, 0.35))
				draw_rect(Rect2(p.floor() - Vector2(1, 1), Vector2(3, 3)), INK)
				draw_rect(Rect2(p.floor(), Vector2(1, 1)), BLADE)
				continue
			"icicle":
				# 氷柱: 太い白い先から水色へ細くなり、氷のかけらが散る
				for k in 12:
					var w := 3.0 if k < 3 else (2.0 if k < 7 else 1.0)
					var q := (p - d * k - d.orthogonal() * floorf(w / 2.0)).floor()
					draw_rect(Rect2(q, Vector2(w, w)), Color.WHITE if k < 2 else (Color("#c8f4ff") if k < 7 else Color("#5ec8ff")))
				if int(t * 15.0 + p.x) % 3 == 0:
					draw_rect(Rect2((p - d * 6.0 + d.orthogonal() * 3.0).floor(), Vector2(1, 1)), Color.WHITE)
				continue
			"coin":
				# 銭: 回って光る大きめの銭と、きらきらの尾
				_trail(p, d, 10, 1.2, GLOW)
				var cf := int(t * 12.0) % 4
				var cw: int = [5, 3, 1, 3][cf]
				draw_rect(Rect2(p.floor() - Vector2(floorf(cw / 2.0) + 1, 3), Vector2(cw + 2, 7)), INK)
				draw_rect(Rect2(p.floor() - Vector2(floorf(cw / 2.0), 2), Vector2(cw, 5)), GLOW)
				draw_rect(Rect2(p.floor() - Vector2(0, 1), Vector2(1, 1)), Color("#fff1b0"))
				continue
			"paper":
				# 扇の紙吹雪: 紅白の3ドットの紙が、ひらひら色を変える
				var pc := Color("#f3eee4") if (int(t * 10.0) + int(p.x)) % 2 else Color("#ff7a6b")
				draw_rect(Rect2(p.floor() - Vector2(1, 1), Vector2(3, 3)), pc)
				draw_rect(Rect2((p - d * 3.0).floor(), Vector2(1, 1)), Color(pc, 0.6))
				continue
			"beam":
				# 鏡の光線: 白い芯と金の縁の太い線
				for k in 18:
					var q := (p - d * k).floor()
					draw_rect(Rect2(q - Vector2(1, 1), Vector2(3, 3)), Color("#ffd45c") if k > 2 else Color.WHITE)
					draw_rect(Rect2(q, Vector2(1, 1)), Color.WHITE)
				continue
			"wave":
				# 大槌の衝撃波: 広い弧が2重に走る
				var side2 := d.orthogonal()
				for row in 2:
					for k in 11:
						var q := (p - d * (absf(k - 5) * 0.8 + row * 4.0) + side2 * (k - 5) * 2.0).floor()
						draw_rect(Rect2(q, Vector2(2, 2)), (Color.WHITE if k % 2 else BLADE) if row == 0 else BLADE_EDGE)
				continue
			"whirl":
				var wr: float = b["r"]
				for k in 16:
					var aa := t * 12.0 + k * 0.52
					var rr := wr * (0.3 + 0.7 * k / 15.0)
					draw_rect(Rect2((p + Vector2.from_angle(aa) * rr * Vector2(1.0, 0.6)).floor(), Vector2(2, 1)), WORD if k % 3 else Color.WHITE)
				continue
			"fox":
				# 狐火の玉: 桃色の火と白い芯、ゆらぐ尾
				_trail(p, d, 8, 1.2, WORD_LAUGH)
				PixelFx.grid(self, [".pp.", "pwwp", "pwwp", ".pp."], {"p": WORD_LAUGH, "w": Color.WHITE}, p.floor() - Vector2(2, 2))
				continue
			"star":
				# 流星: 虹色の尾をひく星
				for k in 10:
					if PixelFx.keep(int(p.x) + k, int(p.y), k / 10.0):
						draw_rect(Rect2((p - d * k * 2.0).floor(), Vector2(1, 1)), PixelFx.hue(k + t * 20.0))
				PixelFx.grid(self, [".w.", "www", ".w."], {"w": Color.WHITE}, p.floor() - Vector2(1, 1))
				continue
		draw_circle(p, r * 2.2, Color(col, 0.18))
		draw_line(p, p - d * (r + 9.0), Color(col, 0.5), r * 1.2)
		draw_circle(p, r, col)
		draw_circle(p, r * 0.5, Color.WHITE)


## 飛ぶものの尾。後ろほどディザで間引き、1ドットの点で描く。
func _trail(p: Vector2, d: Vector2, n: int, step: float, col: Color) -> void:
	for k in range(1, n):
		var q := (p - d * k * step).floor()
		if PixelFx.keep(int(q.x), int(q.y), float(k) / n):
			draw_rect(Rect2(q, Vector2(1, 1)), col)


## りょぽん: 絵（game/art/ryopon.png）の2コマを、歩いている間だけ交互に出す。大剣は振りに合わせて回すので形で描く。
var last_walk := 0.0


func _draw_ryopon() -> void:
	var p: Vector2 = g.p_pos
	var fl := -1.0 if g.p_dir.x < -0.1 else 1.0
	var moving: bool = g.p_walk != last_walk
	last_walk = g.p_walk
	var frame := int(g.p_walk / 2.5) % 2 if moving else 0
	var a := 0.45 if g.p_inv > 0.0 and int(g.real_t * 20.0) % 2 == 0 else 1.0
	# 足もとの影
	_ellipse(p + Vector2(0, 13), Vector2(8, 3), 0.0, Color(0, 0, 0, 0.35))
	# 背中の大剣（振っていないとき）
	var s: Dictionary = {}
	for sw in g.arsenal.swings:
		if sw["own"]:
			s = sw
	var swinging := not s.is_empty()
	if not swinging:
		_draw_sword(p + Vector2(-4 * fl, -2 + frame), Vector2(fl * 0.5, -1.0).normalized(), 26.0, a)
	draw_sprite(self, "ryopon", frame, p, fl < 0.0, Color(1, 1, 1, a))
	# 振っているときの大剣は、振りの弧に合わせて回す
	if swinging:
		var k: float = minf(1.0, s["t"] / s["life"] / 0.4)
		var half: float = s["half"]
		var flip: float = s["flip"]
		var ang: float = s["dir"].angle() + lerpf(-half * flip, half * flip, k)
		_draw_sword(p + Vector2(0, 3), Vector2.from_angle(ang), float(s["reach"]) * 0.8, a)
	if g.state == Game.State.PLAY or g.state == Game.State.PAUSED or g.state == Game.State.LEVELUP:
		var ratio: float = clampf(g.p_hp / g.p_max_hp, 0.0, 1.0)
		draw_rect(Rect2(p + Vector2(-12, 17), Vector2(24, 3)), INK)
		draw_rect(Rect2(p + Vector2(-12, 17), Vector2(roundf(24 * ratio), 3)), HP_OK if ratio > 0.3 else HP_LOW)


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
	var glow := 1.0 + (0.4 if g.m_face_t > 0.0 else 0.0) * (0.5 + 0.5 * sin(g.real_t * 6.0))
	_ellipse(g.m_pos + Vector2(0, 8), Vector2(6, 2), 0.0, Color(0, 0, 0, 0.3))
	draw_circle(p, 16.0 * glow, MUI_GLOW)
	draw_circle(p, 10.0 * glow, MUI_GLOW)
	# 跳ねている間は耳の立ったコマ、止まっているときは座ったコマ
	var hopping: bool = g.m_jump > 0.0 or sin(g.m_hop) > 0.0 and g.m_pos.distance_to(g.p_pos) > 20.0
	draw_sprite(self, "mui", 1 if hopping else 0, p, g.p_dir.x < -0.1)
	# 子守唄の輪
	var sr := g.mui.slow_radius()
	if sr > 0.0:
		PixelFx.ring(self, g.m_pos.round(), sr, Color(1.0, 0.85, 0.5, 0.25))


func _ellipse(c: Vector2, size: Vector2, rot: float, col: Color) -> void:
	draw_colored_polygon(ellipse_points(c, size, rot), col)


static func ellipse_points(c: Vector2, size: Vector2, rot: float) -> PackedVector2Array:
	var pts := PackedVector2Array()
	for k in 12:
		var a := TAU * k / 12.0
		pts.append(c + Vector2(cos(a) * size.x, sin(a) * size.y).rotated(rot))
	return pts


## 表情。番組と同じ5種（むいちゃんは驚き・笑い・無表情を使う）。HUD の大きな顔からも呼ぶ。
## ドットの粒。消えかけは半透明にせず、ディザの表で点を間引く。
func _draw_particles() -> void:
	for i in g.pt_pos.size():
		var k := g.pt_t[i] / g.pt_life[i]
		var q := g.pt_pos[i].floor()
		if not PixelFx.keep(int(q.x), int(q.y), (k - 0.45) / 0.55):
			continue
		var sz := float(g.pt_size[i])
		draw_rect(Rect2(q, Vector2(sz, sz)), g.pt_col[i])


func _draw_fx() -> void:
	_draw_particles()
	var font: Font = g.font if g.font else ThemeDB.fallback_font
	var calm := g.calm()
	var cull := _visible_rect().grow(120.0)
	for f in g.fx:
		var p: Vector2 = f["pos"]
		if not cull.has_point(p):
			continue
		var k: float = f["t"] / f["life"]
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
			"pring":
				var pr: float = f["r"]
				var pc: Color = f["col"]
				PixelFx.ring(self, p, pr * (0.4 + 0.6 * k), Color(pc, 1.0 - floorf(k * 4.0) / 4.0))
			"ring":
				var rr: float = f["r"]
				var col2: Color = f["col"]
				var e3 := 1.0 - pow(1.0 - k, 2.0)
				draw_arc(p, rr * (0.2 + 0.8 * e3), 0.0, TAU, 64, Color(col2, 0.9 * (1.0 - k)), 4.0 * (1.0 - k) + 1.0, false)
			"num":
				# ダメージの数字: ぽんと跳ねて上へ流れ、4段で消える。強打は大きく金色
				var strong_n: bool = f["strong"]
				var rise := floorf(-6.0 * k - (4.0 * sin(minf(k * 6.0, PI))))
				var q := (p + Vector2(0, rise)).floor()
				var a := 1.0 - floorf(maxf(0.0, k - 0.5) * 2.0 * 4.0) / 4.0
				var crit: bool = f.get("crit", false)
				var heal: bool = f.get("heal", false)
				var txt := ("+" if heal else "") + Upgrades.num(float(f["v"])) + ("!" if crit else "")
				var sz := 10 if strong_n or crit else 8
				var nc := HP_OK if heal else (DAWN_COL if crit else (STRONG if strong_n else Color.WHITE))
				draw_string_outline(font, q + Vector2(-20, 0), txt, HORIZONTAL_ALIGNMENT_CENTER, 40, sz, 3, Color(0.04, 0.04, 0.08, a))
				draw_string(font, q + Vector2(-20, 0), txt, HORIZONTAL_ALIGNMENT_CENTER, 40, sz, Color(nc, a))
			"blast":
				var br: float = f["r"]
				var bcol: Color = f.get("col", Color("#ff9a3c"))
				var fa := 1.0 - floorf(k * 4.0) / 4.0
				PixelFx.ring(self, p, br * (0.3 + 0.7 * k), Color(bcol, fa))
				PixelFx.ring(self, p, br * (0.2 + 0.5 * k), Color(GLOW, fa))
			"notes":
				for n in 3:
					var q := p + Vector2(-10 + n * 10, -14 - 26 * k - n * 4)
					draw_string(font, q, "♪", HORIZONTAL_ALIGNMENT_CENTER, -1, 14, Color(WORD_LAUGH, 1.0 - k))


## 種類ごとの絵で描く影（小鬼・中影・ボスのほか）。
func _draw_foes() -> void:
	var t := g.real_t
	var cull := _visible_rect().grow(32.0)
	for i in g.e_pos.size():
		var et := g.e_type[i]
		if et == Game.IMP or et == Game.ELITE or et == Game.BOSS or et == Game.YASHA:
			continue
		var p := g.e_pos[i]
		if not cull.has_point(p):
			continue
		var hit := g.e_flash[i] > 0.0
		var col := Color(2.6, 2.4, 2.8) if hit else status_tint(i)
		if et == Game.BOUNTY:
			# 賞金首: 金色の小鬼に虹の輪
			PixelFx.ring(self, p.round(), 14.0 + (1.0 if int(t * 4.0) % 2 else 0.0), func(a: float) -> Color: return PixelFx.hue(a * 4.0 + t * 20.0))
			draw_sprite(self, "imp", int(t * 6.0) % 2, p, p.x > g.p_pos.x, col if hit else Color(2.0, 1.6, 0.6))
			continue
		if et == Game.BOAR and g.e_st[i] == 1:
			# 突進の予告: 光って、向きの点線を出す
			col = Color(2.4, 1.2, 0.9) if int(t * 14.0) % 2 else Color.WHITE
			var d: Vector2 = g.e_aux[i]
			for k in range(8, 120, 6):
				draw_rect(Rect2((p + d * k).floor(), Vector2(2, 2)), Color(1.0, 0.4, 0.3, 0.6))
		var frames: Array = g.foes.tex[et]
		var tx: Texture2D = frames[(int(t * 5.0) + i) % frames.size()]
		var half := (tx.get_size() / 2.0).floor()
		var flip := p.x < g.p_pos.x if et == Game.BOAR else p.x > g.p_pos.x
		var lift := -3.0 if g.e_flt[i] > 0.0 else 0.0
		draw_set_transform((p + Vector2(0, lift)).round(), 0.0, Vector2(-1.0 if flip else 1.0, 1.0))
		draw_texture(tx, -half, col)
		draw_set_transform(Vector2.ZERO)


func _draw_enemy_bullets() -> void:
	var f := int(g.real_t * 10.0) % 2
	var pal := {"o": Color("#ff7a3c"), "y": Color("#ffd27a")}
	for p in g.foes.eb_pos:
		PixelFx.grid(self, [[".o.", "oyo", ".o."], ["o.o", ".y.", "o.o"]][f], pal, p.floor() - Vector2(1, 1))


## 床のもの: 墨の線、呪符の罠、火の場。
func _draw_ground() -> void:
	var a := g.arsenal
	var spark := g.legends.has("brush")
	for k in a.trail.size():
		var q: Vector2 = (a.trail[k]["pos"] as Vector2).floor()
		draw_rect(Rect2(q - Vector2(2, 1), Vector2(5, 3)), INK)
		if spark and (k + int(g.real_t * 12.0)) % 4 == 0:
			draw_rect(Rect2(q, Vector2(1, 1)), GLOW)
	var tpal := {"k": Color("#0b0d16"), "w": Color("#f3e6c0"), "r": Color("#c24a3a")}
	for tr in a.traps:
		PixelFx.grid(self, ["kkkkk", "kwrwk", "kwwwk", "kwrwk", "kkkkk"], tpal, (tr["pos"] as Vector2).floor() - Vector2(2, 2))
	for z in a.zones:
		var zr: float = z["r"]
		var zp: Vector2 = z["pos"]
		for k in 12:
			var ang := k * 0.63 + g.real_t * 3.0
			var q3 := (zp + Vector2.from_angle(ang) * zr * fmod(k * 0.37 + g.real_t, 1.0)).floor()
			draw_rect(Rect2(q3, Vector2(1, 2)), Color("#ff9a3c") if k % 2 else GLOW)


## りょぽんのまわりを回るもの: 鎖鎌、鏡、打ち上げ提灯。
func _draw_orbits() -> void:
	var a := g.arsenal
	for tip in a.sickle_tips():
		var tp: Vector2 = tip
		var dn := tp.normalized()
		for k in 10:
			draw_rect(Rect2((g.p_pos + tp * (0.2 + 0.8 * k / 9.0)).floor(), Vector2(1, 1)), BLADE_EDGE)
		var head := g.p_pos + tp
		var side := dn.orthogonal()
		for k in 5:
			draw_rect(Rect2((head + side * (k - 1) * 2.0 - dn * absf(k - 2)).floor(), Vector2(2, 2)), BLADE)
	var mpal := {"k": Color("#0b0d16"), "s": WORD, "w": Color.WHITE, "y": GLOW}
	for q in a.mirror_points():
		PixelFx.grid(self, [".kkk.", "kswsk", "kssyk", "kyyyk", ".kkk."], mpal, q.floor() - Vector2(2, 2))
	if int(g.lv["sky"]) > 0:
		var sp := (g.p_pos + Vector2(0, -38 + (1.0 if int(g.real_t * 2.0) % 2 else 0.0))).floor()
		var lit := a.sky_flash > 0.0
		PixelFx.grid(self, ["..k..", ".kkk.", "krrrk", "kryrk", "krrrk", ".kkk."], {"k": Color("#0b0d16"), "r": Color("#ffb347") if lit else Color("#ff7a3c"), "y": Color("#fff1b0")}, sp - Vector2(2, 3))


## 狐の面の分身（りょぽんの絵を半分すけさせる）。
func _draw_foxes() -> void:
	for q in g.arsenal.fox_points():
		draw_sprite(self, "ryopon", 0, q, g.p_dir.x < -0.1, Color(1.4, 1.0, 1.2, 0.45))


## 空を飛ぶもの: 花火の玉、雷、釣り糸。
func _draw_air() -> void:
	var a := g.arsenal
	for sh in a.shells:
		var k: float = clampf(float(sh["t"]) / float(sh["dur"]), 0.0, 1.0)
		if k >= 1.0:
			continue
		var q: Vector2 = (sh["from"] as Vector2).lerp(sh["to"], k) + Vector2(0, -sin(k * PI) * 50.0)
		var q0: Vector2 = (sh["from"] as Vector2).lerp(sh["to"], maxf(0.0, k - 0.08)) + Vector2(0, -sin(maxf(0.0, k - 0.08) * PI) * 50.0)
		_trail(q, (q - q0).normalized(), 10, 1.5, GLOW)
		PixelFx.grid(self, [".rr.", "rwwr", "rwwr", ".rr."], {"r": HP_LOW, "w": Color.WHITE}, q.floor() - Vector2(2, 2))
	for b in a.bolts:
		var p: Vector2 = b["pos"]
		var bt: float = b["t"]
		var x := p.x
		var y := p.y - 140.0
		var col := Color("#fff1b0") if bt < 0.08 else GLOW
		var n := 0
		while y < p.y:
			n += 1
			var nx := p.x + float(PixelFx.bayer(int(p.x) + n, int(p.y)) % 5 - 2) * 2.0
			draw_line(Vector2(x, y).floor(), Vector2(nx, y + 14.0).floor(), col, 2.0 if bt < 0.1 else 1.0)
			x = nx
			y += 14.0
	for l in a.lines:
		draw_line((l["a"] as Vector2).floor(), (l["b"] as Vector2).floor(), l["col"], 1.0)


## 依頼のもの: 光る品、依頼人、守る賽銭箱。
func _draw_quest() -> void:
	var q: Dictionary = g.quests.q
	if q.is_empty():
		return
	var t := g.real_t
	var col: Color = Hud.TIER_COL[q["tier"]]
	if q["kind"] == "deliver":
		var ic := Icons.tex("ledger")
		for it in q["items"]:
			var p: Vector2 = (it as Vector2).round()
			for y in range(0, 30):
				if PixelFx.keep(int(p.x), int(p.y) - y, float(y) / 30.0):
					draw_rect(Rect2(p.x, p.y - 6 - y, 1, 1), col)
			draw_texture(ic, p + Vector2(-6, -6 - (1.0 if int(t * 3.0) % 2 else 0.0)))
		if q.has("client") and (q["items"] as Array).is_empty():
			var c: Vector2 = (q["client"] as Vector2).round()
			PixelFx.ring(self, c, 14.0 + float(int(t * 6.0) % 3), col)
			draw_sprite(self, "mui", int(t * 2.0) % 2, c, false, Color(1.0, 0.9, 0.6))
	elif q["kind"] == "guard":
		var b: Vector2 = (q["box"] as Vector2).round()
		PixelFx.ring(self, b + Vector2(0, -2), 16.0, col)
		PixelFx.grid(self, Loot.BOX[0], Loot.pal_of(Loot.BOX_PAL), b + Vector2(-5, -10))
		var ratio := clampf(float(q["box_hp"]) / 100.0, 0.0, 1.0)
		draw_rect(Rect2(b + Vector2(-10, 8), Vector2(20, 2)), INK)
		draw_rect(Rect2(b + Vector2(-10, 8), Vector2(roundf(20 * ratio), 2)), HP_OK if ratio > 0.3 else HP_LOW)


## 画面の外にある依頼の先へ、端に矢印を出す。
func _draw_pointers() -> void:
	var tgt: Variant = g.quests.target()
	if tgt == null:
		return
	var p: Vector2 = tgt
	var rect := _visible_rect().grow(-16.0)
	if rect.has_point(p):
		return
	var q := Vector2(clampf(p.x, rect.position.x, rect.end.x), clampf(p.y, rect.position.y, rect.end.y)).round()
	var dir := (p - g.p_pos).normalized()
	var col: Color = Hud.TIER_COL[g.quests.q["tier"]]
	for k in 6:
		var b := q - dir * k
		draw_rect(Rect2(b.round() - Vector2(k / 2, k / 2), Vector2(k + 1, k + 1)), INK if k == 5 else col)
