class_name Foes
extends RefCounted
## 影の種類ごとの動き、出し方、絵、敵の弾。影の数値は params.json の種類の名前のグループ。
## 影そのものは main の配列（e_pos など）で持ち、ここは種類ごとの違いだけを受け持つ。

const NAMES := ["影小鬼", "大影", "中影", "影こうもり", "影だるま", "影狐火", "影ぐも", "子ぐも", "影いのしし", "影の呪い師", "夜叉影", "賞金首"]
## 時間とともに混ざってくる種類（出始めの秒と重みは params.json）。
const MIXED := [Game.BAT, Game.DARUMA, Game.FOX, Game.SPIDER, Game.BOAR, Game.SHAMAN]
## 押し返しの効き（1 がふつう）。
const KB := {Game.BOSS: 0.1, Game.DARUMA: 0.0, Game.YASHA: 0.05, Game.ELITE: 0.4}
## 中影の変異。
const MUTS := ["", "速い", "硬い", "分かれる", "仲間を呼ぶ"]

const PAL := {"k": "#1a1028", "d": "#2c1d42", "v": "#8a5ae0", "y": "#ffd27a", "o": "#ff7a3c", "w": "#f3eee4"}
const ART := {
	Game.BAT: [["v............v", "kv....kk....vk", "kkv..kddk..vkk", ".kkvkdyydkvkk.", "..kkkddddkkk..", "...k.kddk.k...", "......kk......", ".............."],
		["..............", "......kk......", ".....kddk.....", "..vkkdyydkkv..", ".vkkkddddkkkv.", "vkk..kddk..kkv", "kv....kk....vk", ".............."]],
	Game.DARUMA: [[".....kkkkkk.....", "...kkddddddkk...", "..kddddddddddk..", ".kddvvvvvvvvddk.", ".kdvkkkkkkkkvdk.", "kddvkyykkyykvddk", "kddvkyykkyykvddk", "kddvkkkkkkkkvddk", "kdddvvvvvvvvdddk", "kddddddddddddddk", "kdddddkkkkdddddk", "kddddkookodddddk", ".kdddkkkkkkdddk.", ".kddddddddddddk.", "..kkddddddddkk..", "....kkkkkkkk...."]],
	Game.FOX: [["....k....k....", "...kok..kok...", "..kooddddook..", "..kodddddddk..", ".kddddddddddk.", ".kddyydddyydk.", ".kddyydddyydk.", ".kddddddddddk.", ".kdddvvvvdddk.", "..kddddddddk..", "...kddddddk...", "....kkkkkk...."],
		[".....k..k.....", "....kok.kok...", "..kooddddook..", "..kodddddddk..", ".kddddddddddk.", ".kddyydddyydk.", ".kddyydddyydk.", ".kddddddddddk.", ".kdddvvvvdddk.", "..kddddddddk..", "...kddddddk...", "....kkkkkk...."]],
	Game.SPIDER: [["k...k......k...k", ".k...k....k...k.", "..k..kkkkkk..k..", "...kkddddddkk...", "kkkkdyddddydkkkk", "...kddddddddk...", "..k.kvvvvvvk.k..", ".k..k.kkkk.k..k.", "k...k......k...k"],
		[".k...k....k...k.", "k...k......k...k", "..k..kkkkkk..k..", "...kkddddddkk...", "kkkkdyddddydkkkk", "...kddddddddk...", "..k.kvvvvvvk.k..", "k..k..kkkk..k..k", ".k..........k..."]],
	Game.MITE: [["k.k..k.k", ".kkddkk.", "kkdyydkk", ".kddddk.", "k.k..k.k"], [".kk..kk.", ".kkddkk.", "kkdyydkk", ".kddddk.", ".kk..kk."]],
	Game.BOAR: [["......kkkkkkkk......", "....kkddddddddkk....", "...kdddvvvvvvdddk...", "..kddddddddddddddk..", "kkkddddddddddddddkk.", "kwkdyyddddddddddddk.", "kkkddddddddddddddddk", ".kkddddddddddddddddk", "..kkdddddddddddddkk.", "...kddk.kddk.kddk...", "...kddk.kddk.kddk...", "...kkkk.kkkk.kkkk..."],
		["......kkkkkkkk......", "....kkddddddddkk....", "...kdddvvvvvvdddk...", "..kddddddddddddddk..", "kkkddddddddddddddkk.", "kwkdyyddddddddddddk.", "kkkddddddddddddddddk", ".kkddddddddddddddddk", "..kkdddddddddddddkk.", "..kddk..kddk.kddk...", "..kddk..kddk.kddk...", "..kkkk..kkkk.kkkk..."]],
	Game.SHAMAN: [["......kk......", ".....kvvk.....", "....kvddvk..k.", "...kvddddvkkyk", "...kdyddydk.k.", "...kddddddk.k.", "..kvddddddvkk.", "..kddddddddkk.", ".kddddddddddk.", ".kddvddddvddk.", ".kddvddddvddk.", "kdddvddddvdddk", "kddddddddddddk", "kddddddddddddk", ".kkkkkkkkkkkk."],
		["......kk......", ".....kvvk.....", "....kvddvk..k.", "...kvddddvkkok", "...kdyddydk.k.", "...kddddddk.k.", "..kvddddddvkk.", "..kddddddddkk.", ".kddddddddddk.", ".kddvddddvddk.", ".kddvddddvddk.", "kdddvddddvdddk", "kddddddddddddk", "kddddddddddddk", ".kkkkkkkkkkkk."]],
}
const HORNS := ["k............k", "kwk........kwk", ".kwk......kwk.", "..kk......kk.."]

