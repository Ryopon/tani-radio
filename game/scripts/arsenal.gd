class_name Arsenal
extends RefCounted
## 武器20種の動き。弾・振り・罠・火の場・墨の線・鏡・分身など、武器が世界に出すものもここで持つ。
## ダメージは main の hit_enemy に渡す（印の倍率と状態の掛け合わせは main が掛ける）。

const SHOOTERS := ["word", "arrow", "shuriken", "icicle", "coin"]

var g: Game
var bullets: Array = []
var swings: Array = []
var cds := {}
var swing2_t := -1.0
var swing_flip := 1.0
var lantern_ang := 0.0
var sickle_ang := 0.0
var mirror_ang := 0.0
var traps: Array = []
var zones: Array = []
var trail: Array = []
var trail_cd := 0.0
var shells: Array = []
var bolts: Array = []
var lines: Array = []
var sky_flash := 0.0
var reflect_cd := 0.0


func _init(game: Game) -> void:
	g = game


func reset() -> void:
	bullets.clear()
	swings.clear()
	traps.clear()
	zones.clear()
	trail.clear()
	shells.clear()
	bolts.clear()
	lines.clear()
	cds = {"sword": 0.4, "word": 0.6, "bell": 0.5, "arrow": 0.8, "meteor": 1.0}
	swing2_t = -1.0
	lantern_ang = 0.0
	sickle_ang = 0.0
	mirror_ang = 0.0
	trail_cd = 0.0
	sky_flash = 0.0


func L(key: String) -> int:
	return int(g.lv[key])


func S(key: String) -> Dictionary:
	return Upgrades.stats(key, L(key))


func has_leg(key: String) -> bool:
	return g.legends.has(key)


## 冷めたら true を返し、次の間隔を入れる。
func _ready(key: String, interval: float, delta: float) -> bool:
	var c := float(cds.get(key, interval * 0.5)) - delta
	if c > 0.0:
		cds[key] = c
		return false
	cds[key] = interval * g.interval_mult()
	return true


func count(s: Dictionary) -> int:
	return int(s["数"]) + g.extra_count()


func update(delta: float) -> void:
	reflect_cd = maxf(0.0, reflect_cd - delta)
	_sword(delta)
	if L("word") > 0 and not g.fused:
		_word(delta)
	if L("bell") > 0:
		_bell(delta)
	if L("lantern") > 0:
		_lantern(delta)
	if L("arrow") > 0:
		_arrow(delta)
	if g.awakened.has("word"):
		_meteors(delta)
	if L("shuriken") > 0:
		_shuriken(delta)
	if L("drum") > 0:
		_drum(delta)
	if L("icicle") > 0:
		_icicle(delta)
	if L("whirl") > 0:
		_whirl(delta)
	if L("sickle") > 0:
		_sickle(delta)
	if L("talisman") > 0:
		_talisman(delta)
	if L("firework") > 0:
		_firework(delta)
	if L("fox") > 0:
		_fox(delta)
	if L("hammer") > 0:
		_hammer(delta)
	if L("fan") > 0:
		_fan(delta)
	if L("brush") > 0:
		_brush(delta)
	if L("mirror") > 0:
		_mirror(delta)
	if L("rod") > 0:
		_rod(delta)
	if L("sky") > 0:
		_sky(delta)
	if L("coin") > 0:
		_coin(delta)
	_update_traps(delta)
	_update_zones(delta)
	_update_shells(delta)
	_update_bullets(delta)
	_update_fx(delta)


# ---- 標的 ----

func nearest(from: Vector2, n: int, max_dist: float) -> Array:
	var pairs: Array = []
	var md2 := max_dist * max_dist
	for i in g.e_pos.size():
		var d2 := g.e_pos[i].distance_squared_to(from)
		if d2 <= md2 and g.e_hp[i] > 0.0:
			pairs.append([d2, i])
	pairs.sort_custom(func(a, b): return a[0] < b[0])
	var out: Array = []
	for k in mini(n, pairs.size()):
		out.append(pairs[k][1])
	return out


