class_name Hud
extends CanvasLayer
## 画面の文字とボタン。タイトル、プレイ中の表示、レベルアップのカード、一時停止、結果。
## 画面に貼りつく演出（周りの暗がり、被弾の赤、大量撃破の数、むいちゃんの大きな顔、紙吹雪）もここで描く。

const TEXT := Color("#f3eee4")
const SUB := Color("#b9bfd3")
const ACCENT := Color("#ffd45c")
const DARK := Color("#0b0d16")
const CARD_GAP := 0.12
## レアリティの色（企画書: 紫は使わない。色だけに頼らず、文字と縁の形でも分ける）。
const TIER_COL := [Color("#b9bfd3"), Color("#5ec8ff"), Color("#ffc93c")]
const TIER_FILL := [Color("#232838"), Color("#15314a"), Color("#4a3a1a")]
## レア以上は、伏せたまま色の光を漏らしてからめくる（秒）。
const TIER_WAIT := [0.0, 0.3, 0.75]
const GEM_COL := Color("#ffd98a")

var g: Game
var root: Control
var overlay: Control
var top_bar: Control
var time_label: Label
var level_label: Label
var score_label: Label
var xp_bar: ProgressBar
var xp_fill: StyleBoxFlat
var xp_flash := 0.0
var fps_label: Label
var announce_label: Label
var announce_t := 0.0
var combo_label: Label
var combo_t := 0.0
var combo_pop := 0.0
var pause_btn: Button
var poke_btn: Button
var poke_t := -1.0
var poke_styles: Array = []
var title_panel: Control
var title_btn: Button
var level_panel: Control
var level_title: Label
var level_buttons: Array[Button] = []
var card_t := 0.0
var cards_shown := 0
var card_styles: Array = []
var card_tiers: Array = []
var card_text: Array = []
var card_at: Array = []
var card_burst: Array = []
var fx_layer: Control
var chest: ChestView
var dawn_fx: ColorRect
var dawn_mat: ShaderMaterial
var dawn_t := -1.0
var dawn_panel: Control
var dawn_stats: Label
var dawn_end_btn: Button
var dawn_go_btn: Button
var unit_seen := 0
## 拾った灯りが「明かり」の数へ流れ込む粒（画面の座標）。
var motes: Array = []
var score_pop := 0.0
var pause_panel: Control
var pause_resume_btn: Button
var setting_buttons := {}
var result_panel: Control
var result_title: Label
var result_stats: Label
var result_best: Label
var result_btn: Button
var result_t := 0.0
var result_data := {}
var result_tick := -1
var result_done := false
var confetti: Array = []


func _ready() -> void:
	layer = 10
	root = Control.new()
	root.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.theme = _make_theme()
	add_child(root)

	overlay = Control.new()
	overlay.set_anchors_preset(Control.PRESET_FULL_RECT)
	overlay.mouse_filter = Control.MOUSE_FILTER_IGNORE
	overlay.draw.connect(_draw_overlay)
	root.add_child(overlay)

	_build_top()
	_build_corner_buttons()

	announce_label = _label("", 20, ACCENT)
	announce_label.set_anchors_preset(Control.PRESET_CENTER_TOP)
	announce_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	announce_label.offset_left = -200
	announce_label.offset_right = 200
	announce_label.offset_top = 64
	announce_label.offset_bottom = 94
	_outline(announce_label, 6)
	root.add_child(announce_label)

	combo_label = _label("", 54, ACCENT)
	combo_label.set_anchors_preset(Control.PRESET_CENTER)
	combo_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	combo_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	combo_label.offset_left = -160
	combo_label.offset_right = 160
	combo_label.offset_top = -130
	combo_label.offset_bottom = -30
	_outline(combo_label, 10)
	root.add_child(combo_label)

	fps_label = _label("", 12, SUB)
	fps_label.set_anchors_preset(Control.PRESET_BOTTOM_LEFT)
	fps_label.offset_left = 8
	fps_label.offset_top = -22
	fps_label.offset_right = 300
	fps_label.offset_bottom = -4
	root.add_child(fps_label)

	_build_title()
	_build_levelup()
	_build_pause()
	_build_result()
	_build_dawn()

	chest = ChestView.new(g)
	root.add_child(chest)

	dawn_fx = ColorRect.new()
	dawn_fx.set_anchors_preset(Control.PRESET_FULL_RECT)
	dawn_fx.mouse_filter = Control.MOUSE_FILTER_IGNORE
	dawn_mat = ShaderMaterial.new()
	dawn_mat.shader = load("res://scripts/dawn.gdshader")
	dawn_fx.material = dawn_mat
	dawn_fx.visible = false
	root.add_child(dawn_fx)
	# 夜明けの帯はパネルより後ろに描く
	root.move_child(dawn_fx, dawn_panel.get_index())

	# カードをめくる光はカードの上に描く
	fx_layer = Control.new()
	fx_layer.set_anchors_preset(Control.PRESET_FULL_RECT)
	fx_layer.mouse_filter = Control.MOUSE_FILTER_IGNORE
	fx_layer.draw.connect(_draw_card_fx)
	root.add_child(fx_layer)


