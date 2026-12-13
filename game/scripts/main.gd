class_name Game
extends Node2D
## 試作のゲーム全体。状態はここに持ち、絵は WorldView、文字とボタンは Hud、音は Sfx が受け持つ。
## 影は数百体になるので、1体ずつノードにせず配列で持ち、格子で近いものだけを調べる。

enum State { TITLE, PLAY, LEVELUP, PAUSED, RESULT, DAWN, CHEST }

const IMP := 0
const BOSS := 1
## 中影: 決まった時間に1体だけ出る強い影。倒すと宝箱を落とす。
const ELITE := 2
const CELL := 32.0
const GRID_W := 48
const PLAYER_R := 11.0
const MUI_R := 8.0
const BEST_PATH := "user://best.json"

var state: int = State.TITLE
var time_s := 0.0
var real_t := 0.0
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
## レジェンダリーで付いた伝説の付与（キーが入っていれば付いている）。
var legends := {}
## レア以上が出なかった回数（天井）と、限界突破の数。
var pity := 0
var breaks := 0
## 灯した明かり（スコア）。後半は億や兆まで増えるので int（64ビット）で持つ。
var light_total := 0
## 夜明け（試作の長さ）のあとも続けているか。おかわり（伝説）を使ったか。
var extended := false
var revived := false
var swing2_t := -1.0
var power_cache := 1.0
## ドットの粒（世界の座標）。消えるときはディザで間引く（PixelFx）。
var pt_pos := PackedVector2Array()
var pt_vel := PackedVector2Array()
var pt_t := PackedFloat32Array()
var pt_life := PackedFloat32Array()
var pt_col := PackedColorArray()
var pt_size := PackedByteArray()
var pt_cap := 1500
var kill_stop_at := -9.0
## 床に落ちている宝箱（0: 木、1: 銀、2: 金）と、次に中影が出る秒。
var c_pos := PackedVector2Array()
var c_tier := PackedInt32Array()
var elite_n := 0
## 覚醒した武器（キーが入っていれば覚醒済み）と、共鳴でひとつになったか。
var awakened := {}
var fused := false
var bell_cd := 0.5
var arrow_cd := 0.8
var meteor_cd := 1.0
var lantern_ang := 0.0
## 影ごとの「火の玉に焼かれてから次に焼かれるまで」の秒。
var e_burn := PackedFloat32Array()
## 床の落とし物と灯籠。
var d_pos := PackedVector2Array()
var d_kind: Array[String] = []
var l_pos := PackedVector2Array()
var lantern_cd := 8.0
var bottle_t := 0.0
var num_count := 0

# 武器
var word_cd := 0.6
var sword_cd := 0.4
var bullets: Array = []
var swings: Array = []
var swing_flip := 1.0

# 影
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
var rad := PackedFloat32Array([9.0, 28.0, 12.0])
var spd := PackedFloat32Array([46.0, 30.0, 40.0])
var frame_no := 0
var spawn_cd := 0.0
var boss_spawned := false

# 灯のかけら
var g_pos := PackedVector2Array()
var g_vel := PackedVector2Array()
var g_fly := PackedByteArray()

# 演出
var fx: Array = []
var slow_t := 0.0
var slow_scale := 1.0
var chain := 0
var chain_t := 0.0
var burst := 0
var burst_t := 0.0
var burst_shown := 0
var pick_step := 0
var pick_t := 0.0
var levelup_wait := 0.0
var hurt_t := 0.0
var flash_log: Array[float] = []
var cutin_t := 0.0
var cutin_face := "smile"
var best := 0

# むいちゃん
var m_pos := Vector2(-18, 8)
var m_hist := PackedVector2Array()
var m_hist_i := 0
var m_gauge := 0.0
var m_ready := false
var m_face := "neutral"
var m_face_t := 0.0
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
var sfx: Sfx


func _ready() -> void:
	rng.randomize()
	Params.load_all()
	_setup_input()
	_setup_font()
	_load_best()
	sfx = Sfx.new()
	add_child(sfx)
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
		if res is FontFile:
			# ドット絵にそろえるため、文字もぼかさずに基準の解像度で描く
			var ff := res as FontFile
			ff.antialiasing = TextServer.FONT_ANTIALIASING_NONE
			ff.hinting = TextServer.HINTING_NORMAL
			ff.subpixel_positioning = TextServer.SUBPIXEL_POSITIONING_DISABLED
			ff.multichannel_signed_distance_field = false
			fonts.append(ff)
	if fonts.is_empty():
		return
	var font := FontVariation.new()
	font.base_font = fonts[0]
	font.fallbacks = fonts.slice(1)
	self.font = font
	ThemeDB.fallback_font = font


func _load_best() -> void:
	var f := FileAccess.open(BEST_PATH, FileAccess.READ)
	if f == null:
		return
	var d: Variant = JSON.parse_string(f.get_as_text())
	if d is Dictionary:
		best = int(d.get("明かり", 0))


func _save_best() -> void:
	var f := FileAccess.open(BEST_PATH, FileAccess.WRITE)
	if f:
		f.store_string(JSON.stringify({"明かり": best}))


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
	lv = {"sword": 1, "word": 0, "bell": 0, "lantern": 0, "arrow": 0, "might": 0, "haste": 0, "star": 0, "boots": 0, "breakfast": 0}
	awakened = {}
	fused = false
	bell_cd = 0.5
	arrow_cd = 0.8
	meteor_cd = 1.0
	lantern_ang = 0.0
	e_burn.clear()
	d_pos.clear()
	d_kind.clear()
	l_pos.clear()
	lantern_cd = 8.0
	bottle_t = 0.0
	legends = {}
	pity = 0
	breaks = 0
	light_total = 0
	extended = false
	revived = false
	swing2_t = -1.0
	num_count = 0
	power_cache = 1.0
	pt_pos.clear()
	c_pos.clear()
	c_tier.clear()
	elite_n = 0
	pt_vel.clear()
	pt_t.clear()
	pt_life.clear()
	pt_col.clear()
	pt_size.clear()
	word_cd = 0.6
	sword_cd = 0.4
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
	g_vel.clear()
	g_fly.clear()
	fx.clear()
	slow_t = 0.0
	chain = 0
	chain_t = 0.0
	burst = 0
	burst_t = 0.0
	burst_shown = 0
	pick_step = 0
	pick_t = 0.0
	levelup_wait = 0.0
	hurt_t = 0.0
	cutin_t = 0.0
	m_pos = Vector2(-18, 8)
	var n := int(Params.sub("むい", "追従の遅れフレーム"))
	m_hist.resize(maxi(n, 1))
	m_hist.fill(m_pos)
	m_hist_i = 0
	m_gauge = 0.0
	m_ready = false
	m_face = "neutral"
	m_face_t = 0.0
	laugh_t = 0.0
	stick_index = -1
	stick_vec = Vector2.ZERO


func start_game() -> void:
	_reset()
	sfx.music.stop()
	sfx.music.stream_paused = false
	sfx.set_music(true)
	state = State.PLAY
	hud.show_play()


func _xp_for(l: int) -> int:
	return int(Params.n("必要経験値の基本値") + l * Params.n("必要経験値の伸び"))


## 演出の値（params.json の「演出」）。
func _fxp(key: String) -> float:
	return Params.sub("演出", key)


func calm() -> bool:
	return Params.flag("演出ひかえめ")


# ---- 毎フレーム ----

