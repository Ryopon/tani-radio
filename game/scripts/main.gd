class_name Game
extends Node2D
## ゲーム全体。状態はここに持ち、絵は WorldView、文字とボタンは Hud、音は Sfx が受け持つ。
## 武器は Arsenal、影の種類ごとの動きは Foes、依頼は Quests、むいちゃんの装備は MuiGear が受け持つ。
## 影は数百体になるので、1体ずつノードにせず配列で持ち、格子で近いものだけを調べる。

enum State { TITLE, PLAY, LEVELUP, PAUSED, RESULT, DAWN, CHEST, SHOP }

const IMP := 0
const BOSS := 1
## 中影: 決まった時間に出る強い影。出るたびに変異が1つ付き、倒すと宝箱を落とす。
const ELITE := 2
const BAT := 3
const DARUMA := 4
const FOX := 5
const SPIDER := 6
const MITE := 7
const BOAR := 8
const SHAMAN := 9
## 夜叉影: 夜明け前の2体目のボス。
const YASHA := 10
## 賞金首: 依頼で出る、逃げる影。
const BOUNTY := 11
const TYPES := 12
## 数えずに消す影の印（e_st）。
const VANISH := 99
const CELL := 32.0
const GRID_W := 48
const PLAYER_R := 11.0
const MUI_R := 8.0
## 世界（床・キャラ・影・演出）だけを1.5倍に寄せる。UI と文字の細かさはそのまま。
const ZOOM := 1.5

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
## --prof: 1フレームの処理を区切りごとに測り、10秒ごとに平均を書く（確かめる用）。
var prof_on := false
var prof := {}
var prof_frames := 0

# りょぽん
var p_pos := Vector2.ZERO
var p_dir := Vector2.RIGHT
var p_hp := 100.0
var p_max_hp := 100.0
var p_inv := 0.0
var p_face := "neutral"
var p_face_t := 0.0
var p_walk := 0.0
var p_moving := false
var level := 1
var xp := 0.0
var xp_need := 7
var pending_levelups := 0
var kills := 0
var lv := {}
var options: Array = []
## 伝説（キーが入っていれば付いている。装備の key か、装備に付かない伝説の g_ ではじまる key）。
var legends := {}
## レア以上が出なかった回数（天井）と、限界突破の数。
var pity := 0
var breaks := 0
## 今夜の稼ぎ（スコア、単位は文）。後半は兆や京まで増えるので int（64ビット）で持つ。
var earn := 0
## 夜明けのあとも続けているか。起き上がり（伝説・店）を使ったか。
var extended := false
var revived := false
var revived_meta := false
var power_cache := 1.0
## 印ごとの倍率と、武器ごとの印（伝説が変わったときに作り直す）。
var seal_mult := {}
var seal_of := {}
## カードの引き直しと封じの残り、封じた装備、封じるカードを選んでいるところか、伝説の3択か。
var rerolls := 0
var banishes := 0
var banned := {}
var banish_mode := false
var legend_pick := false
## むいちゃんの装備（key → レベル）。
var mg := {}
## 持ち帰る小判の内訳。
var koban := {}
var elites_killed := 0
var bosses_killed := 0
var flute_cut := 0.0
## ドットの粒（世界の座標）。消えるときはディザで間引く（PixelFx）。
var pt_pos := PackedVector2Array()
var pt_vel := PackedVector2Array()
var pt_t := PackedFloat32Array()
var pt_life := PackedFloat32Array()
var pt_col := PackedColorArray()
var pt_size := PackedByteArray()
var pt_cap := 1500
var kill_stop_at := -9.0
var pop_at := -9.0
## 床に落ちている宝箱（0: 木、1: 銀、2: 金）と、次に中影が出る秒。
var c_pos := PackedVector2Array()
var c_tier := PackedInt32Array()
var elite_n := 0
## 覚醒した武器（キーが入っていれば覚醒済み）と、共鳴でひとつになったか。
var awakened := {}
var fused := false
## 床の落とし物と賽銭箱。
var d_pos := PackedVector2Array()
var d_kind: Array[String] = []
var sb_pos := PackedVector2Array()
var box_cd := 8.0
var cat_t := 0.0
var num_count := 0

# 影（種類ごとの状態も同じ番号の配列で持つ）
var e_pos := PackedVector2Array()
var e_vel := PackedVector2Array()
var e_hp := PackedFloat32Array()
var e_max := PackedFloat32Array()
var e_type := PackedInt32Array()
var e_flash := PackedFloat32Array()
var e_cd := PackedFloat32Array()
## 当たり直しを待つ秒（灯籠の火・鎖鎌・墨の筆）。
var e_rh := PackedFloat32Array()
var e_rh2 := PackedFloat32Array()
var e_rh3 := PackedFloat32Array()
## 状態: 燃焼（秒と1秒あたりのダメージ）、感電（重なりと秒）、凍結、浮き、照らし、釣られた、呪い師のまじない。
var e_fire := PackedFloat32Array()
var e_fire_dmg := PackedFloat32Array()
var e_shock := PackedFloat32Array()
var e_shock_t := PackedFloat32Array()
var e_frz := PackedFloat32Array()
var e_flt := PackedFloat32Array()
var e_lit := PackedFloat32Array()
var e_hook := PackedFloat32Array()
var e_buff := PackedFloat32Array()
## 種類ごとの動きの覚え（向き、2つ目の時計、段階、中影の変異）。
var e_aux := PackedVector2Array()
var e_aux2 := PackedFloat32Array()
var e_st := PackedInt32Array()
var e_mut := PackedInt32Array()
var grid_origin := Vector2.ZERO
var cell_of := PackedInt32Array()
var cell_start := PackedInt32Array()
var cell_fill := PackedInt32Array()
var cell_items := PackedInt32Array()
var rad := PackedFloat32Array()
var spd := PackedFloat32Array()
var touch := PackedFloat32Array()
var frame_no := 0
var spawn_cd := 0.0
var boss_spawned := false
var yasha_spawned := false

# 銭（床に落ちたもの）
var g_pos := PackedVector2Array()
var g_vel := PackedVector2Array()
var g_fly := PackedByteArray()
## 1粒が何枚ぶんか。床の銭が上限を超えたら、新しい銭は落ちている粒にまとめる（数が増えすぎて重くならないように）。
var g_val := PackedInt32Array()
var g_merge := 0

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
var magnet_pop_at := -9.0
var slash_at := -9.0

# むいちゃん
var m_pos := Vector2(-18, 8)
var m_hist := PackedVector2Array()
var m_hist_i := 0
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
var arsenal: Arsenal
var foes: Foes
var quests: Quests
var mui: MuiGear


func _ready() -> void:
	rng.randomize()
	Params.load_all()
	Meta.load_all()
	rad.resize(TYPES)
	spd.resize(TYPES)
	touch.resize(TYPES)
	_setup_input()
	_setup_font()
	arsenal = Arsenal.new(self)
	foes = Foes.new(self)
	quests = Quests.new(self)
	mui = MuiGear.new(self)
	sfx = Sfx.new()
	add_child(sfx)
	cam = Camera2D.new()
	cam.zoom = Vector2(ZOOM, ZOOM)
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
	var args := OS.get_cmdline_user_args()
	if "--autoplay" in args:
		autoplay = true
		debug_invincible = "--invincible" in args
		stress = "--stress" in args
		prof_on = "--prof" in args
		var mi := args.find("--meta")
		if mi >= 0 and mi + 1 < args.size():
			Meta.simulate(args[mi + 1])
		elif "--shot" in args:
			Meta.simulate("none")
		start_game()


# ---- 準備 ----

func _setup_input() -> void:
	_add_action("move_left", [KEY_A, KEY_LEFT], [JOY_BUTTON_DPAD_LEFT], JOY_AXIS_LEFT_X, -1.0)
	_add_action("move_right", [KEY_D, KEY_RIGHT], [JOY_BUTTON_DPAD_RIGHT], JOY_AXIS_LEFT_X, 1.0)
	_add_action("move_up", [KEY_W, KEY_UP], [JOY_BUTTON_DPAD_UP], JOY_AXIS_LEFT_Y, -1.0)
	_add_action("move_down", [KEY_S, KEY_DOWN], [JOY_BUTTON_DPAD_DOWN], JOY_AXIS_LEFT_Y, 1.0)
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