func _make_theme() -> Theme:
	var th := Theme.new()
	th.default_font_size = 17
	if g.font:
		th.default_font = g.font
	var normal := pixel_box(Color("#2a2f45"), DARK)
	var hover := pixel_box(Color("#3a4160"), DARK)
	var pressed := pixel_box(Color("#1c2032"), DARK)
	var focus := pixel_box(Color(0, 0, 0, 0), ACCENT)
	th.set_stylebox("normal", "Button", normal)
	th.set_stylebox("hover", "Button", hover)
	th.set_stylebox("pressed", "Button", pressed)
	th.set_stylebox("disabled", "Button", pressed)
	th.set_stylebox("focus", "Button", focus)
	th.set_color("font_color", "Button", TEXT)
	th.set_color("font_hover_color", "Button", TEXT)
	th.set_color("font_pressed_color", "Button", TEXT)
	th.set_color("font_focus_color", "Button", TEXT)
	th.set_color("font_disabled_color", "Button", SUB)
	var panel := pixel_box(Color(0.05, 0.06, 0.11, 0.95), Color("#8a7440"), 20)
	th.set_stylebox("panel", "PanelContainer", panel)
	th.set_color("font_color", "Label", TEXT)
	var bar_bg := StyleBoxFlat.new()
	bar_bg.bg_color = Color("#1c2032")
	xp_fill = StyleBoxFlat.new()
	xp_fill.bg_color = ACCENT
	th.set_stylebox("background", "ProgressBar", bar_bg)
	th.set_stylebox("fill", "ProgressBar", xp_fill)
	return th


## ドット絵の枠。8ドット四方の絵を9分割で伸ばす（角は伸びないので、どの大きさでもドットの大きさが変わらない）。
## 外周1ドットが枠の色で、四隅は1ドット欠く。内側の上1段を明るく、下1段を暗くして厚みを出す。
func pixel_box(fill: Color, border: Color, pad := 12) -> StyleBoxTexture:
	var n := 8
	var img := Image.create(n, n, false, Image.FORMAT_RGBA8)
	img.fill(Color(0, 0, 0, 0))
	for y in n:
		for x in n:
			var outer := x == 0 or y == 0 or x == n - 1 or y == n - 1
			var corner := (x == 0 or x == n - 1) and (y == 0 or y == n - 1)
			if corner:
				continue
			if outer:
				img.set_pixel(x, y, border)
			elif fill.a > 0.0 and y == 1:
				img.set_pixel(x, y, Color(fill.lightened(0.2), fill.a))
			elif fill.a > 0.0 and y == n - 2:
				img.set_pixel(x, y, Color(fill.darkened(0.35), fill.a))
			else:
				img.set_pixel(x, y, fill)
	var sb := StyleBoxTexture.new()
	sb.texture = ImageTexture.create_from_image(img)
	for side in [SIDE_LEFT, SIDE_TOP, SIDE_RIGHT, SIDE_BOTTOM]:
		sb.set_texture_margin(side, 3)
	sb.content_margin_left = pad + 2
	sb.content_margin_right = pad + 2
	sb.content_margin_top = pad * 0.6
	sb.content_margin_bottom = pad * 0.6
	return sb


func _label(text: String, size: int, col: Color) -> Label:
	var l := Label.new()
	l.text = text
	l.add_theme_font_size_override("font_size", size)
	l.add_theme_color_override("font_color", col)
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return l


func _outline(l: Label, size: int) -> void:
	l.add_theme_color_override("font_outline_color", DARK)
	l.add_theme_constant_override("outline_size", size)


func _build_top() -> void:
	top_bar = Control.new()
	top_bar.set_anchors_preset(Control.PRESET_TOP_WIDE)
	top_bar.custom_minimum_size = Vector2(0, 40)
	top_bar.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(top_bar)
	xp_bar = ProgressBar.new()
	xp_bar.show_percentage = false
	xp_bar.set_anchors_preset(Control.PRESET_TOP_WIDE)
	xp_bar.custom_minimum_size = Vector2(0, 6)
	xp_bar.mouse_filter = Control.MOUSE_FILTER_IGNORE
	top_bar.add_child(xp_bar)
	var row := HBoxContainer.new()
	row.set_anchors_preset(Control.PRESET_TOP_WIDE)
	row.offset_top = 10
	row.offset_left = 12
	row.offset_right = -12
	row.mouse_filter = Control.MOUSE_FILTER_IGNORE
	top_bar.add_child(row)
	time_label = _label("", 16, TEXT)
	level_label = _label("", 16, ACCENT)
	level_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	level_label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	score_label = _label("", 16, TEXT)
	for l in [time_label, level_label, score_label]:
		_outline(l, 5)
	row.add_child(time_label)
	row.add_child(level_label)
	row.add_child(score_label)