func _process(delta: float) -> void:
	delta = minf(delta, 1.0 / 30.0)
	real_t += delta
	sfx.enabled = Params.flag("効果音")
	if autoplay:
		_autoplay(delta)
	var world_dt := delta * (slow_scale if slow_t > 0.0 else 1.0)
	if state == State.PLAY or state == State.LEVELUP:
		_update_fx(world_dt if hitstop <= 0.0 else 0.0)
	else:
		_update_fx(delta)
	if state == State.PLAY:
		if Input.is_action_just_pressed("poke"):
			poke()
		if Input.is_action_just_pressed("pause"):
			pause()
		elif hitstop > 0.0:
			hitstop -= delta
		else:
			if slow_t > 0.0:
				slow_t -= delta
			_step(world_dt)
			if levelup_wait > 0.0:
				levelup_wait -= delta
				if levelup_wait <= 0.0:
					_open_levelup()
	elif state == State.PAUSED and Input.is_action_just_pressed("pause"):
		resume()
	shake = maxf(0.0, shake - delta * 40.0)
	hurt_t = maxf(0.0, hurt_t - delta)
	cutin_t = maxf(0.0, cutin_t - delta)
	_update_camera(delta)
	view.refresh()
	hud.refresh()


func _update_camera(_delta: float) -> void:
	# 寄り（拡大）はドットの大きさが変わるので使わない。ボス撃破はゆっくりと揺れだけで見せる
	cam.position = p_pos
	var amount := shake * (0.35 if calm() else 1.0)
	if Params.flag("画面のゆれ") and amount > 0.0:
		cam.offset = Vector2(rng.randf_range(-1, 1), rng.randf_range(-1, 1)) * amount
	else:
		cam.offset = Vector2.ZERO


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
	_update_chests()
	_update_loot(delta)
	bottle_t = maxf(0.0, bottle_t - delta)
	_contact_damage()
	_cleanup_dead()
	_update_chains(delta)
	p_inv = maxf(0.0, p_inv - delta)
	laugh_t = maxf(0.0, laugh_t - delta)
	p_face_t -= delta
	if p_face_t <= 0.0:
		p_face = "neutral"
	if p_hp <= 0.0 and legends.has("breakfast") and not revived:
		# 伝説「おかわり」: 1度だけ起き上がる
		revived = true
		p_hp = p_max_hp * 0.5
		p_inv = 2.0
		hud.announce("おかわり！")
		sfx.play("levelup")
		fx.append({"kind": "ring", "pos": p_pos, "t": 0.0, "life": 0.6, "r": 160.0, "col": WorldView.GLOW})
	if p_hp <= 0.0:
		_end(false)
	elif not extended and time_s >= Params.n("試作の長さ秒"):
		if Params.sub("延長", "続けられる") > 0.0:
			_dawn()
		else:
			_end(true)
	elif pending_levelups > 0 and levelup_wait <= 0.0:
		_arm_levelup()


## ゆっくりにする（設定で切れる）。
func slow(seconds: float, scale: float) -> void:
	if not Params.flag("ゆっくり演出"):
		return
	slow_t = maxf(slow_t, seconds)
	slow_scale = scale


## 光る演出は1秒に3回まで（企画書「安全の決まり」）。光ってよければ true。
func can_flash() -> bool:
	while not flash_log.is_empty() and real_t - flash_log[0] > 1.0:
		flash_log.pop_front()
	if flash_log.size() >= 3:
		return false
	flash_log.append(real_t)
	return true


# ---- りょぽん ----

func _move_player(delta: float) -> void:
	var v := Input.get_vector("move_left", "move_right", "move_up", "move_down")
	if stick_index != -1:
		v = stick_vec
	var speed := Params.n("移動速度") * (1.0 + 0.1 * int(lv["boots"])) * (1.25 if legends.has("boots") else 1.0)
	p_pos += v * speed * delta
	if v.length() > 0.2:
		p_dir = v.normalized()
		p_walk += delta * 12.0


func _set_face(face: String, t: float) -> void:
	p_face = face
	p_face_t = t


## 間合い。近いほど強く、近距離の半径の内側で最大、遠距離の半径で1倍。
func signal_mult(dist: float) -> float:
	var near := Params.n("近距離の半径")
	var far := Params.n("遠距離の半径")
	var top := Params.n("近距離の威力倍率")
	if dist <= near:
		return top
	if dist >= far:
		return 1.0
	return lerpf(top, 1.0, (dist - near) / (far - near))


# ---- 影 ----

func _radius(t: int) -> float:
	return rad[t]


## 毎フレーム何百回も読む値は、フレームの頭で写しておく（辞書を引く回数を減らす）。
func _cache_params() -> void:
	rad[IMP] = Params.sub("影小鬼", "半径")
	rad[BOSS] = Params.sub("大影", "半径")
	spd[IMP] = Params.sub("影小鬼", "速さ")
	spd[BOSS] = Params.sub("大影", "速さ")
	rad[ELITE] = Params.sub("中影", "半径")
	spd[ELITE] = Params.sub("中影", "速さ")
	power_cache = power()


## りょぽんの威力の倍率。レベル1つごと、腕力1つごと、限界突破1つごとに掛け算で増える。
func power() -> float:
	var gr := Params.group("成長")
	var m := pow(float(gr.get("レベルごとの威力", 1.25)), level - 1)
	m *= pow(float(gr.get("腕力1つの威力", 1.12)), int(lv["might"]))
	m *= pow(float(gr.get("限界突破の威力", 1.2)), breaks)
	if legends.has("might"):
		m *= 1.5
	return m


## 影の硬さの倍率。時間とともに掛け算で増える（1分ごとに「影のHPの伸び」倍、延長戦は「延長戦の影のHPの伸び」倍）。
func hp_scale() -> float:
	var start := Params.sub("成長", "影が硬くなり始める秒")
	var dawn := Params.n("試作の長さ秒")
	var m := pow(Params.sub("成長", "影のHPの伸び"), (clampf(time_s, start, maxf(start, dawn)) - start) / 60.0)
	# 延長戦は、もっと速く硬くなる
	if time_s > dawn:
		m *= pow(Params.sub("成長", "延長戦の影のHPの伸び"), (time_s - dawn) / 60.0)
	return m


## 影の種類の名前（params.json のグループ名）。
static func ename(t: int) -> String:
	return ["影小鬼", "大影", "中影"][t]


## n 体目の中影が出る秒。決まった秒のあとは、延長戦の間隔ごとに出る。
func _elite_time(n: int) -> float:
	var times: Array = Params.group("中影").get("出る秒", [])
	if n < times.size():
		return float(times[n])
	var last := float(times[-1]) if not times.is_empty() else 0.0
	return maxf(last, Params.n("試作の長さ秒")) + Params.sub("中影", "延長戦の間隔") * (n - times.size() + 1)