func _reset() -> void:
	time_s = 0.0
	hitstop = 0.0
	shake = 0.0
	p_pos = Vector2.ZERO
	p_dir = Vector2.RIGHT
	p_max_hp = Params.n("最大HP") + 10.0 * Meta.level("hp")
	p_hp = p_max_hp
	p_inv = 0.0
	p_face = "neutral"
	p_face_t = 0.0
	p_moving = false
	level = 1
	xp = 0.0
	xp_need = _xp_for(level)
	pending_levelups = 0
	kills = 0
	lv = Upgrades.start_lv()
	awakened = {}
	fused = false
	d_pos.clear()
	d_kind.clear()
	sb_pos.clear()
	box_cd = 8.0
	cat_t = 0.0
	legends = {}
	pity = 0
	breaks = 0
	earn = 0
	extended = false
	revived = false
	revived_meta = false
	num_count = 0
	rerolls = Meta.level("reroll")
	banishes = Meta.level("banish")
	banned = {}
	banish_mode = false
	legend_pick = false
	mg = {}
	koban = {}
	elites_killed = 0
	bosses_killed = 0
	flute_cut = 0.0
	pt_pos.clear()
	pt_vel.clear()
	pt_t.clear()
	pt_life.clear()
	pt_col.clear()
	pt_size.clear()
	c_pos.clear()
	c_tier.clear()
	elite_n = 0
	e_pos.clear()
	e_vel.clear()
	e_aux.clear()
	e_type.clear()
	e_st.clear()
	e_mut.clear()
	e_hp.clear()
	e_max.clear()
	e_flash.clear()
	e_cd.clear()
	e_rh.clear()
	e_rh2.clear()
	e_rh3.clear()
	e_fire.clear()
	e_fire_dmg.clear()
	e_shock.clear()
	e_shock_t.clear()
	e_frz.clear()
	e_flt.clear()
	e_lit.clear()
	e_hook.clear()
	e_buff.clear()
	e_aux2.clear()
	spawn_cd = 0.3
	boss_spawned = false
	yasha_spawned = false
	g_pos.clear()
	g_vel.clear()
	g_fly.clear()
	g_val.clear()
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
	m_face = "neutral"
	m_face_t = 0.0
	laugh_t = 0.0
	stick_index = -1
	stick_vec = Vector2.ZERO
	arsenal.reset()
	foes.reset()
	quests.reset()
	mui.reset()
	_recalc()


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
	var t_fx := Time.get_ticks_usec()
	if state == State.PLAY or state == State.LEVELUP:
		_update_fx(world_dt if hitstop <= 0.0 else 0.0)
	else:
		_update_fx(delta)
	prof_add("_update_fx", t_fx)
	if state == State.PLAY:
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
	var t0 := Time.get_ticks_usec()
	view.refresh()
	prof_add("view.refresh", t0)
	t0 = Time.get_ticks_usec()
	hud.refresh()
	prof_add("hud.refresh", t0)


func _update_camera(_delta: float) -> void:
	# 寄り（拡大）はドットの大きさが変わるので使わない。ボス撃破はゆっくりと揺れだけで見せる
	# 丸めずに置き、ピクセルへの丸めは描くとき（画面の1ピクセル）に1回だけにする。
	# キャラも同じく丸めずに描くので、りょぽんは画面の真ん中から動かず、床は1ピクセル刻みでなめらかに流れる
	cam.position = p_pos
	var amount := shake * (0.35 if calm() else 1.0)
	if Params.flag("画面のゆれ") and amount > 0.0:
		cam.offset = (Vector2(rng.randf_range(-1, 1), rng.randf_range(-1, 1)) * amount / ZOOM)
	else:
		cam.offset = Vector2.ZERO


func prof_add(key: String, t0: int) -> void:
	if prof_on:
		prof[key] = int(prof.get(key, 0)) + Time.get_ticks_usec() - t0


func _step(delta: float) -> void:
	prof_frames += 1
	time_s += delta
	frame_no += 1
	var t__cache_params := Time.get_ticks_usec()
	_cache_params()
	prof_add("_cache_params", t__cache_params)
	var t__move_player := Time.get_ticks_usec()
	_move_player(delta)
	prof_add("_move_player", t__move_player)
	var t__update_mui := Time.get_ticks_usec()
	_update_mui(delta)
	prof_add("_update_mui", t__update_mui)
	var t_mui_update := Time.get_ticks_usec()
	mui.update(delta)
	prof_add("mui.update", t_mui_update)
	var t__spawn := Time.get_ticks_usec()
	_spawn(delta)
	prof_add("_spawn", t__spawn)
	var t_foes_update_events := Time.get_ticks_usec()
	foes.update_events()
	prof_add("foes.update_events", t_foes_update_events)
	var t__rebuild_grid := Time.get_ticks_usec()
	_rebuild_grid()
	prof_add("_rebuild_grid", t__rebuild_grid)
	var t_foes_update_shamans := Time.get_ticks_usec()
	foes.update_shamans(delta)
	prof_add("foes.update_shamans", t_foes_update_shamans)
	var t__move_enemies := Time.get_ticks_usec()
	_move_enemies(delta)
	prof_add("_move_enemies", t__move_enemies)
	var t__update_status := Time.get_ticks_usec()
	_update_status(delta)
	prof_add("_update_status", t__update_status)
	var t_arsenal_update := Time.get_ticks_usec()
	arsenal.update(delta)
	prof_add("arsenal.update", t_arsenal_update)
	var t_foes_update_bullets := Time.get_ticks_usec()
	foes.update_bullets(delta)
	prof_add("foes.update_bullets", t_foes_update_bullets)
	var t__update_gems := Time.get_ticks_usec()
	_update_gems(delta)
	prof_add("_update_gems", t__update_gems)
	var t__update_chests := Time.get_ticks_usec()
	_update_chests()
	prof_add("_update_chests", t__update_chests)
	var t__update_loot := Time.get_ticks_usec()
	_update_loot(delta)
	prof_add("_update_loot", t__update_loot)
	var t_quests_update := Time.get_ticks_usec()
	quests.update(delta)
	prof_add("quests.update", t_quests_update)
	cat_t = maxf(0.0, cat_t - delta)
	var t__contact_damage := Time.get_ticks_usec()
	_contact_damage()
	prof_add("_contact_damage", t__contact_damage)
	var t__cleanup_dead := Time.get_ticks_usec()
	_cleanup_dead()
	prof_add("_cleanup_dead", t__cleanup_dead)
	_update_chains(delta)
	p_inv = maxf(0.0, p_inv - delta)
	laugh_t = maxf(0.0, laugh_t - delta)
	p_face_t -= delta
	if p_face_t <= 0.0:
		p_face = "neutral"
	if p_hp <= 0.0:
		_try_revive()
	if p_hp <= 0.0:
		_end(false)
	elif not extended and time_s >= Params.n("試作の長さ秒"):
		if Params.sub("延長", "続けられる") > 0.0:
			_dawn()
		else:
			_end(true)
	elif pending_levelups > 0 and levelup_wait <= 0.0:
		_arm_levelup()


## 倒れたとき: 伝説「おかわり」、店の「起き上がり」の順に1度ずつ起きる。
func _try_revive() -> void:
	var how := ""
	if legends.has("breakfast") and not revived:
		revived = true
		how = "おかわり！"
	elif Meta.level("revive") > 0 and not revived_meta:
		revived_meta = true
		how = "起き上がった！"
	if how == "":
		return
	p_hp = p_max_hp * 0.5
	p_inv = 2.0
	hud.announce(how)
	sfx.play("levelup")
	_push_away(160.0, 400.0)
	fx.append({"kind": "ring", "pos": p_pos, "t": 0.0, "life": 0.6, "r": 160.0, "col": WorldView.GLOW})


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
	var speed := Params.n("移動速度") * (1.0 + 0.1 * int(lv["boots"])) * (1.25 if legends.has("boots") else 1.0) * (1.0 + 0.03 * Meta.level("speed"))
	p_pos += v * speed * delta
	p_moving = v.length() > 0.2
	if p_moving:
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


## りょぽんが受けるダメージ（敵に触れた、敵の弾に当たった）。
func hurt(dmg: float) -> void:
	if p_inv > 0.0 or debug_invincible:
		return
	var m := 1.0 - 0.06 * int(lv["armor"])
	if legends.has("armor") and not p_moving:
		m *= 0.5
	var d := dmg * maxf(0.2, m)
	if p_hp - d <= 0.0 and mui.try_charm():
		d = maxf(0.0, p_hp - 1.0)
	p_hp -= d
	p_inv = Params.n("被弾後の無敵秒") + (0.4 if legends.has("boots") else 0.0)
	_set_face("cry", 0.6)
	shake = 5.0
	hurt_t = 0.45
	hitstop = maxf(hitstop, Params.sub("ヒットストップ", "被弾"))
	sfx.play("hurt")
	quests.on_hurt()


func heal(v: float) -> void:
	v *= 1.0 + 0.2 * int(lv["belly"])
	p_hp = minf(p_max_hp, p_hp + v)
	fx.append({"kind": "num", "pos": p_pos + Vector2(0, -18), "t": 0.0, "life": 0.7, "v": v, "strong": false, "heal": true})


## 敵の触れたときのダメージは、時間とともに少しずつ重くなる。
func hp_scale_dmg() -> float:
	return 1.0 + Params.sub("成長", "被ダメージの伸び") * time_s / 60.0


# ---- 強さの倍率 ----