func _build_corner_buttons() -> void:
	pause_btn = Button.new()
	pause_btn.text = "一時停止"
	pause_btn.focus_mode = Control.FOCUS_NONE
	pause_btn.add_theme_font_size_override("font_size", 14)
	pause_btn.set_anchors_preset(Control.PRESET_TOP_LEFT)
	pause_btn.position = Vector2(10, 40)
	pause_btn.pressed.connect(func(): g.pause())
	root.add_child(pause_btn)
	poke_btn = Button.new()
	poke_btn.text = "つつく"
	poke_btn.focus_mode = Control.FOCUS_NONE
	poke_btn.custom_minimum_size = Vector2(96, 56)
	poke_btn.set_anchors_preset(Control.PRESET_BOTTOM_RIGHT)
	poke_btn.offset_left = -112
	poke_btn.offset_top = -76
	poke_btn.offset_right = -16
	poke_btn.offset_bottom = -20
	poke_btn.pressed.connect(func(): g.poke())
	poke_btn.visible = false
	poke_btn.add_theme_font_size_override("font_size", 18)
	root.add_child(poke_btn)
	# 光る縁の段（金→白→金…と色だけが巡る。点滅はさせない）
	for k in 6:
		poke_styles.append(pixel_box(Color("#4a3a1a"), ACCENT.lerp(Color.WHITE, [0.0, 0.25, 0.5, 0.75, 0.5, 0.25][k])))


func _center_panel() -> Array:
	var c := CenterContainer.new()
	c.set_anchors_preset(Control.PRESET_FULL_RECT)
	c.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(c)
	var p := PanelContainer.new()
	c.add_child(p)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 12)
	p.add_child(v)
	return [c, v]


## タイトルのロゴ。「ヤ」の上に小さく「谷」を添える（たにらじおの谷）。
func _build_logo() -> Control:
	var row := HBoxContainer.new()
	row.alignment = BoxContainer.ALIGNMENT_CENTER
	row.add_theme_constant_override("separation", 0)
	row.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var a := _label("どぱがき！", 28, TEXT)
	a.vertical_alignment = VERTICAL_ALIGNMENT_BOTTOM
	var ya := VBoxContainer.new()
	ya.add_theme_constant_override("separation", -10)
	ya.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var tani := _label("谷", 15, ACCENT)
	tani.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	var y := _label("ヤ", 28, ACCENT)
	y.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	ya.add_child(tani)
	ya.add_child(y)
	var b := _label("バイバー", 28, TEXT)
	b.vertical_alignment = VERTICAL_ALIGNMENT_BOTTOM
	for l in [a, y, b, tani]:
		_outline(l, 6)
	row.add_child(a)
	row.add_child(ya)
	row.add_child(b)
	return row


func _build_title() -> void:
	var parts := _center_panel()
	title_panel = parts[0]
	var v: VBoxContainer = parts[1]
	v.add_child(_build_logo())
	var s := _label("試作・5分　夜の森で、夜明けまで", 14, ACCENT)
	s.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(s)
	var h := _label("動く：WASD、矢印キー、画面をなぞる\nむいちゃんをつつく：スペース、むいちゃんをタップ\n大剣は自動で振る。影に近いほど、よく効く", 14, SUB)
	v.add_child(h)
	title_btn = Button.new()
	title_btn.text = "はじめる"
	title_btn.pressed.connect(func(): g.start_game())
	v.add_child(title_btn)


func _build_levelup() -> void:
	var parts := _center_panel()
	level_panel = parts[0]
	# 画面の下に寄せる（中身の高さに合わせて上へのびる）
	var c := level_panel as Control
	c.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	c.offset_top = 0
	c.offset_bottom = -10
	c.grow_vertical = Control.GROW_DIRECTION_BEGIN
	var v: VBoxContainer = parts[1]
	level_title = _label("", 20, ACCENT)
	level_title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(level_title)
	for i in 3:
		var b := Button.new()
		b.alignment = HORIZONTAL_ALIGNMENT_LEFT
		b.custom_minimum_size = Vector2(300, 0)
		b.add_theme_font_size_override("font_size", 15)
		var idx := i
		b.pressed.connect(func(): g.choose(idx))
		v.add_child(b)
		level_buttons.append(b)


func _build_pause() -> void:
	var parts := _center_panel()
	pause_panel = parts[0]
	var v: VBoxContainer = parts[1]
	var t := _label("一時停止中", 20, TEXT)
	t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(t)
	pause_resume_btn = Button.new()
	pause_resume_btn.text = "つづける"
	pause_resume_btn.pressed.connect(func(): g.resume())
	v.add_child(pause_resume_btn)
	# 企画書「安全の決まり」: 揺れとゆっくりは切れる。演出ひかえめでまとめて弱める
	for key in Params.SETTINGS:
		var b := Button.new()
		b.add_theme_font_size_override("font_size", 14)
		var k: String = key
		b.pressed.connect(func():
			Params.set_flag(k, not Params.flag(k))
			_update_settings())
		v.add_child(b)
		setting_buttons[key] = b
	var q := Button.new()
	q.text = "タイトルへ"
	q.pressed.connect(func(): g.to_title())
	v.add_child(q)