func random_targets(n: int, max_dist: float) -> Array:
	var near := nearest(g.p_pos, n * 4, max_dist)
	near.shuffle()
	return near.slice(0, n)


func shot(src: String, pos: Vector2, vel: Vector2, dmg: float, extra := {}) -> void:
	var b := {"pos": pos, "vel": vel * g.proj_speed(), "dmg": dmg, "pierce": 0, "hit": {}, "life": 1.2, "src": src}
	b.merge(extra, true)
	b["life"] = float(b["life"]) * g.proj_life()
	b["pierce"] = int(b["pierce"]) + g.pierce_bonus()
	bullets.append(b)


# ---- 大剣 ----

func _sword(delta: float) -> void:
	var m := S("sword")
	if _ready("sword", float(m["間隔"]), delta):
		swing(g.p_pos, g.p_dir, m, 1.0, true)
		_sword_extras(m)
		if has_leg("sword"):
			swing2_t = 0.13
	if swing2_t > 0.0:
		# 伝説「二の太刀」: 少し遅れて、反対向きにもう1回
		swing2_t -= delta
		if swing2_t <= 0.0:
			swing2_t = -1.0
			swing(g.p_pos, g.p_dir, m, 1.0, true)


## 覚醒した大剣は光の三日月を飛ばし、共鳴した剣は振りから光の言葉も放つ。
func _sword_extras(m: Dictionary) -> void:
	var aw := Params.group("覚醒")
	var fuse_m := float(aw.get("共鳴の威力", 2.0)) if g.fused else 1.0
	if g.awakened.has("sword"):
		var sp := float(aw.get("三日月の速さ", 300))
		shot("sword", g.p_pos + g.p_dir * 10.0, g.p_dir * sp, float(m["威力"]) * float(aw.get("三日月の威力", 1.5)) * fuse_m, {"pierce": 999, "life": 0.9, "kind": "crescent", "r": 12.0})
	if g.fused:
		var s := S("word")
		var n := count(s) + 2
		for k in n:
			var dir := g.p_dir.rotated((k - (n - 1) / 2.0) * 0.35)
			shot("word", g.p_pos, dir * Params.sub("言霊の光弾", "弾速"), float(s["威力"]) * fuse_m, {"pierce": int(s["貫通"]) + 1, "life": 1.4, "homing": true, "status": "lit"})


func swing(origin: Vector2, dir: Vector2, m: Dictionary, mult: float, own: bool) -> void:
	var reach := float(m["届く距離"]) * g.area_mult()
	var half := deg_to_rad(float(m["角度"])) * 0.5
	var push := Params.sub("大剣", "押し返し")
	var hits := 0
	for i in g.query(origin, reach + 30.0):
		var off: Vector2 = g.e_pos[i] - origin
		var rr: float = g.rad[g.e_type[i]]
		if off.length() > reach + rr:
			continue
		if absf(dir.angle_to(off)) > half and off.length() > Game.PLAYER_R + rr:
			continue
		g.hit_enemy(i, float(m["威力"]) * mult, off.normalized() * push, true, "sword")
		hits += 1
	if own:
		g.hit_boxes(origin + dir * reach * 0.5, reach * 0.7)
		swing_flip = -swing_flip
	swings.append({"origin": origin, "dir": dir, "reach": reach, "half": half, "t": 0.0, "life": 0.22, "flip": swing_flip, "hits": hits, "own": own})
	g.sfx.play("slash", 0, (-4.0 if hits > 0 else -9.0) - (0.0 if own else 6.0))


# ---- 飛び道具 ----