## 毎フレーム何百回も読む値は、フレームの頭で写しておく（辞書を引く回数を減らす）。
func _cache_params() -> void:
	for t in TYPES:
		var p := Params.group(Foes.pname(t))
		rad[t] = float(p.get("半径", 9))
		spd[t] = float(p.get("速さ", 40))
		touch[t] = float(p.get("接触ダメージ", 8))
	power_cache = power()


## 伝説や装備が変わったとき: 印ごとの倍率を作り直す。
func _recalc() -> void:
	var n := {}
	for s in Upgrades.SEALS:
		n[s] = 0
	for k in legends:
		for s in Upgrades.legend_of(k)[2]:
			n[s] = int(n[s]) + 1
	seal_mult = {}
	for s in Upgrades.SEALS:
		var base := Params.sub("成長", "印の倍率")
		for gk in Upgrades.SEAL_OF_G:
			if Upgrades.SEAL_OF_G[gk] == s and legends.has(gk):
				base = Params.sub("成長", "神髄の印の倍率")
		seal_mult[s] = pow(base, maxi(0, int(n[s]) - 1))
	seal_of = {}
	for k in Upgrades.W:
		seal_of[k] = Upgrades.W[k]["seal"]
	power_cache = power()


func seal_count(s: String) -> int:
	var n := 0
	for k in legends:
		if s in Upgrades.legend_of(k)[2]:
			n += 1
	return n


## りょぽんの威力の倍率。レベル、腕力、限界突破、店の腕っぷし、伝説で掛け算に増える。
func power() -> float:
	var gr := Params.group("成長")
	var m := pow(float(gr.get("レベルごとの威力", 1.25)), level - 1)
	m *= pow(float(gr.get("腕力1つの威力", 1.12)), int(lv["might"]))
	m *= pow(float(gr.get("限界突破の威力", 1.2)), breaks)
	m *= pow(1.05, Meta.level("power"))
	var hp_r := clampf(p_hp / maxf(p_max_hp, 1.0), 0.0, 1.0)
	m *= 1.0 + 0.2 * int(lv["brink"]) * (1.0 - hp_r)
	if legends.has("might"):
		m *= 1.5
	if legends.has("belly") and hp_r >= 0.999:
		m *= 1.5
	if legends.has("armor") and not p_moving:
		m *= 1.5
	if legends.has("brink") and hp_r <= 0.3:
		m *= 3.0
	if legends.has("g_moon") and int(time_s / 30.0) % 2 == 1:
		m *= 3.0
	if legends.has("g_once"):
		m *= pow(1.15, legends.size())
	if legends.has("beads"):
		m *= 1.0 + 0.001 * kills
	return m


func interval_mult() -> float:
	var m := 1.0 - 0.08 * int(lv["haste"])
	if legends.has("haste"):
		m *= 0.85
	if laugh_t > 0.0:
		m *= 1.0 - flute_cut
	return maxf(0.15, m)


func area_mult() -> float:
	return 1.0 + 0.1 * int(lv["whet"])


func proj_speed() -> float:
	return (1.0 + 0.1 * int(lv["quill"])) * (2.0 if legends.has("quill") else 1.0)


func proj_life() -> float:
	return 1.0 + 0.1 * int(lv["quill"])


func pierce_bonus() -> int:
	return 2 if legends.has("quill") else 0


func extra_count() -> int:
	return Upgrades.steps_at("tongue", int(lv["tongue"])) + (2 if legends.has("tongue") else 0)


func range_mult() -> float:
	return (1.0 + 0.1 * int(lv["owl"])) * (2.0 if legends.has("owl") else 1.0)


func bullet_slow() -> float:
	return maxf(0.4, 1.0 - 0.1 * int(lv["owl"]))


## 運（カード・依頼・宝箱のレアリティの率に「1＋運」を掛ける）。
func luck() -> float:
	var m := (1.0 + 0.1 * int(lv["star"]) + mui.luck()) * pow(1.06, Meta.level("luck"))
	if legends.has("g_luck"):
		m *= 2.0
	return m - 1.0


func weapon_slots() -> int:
	return Upgrades.WEAPON_SLOTS + (1 if legends.has("g_dual") else 0)


func mui_slots() -> int:
	return MuiGear.SLOTS + Meta.level("mui_slot")


func crit_chance() -> float:
	return 0.05 * int(lv["band"]) + (0.2 if legends.has("owl") else 0.0)


func boss_alive() -> bool:
	for i in e_pos.size():
		if e_type[i] == BOSS or e_type[i] == YASHA:
			return true
	return false


## 影の硬さの倍率。時間とともに掛け算で増える（1分ごとに「影のHPの伸び」倍、延長戦は「延長戦の影のHPの伸び」倍）。
func hp_scale() -> float:
	var start := Params.sub("成長", "影が硬くなり始める秒")
	var dawn := Params.n("試作の長さ秒")
	var m := pow(Params.sub("成長", "影のHPの伸び"), (clampf(time_s, start, maxf(start, dawn)) - start) / 60.0)
	# 延長戦は、もっと速く硬くなる
	if time_s > dawn:
		m *= pow(Params.sub("成長", "延長戦の影のHPの伸び"), (time_s - dawn) / 60.0)
	m *= 1.0 + 0.05 * int(lv["mask"])
	return m


# ---- 影 ----

## 影の種類の名前（params.json のグループ名）。
static func ename(t: int) -> String:
	return Foes.pname(t)


## n 体目の中影が出る秒。決まった秒のあとは、延長戦の間隔ごとに出る。
func _elite_time(n: int) -> float:
	var times: Array = Params.group("中影").get("出る秒", [])
	if n < times.size():
		return float(times[n])
	var last := float(times[-1]) if not times.is_empty() else 0.0
	return maxf(last, Params.n("試作の長さ秒")) + Params.sub("中影", "延長戦の間隔") * (n - times.size() + 1)


func _spawn(delta: float) -> void:
	spawn_cd -= delta
	var cap := int(Params.n("影の上限"))
	if time_s >= _elite_time(elite_n):
		elite_n += 1
		var i := add_enemy(ELITE, spawn_point())
		var mut := rng.randi_range(1, 4)
		e_mut[i] = mut
		if mut == 2:
			e_hp[i] *= 2.0
			e_max[i] = e_hp[i]
		hud.announce("中影が来た（%s）　倒すと宝箱" % Foes.MUTS[mut])
		sfx.play("boss_come", 0, -6.0)
	if not boss_spawned and time_s >= Params.sub("大影", "出る秒"):
		boss_spawned = true
		add_enemy(BOSS, spawn_point())
		hud.announce("大影が来た")
		sfx.play("boss_come")
		shake = maxf(shake, 4.0)
	if not yasha_spawned and time_s >= Params.sub("夜叉影", "出る秒"):
		yasha_spawned = true
		var i := add_enemy(YASHA, spawn_point())
		e_aux2[i] = 3.0
		hud.announce("夜叉影が来た！")
		sfx.play("boss_come")
		shake = maxf(shake, 6.0)
	if spawn_cd > 0.0:
		return
	var row := _spawn_row()
	spawn_cd = float(row.get("間隔", 1.0))
	var count := int(row.get("一度に", 1))
	count = int(roundf(count * (1.0 + 0.1 * int(lv["mask"])) * (2.0 if legends.has("mask") else 1.0)))
	if stress:
		count = cap
	for i in count:
		if e_pos.size() >= cap:
			break
		foes.spawn_one(cap)


func _spawn_row() -> Dictionary:
	var rows: Variant = Params.data.get("出現", [])
	var pick: Dictionary = {}
	if rows is Array:
		for r in rows:
			if r is Dictionary and float(r.get("秒", 0)) <= time_s:
				pick = r
	return pick


## 世界の座標で見えている広さ（画面の大きさを寄せた倍率で割る）。
func view_size() -> Vector2:
	return get_viewport_rect().size / ZOOM


func spawn_point() -> Vector2:
	var size := view_size()
	var dist := size.length() * 0.5 + 30.0
	return p_pos + Vector2.from_angle(rng.randf() * TAU) * dist


func add_enemy(t: int, pos: Vector2) -> int:
	var hp := Params.sub(ename(t), "HP") * hp_scale()
	e_pos.append(pos)
	e_vel.append(Vector2.ZERO)
	e_aux.append(Vector2.ZERO)
	e_hp.append(hp)
	e_max.append(hp)
	e_type.append(t)
	e_st.append(0)
	e_mut.append(0)
	e_flash.append(0.0)
	e_cd.append(Params.sub("大影", "呼ぶ間隔") if t == BOSS else (4.0 if t == ELITE else 0.0))
	e_aux2.append(0.0)
	e_rh.append(0.0)
	e_rh2.append(0.0)
	e_rh3.append(0.0)
	e_fire.append(0.0)
	e_fire_dmg.append(0.0)
	e_shock.append(0.0)
	e_shock_t.append(0.0)
	e_frz.append(0.0)
	e_flt.append(0.0)
	e_lit.append(0.0)
	e_hook.append(0.0)
	e_buff.append(0.0)
	return e_pos.size() - 1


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
	if cell_items.size() != e_pos.size():
		return out
	var a := _cell_xy(pos - Vector2(radius, radius))
	var b := _cell_xy(pos + Vector2(radius, radius))
	for cy in range(a.y, b.y + 1):
		for cx in range(a.x, b.x + 1):
			var k := cy * GRID_W + cx
			for q in range(cell_start[k], cell_start[k + 1]):
				var i := cell_items[q]
				if i < e_pos.size():
					out.append(i)
	return out