func _update_settings() -> void:
	for key in setting_buttons.keys():
		var b: Button = setting_buttons[key]
		b.text = "%s：%s" % [key, "オン" if Params.flag(key) else "オフ"]


func _build_result() -> void:
	var parts := _center_panel()
	result_panel = parts[0]
	var v: VBoxContainer = parts[1]
	result_title = _label("", 22, ACCENT)
	result_title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(result_title)
	result_stats = _label("", 16, TEXT)
	v.add_child(result_stats)
	result_best = _label("", 18, ACCENT)
	result_best.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(result_best)
	result_btn = Button.new()
	result_btn.text = "もう一回"
	result_btn.pressed.connect(_on_result_button)
	v.add_child(result_btn)


# ---- 画面の切り替え ----

func _build_dawn() -> void:
	var parts := _center_panel()
	dawn_panel = parts[0]
	var v: VBoxContainer = parts[1]
	var t := _label("夜が明けた！", 22, ACCENT)
	t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(t)
	dawn_stats = _label("", 16, TEXT)
	v.add_child(dawn_stats)
	dawn_go_btn = Button.new()
	dawn_go_btn.text = "延長戦へ（影はもっと強い）"
	dawn_go_btn.pressed.connect(func(): g.keep_going())
	v.add_child(dawn_go_btn)
	dawn_end_btn = Button.new()
	dawn_end_btn.text = "ここで終える"
	dawn_end_btn.pressed.connect(func(): g.finish_at_dawn())
	v.add_child(dawn_end_btn)


func _hide_panels() -> void:
	title_panel.visible = false
	level_panel.visible = false
	pause_panel.visible = false
	result_panel.visible = false
	dawn_panel.visible = false
	if chest:
		chest.stop()


func show_chest(tier: int, items: Array, bonus: float) -> void:
	_hide_panels()
	_set_play_ui(false)
	chest.g = g
	chest.font = g.font
	chest.start(tier, items, bonus)


## 夜明けのフィナーレ: 光の帯が画面を渡ってから、続けるかを聞く。
func start_dawn() -> void:
	_hide_panels()
	_set_play_ui(false)
	dawn_t = 0.0
	dawn_fx.visible = true
	announce("夜が明ける！")
	get_tree().create_timer(2.2).timeout.connect(func():
		if g.state == Game.State.DAWN:
			show_dawn())


func show_dawn() -> void:
	_hide_panels()
	_set_play_ui(false)
	dawn_panel.visible = true
	dawn_stats.text = "灯した明かり  %s\nレベル  %d\n\n延長戦では影が硬くなり続けます。\n明かりも、もっと大きく増えます。" % [Upgrades.num(g.lights()), g.level]
	dawn_go_btn.disabled = true
	dawn_end_btn.disabled = true
	dawn_go_btn.grab_focus()
	get_tree().create_timer(0.5).timeout.connect(func():
		dawn_go_btn.disabled = false
		dawn_end_btn.disabled = false)


func show_title() -> void:
	_hide_panels()
	title_panel.visible = true
	_set_play_ui(false)
	confetti.clear()
	title_btn.grab_focus()


func show_play() -> void:
	if g.time_s <= 0.0:
		unit_seen = 0
	_hide_panels()
	_set_play_ui(true)
	var f := get_viewport().gui_get_focus_owner()
	if f:
		f.release_focus()


func _set_play_ui(on: bool) -> void:
	top_bar.visible = on
	pause_btn.visible = on
	if not on:
		poke_btn.visible = false
	if not on:
		combo_t = 0.0


## カードは1枚ずつ出す。金の縁は新しい武器と、最大レベルに届くもの。
func show_levelup(options: Array) -> void:
	_hide_panels()
	level_panel.visible = true
	level_title.text = "レベル %d！ 1つ選んでください" % g.level
	card_t = 0.0
	cards_shown = 0
	card_tiers.clear()
	card_text.clear()
	card_at.clear()
	card_burst.clear()
	var at := 0.0
	for i in level_buttons.size():
		var b := level_buttons[i]
		if i < options.size():
			var o: Dictionary = options[i]
			var tier: int = o["tier"]
			at += CARD_GAP + TIER_WAIT[tier]
			card_tiers.append(tier)
			card_at.append(at)
			card_burst.append(-1.0)
			card_text.append("%d. %s\n%s" % [i + 1, Upgrades.card_title(o, g.lv), Upgrades.card_body(o, g.lv)])
			# 文字は始めから入れておき、伏せている間は透明にする（めくっても枠の大きさが変わらない）
			b.text = card_text[i]
			_style_card(b, tier, true)
			b.visible = true
			b.modulate.a = 0.0
			b.disabled = true
		else:
			b.visible = false
	poke_btn.visible = false
	level_buttons[0].grab_focus()