func _word(delta: float) -> void:
	var s := S("word")
	var c := float(cds.get("word", 0.6)) - delta
	cds["word"] = c
	if c > 0.0:
		return
	var n := count(s)
	var targets := nearest(g.p_pos, n, Params.sub("言霊の光弾", "射程") * g.range_mult())
	if targets.is_empty():
		cds["word"] = 0.15
		return
	var speed := Params.sub("言霊の光弾", "弾速")
	for k in n:
		var ti: int = targets[k % targets.size()]
		var dir := (g.e_pos[ti] - g.p_pos).normalized()
		if k >= targets.size():
			dir = dir.rotated(0.25 * (k - targets.size() + 1))
		shot("word", g.p_pos, dir * speed, float(s["威力"]), {"pierce": int(s["貫通"]), "life": 1.6, "homing": has_leg("word"), "status": "lit" if has_leg("word") else ""})
	g.sfx.play("voice", 0, -10.0)
	cds["word"] = float(s["間隔"]) * g.interval_mult()


func _arrow(delta: float) -> void:
	var s := S("arrow")
	if not _ready("arrow", float(s["間隔"]), delta):
		return
	var n := count(s) * (2 if has_leg("arrow") else 1)
	var speed := Params.sub("星屑の矢", "弾速")
	for k in n:
		var dir := g.p_dir.rotated((k - (n - 1) / 2.0) * 0.12)
		shot("arrow", g.p_pos, dir * speed, float(s["威力"]), {"pierce": int(s["貫通"]), "life": 1.0, "kind": "arrow", "r": 4.0})
	g.sfx.play("voice", 3, -14.0)


## 覚醒した言霊の光弾: 決まった間隔で、追いかける星が上から降りそそぐ。
func _meteors(delta: float) -> void:
	var aw := Params.group("覚醒")
	if not _ready("meteor", float(aw.get("流星の間隔", 1.2)), delta):
		return
	var targets := nearest(g.p_pos, int(aw.get("流星の数", 5)), 260.0 * g.range_mult())
	if targets.is_empty():
		cds["meteor"] = 0.3
		return
	var dmg := float(S("word")["威力"]) * float(aw.get("流星の威力", 3.0)) * (float(aw.get("共鳴の威力", 2.0)) if g.fused else 1.0)
	for ti in targets:
		var from: Vector2 = g.e_pos[ti] + Vector2(g.rng.randf_range(-40, 40), -150)
		shot("word", from, (g.e_pos[ti] - from).normalized() * 320.0, dmg, {"pierce": 1, "life": 1.0, "kind": "star", "r": 7.0, "homing": true})
	g.sfx.play("voice", 6, -12.0)


func _shuriken(delta: float) -> void:
	var s := S("shuriken")
	if not _ready("shuriken", float(s["間隔"]), delta):
		return
	var n := count(s)
	var targets := nearest(g.p_pos, n, 260.0 * g.range_mult())
	for k in n:
		var dir := g.p_dir.rotated(TAU * k / n)
		if k < targets.size():
			dir = (g.e_pos[targets[k]] - g.p_pos).normalized()
		shot("shuriken", g.p_pos, dir * 280.0, float(s["威力"]), {"bounce": int(s["はね"]), "life": 1.3, "kind": "shuriken", "r": 5.0})
	g.sfx.play("slash", 4, -14.0)


func _icicle(delta: float) -> void:
	var s := S("icicle")
	if not _ready("icicle", float(s["間隔"]), delta):
		return
	var n := count(s)
	var targets := random_targets(n, 240.0 * g.range_mult())
	for k in n:
		var dir := g.p_dir.rotated(0.3 * (k - (n - 1) / 2.0))
		if k < targets.size():
			dir = (g.e_pos[targets[k]] - g.p_pos).normalized()
		shot("icicle", g.p_pos, dir * 240.0, float(s["威力"]), {"life": 1.2, "kind": "icicle", "r": 5.0, "status": "freeze", "amt": float(s["凍る秒"])})
	g.sfx.play("bell", 6, -14.0)