func _move_enemies(delta: float) -> void:
	var summons: Array = []
	var parity := frame_no % 3
	var lure: Variant = quests.lure()
	var slow_r := mui.slow_radius()
	var n0 := e_pos.size()
	for i in n0:
		var t := e_type[i]
		var pos := e_pos[i]
		var goal := p_pos
		if lure != null and t == IMP and pos.distance_squared_to(lure) < 160.0 * 160.0:
			goal = lure
		var to := goal - pos
		var d := to.length()
		var v: Vector2
		if t == IMP or t == ELITE or t == BOSS or t == MITE or t == DARUMA or t == SPIDER:
			v = (to / d if d > 0.01 else Vector2.ZERO) * spd[t]
			if t == ELITE and e_mut[i] == 1:
				v *= 1.6
		else:
			v = foes.velocity(i, t, to, d, delta)
		if e_frz[i] > 0.0:
			v *= 0.5 if (t == BOSS or t == YASHA) else 0.0
		elif e_flt[i] > 0.0 and t != BOSS and t != YASHA:
			v = Vector2.ZERO
		if e_buff[i] > 0.0:
			v *= 1.3
		if slow_r > 0.0 and pos.distance_squared_to(m_pos) < slow_r * slow_r:
			v *= 0.7
		v += e_vel[i]
		if e_vel[i] != Vector2.ZERO:
			e_vel[i] = e_vel[i].move_toward(Vector2.ZERO, 900.0 * delta)
		var push := Vector2.ZERO
		# 重なりをほどく。重いので、3分の1ずつ順番のフレームで行い、そのぶん強めに押す
		if (t == IMP or t == MITE) and i % 3 == parity:
			var r := rad[t]
			var c := _cell_xy(pos)
			for cy in range(maxi(c.y - 1, 0), mini(c.y + 2, GRID_W)):
				for cx in range(maxi(c.x - 1, 0), mini(c.x + 2, GRID_W)):
					var k := cy * GRID_W + cx
					for q in range(cell_start[k], cell_start[k + 1]):
						var j := cell_items[q]
						if j == i or j >= n0:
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
		if t == BOSS or (t == ELITE and e_mut[i] == 4):
			e_cd[i] -= delta
			if e_cd[i] <= 0.0:
				e_cd[i] = Params.sub("大影", "呼ぶ間隔") if t == BOSS else 4.0
				summons.append([e_pos[i], int(Params.sub("大影", "呼ぶ数")) if t == BOSS else 3])
		elif t == BAT and pos.distance_squared_to(p_pos) > 800.0 * 800.0:
			# 飛び去ったこうもりは片づける（数えない）
			vanish(i)
	for s in summons:
		foes.summon(s[0], s[1])


## 状態の時計を進め、燃えている影を焼く。当たり直しの時計もここで進める。
func _update_status(delta: float) -> void:
	for i in e_pos.size():
		if e_rh[i] > 0.0:
			e_rh[i] -= delta
		if e_rh2[i] > 0.0:
			e_rh2[i] -= delta
		if e_rh3[i] > 0.0:
			e_rh3[i] -= delta
		if e_fire[i] > 0.0:
			e_fire[i] -= delta
			e_hp[i] -= e_fire_dmg[i] * delta
		if e_shock_t[i] > 0.0:
			e_shock_t[i] -= delta
			if e_shock_t[i] <= 0.0:
				e_shock[i] = 0.0
		if e_frz[i] > 0.0:
			e_frz[i] -= delta
		if e_flt[i] > 0.0:
			e_flt[i] -= delta
		if e_lit[i] > 0.0:
			e_lit[i] -= delta
		if e_hook[i] > 0.0:
			e_hook[i] -= delta
		if e_buff[i] > 0.0:
			e_buff[i] -= delta


## 影に当てる。src は当てた武器（印の倍率）、status は付ける状態（burn、shock、freeze、float、lit）。
func hit_enemy(i: int, base: float, kb: Vector2, show_num := true, src := "", status := "", amt := 0.0) -> void:
	if e_hp[i] <= 0.0:
		return
	var t := e_type[i]
	var mult := signal_mult(e_pos[i].distance_to(p_pos))
	var seal: String = seal_of.get(src, "")
	var dmg := base * power_cache * mult * float(seal_mult.get(seal, 1.0))
	# 状態の掛け合わせ
	if e_frz[i] > 0.0 and seal == "鉄":
		dmg *= 6.0 if (src == "hammer" and legends.has("hammer")) else 3.0
		e_frz[i] = 0.0
		burst_px(e_pos[i], 8, [Color("#8fe0ff"), Color.WHITE], 80.0, 0.5)
	if e_fire[i] > 0.0 and e_shock_t[i] > 0.0:
		dmg *= 2.0
		if real_t - pop_at > 0.12:
			pop_at = real_t
			fx.append({"kind": "blast", "pos": e_pos[i], "t": 0.0, "life": 0.25, "r": 18.0, "col": Color("#ffd45c")})
	if e_flt[i] > 0.0:
		dmg *= 1.5
	if e_lit[i] > 0.0:
		dmg *= 3.0 if legends.has("sky") else 1.5
	if seal == "雷" and e_shock[i] > 0.0:
		dmg *= pow(1.2, e_shock[i])
	if e_hook[i] > 0.0:
		dmg *= 3.0
		e_hook[i] = 0.0
	if e_buff[i] > 0.0:
		dmg *= 0.7
	var crit := rng.randf() < crit_chance()
	if crit:
		dmg *= 4.0 if legends.has("whet") else 2.0
		if legends.has("band") and real_t - slash_at > 0.15:
			slash_at = real_t
			for j in query(e_pos[i], 40.0):
				if j != i and e_pos[j].distance_squared_to(e_pos[i]) < 1600.0:
					e_hp[j] -= dmg * 0.5
			fx.append({"kind": "pring", "pos": e_pos[i], "t": 0.0, "life": 0.25, "r": 40.0, "col": Color.WHITE})
	if seal == "風" and e_fire[i] > 0.0 and rng.randf() < 0.3:
		# 燃焼 × 風: 火がまわりへ広がる
		for j in query(e_pos[i], 34.0):
			if e_pos[j].distance_squared_to(e_pos[i]) < 34.0 * 34.0:
				e_fire[j] = maxf(e_fire[j], 2.0)
				e_fire_dmg[j] = maxf(e_fire_dmg[j], e_fire_dmg[i])
	e_hp[i] -= dmg
	match status:
		"burn":
			e_fire[i] = maxf(e_fire[i], amt)
			e_fire_dmg[i] = maxf(e_fire_dmg[i], base * power_cache * 0.35)
		"shock":
			e_shock[i] = minf(10.0, e_shock[i] + 1.0)
			e_shock_t[i] = 3.0
		"freeze":
			e_frz[i] = maxf(e_frz[i], amt)
		"float":
			if t != BOSS and t != YASHA:
				e_flt[i] = maxf(e_flt[i], amt)
		"lit":
			e_lit[i] = maxf(e_lit[i], amt)
	# ダメージの数字（多すぎると読めないので上限まで。強打と会心は上限を少し超えても出す）
	var strong := mult >= Params.n("近距離の威力倍率") - 0.01
	if (show_num or crit) and (num_count < int(Params.sub("成長", "数字の上限")) or ((strong or crit) and num_count < 60)):
		num_count += 1
		fx.append({"kind": "num", "pos": e_pos[i] + Vector2(rng.randf_range(-4, 4), -10), "t": 0.0, "life": 0.7, "v": dmg, "strong": strong, "crit": crit})
	e_flash[i] = 0.09
	if e_frz[i] <= 0.0:
		e_vel[i] += kb * foes.kb_mult(t)
	if (t == BOSS or t == YASHA) and strong and dmg >= e_max[i] * 0.02:
		hitstop = maxf(hitstop, Params.sub("ヒットストップ", "ボスへの強打"))
	if strong and show_num:
		sfx.play("strong", 0, -8.0)
	if show_num or strong:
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
		var t := e_type[i]
		var pos := e_pos[i]
		if e_st[i] == VANISH:
			# 飛び去ったこうもり、夜明けで銭にかわった影（数えない）
			continue
		kills += 1
		var is_near := pos.distance_to(p_pos) <= near
		quests.on_kill(t, is_near)
		if int(lv["beads"]) > 0:
			p_hp = minf(p_max_hp, p_hp + 0.2 * int(lv["beads"]))
		if legends.has("icicle") and e_frz[i] > 0.0:
			# 伝説「永久凍土」: まわりも凍る
			for j in query(pos, 40.0):
				if e_pos[j].distance_squared_to(pos) < 1600.0:
					e_frz[j] = maxf(e_frz[j], 1.0)
		foes.on_death(t, i, pos)
		match t:
			BOSS, YASHA:
				_boss_killed(pos, t)
			ELITE:
				_elite_killed(pos)
			BOUNTY:
				for k in 20:
					_drop_gem(pos, Vector2.from_angle(rng.randf() * TAU) * rng.randf_range(60.0, 180.0))
				_drop_item(pos, "銭袋")
			_:
				_drop_gem(pos, Vector2.ZERO)
				if t == DARUMA or t == BOAR or t == SHAMAN:
					_drop_gem(pos + Vector2(4, 0), Vector2.from_angle(rng.randf() * TAU) * 60.0)
				chain = mini(chain + 1, int(_fxp("連続の上限"))) if chain_t > 0.0 else 0
				chain_t = _fxp("連続の受付秒")
				burst += 1
				burst_t = _fxp("大量撃破の受付秒")
				sfx.play("kill", chain, -2.0)
				if fx.size() < 500:
					fx.append({"kind": "pop", "pos": pos, "t": 0.0, "life": 0.32, "seed": rng.randf() * TAU})
				burst_px(pos, 3 if calm() else 7, [WorldView.SHADOW_RIM, WorldView.GEM, Color.WHITE], 70.0, 0.4)
				var drop := Params.sub("落とし物", "小鬼が落とす率")
				if rng.randf() * 100.0 < drop:
					_drop_item(pos, Loot.roll(time_s, false, rng, 1.0 + 0.25 * int(lv["belly"])))
				imp_deaths += 1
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
		_remove_enemy(i)