func _spawn(delta: float) -> void:
	spawn_cd -= delta
	if time_s >= _elite_time(elite_n):
		elite_n += 1
		_add_enemy(ELITE, _spawn_point())
		hud.announce("中影が来た　倒すと宝箱")
		sfx.play("boss_come", 0, -6.0)
	if not boss_spawned and time_s >= Params.sub("大影", "出る秒"):
		boss_spawned = true
		_add_enemy(BOSS, _spawn_point())
		hud.announce("大影が来た")
		sfx.play("boss_come")
		shake = maxf(shake, 4.0)
	if spawn_cd > 0.0:
		return
	var row := _spawn_row()
	spawn_cd = float(row.get("間隔", 1.0))
	var cap := int(Params.n("影の上限"))
	var count := int(row.get("一度に", 1))
	if stress:
		count = cap
	for i in count:
		if e_pos.size() >= cap:
			break
		_add_enemy(IMP, _spawn_point())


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
	var hp := Params.sub(ename(t), "HP") * hp_scale()
	e_pos.append(pos)
	e_vel.append(Vector2.ZERO)
	e_hp.append(hp)
	e_max.append(hp)
	e_type.append(t)
	e_flash.append(0.0)
	e_cd.append(Params.sub("大影", "呼ぶ間隔"))
	e_burn.append(0.0)


## 格子はりょぽんを中心にした GRID_W × GRID_W 升。外にいる影は端の升に入れる（距離は呼ぶ側で確かめる）。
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


## pos から radius 以内にいそうな影の番号（格子で絞るだけなので、距離は呼ぶ側で確かめる）。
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
		if t == IMP and i % 3 == parity:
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
				e_cd[i] = Params.sub("大影", "呼ぶ間隔")
				boss_summons.append(e_pos[i])
	for bp in boss_summons:
		for k in int(Params.sub("大影", "呼ぶ数")):
			if e_pos.size() < int(Params.n("影の上限")):
				_add_enemy(IMP, bp + Vector2.from_angle(rng.randf() * TAU) * 40.0)


func hit_enemy(i: int, base: float, kb: Vector2, show_num := true) -> void:
	if e_hp[i] <= 0.0:
		return
	var mult := signal_mult(e_pos[i].distance_to(p_pos))
	var dmg := base * power_cache * mult
	e_hp[i] -= dmg
	# ダメージの数字（多すぎると読めないので上限まで。強打は上限を少し超えても出す）
	var strong_hit := mult >= Params.n("近距離の威力倍率") - 0.01
	if show_num and (num_count < int(Params.sub("成長", "数字の上限")) or (strong_hit and num_count < 60)):
		num_count += 1
		fx.append({"kind": "num", "pos": e_pos[i] + Vector2(rng.randf_range(-4, 4), -10), "t": 0.0, "life": 0.7, "v": dmg, "strong": strong_hit})
	e_flash[i] = 0.09
	var strong := mult >= Params.n("近距離の威力倍率") - 0.01
	if e_type[i] == BOSS:
		e_vel[i] += kb * 0.1
		if strong and dmg >= e_max[i] * 0.02:
			hitstop = maxf(hitstop, Params.sub("ヒットストップ", "ボスへの強打"))
	else:
		e_vel[i] += kb
	if strong:
		sfx.play("strong", 0, -8.0)
	fx.append({"kind": "hit", "pos": e_pos[i], "t": 0.0, "life": 0.14 if strong else 0.1, "strong": strong})


func _cleanup_dead() -> void:
	var dead: Array[int] = []
	var imp_deaths := 0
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
			_boss_killed(pos)
		elif e_type[i] == ELITE:
			_elite_killed(pos)
		else:
			_drop_gem(pos, Vector2.ZERO)
			chain = mini(chain + 1, int(_fxp("連続の上限"))) if chain_t > 0.0 else 0
			chain_t = _fxp("連続の受付秒")
			burst += 1
			burst_t = _fxp("大量撃破の受付秒")
			sfx.play("kill", chain, -2.0)
			if fx.size() < 500:
				fx.append({"kind": "pop", "pos": pos, "t": 0.0, "life": 0.32, "seed": rng.randf() * TAU})
			burst_px(pos, 3 if calm() else 7, [WorldView.SHADOW_RIM, WorldView.GEM, Color.WHITE], 70.0, 0.4)
			if rng.randf() * 100.0 < Params.sub("落とし物", "小鬼が落とす率"):
				_drop_item(pos, Loot.roll(time_s, false, rng))
			imp_deaths += 1
		if pos.distance_to(p_pos) <= near:
			_add_gauge(Params.sub("むい", "近距離撃破のきもち"))
	# 倒した手応え: 少しだけ止める。4体以上まとめてなら長め。続けて止まり続けないよう間を空ける
	if imp_deaths > 0 and real_t - kill_stop_at > Params.sub("ヒットストップ", "撃破の間隔"):
		kill_stop_at = real_t
		hitstop = maxf(hitstop, Params.sub("ヒットストップ", "まとめて撃破" if imp_deaths >= 4 else "撃破"))
	var big := int(_fxp("大量撃破の数"))
	if burst >= big and burst > burst_shown:
		if burst_shown < big:
			sfx.play("big")
			hitstop = maxf(hitstop, Params.sub("ヒットストップ", "大量撃破"))
			shake = maxf(shake, 5.0)
			fx.append({"kind": "ring", "pos": p_pos, "t": 0.0, "life": 0.45, "r": 150.0, "col": WorldView.GLOW})
		burst_shown = burst
		hud.show_combo(burst)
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
		e_burn[i] = e_burn[last]
		e_pos.resize(last)
		e_vel.resize(last)
		e_hp.resize(last)
		e_max.resize(last)
		e_type.resize(last)
		e_flash.resize(last)
		e_cd.resize(last)
		e_burn.resize(last)


func _elite_killed(pos: Vector2) -> void:
	for k in 10:
		_drop_gem(pos, Vector2.from_angle(rng.randf() * TAU) * rng.randf_range(60.0, 160.0))
	_drop_chest(pos, _roll_chest())
	fx.append({"kind": "ring", "pos": pos, "t": 0.0, "life": 0.5, "r": 70.0, "col": WorldView.GEM})
	burst_px(pos, 20, [WorldView.SHADOW_RIM, WorldView.GEM, Color.WHITE], 120.0, 0.6)
	hitstop = maxf(hitstop, Params.sub("ヒットストップ", "まとめて撃破"))
	shake = maxf(shake, 5.0)
	sfx.play("big")


## 宝箱の格を引く（params.json の「宝箱」）。
func _roll_chest() -> int:
	var p := Params.group("宝箱")
	var w := [float(p.get("木", 70)), float(p.get("銀", 25)), float(p.get("金", 5))]
	var r: float = rng.randf() * (w[0] + w[1] + w[2])
	if r < w[2]:
		return 2
	if r < w[2] + w[1]:
		return 1
	return 0


func _drop_chest(pos: Vector2, t: int) -> void:
	c_pos.append(pos)
	c_tier.append(t)


func _update_chests() -> void:
	for i in range(c_pos.size() - 1, -1, -1):
		if c_pos[i].distance_to(p_pos) < PLAYER_R + 12.0:
			var t := c_tier[i]
			c_pos.remove_at(i)
			c_tier.remove_at(i)
			open_chest(t)
			return


