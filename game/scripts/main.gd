class_name Game
extends Node2D
## 試作のゲーム全体。状態はここに持ち、絵は WorldView、文字とボタンは Hud が描く。
## ノイズは数百体になるので、1体ずつノードにせず配列で持ち、格子で近いものだけを調べる。

enum State { TITLE, PLAY, LEVELUP, PAUSED, RESULT }

const ZAZA := 0
const BOSS := 1
const CELL := 32.0
const GRID_W := 48
const PLAYER_R := 11.0
const MUI_R := 8.0

var state: int = State.TITLE
var time_s := 0.0
var hitstop := 0.0
var shake := 0.0
var rng := RandomNumberGenerator.new()
var debug_invincible := false
var autoplay := false
var autoplay_log := 0.0
var stress := false

# りょぽん
var p_pos := Vector2.ZERO
var p_dir := Vector2.RIGHT
var p_hp := 100.0
var p_max_hp := 100.0
var p_inv := 0.0
var p_face := "neutral"
var p_face_t := 0.0
var p_walk := 0.0
var level := 1
var xp := 0
var xp_need := 7
var pending_levelups := 0
var kills := 0
var lv := {}
var options: Array = []

# 武器
var voice_cd := 0.6
var mic_cd := 1.0
var bullets: Array = []
var swings: Array = []

# ノイズ
var e_pos := PackedVector2Array()
var e_vel := PackedVector2Array()
var e_hp := PackedFloat32Array()
var e_max := PackedFloat32Array()
var e_type := PackedInt32Array()
var e_flash := PackedFloat32Array()
var e_cd := PackedFloat32Array()
var grid_origin := Vector2.ZERO
var cell_of := PackedInt32Array()
var cell_start := PackedInt32Array()
var cell_fill := PackedInt32Array()
var cell_items := PackedInt32Array()
var rad := PackedFloat32Array([9.0, 28.0])
var spd := PackedFloat32Array([46.0, 30.0])
var frame_no := 0
var spawn_cd := 0.0
var boss_spawned := false

# 電波のかけら
var g_pos := PackedVector2Array()
var g_fly := PackedByteArray()

# 演出
var fx: Array = []

# むいちゃん
var m_pos := Vector2(-18, 8)
var m_hist := PackedVector2Array()
var m_hist_i := 0
var m_gauge := 0.0
var m_ready := false
var m_face := "neutral"
var m_face_t := 0.0
var m_bubble := ""
var m_bubble_t := 0.0
var m_hop := 0.0
var m_jump := 0.0
var laugh_t := 0.0

# タッチのスティック
var stick_index := -1
var stick_origin := Vector2.ZERO
var stick_vec := Vector2.ZERO
const STICK_R := 48.0

var font: Font
var view: WorldView
var cam: Camera2D
var hud: Hud


func _ready() -> void:
	rng.randomize()
	Params.load_all()
	_setup_input()
	_setup_font()
	cam = Camera2D.new()
	add_child(cam)
	view = WorldView.new()
	view.g = self
	add_child(view)
	hud = Hud.new()
	hud.g = self
	add_child(hud)
	_reset()
	hud.show_title()
	# 確かめる用: godot --headless --path game -- --autoplay で、ひとりでに遊ぶ
	if "--autoplay" in OS.get_cmdline_user_args():
		autoplay = true
		debug_invincible = "--invincible" in OS.get_cmdline_user_args()
		stress = "--stress" in OS.get_cmdline_user_args()
		start_game()


# ---- 準備 ----