func _coin(delta: float) -> void:
	var s := S("coin")
	if not _ready("coin", float(s["間隔"]), delta):
		return
	var digits := str(maxi(g.earn, 1)).length()
	var dmg := float(s["威力"]) * (1.0 + 0.1 * digits) * (float(digits) if has_leg("coin") else 1.0)
	var n := count(s)
	var targets := nearest(g.p_pos, n, 280.0 * g.range_mult())
	for k in n:
		var dir := g.p_dir.rotated(0.2 * (k - (n - 1) / 2.0))
		if k < targets.size():
			dir = (g.e_pos[targets[k]] - g.p_pos).normalized()
		shot("coin", g.p_pos, dir * float(s["弾速"]), dmg, {"life": 1.0, "kind": "coin", "r": 4.0})
	g.sfx.play("pick", 10, -16.0)


func _fan(delta: float) -> void:
	var s := S("fan")
	if not _ready("fan", float(s["間隔"]), delta):
		return
	var n := count(s)
	var half := deg_to_rad(float(s["角度"])) * 0.5
	for k in n:
		var a := -half + 2.0 * half * (k / maxf(1.0, n - 1.0)) + g.rng.randf_range(-0.05, 0.05)
		shot("fan", g.p_pos, g.p_dir.rotated(a) * g.rng.randf_range(190.0, 240.0), float(s["威力"]), {"pierce": 1, "life": 0.45, "kind": "paper", "r": 3.0, "status": "float" if has_leg("fan") else "", "amt": 0.6})
	g.sfx.play("slash", 8, -16.0)


func _whirl(delta: float) -> void:
	var s := S("whirl")
	if not _ready("whirl", float(s["間隔"]), delta):
		return
	var n := count(s)
	for k in n:
		var dir := g.p_dir.rotated(TAU * k / n)
		shot("whirl", g.p_pos + dir * 12.0, dir * 80.0, float(s["威力"]), {"pierce": 9999, "life": float(s["秒"]), "kind": "whirl", "r": float(s["大きさ"]) * g.area_mult(), "rehit": 0.35, "status": "float", "amt": 0.5})


# ---- まわりに効くもの ----

func _bell(delta: float) -> void:
	var s := S("bell")
	if not _ready("bell", float(s["間隔"]), delta):
		return
	var r := float(s["広さ"]) * g.area_mult() * (1.5 if has_leg("bell") else 1.0)
	for i in g.query(g.p_pos, r + 20.0):
		var off: Vector2 = g.e_pos[i] - g.p_pos
		if off.length() < r + g.rad[g.e_type[i]]:
			g.hit_enemy(i, float(s["威力"]), off.normalized() * 30.0, false, "bell", "float" if has_leg("bell") else "", 0.5)
	g.fx.append({"kind": "pring", "pos": g.p_pos, "t": 0.0, "life": 0.3, "r": r, "col": Color("#c8f4ff")})
	g.sfx.play("bell", 0, -12.0)


## 灯籠の火: 火の玉がりょぽんのまわりを回り、触れた影を焼く（同じ影は少し間を空けて）。
func lantern_points() -> PackedVector2Array:
	var out := PackedVector2Array()
	if L("lantern") <= 0:
		return out
	var s := S("lantern")
	var n := count(s) + (2 if has_leg("lantern") else 0)
	for k in n:
		out.append(g.p_pos + Vector2.from_angle(lantern_ang + TAU * k / n) * float(s["回る半径"]) * g.area_mult())
	return out


func _lantern(delta: float) -> void:
	var s := S("lantern")
	lantern_ang += float(s["回る速さ"]) * delta
	var again := Params.sub("灯籠の火", "当たり直し秒")
	for q in lantern_points():
		for i in g.query(q, 24.0):
			if g.e_rh[i] > 0.0:
				continue
			var rr: float = 6.0 + g.rad[g.e_type[i]]
			if g.e_pos[i].distance_squared_to(q) < rr * rr:
				g.e_rh[i] = again
				g.hit_enemy(i, float(s["威力"]), (g.e_pos[i] - g.p_pos).normalized() * 20.0, false, "lantern", "burn" if has_leg("lantern") else "", 3.0)


func sickle_tips() -> Array:
	var out: Array = []
	if L("sickle") <= 0:
		return out
	var s := S("sickle")
	var reach := float(s["届く距離"]) * g.area_mult()
	for k in (2 if has_leg("sickle") else 1):
		out.append(Vector2.from_angle(sickle_ang + PI * k) * reach)
	return out