## 宝箱を開ける。中身はその場で決めて付け、画面では1つずつ見せる。
func open_chest(t: int) -> void:
	var n: int = [1, 3, 5][t]
	var items: Array = []
	var keys: Array = Upgrades.NAMES.keys()
	# 銀と金は、覚醒できるなら1つ目が必ず覚醒
	var ready := Upgrades.awaken_ready(lv, awakened)
	if t >= 1 and not ready.is_empty():
		var w: String = ready[0]
		awakened[w] = true
		items.append({"key": "awaken_" + w, "tier": 2, "legend": true, "label": Upgrades.AWAKEN[w]["name"], "awaken": true})
		n -= 1
	for k in n:
		var tier := Upgrades.roll_tier(level, int(lv["star"]), rng)
		if t == 1:
			tier = maxi(tier, 1 if k == 0 else 0)
		elif t == 2:
			tier = 2 if k == n - 1 else maxi(tier, 1)
		var key: String = keys[rng.randi_range(0, keys.size() - 1)]
		var o := Upgrades.make_option(key, tier, lv, legends)
		var label := "%s +%d" % [Upgrades.NAMES[key], int(o["inc"])] if int(o["inc"]) > 0 else "限界突破"
		if o["legend"]:
			label = Upgrades.LEGENDS[key][0]
		items.append({"key": key, "tier": tier, "legend": o["legend"], "label": label})
		apply_option(o)
	var bonus := gem_light() * float([20, 100, 800][t])
	light_total += int(bonus)
	state = State.CHEST
	stick_index = -1
	stick_vec = Vector2.ZERO
	hud.show_chest(t, items, bonus)
	if not items.is_empty() and items[0].get("awaken", false):
		hud.announce("覚醒！ %s" % items[0]["label"])


func close_chest() -> void:
	if state != State.CHEST:
		return
	state = State.PLAY
	hud.show_play()
	_push_away(_fxp("選んだときの押し返し半径") * 1.4, _fxp("選んだときの押し返し"))


func _push_away(r: float, push: float) -> void:
	for i in query(p_pos, r):
		var off: Vector2 = e_pos[i] - p_pos
		if off.length() < r and e_type[i] == IMP:
			e_vel[i] += off.normalized() * push
	fx.append({"kind": "ring", "pos": p_pos, "t": 0.0, "life": 0.4, "r": r, "col": WorldView.GLOW})


# ---- 落とし物と灯籠 ----

func _drop_item(pos: Vector2, kind: String) -> void:
	d_pos.append(pos)
	d_kind.append(kind)


func _update_loot(delta: float) -> void:
	# 灯籠を置く（画面の少し外。遠く離れたものは片づける）
	lantern_cd -= delta
	for i in range(l_pos.size() - 1, -1, -1):
		if l_pos[i].distance_to(p_pos) > 700.0:
			l_pos.remove_at(i)
	if lantern_cd <= 0.0:
		lantern_cd = Params.sub("落とし物", "灯籠の間隔")
		if l_pos.size() < int(Params.sub("落とし物", "灯籠の上限")):
			var a := rng.randf() * TAU
			l_pos.append(p_pos + Vector2.from_angle(a) * rng.randf_range(200.0, 280.0))
	for i in range(d_pos.size() - 1, -1, -1):
		if d_pos[i].distance_to(p_pos) < PLAYER_R + 10.0 or d_pos[i].distance_to(m_pos) < MUI_R + 6.0:
			var k := d_kind[i]
			d_pos.remove_at(i)
			d_kind.remove_at(i)
			_use_item(k)
		elif d_pos[i].distance_to(p_pos) > 900.0:
			d_pos.remove_at(i)
			d_kind.remove_at(i)


func _hit_lanterns(at: Vector2, r: float) -> void:
	for i in range(l_pos.size() - 1, -1, -1):
		if l_pos[i].distance_to(at) < r + 8.0:
			var pos := l_pos[i]
			l_pos.remove_at(i)
			_drop_item(pos, Loot.roll(time_s, true, rng))
			burst_px(pos + Vector2(0, -6), 14, [Color("#ffb347"), Color("#fff1b0"), Color("#7c8094")], 90.0, 0.6, 40.0)
			sfx.play("pick", 8, -4.0)


func _use_item(kind: String) -> void:
	var p := Params.group("落とし物")
	match kind:
		"おにぎり":
			p_hp = minf(p_max_hp, p_hp + float(p.get("おにぎりの回復", 30)))
			hud.announce("おにぎり  HP +%d" % int(p.get("おにぎりの回復", 30)))
		"金貨袋":
			var v := gem_light() * float(p.get("金貨袋の明かり", 30))
			light_total += int(v)
			for k in 8:
				hud.add_mote(p_pos + Vector2(rng.randf_range(-10, 10), rng.randf_range(-10, 10)))
			hud.announce("金貨袋  明かり +%s" % Upgrades.num(v))
		"星のしずく":
			for k in g_fly.size():
				g_fly[k] = 1
				g_vel[k] = Vector2.ZERO
			hud.announce("星のしずく  かけらが集まってくる")
		"灯りの瓶":
			bottle_t = float(p.get("灯りの瓶の秒数", 10))
			hud.announce("灯りの瓶  明かり ×2（%d秒）" % int(bottle_t))
		"夜明けの鐘":
			_rebuild_grid()
			var r := get_viewport_rect().size.length() * 0.5
			for i in query(p_pos, r):
				if e_type[i] == IMP and e_pos[i].distance_to(p_pos) < r:
					e_hp[i] = 0.0
			fx.append({"kind": "ring", "pos": p_pos, "t": 0.0, "life": 0.7, "r": r, "col": Color("#ff9a6b")})
			shake = maxf(shake, 6.0)
			hud.announce("夜明けの鐘！")
	sfx.play("chest_item", 2, -3.0)
	burst_px(p_pos, 10, [WorldView.GEM, Color.WHITE], 60.0, 0.5, 20.0)


func _boss_killed(pos: Vector2) -> void:
	_drop_chest(pos + Vector2(0, 10), 2)
	# かけらを噴水のように出す
	for k in int(Params.sub("大影", "落とすかけら")):
		_drop_gem(pos, Vector2.from_angle(rng.randf() * TAU) * rng.randf_range(90.0, 260.0))
	fx.append({"kind": "boom", "pos": pos, "t": 0.0, "life": 0.9, "flash": can_flash()})
	hitstop = maxf(hitstop, Params.sub("ヒットストップ", "ボス撃破"))
	slow(_fxp("ボス撃破のゆっくり秒"), _fxp("ボス撃破のゆっくり速さ"))
	shake = 9.0
	sfx.play("boss_kill")
	hud.announce("大影を払った！")
	_set_face("smile", 2.0)


func _update_chains(delta: float) -> void:
	chain_t = maxf(0.0, chain_t - delta)
	burst_t -= delta
	if burst_t <= 0.0:
		burst = 0
		burst_shown = 0
	pick_t -= delta
	if pick_t <= 0.0:
		pick_step = 0


func _contact_damage() -> void:
	if p_inv > 0.0 or debug_invincible:
		return
	for i in query(p_pos, PLAYER_R + 32.0):
		var t: int = e_type[i]
		var rr := PLAYER_R + _radius(t)
		if e_pos[i].distance_squared_to(p_pos) < rr * rr:
			p_hp -= Params.sub(ename(t), "接触ダメージ")
			p_inv = Params.n("被弾後の無敵秒") + (0.4 if legends.has("boots") else 0.0)
			_set_face("cry", 0.6)
			shake = 5.0
			hurt_t = 0.45
			hitstop = maxf(hitstop, Params.sub("ヒットストップ", "被弾"))
			sfx.play("hurt")
			return


# ---- 武器 ----

func _interval_mult() -> float:
	var m := 1.0 - 0.08 * int(lv["haste"])
	if legends.has("haste"):
		m *= 0.85
	if laugh_t > 0.0:
		m *= 1.0 - Params.sub("むい", "笑いの間隔短縮")
	return m