func _setup_input() -> void:
	_add_action("move_left", [KEY_A, KEY_LEFT], [JOY_BUTTON_DPAD_LEFT], JOY_AXIS_LEFT_X, -1.0)
	_add_action("move_right", [KEY_D, KEY_RIGHT], [JOY_BUTTON_DPAD_RIGHT], JOY_AXIS_LEFT_X, 1.0)
	_add_action("move_up", [KEY_W, KEY_UP], [JOY_BUTTON_DPAD_UP], JOY_AXIS_LEFT_Y, -1.0)
	_add_action("move_down", [KEY_S, KEY_DOWN], [JOY_BUTTON_DPAD_DOWN], JOY_AXIS_LEFT_Y, 1.0)
	_add_action("poke", [KEY_SPACE, KEY_Z], [JOY_BUTTON_A], -1, 0.0)
	_add_action("pause", [KEY_ESCAPE, KEY_P], [JOY_BUTTON_START], -1, 0.0)


func _add_action(action: String, keys: Array, buttons: Array, axis: int, axis_value: float) -> void:
	if not InputMap.has_action(action):
		InputMap.add_action(action, 0.25)
	for k in keys:
		var e := InputEventKey.new()
		e.physical_keycode = k
		InputMap.action_add_event(action, e)
	for b in buttons:
		var j := InputEventJoypadButton.new()
		j.button_index = b
		InputMap.action_add_event(action, j)
	if axis >= 0:
		var m := InputEventJoypadMotion.new()
		m.axis = axis
		m.axis_value = axis_value
		InputMap.action_add_event(action, m)


## fonts/ に置いた M PLUS Rounded 1c の分割ファイルを、つないで1つの書体にする（tools/game-font.mjs）。
func _setup_font() -> void:
	var f := FileAccess.open("res://fonts/list.json", FileAccess.READ)
	if f == null:
		return
	var names: Variant = JSON.parse_string(f.get_as_text())
	if not names is Array:
		return
	var fonts: Array[Font] = []
	for nm in names:
		var res: Variant = load("res://fonts/" + str(nm))
		if res is Font:
			fonts.append(res)
	if fonts.is_empty():
		return
	var font := FontVariation.new()
	font.base_font = fonts[0]
	font.fallbacks = fonts.slice(1)
	self.font = font
	ThemeDB.fallback_font = font


func _reset() -> void:
	time_s = 0.0
	hitstop = 0.0
	shake = 0.0
	p_pos = Vector2.ZERO
	p_dir = Vector2.RIGHT
	p_max_hp = Params.n("最大HP")
	p_hp = p_max_hp
	p_inv = 0.0
	p_face = "neutral"
	p_face_t = 0.0
	level = 1
	xp = 0
	xp_need = _xp_for(level)
	pending_levelups = 0
	kills = 0
	lv = {"voice": 1, "mic": 0, "volume": 0, "fast": 0, "antenna": 0, "sneaker": 0, "breakfast": 0}
	voice_cd = 0.6
	mic_cd = 1.0
	bullets.clear()
	swings.clear()
	e_pos.clear()
	e_vel.clear()
	e_hp.clear()
	e_max.clear()
	e_type.clear()
	e_flash.clear()
	e_cd.clear()
	spawn_cd = 0.3
	boss_spawned = false
	g_pos.clear()
	g_fly.clear()
	fx.clear()
	m_pos = Vector2(-18, 8)
	var n := int(Params.sub("むい", "追従の遅れフレーム"))
	m_hist.resize(maxi(n, 1))
	m_hist.fill(m_pos)
	m_hist_i = 0
	m_gauge = 0.0
	m_ready = false
	m_face = "neutral"
	m_face_t = 0.0
	m_bubble = ""
	m_bubble_t = 0.0
	laugh_t = 0.0
	stick_index = -1
	stick_vec = Vector2.ZERO


func start_game() -> void:
	_reset()
	state = State.PLAY
	hud.show_play()


func _xp_for(l: int) -> int:
	return int(Params.n("必要経験値の基本値") + l * Params.n("必要経験値の伸び"))


# ---- 毎フレーム ----