## カードの枠。ふつうは灰、レアは空色の二重縁、レジェンダリーは金の二重縁。伏せているときは暗い面に縁だけ。
func _style_card(b: Button, tier: int, back: bool) -> void:
	for st in ["normal", "hover", "pressed", "disabled", "focus"]:
		if st == "focus":
			continue
		var fill: Color = DARK if back else TIER_FILL[tier]
		if st == "hover" and not back:
			fill = fill.lightened(0.12)
		if tier == 0 and not back:
			b.remove_theme_stylebox_override(st)
		else:
			b.add_theme_stylebox_override(st, pixel_box(fill, TIER_COL[tier]))
	var fc := Color(0, 0, 0, 0) if back else TEXT
	for k in ["font_color", "font_disabled_color", "font_hover_color", "font_pressed_color", "font_focus_color"]:
		b.add_theme_color_override(k, fc)


func cards_ready() -> bool:
	var n := 0
	for b in level_buttons:
		if b.visible:
			n += 1
	return g.autoplay or cards_shown >= n


func show_pause() -> void:
	_hide_panels()
	pause_panel.visible = true
	_update_settings()
	pause_resume_btn.grab_focus()


func show_result(cleared: bool, time_s: float, level: int, lights: int, new_best: bool) -> void:
	_hide_panels()
	_set_play_ui(false)
	result_panel.visible = true
	result_title.text = "夜明けまで生き延びた！" if cleared else ("延長戦、ここまで！" if g.extended else "影にのまれてしまった……")
	result_data = {"time": time_s, "level": level, "lights": lights, "best": new_best}
	result_t = 0.0
	result_tick = -1
	result_done = false
	result_best.text = ""
	result_best.visible = false
	result_btn.text = "とばす"
	# やられた瞬間にスペースを押していても、すぐには次へ進まないようにする
	result_btn.disabled = true
	result_btn.grab_focus()
	get_tree().create_timer(0.4).timeout.connect(func(): result_btn.disabled = false)


func _on_result_button() -> void:
	if not result_done:
		result_t = 99.0
		return
	g.start_game()


func announce(text: String) -> void:
	announce_label.text = text
	announce_t = 2.0


## 一度に大量に倒したときの「×24！」。数が増えるたびに弾む。
func show_combo(n: int) -> void:
	combo_label.text = "×%d！" % n
	combo_t = 1.1
	combo_pop = 0.0 if g.calm() else 1.0


## 明かりの桁の段（0: 1万未満、1: 万、2: 億、3: 兆、4: 京）。
func _unit_of(v: int) -> int:
	var u := 0
	for lim in [10000, 100000000, 1000000000000, 10000000000000000]:
		if v >= lim:
			u += 1
	return u


## かけらを拾った場所から、右上の「明かり」へ灯りの粒を飛ばす。
func add_mote(world_pos: Vector2) -> void:
	if motes.size() >= 40 or not top_bar.visible:
		return
	var sp := get_viewport().get_canvas_transform() * world_pos
	motes.append({"p": sp, "v": Vector2(randf_range(-60, 60), randf_range(-90, -30)), "t": 0.0})


## つつくボタン: きもちが満タンのときだけ、右から4ドット刻みで滑り込み、縁が光り続ける。
func _update_poke(dt: float) -> void:
	var show := g.state == Game.State.PLAY and g.m_ready
	if show and not poke_btn.visible:
		poke_btn.visible = true
		poke_t = 0.0
	elif not show:
		poke_btn.visible = false
		poke_t = -1.0
		return
	poke_t += dt
	var k := clampf(poke_t / 0.18, 0.0, 1.0)
	var slide := roundf((1.0 - k) * 120.0 / 4.0) * 4.0
	poke_btn.offset_left = -112 + slide
	poke_btn.offset_right = -16 + slide
	var st: StyleBox = poke_styles[int(poke_t * 8.0) % poke_styles.size()]
	for s in ["normal", "hover", "pressed"]:
		poke_btn.add_theme_stylebox_override(s, st)
	poke_btn.add_theme_color_override("font_color", ACCENT.lerp(Color.WHITE, 0.6))


## つつくボタンのまわりに、ドットの光の粒を回す。
func _draw_poke_glow() -> void:
	if not poke_btn.visible or poke_t < 0.18:
		return
	var r := poke_btn.get_global_rect()
	r.position -= fx_layer.get_global_rect().position
	var ri := Rect2i(r.position.round(), r.size.round()).grow(2)
	var per := 2 * (ri.size.x + ri.size.y)
	var head := int(poke_t * 120.0) % per
	PixelFx.edge(fx_layer, ri, func(q: int) -> Color:
		var d := posmod(head - q, per)
		if d < 24:
			return PixelFx.hue(q / 4.0 + poke_t * 10.0, "w")
		return Color(ACCENT, 0.35))