func _weapons(delta: float) -> void:
	sword_cd -= delta
	if sword_cd <= 0.0:
		var m := Upgrades.sword_stats(int(lv["sword"]))
		_swing(m)
		sword_cd = float(m["間隔"]) * _interval_mult()
		_sword_extras(m)
		if legends.has("sword"):
			swing2_t = 0.13
	if swing2_t > 0.0:
		# 伝説「二の太刀」: 少し遅れて、反対向きにもう1回
		swing2_t -= delta
		if swing2_t <= 0.0:
			swing2_t = -1.0
			_swing(Upgrades.sword_stats(int(lv["sword"])))
	_bell(delta)
	_lanterns(delta)
	_arrows(delta)
	_meteors(delta)
	if int(lv["word"]) > 0 and not fused:
		word_cd -= delta
		if word_cd <= 0.0:
			var s := Upgrades.word_stats(int(lv["word"]))
			var targets := _nearest(int(s["数"]), Params.sub("言霊の光弾", "射程"))
			if targets.is_empty():
				word_cd = 0.15
			else:
				var speed := Params.sub("言霊の光弾", "弾速")
				for k in int(s["数"]):
					var ti: int = targets[k % targets.size()]
					var dir := (e_pos[ti] - p_pos).normalized()
					if k >= targets.size():
						dir = dir.rotated(0.25 * (k - targets.size() + 1))
					bullets.append({"pos": p_pos, "vel": dir * speed, "dmg": s["威力"], "pierce": s["貫通"], "hit": {}, "life": 1.6, "homing": legends.has("word")})
				sfx.play("voice", 0, -10.0)
				word_cd = float(s["間隔"]) * _interval_mult()


## 覚醒した大剣は光の三日月を飛ばし、共鳴した剣は振りから光の言葉も放つ。
func _sword_extras(m: Dictionary) -> void:
	var aw := Params.group("覚醒")
	var fuse_m := float(aw.get("共鳴の威力", 2.0)) if fused else 1.0
	if awakened.has("sword"):
		var sp := float(aw.get("三日月の速さ", 300))
		bullets.append({"pos": p_pos + p_dir * 10.0, "vel": p_dir * sp, "dmg": float(m["威力"]) * float(aw.get("三日月の威力", 1.5)) * fuse_m, "pierce": 999, "hit": {}, "life": 0.9, "kind": "crescent", "r": 12.0})
	if fused:
		var s := Upgrades.word_stats(int(lv["word"]))
		var speed := Params.sub("言霊の光弾", "弾速")
		var n := int(s["数"]) + 2
		for k in n:
			var dir := p_dir.rotated((k - (n - 1) / 2.0) * 0.35)
			bullets.append({"pos": p_pos, "vel": dir * speed, "dmg": float(s["威力"]) * fuse_m, "pierce": int(s["貫通"]) + 1, "hit": {}, "life": 1.4, "homing": true})


## 鈴の結界: 決まった間隔で、まわりの影をまとめて払う。
func _bell(delta: float) -> void:
	if int(lv["bell"]) <= 0:
		return
	bell_cd -= delta
	if bell_cd > 0.0:
		return
	var s := Upgrades.bell_stats(int(lv["bell"]))
	bell_cd = float(s["間隔"]) * _interval_mult()
	var r := float(s["広さ"]) * (1.5 if legends.has("bell") else 1.0)
	for i in query(p_pos, r + 20.0):
		var off: Vector2 = e_pos[i] - p_pos
		if off.length() < r + _radius(e_type[i]):
			hit_enemy(i, float(s["威力"]), off.normalized() * 30.0, false)
	fx.append({"kind": "pring", "pos": p_pos, "t": 0.0, "life": 0.3, "r": r, "col": Color("#c8f4ff")})
	sfx.play("bell", 0, -12.0)


## 灯籠の火: 火の玉がりょぽんのまわりを回り、触れた影を焼く（同じ影は少し間を空けて）。
func lantern_points() -> PackedVector2Array:
	var out := PackedVector2Array()
	if int(lv["lantern"]) <= 0:
		return out
	var s := Upgrades.lantern_stats(int(lv["lantern"]))
	var n := int(s["数"]) + (2 if legends.has("lantern") else 0)
	for k in n:
		out.append(p_pos + Vector2.from_angle(lantern_ang + TAU * k / n) * float(s["回る半径"]))
	return out


func _lanterns(delta: float) -> void:
	for i in e_burn.size():
		if e_burn[i] > 0.0:
			e_burn[i] -= delta
	if int(lv["lantern"]) <= 0:
		return
	var s := Upgrades.lantern_stats(int(lv["lantern"]))
	lantern_ang += float(s["回る速さ"]) * delta
	var again := Params.sub("灯籠の火", "当たり直し秒")
	for q in lantern_points():
		for i in query(q, 24.0):
			if e_burn[i] > 0.0:
				continue
			var rr := 6.0 + _radius(e_type[i])
			if e_pos[i].distance_squared_to(q) < rr * rr:
				e_burn[i] = again
				hit_enemy(i, float(s["威力"]), (e_pos[i] - p_pos).normalized() * 20.0, false)


## 星屑の矢: 向いている方へ、少し広げて矢を放つ。
func _arrows(delta: float) -> void:
	if int(lv["arrow"]) <= 0:
		return
	arrow_cd -= delta
	if arrow_cd > 0.0:
		return
	var s := Upgrades.arrow_stats(int(lv["arrow"]))
	arrow_cd = float(s["間隔"]) * _interval_mult()
	var n := int(s["数"]) * (2 if legends.has("arrow") else 1)
	var speed := Params.sub("星屑の矢", "弾速")
	for k in n:
		var dir := p_dir.rotated((k - (n - 1) / 2.0) * 0.12)
		bullets.append({"pos": p_pos, "vel": dir * speed, "dmg": s["威力"], "pierce": s["貫通"], "hit": {}, "life": 1.0, "kind": "arrow", "r": 4.0})
	sfx.play("voice", 3, -14.0)


## 覚醒した言霊の光弾: 決まった間隔で、追いかける星が上から降りそそぐ。
func _meteors(delta: float) -> void:
	if not awakened.has("word"):
		return
	meteor_cd -= delta
	if meteor_cd > 0.0:
		return
	var aw := Params.group("覚醒")
	meteor_cd = float(aw.get("流星の間隔", 1.2)) * _interval_mult()
	var targets := _nearest(int(aw.get("流星の数", 5)), 260.0)
	if targets.is_empty():
		meteor_cd = 0.3
		return
	var s := Upgrades.word_stats(int(lv["word"]))
	var dmg := float(s["威力"]) * float(aw.get("流星の威力", 3.0)) * (float(aw.get("共鳴の威力", 2.0)) if fused else 1.0)
	for ti in targets:
		var from: Vector2 = e_pos[ti] + Vector2(rng.randf_range(-40, 40), -150)
		bullets.append({"pos": from, "vel": (e_pos[ti] - from).normalized() * 320.0, "dmg": dmg, "pierce": 1, "hit": {}, "life": 1.0, "kind": "star", "r": 7.0, "homing": true})
	sfx.play("voice", 6, -12.0)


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
	var push := Params.sub("大剣", "押し返し")
	var hits := 0
	for i in query(p_pos, reach + 30.0):
		var off: Vector2 = e_pos[i] - p_pos
		if off.length() > reach + _radius(e_type[i]):
			continue
		if absf(p_dir.angle_to(off)) > half and off.length() > PLAYER_R + _radius(e_type[i]):
			continue
		hit_enemy(i, float(m["威力"]), off.normalized() * push)
		hits += 1
	_hit_lanterns(p_pos + p_dir * reach * 0.5, reach * 0.7)
	# 振るたびに向きを入れ替え、往復で切っているように見せる
	swing_flip = -swing_flip
	swings.append({"dir": p_dir, "reach": reach, "half": half, "t": 0.0, "life": 0.22, "flip": swing_flip, "hits": hits})
	sfx.play("slash", 0, -4.0 if hits > 0 else -9.0)