func _process(delta: float) -> void:
	delta = minf(delta, 1.0 / 30.0)
	if autoplay:
		_autoplay(delta)
	_update_fx(delta)
	if state == State.PLAY:
		if Input.is_action_just_pressed("poke"):
			poke()
		if Input.is_action_just_pressed("pause"):
			pause()
		elif hitstop > 0.0:
			hitstop -= delta
		else:
			_step(delta)
	elif state == State.PAUSED and Input.is_action_just_pressed("pause"):
		resume()
	shake = maxf(0.0, shake - delta * 40.0)
	cam.position = p_pos
	if Params.flag("画面のゆれ") and shake > 0.0:
		cam.offset = Vector2(rng.randf_range(-1, 1), rng.randf_range(-1, 1)) * shake
	else:
		cam.offset = Vector2.ZERO
	view.refresh()
	hud.refresh()


func _step(delta: float) -> void:
	time_s += delta
	frame_no += 1
	_cache_params()
	_move_player(delta)
	_update_mui(delta)
	_spawn(delta)
	_rebuild_grid()
	_move_enemies(delta)
	_weapons(delta)
	_update_bullets(delta)
	_update_swings(delta)
	_update_gems(delta)
	_contact_damage()
	_cleanup_dead()
	p_inv = maxf(0.0, p_inv - delta)
	laugh_t = maxf(0.0, laugh_t - delta)
	p_face_t -= delta
	if p_face_t <= 0.0:
		p_face = "neutral"
	if p_hp <= 0.0:
		_end(false)
	elif time_s >= Params.n("試作の長さ秒"):
		_end(true)
	elif pending_levelups > 0:
		_open_levelup()


# ---- りょぽん ----

func _move_player(delta: float) -> void:
	var v := Input.get_vector("move_left", "move_right", "move_up", "move_down")
	if stick_index != -1:
		v = stick_vec
	var speed := Params.n("移動速度") * (1.0 + 0.1 * int(lv["sneaker"]))
	p_pos += v * speed * delta
	if v.length() > 0.2:
		p_dir = v.normalized()
		p_walk += delta * 12.0


func _set_face(face: String, t: float) -> void:
	p_face = face
	p_face_t = t


## 電波強度。近いほど強く、近距離の半径の内側で最大、遠距離の半径で1倍。
func signal_mult(dist: float) -> float:
	var near := Params.n("近距離の半径")
	var far := Params.n("遠距離の半径")
	var top := Params.n("近距離の威力倍率")
	if dist <= near:
		return top
	if dist >= far:
		return 1.0
	return lerpf(top, 1.0, (dist - near) / (far - near))


# ---- ノイズ ----

func _radius(t: int) -> float:
	return rad[t]


## 毎フレーム何百回も読む値は、フレームの頭で写しておく（辞書を引く回数を減らす）。
func _cache_params() -> void:
	rad[ZAZA] = Params.sub("ザザ", "半径")
	rad[BOSS] = Params.sub("大ザザ", "半径")
	spd[ZAZA] = Params.sub("ザザ", "速さ")
	spd[BOSS] = Params.sub("大ザザ", "速さ")


func _spawn(delta: float) -> void:
	spawn_cd -= delta
	if not boss_spawned and time_s >= Params.sub("大ザザ", "出る秒"):
		boss_spawned = true
		_add_enemy(BOSS, _spawn_point())
		hud.announce("大ザザが来た")
	if spawn_cd > 0.0:
		return
	var row := _spawn_row()
	spawn_cd = float(row.get("間隔", 1.0))
	var cap := int(Params.n("ザザの上限"))
	var count := int(row.get("一度に", 1))
	if stress:
		count = cap
	for i in count:
		if e_pos.size() >= cap:
			break
		_add_enemy(ZAZA, _spawn_point())


func _spawn_row() -> Dictionary:
	var rows: Variant = Params.data.get("出現", [])
	var pick: Dictionary = {}
	if rows is Array:
		for r in rows:
			if r is Dictionary and float(r.get("秒", 0)) <= time_s:
				pick = r
	return pick


func _spawn_point() -> Vector2:
	var size := get_viewport_rect().size
	var dist := size.length() * 0.5 + 30.0
	return p_pos + Vector2.from_angle(rng.randf() * TAU) * dist