func _update_motes(dt: float) -> void:
	if motes.is_empty():
		return
	var target := score_label.get_global_rect().get_center() - fx_layer.get_global_rect().position
	var keep: Array = []
	for m in motes:
		m["t"] += dt
		var p: Vector2 = m["p"]
		var to := target - p
		# はじめは散って、だんだん吸い込まれる
		var pull := clampf(float(m["t"]) * 3.0, 0.0, 1.0)
		m["v"] = (m["v"] as Vector2).lerp(to.normalized() * 520.0, pull * 0.25)
		m["p"] = p + (m["v"] as Vector2) * dt
		if to.length() < 10.0 or float(m["t"]) > 1.5:
			score_pop = 0.12
			continue
		keep.append(m)
	motes = keep


func _draw_motes() -> void:
	for m in motes:
		var q := (m["p"] as Vector2).floor()
		fx_layer.draw_rect(Rect2(q - Vector2(1, 1), Vector2(3, 3)), Color(DARK, 0.9))
		fx_layer.draw_rect(Rect2(q, Vector2(1, 1)), Color.WHITE)
		fx_layer.draw_rect(Rect2(q + Vector2(1, 0), Vector2(1, 1)), GEM_COL)


func xp_pulse() -> void:
	xp_flash = 0.12


# ---- 毎フレーム ----

func refresh() -> void:
	var dt := get_process_delta_time()
	if top_bar.visible:
		var limit := Params.n("試作の長さ秒")
		time_label.text = "%s / %s" % [_mmss(g.time_s), _mmss(limit)]
		level_label.text = "Lv %d" % g.level
		score_label.text = "明かり %s" % Upgrades.num(g.lights())
		if g.bottle_t > 0.0:
			score_label.text = "×2 %d秒  " % ceili(g.bottle_t) + score_label.text
		var unit := _unit_of(g.lights())
		if unit > unit_seen:
			unit_seen = unit
			if unit >= 1:
				announce("大台！ 明かり 1%s" % ["", "万", "億", "兆", "京"][unit])
				g.sfx.play("best")
		xp_bar.max_value = g.xp_need
		xp_bar.value = g.xp
		xp_flash = maxf(0.0, xp_flash - dt)
		xp_fill.bg_color = ACCENT.lerp(Color.WHITE, xp_flash / 0.12 * 0.8)
		xp_bar.custom_minimum_size.y = 6.0 + 3.0 * xp_flash / 0.12
	_update_motes(dt)
	_update_poke(dt)
	if dawn_t >= 0.0:
		dawn_t += dt
		var w := root.size.x
		dawn_mat.set_shader_parameter("size", root.size)
		dawn_mat.set_shader_parameter("sweep", floorf(-40.0 + (w + root.size.y * 0.35 + 80.0) * clampf(dawn_t / 1.8, 0.0, 1.0)))
		if g.state != Game.State.DAWN:
			dawn_t = -1.0
			dawn_fx.visible = false
	score_pop = maxf(0.0, score_pop - dt)
	score_label.add_theme_color_override("font_color", TEXT.lerp(ACCENT, score_pop / 0.12))
	fx_layer.queue_redraw()
	if level_panel.visible:
		_reveal_cards(dt)
	if result_panel.visible:
		_count_up(dt)
	if combo_t > 0.0:
		combo_t -= dt
		combo_pop = maxf(0.0, combo_pop - dt * 6.0)
		# 拡大（scale）するとドットが大きくなるので、文字の大きさを変えて描き直す
		var s := (0.7 if g.calm() else 1.0) * (1.0 + 0.45 * combo_pop)
		combo_label.add_theme_font_size_override("font_size", int(54.0 * s))
		combo_label.modulate.a = clampf(combo_t / 0.3, 0.0, 1.0)
		# 色の段: 金、×30から虹（色が流れるだけで点滅はしない）
		var col := ACCENT
		if g.burst_shown >= 30:
			col = PixelFx.hue(Time.get_ticks_msec() / 40.0, "t")
		combo_label.add_theme_color_override("font_color", col)
	else:
		combo_label.text = ""
	if announce_t > 0.0:
		announce_t -= dt
		announce_label.modulate.a = clampf(announce_t / 0.5, 0.0, 1.0)
	else:
		announce_label.text = ""
	_update_confetti(dt)
	fps_label.text = "%d fps ・ 処理 %.1fms ・ 影 %d体" % [Engine.get_frames_per_second(), Performance.get_monitor(Performance.TIME_PROCESS) * 1000.0, g.e_pos.size()]
	overlay.queue_redraw()


func _reveal_cards(dt: float) -> void:
	card_t += dt
	for i in card_at.size():
		var b := level_buttons[i]
		var tier: int = card_tiers[i]
		var open_at: float = card_at[i]
		var back_at: float = open_at - float(TIER_WAIT[tier])
		# 伏せた札が滑り込む
		var k := clampf((card_t - (back_at - CARD_GAP)) / 0.12, 0.0, 1.0)
		b.modulate.a = k
		var x := (1.0 - k) * 24.0
		# レジェンダリーは伏せている間、だんだん強く震える（1ドット単位）
		if tier == 2 and card_t < open_at and card_t > back_at and not g.calm():
			var amp: float = 1.0 + 2.0 * (card_t - back_at) / float(TIER_WAIT[2])
			x += roundf(sin(card_t * 70.0) * amp)
		b.position.x = roundf(x)
		if card_t >= open_at and i >= cards_shown:
			cards_shown = i + 1
			_style_card(b, tier, false)
			b.disabled = false
			card_burst[i] = 0.0
			match tier:
				2:
					g.sfx.play("card_legend")
					g.shake = maxf(g.shake, 3.0)
				1:
					g.sfx.play("card_new", 0, -2.0)
				_:
					g.sfx.play("card", 0, -3.0)
		if card_burst[i] >= 0.0:
			card_burst[i] += dt
	fx_layer.queue_redraw()