func _sickle(delta: float) -> void:
	var s := S("sickle")
	sickle_ang += float(s["回る速さ"]) * delta
	for tip in sickle_tips():
		var t: Vector2 = tip
		for k in 4:
			var q: Vector2 = g.p_pos + t * (0.35 + 0.65 * k / 3.0)
			for i in g.query(q, 22.0):
				if g.e_rh2[i] > 0.0:
					continue
				var rr: float = 8.0 + g.rad[g.e_type[i]]
				if g.e_pos[i].distance_squared_to(q) < rr * rr:
					g.e_rh2[i] = 0.35
					g.hit_enemy(i, float(s["威力"]), t.normalized().orthogonal() * 40.0, false, "sickle")


func _sky(delta: float) -> void:
	var s := S("sky")
	sky_flash = maxf(0.0, sky_flash - delta)
	if not _ready("sky", float(s["間隔"]), delta):
		return
	var r := float(s["広さ"]) * g.area_mult()
	for i in g.query(g.p_pos, r):
		if g.e_pos[i].distance_squared_to(g.p_pos) < r * r:
			g.hit_enemy(i, float(s["威力"]), Vector2.ZERO, false, "sky", "lit", float(s["照らす秒"]))
	sky_flash = 0.4
	g.fx.append({"kind": "pring", "pos": g.p_pos, "t": 0.0, "life": 0.4, "r": r, "col": Color("#ffb347")})


func _drum(delta: float) -> void:
	var s := S("drum")
	if not _ready("drum", float(s["間隔"]), delta):
		return
	for ti in random_targets(count(s), 240.0 * g.range_mult()):
		var at: Vector2 = g.e_pos[ti]
		bolts.append({"pos": at, "t": 0.0})
		g.hit_enemy(ti, float(s["威力"]), Vector2.ZERO, true, "drum", "shock", 1.0)
		if has_leg("drum"):
			# 伝説「百雷」: まわりの4体へつながる
			var n := 0
			for j in g.query(at, 80.0):
				if j != ti and n < 4 and g.e_pos[j].distance_squared_to(at) < 6400.0:
					n += 1
					lines.append({"a": at, "b": g.e_pos[j], "t": 0.0, "col": Color("#ffd45c")})
					g.hit_enemy(j, float(s["威力"]) * 0.6, Vector2.ZERO, false, "drum", "shock", 1.0)
	g.sfx.play("strong", 2, -6.0)
	g.shake = maxf(g.shake, 1.5)


func _rod(delta: float) -> void:
	var s := S("rod")
	if not _ready("rod", float(s["間隔"]), delta):
		return
	var reach := float(s["届く距離"]) * g.range_mult()
	var cands: Array = []
	for i in g.e_pos.size():
		var t := g.e_type[i]
		if not has_leg("rod") and (t == Game.BOSS or t == Game.YASHA or t == Game.ELITE):
			continue
		var d := g.e_pos[i].distance_to(g.p_pos)
		if d > 90.0 and d < reach:
			cands.append([d, i])
	cands.sort_custom(func(a, b): return a[0] > b[0])
	for k in mini(count(s), cands.size()):
		var i: int = cands[k][1]
		var to := (g.p_pos - g.e_pos[i]).normalized()
		lines.append({"a": g.p_pos, "b": g.e_pos[i], "t": 0.0, "col": Color("#c8f4ff")})
		g.e_vel[i] += to * (420.0 if g.foes.kb_mult(g.e_type[i]) >= 1.0 else 160.0)
		g.hit_enemy(i, float(s["威力"]), Vector2.ZERO, true, "rod")
		if has_leg("rod"):
			g.e_hook[i] = 1.5


# ---- 置くもの ----