func _add_enemy(t: int, pos: Vector2) -> void:
	var hp := Params.sub("大ザザ" if t == BOSS else "ザザ", "HP")
	e_pos.append(pos)
	e_vel.append(Vector2.ZERO)
	e_hp.append(hp)
	e_max.append(hp)
	e_type.append(t)
	e_flash.append(0.0)
	e_cd.append(Params.sub("大ザザ", "呼ぶ間隔"))


## 格子はりょぽんを中心にした GRID_W × GRID_W 升。外にいるノイズは端の升に入れる（距離は呼ぶ側で確かめる）。
## 毎フレーム数え上げで並べ直す（辞書を使わない）。
func _cell_xy(pos: Vector2) -> Vector2i:
	return Vector2i(clampi(floori((pos.x - grid_origin.x) / CELL), 0, GRID_W - 1), clampi(floori((pos.y - grid_origin.y) / CELL), 0, GRID_W - 1))


func _rebuild_grid() -> void:
	grid_origin = p_pos - Vector2(GRID_W, GRID_W) * CELL * 0.5
	var n := e_pos.size()
	var cells := GRID_W * GRID_W
	cell_of.resize(n)
	cell_start.resize(cells + 1)
	cell_start.fill(0)
	for i in n:
		var c := _cell_xy(e_pos[i])
		var k := c.y * GRID_W + c.x
		cell_of[i] = k
		cell_start[k + 1] += 1
	for k in cells:
		cell_start[k + 1] += cell_start[k]
	cell_fill = cell_start.duplicate()
	cell_items.resize(n)
	for i in n:
		var k := cell_of[i]
		cell_items[cell_fill[k]] = i
		cell_fill[k] += 1


## pos から radius 以内にいそうなノイズの番号（格子で絞るだけなので、距離は呼ぶ側で確かめる）。
func query(pos: Vector2, radius: float) -> PackedInt32Array:
	var out := PackedInt32Array()
	var a := _cell_xy(pos - Vector2(radius, radius))
	var b := _cell_xy(pos + Vector2(radius, radius))
	for cy in range(a.y, b.y + 1):
		for cx in range(a.x, b.x + 1):
			var k := cy * GRID_W + cx
			for q in range(cell_start[k], cell_start[k + 1]):
				out.append(cell_items[q])
	return out


func _move_enemies(delta: float) -> void:
	var boss_summons: Array = []
	var parity := frame_no % 3
	for i in e_pos.size():
		var t := e_type[i]
		var pos := e_pos[i]
		var to := p_pos - pos
		var d := to.length()
		var dir := to / d if d > 0.01 else Vector2.ZERO
		var v := dir * spd[t] + e_vel[i]
		if e_vel[i] != Vector2.ZERO:
			e_vel[i] = e_vel[i].move_toward(Vector2.ZERO, 900.0 * delta)
		var push := Vector2.ZERO
		# 重なりをほどく。重いので、3分の1ずつ順番のフレームで行い、そのぶん強めに押す
		if t == ZAZA and i % 3 == parity:
			var r := rad[t]
			var c := _cell_xy(pos)
			for cy in range(maxi(c.y - 1, 0), mini(c.y + 2, GRID_W)):
				for cx in range(maxi(c.x - 1, 0), mini(c.x + 2, GRID_W)):
					var k := cy * GRID_W + cx
					for q in range(cell_start[k], cell_start[k + 1]):
						var j := cell_items[q]
						if j == i:
							continue
						var off: Vector2 = pos - e_pos[j]
						var dd := off.length_squared()
						var rr: float = r + rad[e_type[j]]
						if dd < rr * rr and dd > 0.0001:
							var dl := sqrt(dd)
							push += off / dl * (rr - dl)
		e_pos[i] = pos + v * delta + push * 0.6
		if e_flash[i] > 0.0:
			e_flash[i] = maxf(0.0, e_flash[i] - delta)
		if t == BOSS:
			e_cd[i] -= delta
			if e_cd[i] <= 0.0:
				e_cd[i] = Params.sub("大ザザ", "呼ぶ間隔")
				boss_summons.append(e_pos[i])
	for bp in boss_summons:
		for k in int(Params.sub("大ザザ", "呼ぶ数")):
			if e_pos.size() < int(Params.n("ザザの上限")):
				_add_enemy(ZAZA, bp + Vector2.from_angle(rng.randf() * TAU) * 40.0)