var g: Game
var tex := {}
## 敵の弾。
var eb_pos := PackedVector2Array()
var eb_vel := PackedVector2Array()
var eb_life := PackedFloat32Array()
var ring_n := 0
var shaman_t := 0.0


func _init(game: Game) -> void:
	g = game
	var pal := {}
	for c in PAL:
		pal[c] = Color(PAL[c])
	for t in ART:
		var frames: Array = []
		for rows in ART[t]:
			frames.append(PixelFx.texture(rows, pal))
		if frames.size() == 1:
			# 2コマ目は1ドット下げて、弾んで見せる
			var r2: Array = ART[t][0].duplicate()
			r2.pop_back()
			r2.push_front(".".repeat((r2[0] as String).length()))
			frames.append(PixelFx.texture(r2, pal))
		tex[t] = frames
	tex["horns"] = PixelFx.texture(HORNS, pal)


func reset() -> void:
	eb_pos.clear()
	eb_vel.clear()
	eb_life.clear()
	ring_n = 0
	shaman_t = 0.0


static func pname(t: int) -> String:
	return NAMES[t]


func kb_mult(t: int) -> float:
	return float(KB.get(t, 1.0))


## 次に出す影の種類。時間とともに、出始めを過ぎた種類が重みで混ざる。
func pick_type() -> int:
	var total := 100.0
	var ok: Array = []
	for t in MIXED:
		var p := Params.group(NAMES[t])
		if g.time_s >= float(p.get("出始め", 9999)):
			var w := float(p.get("重み", 0))
			ok.append([t, w])
			total += w
	var r := g.rng.randf() * total
	for e in ok:
		r -= e[1]
		if r < 0.0:
			return e[0]
	return Game.IMP


## 1回ぶん出す。こうもりは1方向から群れで来る。
func spawn_one(cap: int) -> void:
	var t := pick_type()
	if t == Game.BAT:
		var a := g.rng.randf() * TAU
		var n := int(Params.sub("影こうもり", "群れ"))
		var dist := g.get_viewport_rect().size.length() * 0.5 + 30.0
		for k in n:
			if g.e_pos.size() >= cap:
				return
			var pos := g.p_pos + Vector2.from_angle(a + g.rng.randf_range(-0.25, 0.25)) * (dist + g.rng.randf() * 60.0)
			var i := g.add_enemy(Game.BAT, pos)
			g.e_aux[i] = (g.p_pos - pos).normalized()
		return
	if g.e_pos.size() < cap:
		g.add_enemy(t, g.spawn_point())


## 囲い: 影小鬼が輪になって閉じてくる（決まった秒に1度ずつ）。
func update_events() -> void:
	var times: Array = Params.group("囲い").get("秒", [])
	if ring_n < times.size() and g.time_s >= float(times[ring_n]):
		ring_n += 1
		var n := int(Params.sub("囲い", "数"))
		var r := Params.sub("囲い", "半径")
		for k in n:
			g.add_enemy(Game.IMP, g.p_pos + Vector2.from_angle(TAU * k / n) * r)
		g.hud.announce("囲まれた！ 輪を破れ")
		g.sfx.play("boss_come", 0, -8.0)


## 種類ごとの速さと向き（小鬼と中影は main がまっすぐ寄せる）。
func velocity(i: int, t: int, to: Vector2, d: float, delta: float) -> Vector2:
	var dir := to / d if d > 0.01 else Vector2.ZERO
	var sp: float = g.spd[t]
	match t:
		Game.BAT:
			g.e_cd[i] += delta
			var fly: Vector2 = (g.e_aux[i] * 0.75 + dir * 0.25).normalized()
			return fly * sp + fly.orthogonal() * sin(g.e_cd[i] * 7.0) * sp * 0.6
		Game.FOX:
			g.e_cd[i] -= delta
			if g.e_cd[i] <= 0.0:
				g.e_cd[i] = Params.sub("影狐火", "撃つ間隔")
				if d < 260.0:
					shoot(g.e_pos[i], dir, Params.sub("影狐火", "弾の速さ"))
			if d > 160.0:
				return dir * sp
			if d < 110.0:
				return -dir * sp
			return dir.orthogonal() * sp * 0.6
		Game.BOAR, Game.YASHA:
			return _charger(i, t, dir, d, sp, delta)
		Game.SHAMAN:
			if d < 140.0:
				return -dir * sp
			if d > 200.0:
				return dir * sp
			return dir.orthogonal() * sp * 0.5
		Game.BOUNTY:
			# 逃げる。追いつけるよう、りょぽんより少し遅い
			return (-dir * 0.8 + dir.orthogonal() * 0.4).normalized() * sp if d < 260.0 else dir * sp * 0.3
	return dir * sp