func _update_bullets(delta: float) -> void:
	var r := Params.sub("言霊の光弾", "半径")
	var keep: Array = []
	for b in bullets:
		if b.get("homing", false):
			# 伝説「追尾」: 近くの影へ向きを少しずつ曲げる
			var best_i := -1
			var best_d := 140.0 * 140.0
			for j in query(b["pos"], 140.0):
				var d2 := e_pos[j].distance_squared_to(b["pos"])
				if d2 < best_d and e_hp[j] > 0.0:
					best_d = d2
					best_i = j
			if best_i != -1:
				var v: Vector2 = b["vel"]
				var turn := clampf(v.angle_to(e_pos[best_i] - b["pos"]), -6.0 * delta, 6.0 * delta)
				b["vel"] = v.rotated(turn)
		b["pos"] += b["vel"] * delta
		b["life"] -= delta
		var br: float = b.get("r", r)
		_hit_lanterns(b["pos"], br)
		for j in query(b["pos"], br + 30.0):
			if e_hp[j] <= 0.0 or b["hit"].has(j):
				continue
			var rr := br + _radius(e_type[j])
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


# ---- 灯のかけら ----

func _drop_gem(pos: Vector2, vel: Vector2) -> void:
	g_pos.append(pos)
	g_vel.append(vel)
	g_fly.append(0)


func _update_gems(delta: float) -> void:
	var magnet := Params.n("拾う半径") * (1.0 + 0.3 * int(lv["star"]))
	var speed := Params.n("かけらの飛ぶ速さ")
	var i := g_pos.size() - 1
	while i >= 0:
		var gp := g_pos[i]
		var gv := g_vel[i]
		if gv != Vector2.ZERO:
			gp += gv * delta
			g_vel[i] = gv.move_toward(Vector2.ZERO, 420.0 * delta)
		elif g_fly[i] == 1 or gp.distance_to(p_pos) < magnet:
			g_fly[i] = 1
			gp = gp.move_toward(p_pos, speed * delta)
		g_pos[i] = gp
		if gv == Vector2.ZERO and (gp.distance_to(p_pos) < PLAYER_R + 2.0 or gp.distance_to(m_pos) < MUI_R + 4.0):
			g_pos.remove_at(i)
			g_vel.remove_at(i)
			g_fly.remove_at(i)
			_collect_gem()
		i -= 1


func _collect_gem() -> void:
	xp += 1
	light_total += int(gem_light())
	# 拾うたびに音階を1つ上げ、2オクターブで止まる（間が空くと戻る）
	pick_step = mini(pick_step + 1, Sfx.SCALE.size() - 1) if pick_t > 0.0 else 0
	pick_t = _fxp("回収の音階が戻る秒")
	sfx.play("pick", pick_step, -6.0)
	hud.xp_pulse()
	hud.add_mote(p_pos)
	_add_gauge(Params.sub("むい", "かけら1つのきもち"))
	while xp >= xp_need:
		xp -= xp_need
		level += 1
		xp_need = _xp_for(level)
		pending_levelups += 1


## かけら1つの明かり。時間とともに掛け算で増え、連続で倒しているほど多い。
func gem_light() -> float:
	var gr := Params.group("成長")
	var v := float(gr.get("かけら1つの明かり", 1)) * pow(float(gr.get("明かりの伸び", 15)), time_s / 60.0)
	v *= 1.0 + float(gr.get("連続ごとの明かり", 0.1)) * chain
	if legends.has("star"):
		v *= 2.0
	if bottle_t > 0.0:
		v *= 2.0
	return maxf(1.0, v)


# ---- レベルアップ ----

## 世界が一瞬ゆっくりになってから、カードを出す。
func _arm_levelup() -> void:
	levelup_wait = _fxp("レベルアップのゆっくり秒")
	slow(levelup_wait, _fxp("ゆっくりの速さ"))
	sfx.play("levelup")
	fx.append({"kind": "ring", "pos": p_pos, "t": 0.0, "life": 0.5, "r": 90.0, "col": WorldView.GLOW})
	_set_face("smile", 1.0)


func _open_levelup() -> void:
	if state != State.PLAY:
		return
	var roll := Upgrades.roll_offers(lv, legends, level, pity, rng)
	options = roll["options"]
	pity = roll["pity"]
	state = State.LEVELUP
	hud.show_levelup(options)


## カード（または宝箱の中身）1つを付ける。
func apply_option(o: Dictionary) -> void:
	var key: String = o["key"]
	var inc: int = o["inc"]
	lv[key] = int(lv[key]) + inc
	breaks += int(o["break"])
	if o["legend"]:
		legends[key] = true
	if key == "breakfast":
		p_max_hp += 20.0 * inc
		p_hp = minf(p_max_hp, p_hp + 20.0 * inc)
	power_cache = power()


func choose(index: int) -> void:
	if state != State.LEVELUP or index < 0 or index >= options.size() or not hud.cards_ready():
		return
	var o: Dictionary = options[index]
	apply_option(o)
	if int(o["tier"]) == 2:
		sfx.play("best")
		shake = maxf(shake, 4.0)
		fx.append({"kind": "ring", "pos": p_pos, "t": 0.0, "life": 0.6, "r": 140.0, "col": Color("#ffc93c")})
	pending_levelups -= 1
	sfx.play("choose")
	if pending_levelups > 0:
		_open_levelup()
		return
	state = State.PLAY
	hud.show_play()
	# 選んだ瞬間、まわりの影を押し返す
	var r := _fxp("選んだときの押し返し半径")
	var push := _fxp("選んだときの押し返し")
	for i in query(p_pos, r):
		var off: Vector2 = e_pos[i] - p_pos
		if off.length() < r and e_type[i] != BOSS:
			e_vel[i] += off.normalized() * push
	fx.append({"kind": "ring", "pos": p_pos, "t": 0.0, "life": 0.4, "r": r, "col": WorldView.GLOW})


# ---- むいちゃん ----

func _add_gauge(v: float) -> void:
	if m_ready:
		return
	m_gauge += v
	if m_gauge >= Params.sub("むい", "ゲージ満タン"):
		m_gauge = Params.sub("むい", "ゲージ満タン")
		m_ready = true
		sfx.play("ready")


func _update_mui(delta: float) -> void:
	m_hist[m_hist_i] = p_pos
	m_hist_i = (m_hist_i + 1) % m_hist.size()
	var target := m_hist[m_hist_i] + Vector2(-6, 6)
	# 近くのかけらを拾いに跳ねていく（りょぽんから離れすぎない範囲で）
	var reach := Params.sub("むい", "拾いに行く半径")
	var best_k := -1
	var best_d := reach
	for k in g_pos.size():
		var d := g_pos[k].distance_to(m_pos)
		if d < best_d and g_pos[k].distance_to(p_pos) < 150.0:
			best_d = d
			best_k = k
	if best_k != -1:
		target = g_pos[best_k]
	var speed := Params.n("移動速度") * 1.3
	var to := target - m_pos
	if best_k == -1 and m_pos.distance_to(p_pos) < 24.0 and to.length() < 30.0:
		to = Vector2.ZERO
	if to.length() > 1.0:
		m_pos += to.normalized() * minf(to.length(), speed * delta)
		m_hop += delta * 14.0
	m_jump = maxf(0.0, m_jump - delta * 3.0)
	m_face_t -= delta
	if m_ready:
		m_face = _ready_face()
	elif m_face_t <= 0.0:
		m_face = "neutral"