func hit_enemy(i: int, base: float, kb: Vector2) -> void:
	if e_hp[i] <= 0.0:
		return
	var mult := signal_mult(e_pos[i].distance_to(p_pos))
	var dmg := base * (1.0 + 0.1 * int(lv["volume"])) * mult
	e_hp[i] -= dmg
	e_flash[i] = 0.08
	var strong := mult >= Params.n("近距離の威力倍率") - 0.01
	if e_type[i] == BOSS:
		e_vel[i] += kb * 0.1
		if strong and dmg >= 20.0:
			hitstop = maxf(hitstop, Params.sub("ヒットストップ", "ボスへの強打"))
	else:
		e_vel[i] += kb
	fx.append({"kind": "hit", "pos": e_pos[i], "t": 0.0, "life": 0.14 if strong else 0.1, "strong": strong})


func _cleanup_dead() -> void:
	var dead: Array[int] = []
	for i in e_pos.size():
		if e_hp[i] <= 0.0:
			dead.append(i)
	if dead.is_empty():
		return
	var near := Params.n("近距離の半径")
	for i in dead:
		kills += 1
		var pos := e_pos[i]
		if e_type[i] == BOSS:
			for k in int(Params.sub("大ザザ", "落とすかけら")):
				_drop_gem(pos + Vector2.from_angle(rng.randf() * TAU) * rng.randf_range(4.0, 46.0))
			fx.append({"kind": "boom", "pos": pos, "t": 0.0, "life": 0.6})
			hitstop = maxf(hitstop, Params.sub("ヒットストップ", "ボス撃破"))
			shake = 8.0
			hud.announce("大ザザを晴らした！")
		else:
			_drop_gem(pos)
			fx.append({"kind": "pop", "pos": pos, "t": 0.0, "life": 0.18})
		if pos.distance_to(p_pos) <= near:
			_add_gauge(Params.sub("むい", "近距離撃破のきもち"))
	dead.reverse()
	for i in dead:
		var last := e_pos.size() - 1
		e_pos[i] = e_pos[last]
		e_vel[i] = e_vel[last]
		e_hp[i] = e_hp[last]
		e_max[i] = e_max[last]
		e_type[i] = e_type[last]
		e_flash[i] = e_flash[last]
		e_cd[i] = e_cd[last]
		e_pos.resize(last)
		e_vel.resize(last)
		e_hp.resize(last)
		e_max.resize(last)
		e_type.resize(last)
		e_flash.resize(last)
		e_cd.resize(last)


func _contact_damage() -> void:
	if p_inv > 0.0 or debug_invincible:
		return
	for i in query(p_pos, PLAYER_R + 32.0):
		var t: int = e_type[i]
		var rr := PLAYER_R + _radius(t)
		if e_pos[i].distance_squared_to(p_pos) < rr * rr:
			p_hp -= Params.sub("大ザザ" if t == BOSS else "ザザ", "接触ダメージ")
			p_inv = Params.n("被弾後の無敵秒")
			_set_face("cry", 0.6)
			shake = 5.0
			hitstop = maxf(hitstop, Params.sub("ヒットストップ", "被弾"))
			return


# ---- 武器 ----

func _interval_mult() -> float:
	var m := 1.0 - 0.08 * int(lv["fast"])
	if laugh_t > 0.0:
		m *= 1.0 - Params.sub("むい", "笑いの間隔短縮")
	return m