## 突進する種類: 近づくと止まって光り（予告）、まっすぐ駆け抜ける。夜叉影はときどき火の玉の輪も撃つ。
func _charger(i: int, t: int, dir: Vector2, d: float, sp: float, delta: float) -> Vector2:
	var p := Params.group(NAMES[t])
	g.e_cd[i] -= delta
	if t == Game.YASHA:
		g.e_aux2[i] -= delta
		if g.e_aux2[i] <= 0.0:
			g.e_aux2[i] = float(p.get("輪の間隔", 4.0))
			var n := int(p.get("輪の数", 14))
			var off := g.rng.randf() * TAU
			for k in n:
				shoot(g.e_pos[i], Vector2.from_angle(off + TAU * k / n), float(p.get("弾の速さ", 80)))
	match g.e_st[i]:
		0:
			if d < float(p.get("突進の距離", 170)) and g.e_cd[i] <= 0.0:
				g.e_st[i] = 1
				g.e_cd[i] = float(p.get("予告秒", 0.7))
				g.e_aux[i] = dir
			return dir * sp
		1:
			if g.e_cd[i] <= 0.0:
				g.e_st[i] = 2
				g.e_cd[i] = float(p.get("突進秒", 0.75))
			return Vector2.ZERO
		2:
			if g.e_cd[i] <= 0.0:
				g.e_st[i] = 0
				g.e_cd[i] = float(p.get("突進の間", 1.5))
			return g.e_aux[i] * float(p.get("突進の速さ", 250))
	return dir * sp


## 呪い師: 0.5秒ごとに、近くの影を速く硬くする。
func update_shamans(delta: float) -> void:
	shaman_t -= delta
	if shaman_t > 0.0:
		return
	shaman_t = 0.5
	var r := Params.sub("影の呪い師", "まじないの半径")
	for i in g.e_pos.size():
		if g.e_type[i] != Game.SHAMAN:
			continue
		for j in g.query(g.e_pos[i], r):
			if j != i and g.e_pos[j].distance_squared_to(g.e_pos[i]) < r * r:
				g.e_buff[j] = 1.0


## 中影の変異「仲間を呼ぶ」と大影の呼び出し。
func summon(pos: Vector2, n: int) -> void:
	for k in n:
		if g.e_pos.size() < int(Params.n("影の上限")):
			g.add_enemy(Game.IMP, pos + Vector2.from_angle(g.rng.randf() * TAU) * 40.0)


## 倒れたときに分かれる（影ぐもと、変異「分かれる」の中影）。
func on_death(t: int, i: int, pos: Vector2) -> void:
	if t == Game.SPIDER:
		for k in int(Params.sub("影ぐも", "分かれる数")):
			g.add_enemy(Game.MITE, pos + Vector2.from_angle(TAU * k / 3.0) * 8.0)
	elif t == Game.ELITE and g.e_mut[i] == 3:
		for k in 4:
			g.add_enemy(Game.IMP, pos + Vector2.from_angle(TAU * k / 4.0) * 12.0)


# ---- 敵の弾 ----

func shoot(from: Vector2, dir: Vector2, speed: float) -> void:
	if eb_pos.size() >= int(Params.n("敵の弾の上限")):
		return
	eb_pos.append(from)
	eb_vel.append(dir * speed * g.bullet_slow())
	eb_life.append(5.0)


func update_bullets(delta: float) -> void:
	var dmg := Params.n("敵の弾のダメージ")
	var i := eb_pos.size() - 1
	while i >= 0:
		eb_pos[i] += eb_vel[i] * delta
		eb_life[i] -= delta
		var hit := eb_pos[i].distance_squared_to(g.p_pos) < pow(Game.PLAYER_R + 3.0, 2.0)
		if hit:
			g.hurt(dmg * g.hp_scale_dmg())
		if hit or eb_life[i] <= 0.0 or g.arsenal.reflect(eb_pos[i]):
			_remove(i)
		i -= 1


func _remove(i: int) -> void:
	var last := eb_pos.size() - 1
	eb_pos[i] = eb_pos[last]
	eb_vel[i] = eb_vel[last]
	eb_life[i] = eb_life[last]
	eb_pos.resize(last)
	eb_vel.resize(last)
	eb_life.resize(last)


## 見張りの目: 近くの敵の弾を1つ消す。
func erase_bullet_near(pos: Vector2, r: float) -> void:
	var best := -1
	var bd := r * r
	for i in eb_pos.size():
		var d2 := eb_pos[i].distance_squared_to(pos)
		if d2 < bd:
			bd = d2
			best = i
	if best >= 0:
		g.burst_px(eb_pos[best], 6, [Color("#5ec8ff"), Color.WHITE], 50.0, 0.4)
		_remove(best)