## 倒したことにせず消す（次の片づけで消える）。
func vanish(i: int) -> void:
	e_hp[i] = 0.0
	e_st[i] = VANISH


## 影を1体消す（最後の影を空いた番号へ移す）。
func _remove_enemy(i: int) -> void:
	var last := e_pos.size() - 1
	e_pos[i] = e_pos[last]
	e_vel[i] = e_vel[last]
	e_aux[i] = e_aux[last]
	e_hp[i] = e_hp[last]
	e_max[i] = e_max[last]
	e_type[i] = e_type[last]
	e_st[i] = e_st[last]
	e_mut[i] = e_mut[last]
	e_flash[i] = e_flash[last]
	e_cd[i] = e_cd[last]
	e_aux2[i] = e_aux2[last]
	e_rh[i] = e_rh[last]
	e_rh2[i] = e_rh2[last]
	e_rh3[i] = e_rh3[last]
	e_fire[i] = e_fire[last]
	e_fire_dmg[i] = e_fire_dmg[last]
	e_shock[i] = e_shock[last]
	e_shock_t[i] = e_shock_t[last]
	e_frz[i] = e_frz[last]
	e_flt[i] = e_flt[last]
	e_lit[i] = e_lit[last]
	e_hook[i] = e_hook[last]
	e_buff[i] = e_buff[last]
	e_pos.resize(last)
	e_vel.resize(last)
	e_aux.resize(last)
	e_hp.resize(last)
	e_max.resize(last)
	e_type.resize(last)
	e_st.resize(last)
	e_mut.resize(last)
	e_flash.resize(last)
	e_cd.resize(last)
	e_aux2.resize(last)
	e_rh.resize(last)
	e_rh2.resize(last)
	e_rh3.resize(last)
	e_fire.resize(last)
	e_fire_dmg.resize(last)
	e_shock.resize(last)
	e_shock_t.resize(last)
	e_frz.resize(last)
	e_flt.resize(last)
	e_lit.resize(last)
	e_hook.resize(last)
	e_buff.resize(last)


func _elite_killed(pos: Vector2) -> void:
	elites_killed += 1
	for k in 10:
		_drop_gem(pos, Vector2.from_angle(rng.randf() * TAU) * rng.randf_range(60.0, 160.0))
	_drop_chest(pos, _roll_chest())
	fx.append({"kind": "ring", "pos": pos, "t": 0.0, "life": 0.5, "r": 70.0, "col": WorldView.GEM})
	burst_px(pos, 20, [WorldView.SHADOW_RIM, WorldView.GEM, Color.WHITE], 120.0, 0.6)
	hitstop = maxf(hitstop, Params.sub("ヒットストップ", "まとめて撃破"))
	shake = maxf(shake, 5.0)
	sfx.play("big")


## 宝箱の格を引く（params.json の「宝箱」）。宝探しの勘と宝の地図で1段上がりやすい。
func _roll_chest() -> int:
	var p := Params.group("宝箱")
	var w := [float(p.get("木", 70)), float(p.get("銀", 25)), float(p.get("金", 5))]
	var r: float = rng.randf() * (w[0] + w[1] + w[2])
	var t := 0
	if r < w[2]:
		t = 2
	elif r < w[2] + w[1]:
		t = 1
	if rng.randf() < 0.08 * int(lv["hunch"]) + mui.chest_up():
		t = mini(2, t + 1)
	if legends.has("hunch"):
		t = maxi(t, 1)
	return t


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
	# 覚醒が2つそろっていれば共鳴。銀と金は、覚醒できるなら1つ目が必ず覚醒
	if awakened.size() >= 2 and not fused:
		_resonate()
		items.append({"key": "awaken_word", "tier": 2, "legend": true, "label": Upgrades.RESONANCE["name"], "awaken": true})
		n -= 1
	var ready := Upgrades.awaken_ready(lv, awakened)
	if t >= 1 and not ready.is_empty() and n > 0:
		var w: String = ready[0]
		awakened[w] = true
		items.append({"key": "awaken_" + w, "tier": 2, "legend": true, "label": Upgrades.AWAKEN[w]["name"], "awaken": true})
		n -= 1
	# 銀と金は、むいちゃんの装備が入っていることがある
	if t >= 1 and n > 0 and rng.randf() < [0.0, 0.3, 0.6][t]:
		var gk := give_mui_gear()
		if gk != "":
			items.append({"key": gk, "tier": 1, "legend": false, "label": "%s %d" % [Upgrades.name_of(gk), int(mg[gk])]})
			n -= 1
	var pool := Upgrades.pool(lv, Meta.unlocked, banned, weapon_slots(), Upgrades.PASSIVE_SLOTS)
	for k in n:
		var tier := Upgrades.roll_tier(level, luck(), rng)
		if t == 1:
			tier = maxi(tier, 1 if k == 0 else 0)
		elif t == 2:
			tier = 2 if k == n - 1 else maxi(tier, 1)
		# 金の最後は、ときどき装備に付かない伝説
		if t == 2 and k == n - 1 and rng.randf() < 0.35:
			var gl: Array = Upgrades.G.keys().filter(func(x): return not legends.has(x))
			if not gl.is_empty():
				var key: String = gl[rng.randi_range(0, gl.size() - 1)]
				apply_option(Upgrades.legend_option(key))
				items.append({"key": key, "tier": 2, "legend": true, "label": Upgrades.legend_of(key)[0]})
				continue
		var key2: String = pool[rng.randi_range(0, pool.size() - 1)] if not pool.is_empty() else "sword"
		var o := Upgrades.make_option(key2, tier, lv, legends)
		var label := "%s +%d" % [Upgrades.name_of(key2), int(o["inc"])] if int(o["inc"]) > 0 else "限界突破"
		if o["legend"]:
			label = Upgrades.legend_of(key2)[0]
		items.append({"key": key2, "tier": tier, "legend": o["legend"], "label": label})
		apply_option(o)
		pool = Upgrades.pool(lv, Meta.unlocked, banned, weapon_slots(), Upgrades.PASSIVE_SLOTS)
	var bonus := coin_value() * float([20, 100, 800][t])
	earn += int(bonus)
	state = State.CHEST
	stick_index = -1
	stick_vec = Vector2.ZERO
	hud.show_chest(t, items, bonus)
	if not items.is_empty() and items[0].get("awaken", false):
		hud.announce("%s！ %s" % ["共鳴" if fused and items[0]["label"] == Upgrades.RESONANCE["name"] else "覚醒", items[0]["label"]])


func close_chest() -> void:
	if state != State.CHEST:
		return
	state = State.PLAY
	hud.show_play()
	_push_away(_fxp("選んだときの押し返し半径") * 1.4, _fxp("選んだときの押し返し"))


func _push_away(r: float, push: float) -> void:
	for i in query(p_pos, r):
		var off: Vector2 = e_pos[i] - p_pos
		if off.length() < r and e_type[i] != BOSS and e_type[i] != YASHA:
			e_vel[i] += off.normalized() * push * foes.kb_mult(e_type[i])
	fx.append({"kind": "ring", "pos": p_pos, "t": 0.0, "life": 0.4, "r": r, "col": WorldView.GLOW})