func _talisman(delta: float) -> void:
	var s := S("talisman")
	if not _ready("talisman", float(s["間隔"]), delta):
		return
	if traps.size() < count(s):
		traps.append({"pos": g.p_pos + Vector2(g.rng.randf_range(-6, 6), 6), "life": 20.0})


func _update_traps(delta: float) -> void:
	if traps.is_empty():
		return
	var s := S("talisman") if L("talisman") > 0 else {"威力": 30.0, "広さ": 36.0}
	var keep: Array = []
	for t in traps:
		t["life"] -= delta
		var hit := false
		for i in g.query(t["pos"], 20.0):
			if g.e_pos[i].distance_squared_to(t["pos"]) < pow(10.0 + g.rad[g.e_type[i]], 2.0):
				hit = true
				break
		if hit:
			explode(t["pos"], float(s["広さ"]) * g.area_mult(), float(s["威力"]), "talisman")
			if has_leg("talisman"):
				zones.append({"pos": t["pos"], "r": float(s["広さ"]) * g.area_mult() * 0.8, "life": 2.5, "dmg": float(s["威力"]) * 0.15, "tick": 0.0})
		elif t["life"] > 0.0:
			keep.append(t)
	traps = keep


func _update_zones(delta: float) -> void:
	var keep: Array = []
	for z in zones:
		z["life"] -= delta
		z["tick"] -= delta
		if z["tick"] <= 0.0:
			z["tick"] = 0.25
			var r: float = z["r"]
			for i in g.query(z["pos"], r):
				if g.e_pos[i].distance_squared_to(z["pos"]) < r * r:
					g.hit_enemy(i, z["dmg"], Vector2.ZERO, false, "talisman", "burn", 2.0)
		if z["life"] > 0.0:
			keep.append(z)
	zones = keep


## 弾ける: 円の中の影にまとめて当て、燃やす。
func explode(at: Vector2, r: float, dmg: float, src: String) -> void:
	for i in g.query(at, r + 20.0):
		var off: Vector2 = g.e_pos[i] - at
		if off.length() < r + g.rad[g.e_type[i]]:
			g.hit_enemy(i, dmg, off.normalized() * 80.0, false, src, "burn", 3.0)
	g.fx.append({"kind": "blast", "pos": at, "t": 0.0, "life": 0.35, "r": r})
	g.burst_px(at, 6 if g.calm() else 14, [Color("#ff9a3c"), Color("#ffd45c"), Color.WHITE], 90.0, 0.5, 20.0)
	g.sfx.play("strong", 0, -10.0)


func _firework(delta: float) -> void:
	var s := S("firework")
	if not _ready("firework", float(s["間隔"]), delta):
		return
	var targets := random_targets(count(s), 220.0 * g.range_mult())
	for ti in targets:
		shells.append({"from": g.p_pos, "to": g.e_pos[ti], "t": 0.0, "dur": 0.55, "r": float(s["広さ"]) * g.area_mult(), "dmg": float(s["威力"]), "left": 3 if has_leg("firework") else 1, "gap": 0.0})


func _update_shells(delta: float) -> void:
	var keep: Array = []
	for sh in shells:
		sh["t"] += delta
		if sh["t"] < sh["dur"]:
			keep.append(sh)
			continue
		sh["gap"] -= delta
		if sh["gap"] <= 0.0:
			var jit := Vector2.ZERO if sh.get("n", 0) == 0 else Vector2(g.rng.randf_range(-14, 14), g.rng.randf_range(-14, 14))
			explode(sh["to"] + jit, sh["r"], sh["dmg"], "firework")
			sh["n"] = int(sh.get("n", 0)) + 1
			sh["left"] -= 1
			sh["gap"] = 0.22
		if sh["left"] > 0:
			keep.append(sh)
	shells = keep