func _weapons(delta: float) -> void:
	voice_cd -= delta
	if voice_cd <= 0.0:
		var s := Upgrades.voice_stats(int(lv["voice"]))
		var targets := _nearest(int(s["数"]), Params.sub("おはようボイス", "射程"))
		if targets.is_empty():
			voice_cd = 0.15
		else:
			var speed := Params.sub("おはようボイス", "弾速")
			for k in int(s["数"]):
				var ti: int = targets[k % targets.size()]
				var dir := (e_pos[ti] - p_pos).normalized()
				if k >= targets.size():
					dir = dir.rotated(0.25 * (k - targets.size() + 1))
				bullets.append({"pos": p_pos, "vel": dir * speed, "dmg": s["威力"], "pierce": s["貫通"], "hit": {}, "life": 1.6})
			voice_cd = float(s["間隔"]) * _interval_mult()
	if int(lv["mic"]) > 0:
		mic_cd -= delta
		if mic_cd <= 0.0:
			var m := Upgrades.mic_stats(int(lv["mic"]))
			_swing(m)
			mic_cd = float(m["間隔"]) * _interval_mult()


func _nearest(count: int, max_dist: float) -> Array:
	var pairs: Array = []
	var md2 := max_dist * max_dist
	for i in e_pos.size():
		var d2 := e_pos[i].distance_squared_to(p_pos)
		if d2 <= md2:
			pairs.append([d2, i])
	pairs.sort_custom(func(a, b): return a[0] < b[0])
	var out: Array = []
	for k in mini(count, pairs.size()):
		out.append(pairs[k][1])
	return out


func _swing(m: Dictionary) -> void:
	var reach := float(m["届く距離"])
	var half := deg_to_rad(float(m["角度"])) * 0.5
	var push := Params.sub("マイクスイング", "押し返し")
	for i in query(p_pos, reach + 30.0):
		var off: Vector2 = e_pos[i] - p_pos
		if off.length() > reach + _radius(e_type[i]):
			continue
		if absf(p_dir.angle_to(off)) > half and off.length() > PLAYER_R + _radius(e_type[i]):
			continue
		hit_enemy(i, float(m["威力"]), off.normalized() * push)
	swings.append({"dir": p_dir, "reach": reach, "half": half, "t": 0.0, "life": 0.18})


func _update_bullets(delta: float) -> void:
	var r := Params.sub("おはようボイス", "半径")
	var keep: Array = []
	for b in bullets:
		b["pos"] += b["vel"] * delta
		b["life"] -= delta
		for j in query(b["pos"], r + 30.0):
			if e_hp[j] <= 0.0 or b["hit"].has(j):
				continue
			var rr := r + _radius(e_type[j])
			if e_pos[j].distance_squared_to(b["pos"]) < rr * rr:
				hit_enemy(j, float(b["dmg"]), b["vel"].normalized() * 40.0)
				b["hit"][j] = true
				b["pierce"] -= 1
				if b["pierce"] < 0:
					b["life"] = 0.0
					break
		if b["life"] > 0.0:
			keep.append(b)
	bullets = keep


func _update_swings(delta: float) -> void:
	var keep: Array = []
	for s in swings:
		s["t"] += delta
		if s["t"] < s["life"]:
			keep.append(s)
	swings = keep


# ---- 電波のかけら ----

func _drop_gem(pos: Vector2) -> void:
	g_pos.append(pos)
	g_fly.append(0)


func _update_gems(delta: float) -> void:
	var magnet := Params.n("拾う半径") * (1.0 + 0.3 * int(lv["antenna"]))
	var speed := Params.n("かけらの飛ぶ速さ")
	var i := g_pos.size() - 1
	while i >= 0:
		var gp := g_pos[i]
		var got := false
		if g_fly[i] == 1 or gp.distance_to(p_pos) < magnet:
			g_fly[i] = 1
			gp = gp.move_toward(p_pos, speed * delta)
			g_pos[i] = gp
		if gp.distance_to(p_pos) < PLAYER_R + 2.0 or gp.distance_to(m_pos) < MUI_R + 4.0:
			got = true
		if got:
			g_pos.remove_at(i)
			g_fly.remove_at(i)
			_collect_gem()
		i -= 1