## めくる前に漏れる光と、めくった瞬間に飛び散るドット。すべて1ドットの四角で描く。
func _draw_card_fx() -> void:
	if g == null:
		return
	_draw_motes()
	_draw_poke_glow()
	if not level_panel.visible:
		return
	var origin := fx_layer.get_global_rect().position
	for i in card_at.size():
		var b := level_buttons[i]
		if not b.visible:
			continue
		var tier: int = card_tiers[i]
		if tier == 0:
			continue
		var r := b.get_global_rect()
		r.position -= origin
		var col: Color = TIER_COL[tier]
		var open_at: float = card_at[i]
		var back_at: float = open_at - float(TIER_WAIT[tier])
		if card_t >= back_at and card_t < open_at:
			# 伏せた札の縁から、色の光が細い線で漏れる（4段の明るさで点滅はしない）
			var p: float = (card_t - back_at) / float(TIER_WAIT[tier])
			var n := 6 if tier == 1 else 12
			for k in n:
				var fx := r.position.x + 4.0 + floorf(fmod(k * 37.0 + card_t * 60.0, r.size.x - 8.0))
				var ln := floorf(2.0 + 6.0 * p * (0.5 + 0.5 * sin(k * 2.3 + card_t * 9.0)))
				var a := (floorf(p * 3.0) + 1.0) / 4.0
				overlay_rect(Rect2(fx, r.position.y - ln, 1, ln), Color(col, a))
				overlay_rect(Rect2(r.end.x - fx + r.position.x, r.end.y, 1, ln), Color(col, a))
		var t: float = card_burst[i]
		if tier == 2 and t >= 0.0:
			# めくったあとは、縁に虹が流れ続ける（点滅はしない）
			var ri := Rect2i(r.position.round(), r.size.round())
			var ph := card_t * 16.0
			PixelFx.edge(fx_layer, ri.grow(1), func(q: int) -> Color: return PixelFx.hue(q / 3.0 - ph, "w"))
			PixelFx.edge(fx_layer, ri.grow(2), func(q: int) -> Color: return PixelFx.hue(q / 3.0 - ph + 6.0, "t"))
		if t >= 0.0 and t < 0.6:
			var e := 1.0 - pow(1.0 - t / 0.6, 2.0)
			var c := r.get_center()
			var count := 16 if tier == 1 else 40
			if g.calm():
				count /= 2
			for k in count:
				var ang := TAU * k / count + i
				var sp := (0.6 + 0.4 * fmod(k * 0.618, 1.0)) * (r.size.x * 0.6 if tier == 2 else r.size.x * 0.4)
				var q := (c + Vector2.from_angle(ang) * Vector2(1.0, 0.45) * sp * e).floor()
				var sz := 2.0 if tier == 2 and k % 3 == 0 else 1.0
				var cc := col if k % 4 != 0 else Color.WHITE
				overlay_rect(Rect2(q, Vector2(sz, sz)), Color(cc, 1.0 - floorf(t / 0.6 * 4.0) / 4.0))
			if tier == 2 and t < 0.1:
				# めくった瞬間、札の上だけを白く（画面全体は光らせない）
				overlay_rect(r.grow(-2), Color(1, 1, 1, 0.5))


func overlay_rect(r: Rect2, c: Color) -> void:
	fx_layer.draw_rect(r, c)


## 灯した明かりを数え上げる。桁が進むたびに鳴らし、終わったら自己ベストを出す。
func _count_up(dt: float) -> void:
	result_t += dt
	var dur := 1.2
	var k := clampf(result_t / dur, 0.0, 1.0)
	var total: int = result_data["lights"]
	var shown := float(total) * (1.0 - pow(1.0 - k, 2.0))
	var tick := int(k * 16.0)
	if tick != result_tick and k < 1.0:
		result_tick = tick
		g.sfx.play("tick", mini(tick, Sfx.PENTA.size() - 1), -6.0)
	result_stats.text = "生き延びた時間  %s\nレベル  %d\n灯した明かり  %s" % [_mmss(result_data["time"]), result_data["level"], Upgrades.num(shown)]
	if k >= 1.0 and not result_done:
		result_done = true
		result_btn.text = "もう一回"
		if result_data["best"]:
			result_best.text = "自己ベスト！"
			result_best.visible = true
			g.sfx.play("best")
			if not g.calm():
				_burst_confetti()