## むいちゃんの装備を1つ足す（新しいものか、持っているもののレベル）。足したものの key（無ければ ""）。
func give_mui_gear() -> String:
	var full := mg.size() >= mui_slots()
	var cands: Array = []
	for k in MuiGear.DEFS:
		var own := int(mg.get(k, 0))
		if own >= MuiGear.MAX:
			continue
		if own == 0 and (full or not Meta.unlocked.has(k)):
			continue
		cands.append(k)
	if cands.is_empty():
		return ""
	var k: String = cands[rng.randi_range(0, cands.size() - 1)]
	mg[k] = int(mg.get(k, 0)) + 1
	mui_cheer("smile")
	return k


# ---- 落とし物と賽銭箱 ----

func _drop_item(pos: Vector2, kind: String) -> void:
	# 拾われずにたまりすぎたら、いちばん古いものから消す
	if d_pos.size() >= 30:
		d_pos.remove_at(0)
		d_kind.remove_at(0)
	d_pos.append(pos)
	d_kind.append(kind)


func _update_loot(delta: float) -> void:
	# 賽銭箱を置く（画面の少し外。遠く離れたものは片づける）
	box_cd -= delta
	for i in range(sb_pos.size() - 1, -1, -1):
		if sb_pos[i].distance_to(p_pos) > 700.0:
			sb_pos.remove_at(i)
	if box_cd <= 0.0:
		box_cd = Params.sub("落とし物", "賽銭箱の間隔")
		if sb_pos.size() < int(Params.sub("落とし物", "賽銭箱の上限")):
			var a := rng.randf() * TAU
			sb_pos.append(p_pos + Vector2.from_angle(a) * rng.randf_range(150.0, 210.0))
	for i in range(d_pos.size() - 1, -1, -1):
		if d_pos[i].distance_to(p_pos) < PLAYER_R + 10.0 or d_pos[i].distance_to(m_pos) < MUI_R + 6.0:
			var k := d_kind[i]
			d_pos.remove_at(i)
			d_kind.remove_at(i)
			_use_item(k)
		elif d_pos[i].distance_to(p_pos) > 900.0:
			d_pos.remove_at(i)
			d_kind.remove_at(i)


## 武器が賽銭箱に当たったら壊して、中身を出す。
func hit_boxes(at: Vector2, r: float) -> void:
	for i in range(sb_pos.size() - 1, -1, -1):
		if sb_pos[i].distance_to(at) < r + 8.0:
			var pos := sb_pos[i]
			sb_pos.remove_at(i)
			_drop_item(pos, Loot.roll(time_s, true, rng, 1.0 + 0.25 * int(lv["belly"])))
			burst_px(pos + Vector2(0, -6), 14, [Color("#a8743e"), Color("#ffd45c"), Color("#fff1b0")], 90.0, 0.6, 40.0)
			sfx.play("pick", 8, -4.0)


func _use_item(kind: String) -> void:
	var p := Params.group("落とし物")
	match kind:
		"おにぎり":
			heal(float(p.get("おにぎりの回復", 30)))
			hud.announce("おにぎり  HP +%d" % int(float(p.get("おにぎりの回復", 30)) * (1.0 + 0.2 * int(lv["belly"]))))
		"銭袋":
			var v := coin_value() * float(p.get("銭袋の稼ぎ", 30))
			earn += int(v)
			for k in 8:
				hud.add_mote(p_pos + Vector2(rng.randf_range(-10, 10), rng.randf_range(-10, 10)))
			hud.announce("銭袋  稼ぎ +%s文" % Upgrades.num(v))
		"星のしずく":
			for k in g_fly.size():
				g_fly[k] = 1
				g_vel[k] = Vector2.ZERO
			hud.announce("星のしずく  銭が集まってくる")
		"招き猫":
			cat_t = float(p.get("招き猫の秒数", 10))
			hud.announce("招き猫  稼ぎ ×2（%d秒）" % int(cat_t))
		"夜明けの鐘":
			_rebuild_grid()
			var r := view_size().length() * 0.5
			for i in query(p_pos, r):
				if (e_type[i] == IMP or e_type[i] == BAT or e_type[i] == MITE) and e_pos[i].distance_to(p_pos) < r:
					e_hp[i] = 0.0
			fx.append({"kind": "ring", "pos": p_pos, "t": 0.0, "life": 0.7, "r": r, "col": Color("#ff9a6b")})
			shake = maxf(shake, 6.0)
			hud.announce("夜明けの鐘！")
	sfx.play("chest_item", 2, -3.0)
	burst_px(p_pos, 10, [WorldView.GEM, Color.WHITE], 60.0, 0.5, 20.0)


func _boss_killed(pos: Vector2, t: int) -> void:
	bosses_killed += 1
	_drop_chest(pos + Vector2(0, 10), 2)
	# 銭を噴水のように出す
	for k in int(Params.sub("大影", "落とすかけら")) * (2 if t == YASHA else 1):
		_drop_gem(pos, Vector2.from_angle(rng.randf() * TAU) * rng.randf_range(90.0, 260.0))
	fx.append({"kind": "boom", "pos": pos, "t": 0.0, "life": 0.9, "flash": can_flash()})
	hitstop = maxf(hitstop, Params.sub("ヒットストップ", "ボス撃破"))
	slow(_fxp("ボス撃破のゆっくり秒"), _fxp("ボス撃破のゆっくり速さ"))
	shake = 9.0
	sfx.play("boss_kill")
	hud.announce("%sを払った！" % ename(t))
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
		if e_frz[i] > 0.0 or e_flt[i] > 0.0:
			continue
		var rr := PLAYER_R + rad[t]
		if e_pos[i].distance_squared_to(p_pos) < rr * rr:
			hurt(touch[t] * hp_scale_dmg() * (2.0 if e_st[i] == 2 else 1.0))
			return


# ---- 銭 ----

func _drop_gem(pos: Vector2, vel: Vector2) -> void:
	if g_pos.size() >= int(Params.n("床の銭の上限")):
		# 遠い粒からまとめていく（順番に回して、同じ粒にだけ寄らないように）
		g_merge = (g_merge + 1) % g_pos.size()
		g_val[g_merge] += 1
		return
	g_pos.append(pos)
	g_vel.append(vel)
	g_fly.append(0)
	g_val.append(1)


func _update_gems(delta: float) -> void:
	var magnet := Params.n("拾う半径") * (1.0 + 0.3 * int(lv["magnet"])) * (1.0 + 0.1 * Meta.level("pick"))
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
			var v := g_val[i]
			# 最後の粒を空いた番号へ移して消す（後ろから回しているので、移した粒は調べ済み）
			var last := g_pos.size() - 1
			g_pos[i] = g_pos[last]
			g_vel[i] = g_vel[last]
			g_fly[i] = g_fly[last]
			g_val[i] = g_val[last]
			g_pos.resize(last)
			g_vel.resize(last)
			g_fly.resize(last)
			g_val.resize(last)
			_collect_gem(gp, v)
		i -= 1


func _collect_gem(at: Vector2, v := 1) -> void:
	xp += (1.0 + 0.08 * int(lv["early"])) * (1.0 + 0.1 * int(lv["mask"])) * v
	earn += int(coin_value()) * v
	for k in v:
		quests.on_coin()
	# 拾うたびに音階を1つ上げ、2オクターブで止まる（間が空くと戻る）
	pick_step = mini(pick_step + 1, Sfx.SCALE.size() - 1) if pick_t > 0.0 else 0
	pick_t = _fxp("回収の音階が戻る秒")
	sfx.play("pick", pick_step, -6.0)
	hud.xp_pulse()
	hud.add_mote(p_pos)
	if legends.has("magnet") and real_t - magnet_pop_at > 0.1:
		# 伝説「引力」: 拾うたびに、まわりで小さく弾ける
		magnet_pop_at = real_t
		arsenal.explode(at, 26.0, 10.0, "")
	while xp >= xp_need:
		xp -= xp_need
		level += 1
		xp_need = _xp_for(level)
		pending_levelups += 1


## 銭1枚の稼ぎ。時間とともに掛け算で増え、連続で倒しているほど多い。
func coin_value() -> float:
	var gr := Params.group("成長")
	var v := float(gr.get("銭1枚の稼ぎ", 1)) * pow(float(gr.get("稼ぎの伸び", 15)), time_s / 60.0)
	v *= 1.0 + float(gr.get("連続ごとの稼ぎ", 0.1)) * chain
	v *= 1.0 + 0.1 * int(lv["purse"])
	v *= 1.0 + 0.15 * int(lv["mask"])
	if legends.has("star"):
		v *= 2.0
	if legends.has("purse"):
		v *= 2.0
	if legends.has("mask"):
		v *= 3.0
	if cat_t > 0.0:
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


func card_count() -> int:
	return 4 if legends.has("early") else 3


func _open_levelup() -> void:
	if state != State.PLAY:
		return
	_roll_options()
	state = State.LEVELUP
	legend_pick = false
	banish_mode = false
	hud.show_levelup(options, "")