## ゲージが満タンのときの顔。まわりに影が多ければ驚き、少なければ笑い。
func _ready_face() -> String:
	var near_count := 0
	var r := Params.sub("むい", "驚きの半径")
	for i in query(p_pos, r):
		if e_pos[i].distance_squared_to(p_pos) < r * r:
			near_count += 1
	return "surprise" if near_count >= int(Params.sub("むい", "驚きの数")) else "smile"


func poke() -> void:
	if state != State.PLAY:
		return
	# 前のフレームの格子は、倒した影を消したあとの番号とずれているので作り直す
	_rebuild_grid()
	m_jump = 1.0
	if not m_ready:
		sfx.play("poke_no", 0, -4.0)
		return
	if awakened.size() >= 2 and not fused:
		_resonate()
		return
	var used := _ready_face()
	if used == "surprise":
		var r := Params.sub("むい", "驚きの効果半径")
		var dmg := Params.sub("むい", "驚きの威力")
		var push := Params.sub("むい", "驚きの押し返し")
		for i in query(p_pos, r):
			var off: Vector2 = e_pos[i] - p_pos
			if off.length() < r:
				hit_enemy(i, dmg, off.normalized() * push)
		fx.append({"kind": "ring", "pos": p_pos, "t": 0.0, "life": 0.4, "r": r, "col": WorldView.MUI})
		sfx.play("poke_surprise")
		shake = maxf(shake, 6.0)
	else:
		laugh_t = Params.sub("むい", "笑いの秒")
		fx.append({"kind": "notes", "pos": m_pos, "t": 0.0, "life": 0.8})
	cutin_t = 0.7
	cutin_face = used
	m_face = used
	m_face_t = 1.2
	m_gauge = 0.0
	m_ready = false
	hitstop = maxf(hitstop, Params.sub("ヒットストップ", "つつき"))


## 共鳴: 覚醒した2つの武器が、むいちゃんのきもちでひとつになる。
func _resonate() -> void:
	fused = true
	cutin_t = 0.7
	cutin_face = "surprise"
	m_face = "surprise"
	m_face_t = 1.2
	m_gauge = 0.0
	m_ready = false
	hitstop = maxf(hitstop, 0.2)
	shake = maxf(shake, 8.0)
	sfx.play("card_legend")
	hud.announce("共鳴！ %s" % Upgrades.RESONANCE["name"])
	burst_px(p_pos, 60, [PixelFx.hue(0), PixelFx.hue(4), PixelFx.hue(8), PixelFx.hue(12), PixelFx.hue(16), PixelFx.hue(20)], 160.0, 1.0, 30.0, 2)
	fx.append({"kind": "ring", "pos": p_pos, "t": 0.0, "life": 0.8, "r": 220.0, "col": Color.WHITE})
	_push_away(220.0, 400.0)


# ---- 演出 ----

## ドットの粒をまとめて飛ばす。多すぎるときは古いものから上書きせず、出さない。
func burst_px(pos: Vector2, n: int, cols: Array, speed: float, life: float, up := 0.0, size := 1) -> void:
	for k in n:
		if pt_pos.size() >= pt_cap:
			return
		var a := rng.randf() * TAU
		var v := rng.randf_range(speed * 0.3, speed)
		pt_pos.append(pos)
		pt_vel.append(Vector2.from_angle(a) * v - Vector2(0, up))
		pt_t.append(0.0)
		pt_life.append(rng.randf_range(life * 0.6, life))
		pt_col.append(cols[k % cols.size()])
		pt_size.append(size)


func _update_particles(delta: float) -> void:
	var i := pt_pos.size() - 1
	while i >= 0:
		pt_t[i] += delta
		if pt_t[i] >= pt_life[i]:
			var last := pt_pos.size() - 1
			pt_pos[i] = pt_pos[last]
			pt_vel[i] = pt_vel[last]
			pt_t[i] = pt_t[last]
			pt_life[i] = pt_life[last]
			pt_col[i] = pt_col[last]
			pt_size[i] = pt_size[last]
			pt_pos.resize(last)
			pt_vel.resize(last)
			pt_t.resize(last)
			pt_life.resize(last)
			pt_col.resize(last)
			pt_size.resize(last)
		else:
			pt_vel[i] = pt_vel[i] * (1.0 - 3.0 * delta) + Vector2(0, 60.0 * delta)
			pt_pos[i] += pt_vel[i] * delta
		i -= 1
	# 重くなったら粒の上限を下げ、軽くなったら戻す
	var fps := Engine.get_frames_per_second()
	if fps > 0 and fps < 50:
		pt_cap = maxi(300, pt_cap - 20)
	elif fps >= 58:
		pt_cap = mini(1500, pt_cap + 5)


func _update_fx(delta: float) -> void:
	_update_particles(delta)
	var keep: Array = []
	num_count = 0
	for f in fx:
		f["t"] += delta
		if f["t"] < f["life"]:
			keep.append(f)
			if f["kind"] == "num":
				num_count += 1
	fx = keep


# ---- 一時停止と終わり ----

func pause() -> void:
	if state != State.PLAY:
		return
	state = State.PAUSED
	sfx.music.stream_paused = true
	stick_index = -1
	stick_vec = Vector2.ZERO
	hud.show_pause()


func resume() -> void:
	if state != State.PAUSED:
		return
	sfx.music.stream_paused = false
	state = State.PLAY
	hud.show_play()


func to_title() -> void:
	sfx.set_music(false)
	_reset()
	state = State.TITLE
	hud.show_title()


## 試作の長さに届いた: 夜明け。ここで終えるか、続けて灯すかを選ぶ。
func _dawn() -> void:
	state = State.DAWN
	stick_index = -1
	stick_vec = Vector2.ZERO
	slow_t = 0.0
	sfx.play("best")
	# 朝の光で小鬼がみんな灯りにかわる（1体ごとに明かりが入る）
	var gained := 0.0
	for i in e_pos.size():
		if e_type[i] == IMP:
			e_hp[i] = 0.0
			gained += gem_light()
			burst_px(e_pos[i], 2 if calm() else 5, [WorldView.GEM, Color("#ff9a6b"), Color.WHITE], 60.0, 0.9, 30.0)
			if i % 3 == 0:
				hud.add_mote(e_pos[i])
	light_total += int(gained)
	_cleanup_dead()
	hud.start_dawn()


func keep_going() -> void:
	if state != State.DAWN:
		return
	extended = true
	state = State.PLAY
	hud.show_play()
	hud.announce("延長戦！ 影はもっと強くなる")


func finish_at_dawn() -> void:
	if state == State.DAWN:
		_end(true)


func _end(cleared: bool) -> void:
	sfx.set_music(false)
	state = State.RESULT
	stick_index = -1
	stick_vec = Vector2.ZERO
	slow_t = 0.0
	if not cleared:
		_set_face("void", 99.0)
		sfx.play("lose")
	var score := lights()
	var new_best := score > best
	if new_best:
		best = score
		_save_best()
	hud.show_result(cleared, time_s, level, score, new_best)