func _hammer(delta: float) -> void:
	var s := S("hammer")
	if not _ready("hammer", float(s["間隔"]), delta):
		return
	var at := g.p_pos + g.p_dir * 22.0
	var r := float(s["広さ"]) * g.area_mult()
	for i in g.query(at, r + 20.0):
		var off: Vector2 = g.e_pos[i] - at
		if off.length() < r + g.rad[g.e_type[i]]:
			g.hit_enemy(i, float(s["威力"]), off.normalized() * 160.0, true, "hammer")
	shot("hammer", at, g.p_dir * 220.0, float(s["威力"]) * 0.6, {"pierce": 9999, "life": float(s["衝撃波の秒"]), "kind": "wave", "r": 10.0})
	g.fx.append({"kind": "blast", "pos": at, "t": 0.0, "life": 0.3, "r": r, "col": Color("#d7dde9")})
	g.shake = maxf(g.shake, 3.0)
	g.sfx.play("strong", 0, -4.0)


func _brush(delta: float) -> void:
	var s := S("brush")
	trail_cd -= delta
	if trail_cd <= 0.0:
		trail_cd = 0.06
		if trail.is_empty() or (trail[-1]["pos"] as Vector2).distance_to(g.p_pos) > 5.0:
			trail.append({"pos": g.p_pos + Vector2(0, 8), "t": 0.0})
	var n := int(s["長さ"]) + g.extra_count() * 3
	while trail.size() > n:
		trail.pop_front()
	var again := float(s["当たり直し秒"])
	for p in trail:
		p["t"] += delta
		for i in g.query(p["pos"], 18.0):
			if g.e_rh3[i] > 0.0:
				continue
			if g.e_pos[i].distance_squared_to(p["pos"]) < pow(5.0 + g.rad[g.e_type[i]], 2.0):
				g.e_rh3[i] = again
				g.hit_enemy(i, float(s["威力"]), Vector2.ZERO, false, "brush", "shock" if has_leg("brush") else "", 1.0)
	while not trail.is_empty() and float(trail[0]["t"]) > 3.0:
		trail.pop_front()


# ---- 鏡と分身 ----

func mirror_points() -> PackedVector2Array:
	var out := PackedVector2Array()
	if L("mirror") <= 0:
		return out
	var n := count(S("mirror"))
	for k in n:
		out.append(g.p_pos + Vector2.from_angle(mirror_ang + TAU * k / n) * 34.0)
	return out


func _mirror(delta: float) -> void:
	var s := S("mirror")
	mirror_ang += 2.4 * delta
	if not _ready("mirror", float(s["間隔"]), delta):
		return
	for q in mirror_points():
		_beam(q, s)


func _beam(from: Vector2, s: Dictionary) -> void:
	var t := nearest(from, 1, 300.0 * g.range_mult())
	if t.is_empty():
		return
	var dir := (g.e_pos[t[0]] - from).normalized()
	shot("mirror", from, dir * 420.0, float(s["威力"]), {"pierce": int(s["貫通"]), "life": 0.6, "kind": "beam", "r": 3.0, "status": "lit" if has_leg("mirror") else "", "amt": 2.0})


## 敵の弾が鏡に当たったら、はね返して光線にする。消したら true。
func reflect(pos: Vector2) -> bool:
	if L("mirror") <= 0:
		return false
	for q in mirror_points():
		if q.distance_squared_to(pos) < 100.0:
			if reflect_cd <= 0.0:
				reflect_cd = 0.1
				_beam(q, S("mirror"))
			return true
	return false


func fox_points() -> PackedVector2Array:
	var out := PackedVector2Array()
	if L("fox") <= 0:
		return out
	var n := int(S("fox")["数"]) + (2 if has_leg("fox") else 0)
	for k in n:
		out.append(g.p_pos - g.p_dir.rotated((k - (n - 1) / 2.0) * 0.9) * 24.0)
	return out


## 狐の面: 分身が大剣を振り、飛び道具を1つずつ撃つ（威力は倍率ぶん）。
func _fox(delta: float) -> void:
	var s := S("fox")
	if not _ready("fox", float(s["間隔"]), delta):
		return
	var ratio := float(s["威力"])
	for q in fox_points():
		var t := nearest(q, 1, 260.0)
		var dir := g.p_dir if t.is_empty() else (g.e_pos[t[0]] - q).normalized()
		swing(q, dir, S("sword"), ratio, false)
		for w in SHOOTERS:
			if L(w) > 0:
				shot(w, q, dir * 280.0, float(S(w)["威力"]) * ratio, {"life": 1.0, "kind": "fox", "r": 4.0})