func _collect_gem() -> void:
	xp += 1
	_add_gauge(Params.sub("むい", "かけら1つのきもち"))
	while xp >= xp_need:
		xp -= xp_need
		level += 1
		xp_need = _xp_for(level)
		pending_levelups += 1


# ---- レベルアップ ----

func _open_levelup() -> void:
	var cands := Upgrades.candidates(lv)
	cands.shuffle()
	options = cands.slice(0, 3)
	if options.is_empty():
		pending_levelups = 0
		p_hp = minf(p_max_hp, p_hp + 30.0)
		return
	state = State.LEVELUP
	_set_face("smile", 1.0)
	hud.show_levelup(options)


func choose(index: int) -> void:
	if state != State.LEVELUP or index < 0 or index >= options.size():
		return
	var key: String = options[index]
	lv[key] = int(lv[key]) + 1
	if key == "breakfast":
		p_max_hp += 20.0
		p_hp = minf(p_max_hp, p_hp + 20.0)
	pending_levelups -= 1
	if pending_levelups > 0:
		_open_levelup()
	else:
		state = State.PLAY
		hud.show_play()


# ---- むいちゃん ----

func _add_gauge(v: float) -> void:
	if m_ready:
		return
	m_gauge += v
	if m_gauge >= Params.sub("むい", "ゲージ満タン"):
		m_gauge = Params.sub("むい", "ゲージ満タン")
		m_ready = true
		_say("（いけるよ！）", 1.4)


func _say(text: String, t: float) -> void:
	m_bubble = text
	m_bubble_t = t


func _update_mui(delta: float) -> void:
	m_hist[m_hist_i] = p_pos
	m_hist_i = (m_hist_i + 1) % m_hist.size()
	var target := m_hist[m_hist_i] + Vector2(-6, 6)
	# 近くのかけらを拾いに跳ねていく（りょぽんから離れすぎない範囲で）
	var reach := Params.sub("むい", "拾いに行く半径")
	var best := -1
	var best_d := reach
	for k in g_pos.size():
		var d := g_pos[k].distance_to(m_pos)
		if d < best_d and g_pos[k].distance_to(p_pos) < 150.0:
			best_d = d
			best = k
	if best != -1:
		target = g_pos[best]
	var speed := Params.n("移動速度") * 1.3
	var to := target - m_pos
	if best == -1 and m_pos.distance_to(p_pos) < 24.0 and to.length() < 30.0:
		to = Vector2.ZERO
	if to.length() > 1.0:
		m_pos += to.normalized() * minf(to.length(), speed * delta)
		m_hop += delta * 14.0
	m_jump = maxf(0.0, m_jump - delta * 3.0)
	m_bubble_t -= delta
	m_face_t -= delta
	if m_ready:
		var near_count := 0
		var r := Params.sub("むい", "驚きの半径")
		for i in query(p_pos, r):
			if e_pos[i].distance_squared_to(p_pos) < r * r:
				near_count += 1
		m_face = "surprise" if near_count >= int(Params.sub("むい", "驚きの数")) else "smile"
	elif m_face_t <= 0.0:
		m_face = "neutral"


func poke() -> void:
	if state != State.PLAY:
		return
	m_jump = 1.0
	if not m_ready:
		_say("（まだだよ）", 0.9)
		return
	var used := m_face
	if used == "surprise":
		var r := Params.sub("むい", "驚きの効果半径")
		var dmg := Params.sub("むい", "驚きの威力")
		var push := Params.sub("むい", "驚きの押し返し")
		for i in query(p_pos, r):
			var off: Vector2 = e_pos[i] - p_pos
			if off.length() < r:
				hit_enemy(i, dmg, off.normalized() * push)
		fx.append({"kind": "wave", "pos": p_pos, "t": 0.0, "life": 0.35, "r": r})
		_say("（わっ！）", 1.2)
	else:
		laugh_t = Params.sub("むい", "笑いの秒")
		fx.append({"kind": "notes", "pos": m_pos, "t": 0.0, "life": 0.8})
		_say("（あはは！）", 1.2)
	m_face = used
	m_face_t = 1.2
	m_gauge = 0.0
	m_ready = false
	hitstop = maxf(hitstop, Params.sub("ヒットストップ", "つつき"))