## スコアは灯した明かりの数として見せる（払った影の分だけ森の明かりが戻る、という言い方）。
func lights() -> int:
	return light_total


func _notification(what: int) -> void:
	if what == NOTIFICATION_APPLICATION_FOCUS_OUT:
		pause()


var auto_tiers := [0, 0, 0]


## 自動プレイのカード選び: いちばん良いレアリティを取り、同じなら武器を先に（集計用）。
func _autoplay_pick() -> int:
	var best_i := 0
	var best_score := -1.0
	for i in options.size():
		var o: Dictionary = options[i]
		auto_tiers[o["tier"]] += 1
		var sc := float(o["tier"]) * 10.0 + (2.0 if not o["key"] in Upgrades.PASSIVES else 0.0) + (1.0 if o["key"] == "might" else 0.0)
		if sc > best_score:
			best_score = sc
			best_i = i
	return best_i


## --screen weapons: 始めから新しい武器をすべて最大にし、覚醒と共鳴も付けて戦う（見た目を確かめるため）。
var debug_setup_done := false


func _debug_setup() -> void:
	if debug_setup_done or state != State.PLAY:
		return
	debug_setup_done = true
	var args := OS.get_cmdline_user_args()
	var k := args.find("--screen")
	if k < 0 or k + 1 >= args.size() or args[k + 1] != "weapons":
		return
	for kk in ["bell", "lantern", "arrow", "word", "sword"]:
		lv[kk] = Upgrades.WEAPON_MAX
	awakened = {"sword": true, "word": true}
	fused = true
	for kk in 3:
		_drop_item(p_pos + Vector2(-60 + kk * 40, 40), Loot.KINDS[kk + 1])
	l_pos.append(p_pos + Vector2(90, -60))


func _autoplay(delta: float) -> void:
	_debug_setup()
	if _autoplay_shot():
		return
	if state == State.LEVELUP:
		choose(_autoplay_pick())
	elif state == State.CHEST:
		if hud.chest.done():
			close_chest()
		elif hud.chest.t > 2.6:
			hud.chest.skip()
	elif state == State.DAWN:
		if "--endless" in OS.get_cmdline_user_args():
			keep_going()
		else:
			finish_at_dawn()
	elif state == State.PAUSED:
		resume()
	elif state == State.RESULT and not "--shot" in OS.get_cmdline_user_args():
		print("autoplay end: time=%.1f level=%d kills=%d hp=%.0f lights=%s breaks=%d legends=%s awakened=%s fused=%s rare=%d leg=%d offers=%d elites=%d" % [time_s, level, kills, p_hp, Upgrades.num(light_total), breaks, ",".join(legends.keys()), ",".join(awakened.keys()), fused, auto_tiers[1], auto_tiers[2], auto_tiers[0] + auto_tiers[1] + auto_tiers[2], elite_n])
		get_tree().quit()
		return
	if state != State.PLAY:
		return
	# --until 秒: 延長戦の集計で、その秒で終える
	var ui := OS.get_cmdline_user_args().find("--until")
	if ui >= 0 and time_s >= float(OS.get_cmdline_user_args()[ui + 1]):
		_end(true)
		return
	if m_ready:
		poke()
	stick_index = 99
	# 速くなっても影から逃げ切らないよう、歩く強さを落として円を描く
	stick_vec = Vector2.from_angle(time_s * 0.7) * 0.5
	autoplay_log += delta
	if autoplay_log >= 10.0:
		autoplay_log = 0.0
		print("t=%.0f level=%d kills=%d shadows=%d hp=%.0f power=%s hp_scale=%s ratio=%.2f lights=%s fps=%d" % [time_s, level, kills, e_pos.size(), p_hp, Upgrades.num(power_cache), Upgrades.num(hp_scale()), power_cache / hp_scale(), Upgrades.num(light_total), Engine.get_frames_per_second()])


## 確かめる用: -- --autoplay --shot 秒 パス で、起動からその秒の画面を PNG に書いて終わる（窓を出して動かすとき）。
## tools/art/dot_check.py でドットの大きさがそろっているかを調べる。
var shot_wait := -1


## --screen title|levelup|legendary|poke|dawn|dawn2|chest|chest1|chest2|awaken|weapons|pause|result|boss|cutin|cutin2 を付けると、撮る前にその画面を出す（UI のドットを確かめるため）。
func _autoplay_shot() -> bool:
	var args := OS.get_cmdline_user_args()
	var i := args.find("--shot")
	if i < 0 or i + 2 >= args.size() or real_t < float(args[i + 1]):
		return false
	if shot_wait < 0:
		var k := args.find("--screen")
		match args[k + 1] if k >= 0 and k + 1 < args.size() else "":
			"title":
				to_title()
			"levelup":
				pending_levelups = 1
				_open_levelup()
				hud.card_t = 9.0
			"legendary":
				# 3つのレアリティを並べる（枠と光を確かめるため）
				state = State.LEVELUP
				options = [Upgrades.make_option("word", 0, lv, legends), Upgrades.make_option("might", 1, lv, legends), Upgrades.make_option("sword", 2, lv, legends)]
				hud.show_levelup(options)
				hud.card_t = 1.5
			"dawn":
				_dawn()
				hud.dawn_t = 1.0
			"poke":
				# つつけるときのボタン（光る縁）を確かめる
				m_gauge = Params.sub("むい", "ゲージ満タン")
				m_ready = true
				hud.poke_btn.visible = true
				hud.poke_t = 1.0
			"dawn2":
				_dawn()
				hud.show_dawn()
			"awaken":
				# 大剣を最大に、腕力を1つにして、金の宝箱で覚醒させる
				lv["sword"] = Upgrades.WEAPON_MAX
				lv["might"] = 1
				open_chest(2)
				hud.chest.t = 3.0
			"chest", "chest1", "chest2":
				# 宝箱を開ける画面（chest は金、chest1 は銀、chest2 は木）。金は虹が広がりきったところを撮る
				var ct: int = {"chest": 2, "chest1": 1, "chest2": 0}[args[k + 1]]
				open_chest(ct)
				hud.chest.t = 3.3 if ct == 2 else 2.6
			"pause":
				pause()
			"result":
				_end(true)
				hud.result_t = 9.0
			"cutin", "cutin2":
				cutin_t = 0.5
				cutin_face = "smile" if args[k + 1] == "cutin" else "surprise"
			"boss":
				# 大影をりょぽんの近くに呼ぶ（絵を確かめるため）
				boss_spawned = true
				_add_enemy(BOSS, p_pos + Vector2(70, -30))
		# 画面が描き直されるまで数フレーム待つ
		shot_wait = 4
		return true
	shot_wait -= 1
	if shot_wait > 0:
		return true
	var path: String = args[i + 2]
	# 基準の解像度の絵（ゲームが描いたもの）と、拡大して窓に映ったもの（画面から読む）の2枚を書く
	get_viewport().get_texture().get_image().save_png(path)
	var rect := Rect2i(DisplayServer.window_get_position(), DisplayServer.window_get_size())
	var shown := DisplayServer.screen_get_image_rect(rect)
	if shown:
		shown.save_png(path.get_basename() + "_window.png")
	get_tree().quit()
	return true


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
			KEY_F6:
				sfx.use_samples = not sfx.use_samples
				hud.announce("撃破と回収の音: " + ("Lumina" if sfx.use_samples else "合成"))