# ---- 弾の動き ----

func _update_bullets(delta: float) -> void:
	var base_r := Params.sub("言霊の光弾", "半径")
	var keep: Array = []
	var now := g.time_s
	for b in bullets:
		if b.get("homing", false):
			# 伝説「追尾」: 近くの影へ向きを少しずつ曲げる
			var best_i := -1
			var best_d := 140.0 * 140.0
			for j in g.query(b["pos"], 140.0):
				var d2: float = g.e_pos[j].distance_squared_to(b["pos"])
				if d2 < best_d and g.e_hp[j] > 0.0:
					best_d = d2
					best_i = j
			if best_i != -1:
				var v: Vector2 = b["vel"]
				var turn := clampf(v.angle_to(g.e_pos[best_i] - b["pos"]), -6.0 * delta, 6.0 * delta)
				b["vel"] = v.rotated(turn)
		if b.get("kind", "") == "whirl" and has_leg("whirl"):
			# 伝説「大嵐」: まわりの影を吸い込む
			var pr: float = float(b["r"]) * 2.5
			for j in g.query(b["pos"], pr):
				var off: Vector2 = b["pos"] - g.e_pos[j]
				if off.length_squared() < pr * pr:
					g.e_vel[j] += off.normalized() * 300.0 * delta * g.foes.kb_mult(g.e_type[j])
		b["pos"] += b["vel"] * delta
		b["life"] -= delta
		var br: float = b.get("r", base_r)
		if b["src"] in ["word", "arrow", "hammer"]:
			g.hit_boxes(b["pos"], br)
		var rehit: float = b.get("rehit", 0.0)
		for j in g.query(b["pos"], br + 30.0):
			if g.e_hp[j] <= 0.0:
				continue
			if b["hit"].has(j) and (rehit <= 0.0 or now - float(b["hit"][j]) < rehit):
				continue
			var rr: float = br + g.rad[g.e_type[j]]
			if g.e_pos[j].distance_squared_to(b["pos"]) < rr * rr:
				g.hit_enemy(j, float(b["dmg"]), b["vel"].normalized() * 40.0, rehit <= 0.0, b["src"], b.get("status", ""), b.get("amt", 2.0))
				b["hit"][j] = now
				if int(b.get("bounce", 0)) > 0:
					# 手裏剣: 次の影へはねる
					var nxt := -1
					var nd := 130.0 * 130.0
					for q in g.query(b["pos"], 130.0):
						var d2: float = g.e_pos[q].distance_squared_to(b["pos"])
						if q != j and not b["hit"].has(q) and d2 < nd and g.e_hp[q] > 0.0:
							nd = d2
							nxt = q
					if nxt >= 0:
						b["bounce"] = int(b["bounce"]) - 1
						b["vel"] = (g.e_pos[nxt] - b["pos"]).normalized() * (b["vel"] as Vector2).length()
						b["life"] = maxf(float(b["life"]), 0.5)
						if has_leg("shuriken"):
							b["dmg"] = float(b["dmg"]) * 1.3
						break
				b["pierce"] = int(b["pierce"]) - 1
				if b["pierce"] < 0:
					b["life"] = 0.0
					break
		if b["life"] > 0.0:
			keep.append(b)
	bullets = keep


func _update_fx(delta: float) -> void:
	var ks: Array = []
	for s in swings:
		s["t"] += delta
		if s["t"] < s["life"]:
			ks.append(s)
	swings = ks
	var kb: Array = []
	for b in bolts:
		b["t"] += delta
		if b["t"] < 0.25:
			kb.append(b)
	bolts = kb
	var kl: Array = []
	for l in lines:
		l["t"] += delta
		if l["t"] < 0.2:
			kl.append(l)
	lines = kl