# ---- 演出 ----

func _update_fx(delta: float) -> void:
	var keep: Array = []
	for f in fx:
		f["t"] += delta
		if f["t"] < f["life"]:
			keep.append(f)
	fx = keep


# ---- 一時停止と終わり ----

func pause() -> void:
	if state != State.PLAY:
		return
	state = State.PAUSED
	stick_index = -1
	stick_vec = Vector2.ZERO
	hud.show_pause()


func resume() -> void:
	if state != State.PAUSED:
		return
	state = State.PLAY
	hud.show_play()


func to_title() -> void:
	_reset()
	state = State.TITLE
	hud.show_title()


func _end(cleared: bool) -> void:
	state = State.RESULT
	stick_index = -1
	stick_vec = Vector2.ZERO
	if not cleared:
		_set_face("void", 99.0)
	hud.show_result(cleared, time_s, level, listeners())


## スコアはリスナー数として見せる（晴らしたぶん聴いてくれる人が増えた、という言い方）。
func listeners() -> int:
	return kills * 3 + level * 20 + int(time_s)


func _notification(what: int) -> void:
	if what == NOTIFICATION_APPLICATION_FOCUS_OUT:
		pause()


func _autoplay(delta: float) -> void:
	if state == State.LEVELUP:
		choose(0)
	elif state == State.PAUSED:
		resume()
	elif state == State.RESULT:
		print("autoplay end: time=%.1f level=%d kills=%d hp=%.0f" % [time_s, level, kills, p_hp])
		get_tree().quit()
		return
	if state != State.PLAY:
		return
	if m_ready:
		poke()
	stick_index = 99
	stick_vec = Vector2.from_angle(time_s * 0.7)
	autoplay_log += delta
	if autoplay_log >= 10.0:
		autoplay_log = 0.0
		print("t=%.0f level=%d kills=%d noise=%d hp=%.0f fps=%d" % [time_s, level, kills, e_pos.size(), p_hp, Engine.get_frames_per_second()])


# ---- 入力（タッチとデバッグ） ----

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventScreenTouch:
		var st := event as InputEventScreenTouch
		if st.pressed:
			if state != State.PLAY:
				return
			var world := get_viewport().get_canvas_transform().affine_inverse() * st.position
			if world.distance_to(m_pos) < 28.0:
				poke()
				return
			if stick_index == -1:
				stick_index = st.index
				stick_origin = st.position
				stick_vec = Vector2.ZERO
		elif st.index == stick_index:
			stick_index = -1
			stick_vec = Vector2.ZERO
	elif event is InputEventScreenDrag:
		var sd := event as InputEventScreenDrag
		if sd.index != stick_index:
			return
		var off := sd.position - stick_origin
		if off.length() > STICK_R:
			stick_origin = sd.position - off.normalized() * STICK_R
			off = sd.position - stick_origin
		stick_vec = off / STICK_R
	elif event is InputEventKey and event.is_pressed() and not event.is_echo():
		match (event as InputEventKey).physical_keycode:
			KEY_F1:
				debug_invincible = not debug_invincible
				hud.announce("無敵 " + ("オン" if debug_invincible else "オフ"))
			KEY_F2:
				time_s += 30.0
				hud.announce("30秒すすめた")
			KEY_F3:
				if state == State.PLAY:
					pending_levelups += 1
			KEY_F4:
				stress = not stress
				hud.announce("負荷テスト " + ("オン" if stress else "オフ"))
			KEY_F5:
				Params.load_all()
				hud.announce("パラメーターを読み直した")