func _roll_options() -> void:
	var keys := Upgrades.pool(lv, Meta.unlocked, banned, weapon_slots(), Upgrades.PASSIVE_SLOTS)
	var roll := Upgrades.roll_offers(keys, lv, legends, level, pity, luck(), card_count(), rng)
	options = roll["options"]
	pity = roll["pity"]


## 伝説の3択（レジェンダリーの依頼のごほうび）。
func open_legend_pick() -> bool:
	var pool := Upgrades.legend_pool(lv, legends)
	if pool.is_empty():
		return false
	pool.shuffle()
	options = []
	for k in pool.slice(0, 3):
		options.append(Upgrades.legend_option(k))
	state = State.LEVELUP
	legend_pick = true
	banish_mode = false
	stick_index = -1
	stick_vec = Vector2.ZERO
	hud.show_levelup(options, "伝説を1つ選んでください")
	return true


## カードを引き直す（店の「引き直し」の回数ぶん）。
func reroll() -> void:
	if state != State.LEVELUP or legend_pick or rerolls <= 0 or not hud.cards_ready():
		return
	rerolls -= 1
	_roll_options()
	sfx.play("card_new", 0, -2.0)
	hud.show_levelup(options, "")


func toggle_banish() -> void:
	if state != State.LEVELUP or legend_pick or banishes <= 0:
		return
	banish_mode = not banish_mode
	hud.update_card_tools()


## カード（または宝箱の中身）1つを付ける。
func apply_option(o: Dictionary) -> void:
	var key: String = o["key"]
	if o.get("only_legend", false):
		legends[key] = true
		_recalc()
		return
	var inc: int = o["inc"]
	lv[key] = int(lv[key]) + inc
	breaks += int(o["break"])
	if o["legend"]:
		legends[key] = true
	if key == "breakfast":
		p_max_hp += 20.0 * inc
		p_hp = minf(p_max_hp, p_hp + 20.0 * inc)
	_recalc()


func choose(index: int) -> void:
	if state != State.LEVELUP or index < 0 or index >= options.size() or not hud.cards_ready():
		return
	var o: Dictionary = options[index]
	if banish_mode:
		# 封じる: その装備は今夜もう出ない。カードを引き直す
		banish_mode = false
		banishes -= 1
		banned[o["key"]] = true
		hud.announce("%s を封じた" % Upgrades.name_of(o["key"]))
		_roll_options()
		hud.show_levelup(options, "")
		return
	apply_option(o)
	if int(o["tier"]) == 2:
		sfx.play("best")
		shake = maxf(shake, 4.0)
		fx.append({"kind": "ring", "pos": p_pos, "t": 0.0, "life": 0.6, "r": 140.0, "col": Color("#ffc93c")})
	sfx.play("choose")
	if legend_pick:
		legend_pick = false
	else:
		pending_levelups -= 1
		if pending_levelups > 0:
			_open_levelup()
			return
	state = State.PLAY
	hud.show_play()
	# 選んだ瞬間、まわりの影を押し返す
	_push_away(_fxp("選んだときの押し返し半径"), _fxp("選んだときの押し返し"))


# ---- 依頼のごほうび ----

func quest_reward(tier: int, kb: int) -> void:
	koban["依頼"] = int(koban.get("依頼", 0)) + kb
	earn += int(coin_value() * [30.0, 120.0, 600.0][tier])
	sfx.play("best")
	fx.append({"kind": "ring", "pos": p_pos, "t": 0.0, "life": 0.6, "r": 120.0, "col": Hud.TIER_COL[tier]})
	mui_cheer("smile")
	var near := p_pos + p_dir * 30.0
	match tier:
		0:
			if rng.randf() < 0.5:
				_drop_item(near, "おにぎり")
			else:
				pending_levelups += 1
		1:
			_drop_chest(near, 1)
			var gk := give_mui_gear()
			if gk != "":
				hud.announce("むいちゃんの装備：%s Lv%d" % [Upgrades.name_of(gk), int(mg[gk])])
		2:
			var gk := give_mui_gear()
			var un := Meta.unlock_random(rng)
			if un != "":
				hud.announce("解放！ %s" % Upgrades.name_of(un))
			elif gk != "":
				hud.announce("むいちゃんの装備：%s Lv%d" % [Upgrades.name_of(gk), int(mg[gk])])
			if rng.randf() < 0.5 or not open_legend_pick():
				_drop_chest(near, 2)


# ---- むいちゃん ----

func _update_mui(delta: float) -> void:
	m_hist[m_hist_i] = p_pos
	m_hist_i = (m_hist_i + 1) % m_hist.size()
	var target := m_hist[m_hist_i] + Vector2(-6, 6)
	# 近くの銭（拾い籠があれば落とし物も）を拾いに跳ねていく（りょぽんから離れすぎない範囲で）
	var reach := Params.sub("むい", "拾いに行く半径") * mui.pick_reach_mult()
	var best_d := reach
	var found := false
	for k in g_pos.size():
		var d := g_pos[k].distance_to(m_pos)
		if d < best_d and g_pos[k].distance_to(p_pos) < 150.0 * mui.pick_reach_mult():
			best_d = d
			target = g_pos[k]
			found = true
	if mui.lv("basket") > 0:
		for k in d_pos.size():
			var d := d_pos[k].distance_to(m_pos)
			if d < reach * 1.5:
				target = d_pos[k]
				found = true
				break
	var speed := Params.n("移動速度") * 1.3
	var to := target - m_pos
	if not found and m_pos.distance_to(p_pos) < 24.0 and to.length() < 30.0:
		to = Vector2.ZERO
	if to.length() > 1.0:
		m_pos += to.normalized() * minf(to.length(), speed * delta)
		m_hop += delta * 14.0
	m_jump = maxf(0.0, m_jump - delta * 3.0)
	m_face_t -= delta
	if m_face_t <= 0.0:
		m_face = "neutral"


## むいちゃんの装備が動いたときの顔。
func mui_cheer(face: String) -> void:
	m_face = face
	m_face_t = 1.0
	m_jump = 1.0


## 小太鼓: りょぽんのまわりに衝撃波（今までの「驚き」）。
func mui_shockwave(dmg: float) -> void:
	var r := Params.sub("むい", "驚きの効果半径")
	var push := Params.sub("むい", "驚きの押し返し")
	for i in query(p_pos, r):
		var off: Vector2 = e_pos[i] - p_pos
		if off.length() < r:
			hit_enemy(i, dmg, off.normalized() * push, true, "")
	fx.append({"kind": "ring", "pos": p_pos, "t": 0.0, "life": 0.4, "r": r, "col": WorldView.MUI})
	sfx.play("poke_surprise")
	shake = maxf(shake, 4.0)
	cutin_t = 0.7
	cutin_face = "surprise"
	mui_cheer("surprise")


## にんじん: むいちゃんが近くの影に体当たりする。
func mui_dash(dmg: float) -> void:
	var best := -1
	var bd := 110.0 * 110.0
	for i in query(m_pos, 110.0):
		var d2 := e_pos[i].distance_squared_to(m_pos)
		if d2 < bd:
			bd = d2
			best = i
	if best < 0:
		return
	var at := e_pos[best]
	m_pos = m_pos.lerp(at, 0.8)
	hit_enemy(best, dmg, (at - p_pos).normalized() * 120.0, true, "")
	burst_px(at, 6, [WorldView.MUI, Color("#ff9a3c")], 60.0, 0.4)
	mui_cheer("smile")


## 共鳴: 覚醒した2つの武器が、むいちゃんのきもちでひとつになる。
func _resonate() -> void:
	fused = true
	cutin_t = 0.7
	cutin_face = "surprise"
	mui_cheer("surprise")
	hitstop = maxf(hitstop, 0.2)
	shake = maxf(shake, 8.0)
	sfx.play("card_legend")
	burst_px(p_pos, 60, [PixelFx.hue(0), PixelFx.hue(4), PixelFx.hue(8), PixelFx.hue(12), PixelFx.hue(16), PixelFx.hue(20)], 160.0, 1.0, 30.0, 2)
	fx.append({"kind": "ring", "pos": p_pos, "t": 0.0, "life": 0.8, "r": 220.0, "col": Color.WHITE})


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


func open_shop() -> void:
	state = State.SHOP
	hud.show_shop()


## 試作の長さに届いた: 夜明け。ここで終えるか、続けるかを選ぶ。
func _dawn() -> void:
	state = State.DAWN
	stick_index = -1
	stick_vec = Vector2.ZERO
	slow_t = 0.0
	sfx.play("best")
	# 朝の光で小さな影がみんな銭にかわる（1体ごとに稼ぎが入る）
	var gained := 0.0
	for i in e_pos.size():
		var t := e_type[i]
		if t != BOSS and t != YASHA and t != ELITE:
			vanish(i)
			gained += coin_value()
			burst_px(e_pos[i], 2 if calm() else 5, [WorldView.GEM, Color("#ff9a6b"), Color.WHITE], 60.0, 0.9, 30.0)
			if i % 3 == 0:
				hud.add_mote(e_pos[i])
	earn += int(gained)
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