func _burst_confetti() -> void:
	var size := root.size
	var cols := [ACCENT, Color("#c8f4ff"), Color("#ffb3d1"), Color("#b39cff"), Color.WHITE]
	for i in 90:
		confetti.append({
			"p": Vector2(size.x * 0.5 + randf_range(-40, 40), size.y * 0.35),
			"v": Vector2(randf_range(-260, 260), randf_range(-420, -120)),
			"r": randf() * TAU,
			"w": randf_range(-8, 8),
			"c": cols[i % cols.size()],
			"t": 0.0,
		})


func _update_confetti(dt: float) -> void:
	if confetti.is_empty():
		return
	var keep: Array = []
	for c in confetti:
		c["v"] = c["v"] * (1.0 - 1.5 * dt) + Vector2(0, 520) * dt
		c["p"] += c["v"] * dt
		c["r"] += c["w"] * dt
		c["t"] += dt
		if c["t"] < 2.6:
			keep.append(c)
	confetti = keep


func _draw_overlay() -> void:
	if g == null:
		return
	var size := root.size
	if g.state != Game.State.TITLE:
		_draw_vignette(size)
	if g.cutin_t > 0.0:
		_draw_cutin(size)
	for c in confetti:
		var a := clampf((2.6 - float(c["t"])) / 0.6, 0.0, 1.0)
		overlay.draw_set_transform(c["p"], c["r"], Vector2.ONE)
		overlay.draw_rect(Rect2(-4, -2.5, 8, 5), Color(c["c"], a))
	overlay.draw_set_transform(Vector2.ZERO)
	if g.stick_index == -1:
		return
	overlay.draw_circle(g.stick_origin, Game.STICK_R, Color(1, 1, 1, 0.07))
	overlay.draw_arc(g.stick_origin, Game.STICK_R, 0.0, TAU, 48, Color(1, 1, 1, 0.3), 2.0, false)
	overlay.draw_circle(g.stick_origin + g.stick_vec * Game.STICK_R, 18.0, Color(1, 1, 1, 0.35))


## 周りの暗がり（りょぽんの明かりの外は夜）。被弾したときは縁だけ赤くする（画面全体は光らせない）。
## 周りの暗がり（りょぽんの明かりの外は夜）。ドット絵に合わせ、なめらかにせず4段で暗くする。
## 被弾したときは縁だけ赤くする（画面全体は光らせない）。
func _draw_vignette(size: Vector2) -> void:
	var c := size * 0.5
	var inner := minf(size.x, size.y) * 0.3
	var outer := size.length() * 0.55
	var edge := Color(0.02, 0.02, 0.06, 0.8)
	if g.hurt_t > 0.0:
		edge = edge.lerp(Color(0.55, 0.05, 0.08, 0.85), g.hurt_t / 0.45)
	var steps := 4
	var n := 40
	for st in steps:
		var r0 := lerpf(inner, outer, float(st) / steps)
		var r1 := lerpf(inner, outer, float(st + 1) / steps) if st < steps - 1 else outer * 2.0
		var col := Color(edge, edge.a * float(st + 1) / steps)
		for k in n:
			var d0 := Vector2.from_angle(TAU * k / n)
			var d1 := Vector2.from_angle(TAU * (k + 1) / n)
			overlay.draw_colored_polygon(PackedVector2Array([c + d0 * r0, c + d1 * r0, c + d1 * r1, c + d0 * r1]), col)


## つついたとき、むいちゃんが画面の右下に大きく出る（右から滑り込む）。むいちゃんは喋らない。
func _draw_cutin(size: Vector2) -> void:
	var t: float = 0.7 - g.cutin_t
	var slide := clampf(t / 0.12, 0.0, 1.0)
	var out := clampf(g.cutin_t / 0.15, 0.0, 1.0)
	var r := 46.0
	var p := Vector2(size.x + r - (r + 70.0) * (1.0 - pow(1.0 - slide, 3.0)), size.y - 150.0).round()
	var a := out
	overlay.draw_circle(p, r * 1.6, Color(1.0, 0.95, 0.8, 0.18 * a))
	# 絵（game/art/mui_cutin.png）の2コマ: 0 ふつう、1 びっくり。拡大せずに描く
	var frame := 1 if g.cutin_face == "surprise" else 0
	g.view.draw_sprite(overlay, "mui_cutin", frame, p, false, Color(1, 1, 1, a))


func _unhandled_key_input(event: InputEvent) -> void:
	if not level_panel.visible or not event.is_pressed() or event.is_echo():
		return
	var k := (event as InputEventKey).physical_keycode
	if k >= KEY_1 and k <= KEY_3:
		g.choose(int(k - KEY_1))


func _mmss(t: float) -> String:
	var s := int(t)
	return "%02d:%02d" % [s / 60, s % 60]


func _comma(n: int) -> String:
	var s := str(n)
	var out := ""
	while s.length() > 3:
		out = "," + s.substr(s.length() - 3) + out
		s = s.substr(0, s.length() - 3)
	return s + out