## 持ち帰る小判の内訳を決める（夜の終わりに1度）。
func _settle_koban(cleared: bool) -> int:
	var dawn := Params.n("試作の長さ秒")
	var kp := Params.group("小判")
	koban["時間"] = int(minf(time_s, dawn) / 60.0 * float(kp.get("1分ごと", 10)))
	koban["中影"] = elites_killed * int(kp.get("中影", 10))
	koban["ボス"] = bosses_killed * int(kp.get("ボス", 40))
	if cleared or extended:
		koban["夜明け"] = int(kp.get("夜明け", 100))
	if time_s > dawn:
		koban["延長戦"] = int((time_s - dawn) / 60.0 * float(kp.get("延長戦の1分ごと", 30)))
	var total := 0
	for k in koban:
		total += int(koban[k])
	var m := (1.0 + 0.1 * Meta.level("trade")) * mui.koban_mult() * (1.2 if legends.has("purse") else 1.0)
	return int(roundf(total * m))


func _end(cleared: bool) -> void:
	sfx.set_music(false)
	state = State.RESULT
	stick_index = -1
	stick_vec = Vector2.ZERO
	slow_t = 0.0
	if not cleared:
		_set_face("void", 99.0)
		sfx.play("lose")
	var got := _settle_koban(cleared)
	var new_best := Meta.finish_night(got, earn)
	hud.show_result(cleared, time_s, level, earn, new_best, got)


func _notification(what: int) -> void:
	if what == NOTIFICATION_APPLICATION_FOCUS_OUT:
		pause()


# ---- 確かめる用（自動プレイと撮影） ----

var auto_tiers := [0, 0, 0]
var runs_left := 0
var run_log: Array = []


## 自動プレイのカード選び: いちばん良いレアリティを取り、同じなら武器を先に（集計用）。
func _autoplay_pick() -> int:
	var best_i := 0
	var best_score := -1.0
	for i in options.size():
		var o: Dictionary = options[i]
		auto_tiers[o["tier"]] += 1
		var sc := float(o["tier"]) * 10.0 + (2.0 if Upgrades.is_weapon(o["key"]) else 0.0) + (1.0 if o["key"] == "might" else 0.0) + rng.randf() * 0.5
		if sc > best_score:
			best_score = sc
			best_i = i
	return best_i


## --screen weapons: 始めから武器をたくさん最大にし、覚醒と共鳴も付けて戦う（見た目を確かめるため）。
var debug_setup_done := false


func _debug_setup() -> void:
	if debug_setup_done or state != State.PLAY:
		return
	debug_setup_done = true
	var args := OS.get_cmdline_user_args()
	var k := args.find("--screen")
	if k < 0 or k + 1 >= args.size():
		return
	match args[k + 1]:
		"weapons":
			for kk in ["bell", "lantern", "arrow", "word", "sword", "sickle", "shuriken", "coin"]:
				lv[kk] = Upgrades.WEAPON_MAX
			awakened = {"sword": true, "word": true}
			fused = true
			for kk in 3:
				_drop_item(p_pos + Vector2(-60 + kk * 40, 40), Loot.KINDS[kk + 1])
			sb_pos.append(p_pos + Vector2(90, -60))
		"weapons2":
			for kk in ["drum", "icicle", "whirl", "talisman", "firework", "fox", "fan", "brush", "mirror", "sky"]:
				lv[kk] = Upgrades.WEAPON_MAX
			legends = {"brush": true, "sky": true, "fox": true}
			for kk in 6:
				mg[MuiGear.DEFS.keys()[kk]] = 2
		"foes":
			for t in [BAT, DARUMA, FOX, SPIDER, MITE, BOAR, SHAMAN, BOUNTY]:
				add_enemy(t, p_pos + Vector2.from_angle(TAU * t / 8.0) * 110.0)
			var y := add_enemy(YASHA, p_pos + Vector2(0, -150))
			e_aux2[y] = 99.0
		"quest":
			quests.start("deliver", 1)
	_recalc()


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
		_autoplay_result()
		return
	if state != State.PLAY:
		return
	# --until 秒: 延長戦の集計で、その秒で終える
	var ui := OS.get_cmdline_user_args().find("--until")
	if ui >= 0 and time_s >= float(OS.get_cmdline_user_args()[ui + 1]):
		_end(true)
		return
	stick_index = 99
	# 速くなっても影から逃げ切らないよう、歩く強さを落として円を描く。依頼の品があればそちらへ
	var tgt: Variant = quests.target()
	if tgt != null and quests.q["kind"] != "bounty":
		stick_vec = ((tgt as Vector2) - p_pos).normalized() * 0.8
	elif not quests.q.is_empty() and quests.q["kind"] == "still":
		stick_vec = Vector2.ZERO
	else:
		stick_vec = Vector2.from_angle(time_s * 0.7) * 0.6
	autoplay_log += delta
	if autoplay_log >= 10.0 and not "--quiet" in OS.get_cmdline_user_args():
		autoplay_log = 0.0
		if prof_on and prof_frames > 0:
			var keys := prof.keys()
			keys.sort_custom(func(a, b): return prof[a] > prof[b])
			var parts: Array = []
			for k in keys:
				parts.append("%s=%.2f" % [k, float(prof[k]) / prof_frames / 1000.0])
			print("prof ms/frame: " + " ".join(parts))
			print("counts: gems=%d particles=%d fx=%d bullets=%d" % [g_pos.size(), pt_pos.size(), fx.size(), arsenal.bullets.size()])
			prof = {}
			prof_frames = 0
		print("t=%.0f level=%d kills=%d shadows=%d hp=%.0f power=%s hp_scale=%s ratio=%.2f earn=%s fps=%d" % [time_s, level, kills, e_pos.size(), p_hp, Upgrades.num(power_cache), Upgrades.num(hp_scale()), power_cache / hp_scale(), Upgrades.num(earn), Engine.get_frames_per_second()])


## 自動プレイの1夜の終わり。--runs N なら N 夜続けて、倒れた秒の中央値と夜明けまでの割合を出す。
func _autoplay_result() -> void:
	var args := OS.get_cmdline_user_args()
	var ri := args.find("--runs")
	var runs := int(args[ri + 1]) if ri >= 0 and ri + 1 < args.size() else 1
	run_log.append({"time": time_s, "dawn": time_s >= Params.n("試作の長さ秒"), "level": level, "legends": legends.size(), "quests": quests.done_count, "koban": Meta.koban})
	print("night %d: time=%.1f level=%d kills=%d earn=%s breaks=%d legends=%s mui=%s quests=%s/%d rare=%d leg=%d offers=%d elites=%d" % [run_log.size(), time_s, level, kills, Upgrades.num(earn), breaks, ",".join(legends.keys()), ",".join(mg.keys()), str(quests.done_count), quests.failed, auto_tiers[1], auto_tiers[2], auto_tiers[0] + auto_tiers[1] + auto_tiers[2], elite_n])
	if run_log.size() < runs:
		start_game()
		return
	var times: Array = run_log.map(func(r): return r["time"])
	times.sort()
	var dawns := run_log.filter(func(r): return r["dawn"]).size()
	print("summary: nights=%d median=%.1f min=%.1f max=%.1f dawn=%d (%.0f%%)" % [run_log.size(), times[times.size() / 2], times[0], times[-1], dawns, 100.0 * dawns / run_log.size()])
	get_tree().quit()


## 確かめる用: -- --autoplay --shot 秒 パス で、起動からその秒の画面を PNG に書いて終わる（窓を出して動かすとき）。
## tools/art/dot_check.py でドットの大きさがそろっているかを調べる。
var shot_wait := -1


## --screen title|levelup|legendary|dawn|dawn2|chest|chest1|chest2|awaken|weapons|weapons2|foes|quest|shop|pause|result|boss|cutin|cutin2 を付けると、
## 撮る前にその画面を出す（UI のドットを確かめるため）。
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
			"shop":
				to_title()
				Meta.koban = 1234
				open_shop()
			"levelup":
				pending_levelups = 1
				_open_levelup()
				hud.card_t = 9.0
			"legendary":
				# 3つのレアリティを並べる（枠と光を確かめるため）
				state = State.LEVELUP
				options = [Upgrades.make_option("word", 0, lv, legends), Upgrades.make_option("might", 1, lv, legends), Upgrades.make_option("sword", 2, lv, legends)]
				hud.show_levelup(options, "")
				hud.card_t = 1.5
			"dawn":
				_dawn()
				hud.dawn_t = 1.0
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
				add_enemy(BOSS, p_pos + Vector2(70, -30))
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
			KEY_F7:
				if state == State.PLAY:
					quests.start(Quests.KINDS[rng.randi_range(0, Quests.KINDS.size() - 1)], rng.randi_range(0, 2))
			KEY_F8:
				if state == State.PLAY:
					var gk := give_mui_gear()
					hud.announce("むいちゃんの装備：%s" % Upgrades.name_of(gk))
