class_name Hud
extends CanvasLayer
## 画面の文字とボタン。タイトル、プレイ中の表示、レベルアップのカード、一時停止、結果。
## 画面に貼りつく演出（周りの暗がり、被弾の赤、大量撃破の数、むいちゃんの大きな顔、紙吹雪）もここで描く。
## プレイ中は、下に装備の枠（武器・パッシブ・むいちゃん）、上に急ぎの依頼を出す。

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
var title_panel: Control
var title_btn: Button
var title_info: Label
var shop_btn: Button
var shop_panel: Control
var shop_title: Label
var shop_list: VBoxContainer
var shop_tab := 0
var shop_tab_btns: Array[Button] = []
var level_panel: Control
var level_title: Label
var level_buttons: Array[Button] = []
var reroll_btn: Button
var banish_btn: Button
var quest_label: Label
var pause_equip: Label
var wipe_btn: Button
var wipe_armed := false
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
## 拾った銭が「稼ぎ」の数へ流れ込む粒（画面の座標）。
var motes: Array = []
var score_pop := 0.0
var pause_panel: Control
var pause_resume_btn: Button
var setting_buttons := {}
var result_panel: Control
var result_title: Label
var result_stats: Label
var result_koban: Label
var result_best: Label
var result_btn: Button
var result_shop_btn: Button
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

	quest_label = _label("", 13, TEXT)
	quest_label.set_anchors_preset(Control.PRESET_TOP_RIGHT)
	quest_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	quest_label.offset_left = -300
	quest_label.offset_right = -10
	quest_label.offset_top = 40
	quest_label.offset_bottom = 80
	_outline(quest_label, 5)
	root.add_child(quest_label)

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
	fps_label.offset_top = -82
	fps_label.offset_right = 300
	fps_label.offset_bottom = -64
	root.add_child(fps_label)

	_build_title()
	_build_shop()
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
	var s := _label("夜な夜な、影を払って銭を稼ぐ。夜明けまで5分", 14, ACCENT)
	s.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(s)
	var h := _label("動く：WASD、矢印キー、画面をなぞる\n武器は自動。影に近いほど、よく効く\n持ち帰った小判で、店の強化と装備の解放を", 14, SUB)
	v.add_child(h)
	title_info = _label("", 13, TEXT)
	title_info.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(title_info)
	title_btn = Button.new()
	title_btn.text = "はじめる"
	title_btn.pressed.connect(func(): g.start_game())
	v.add_child(title_btn)
	shop_btn = Button.new()
	shop_btn.text = "店"
	shop_btn.pressed.connect(func(): g.open_shop())
	v.add_child(shop_btn)


func _build_levelup() -> void:
	var parts := _center_panel()
	level_panel = parts[0]
	# 画面の下に寄せる（中身の高さに合わせて上へのびる）
	var c := level_panel as Control
	c.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	c.offset_top = 0
	# 下の装備の枠は隠さない
	c.offset_bottom = -64
	c.grow_vertical = Control.GROW_DIRECTION_BEGIN
	var v: VBoxContainer = parts[1]
	level_title = _label("", 20, ACCENT)
	level_title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(level_title)
	for i in 4:
		var b := Button.new()
		b.alignment = HORIZONTAL_ALIGNMENT_LEFT
		b.custom_minimum_size = Vector2(300, 0)
		b.add_theme_font_size_override("font_size", 14)
		b.add_theme_constant_override("h_separation", 10)
		var idx := i
		b.pressed.connect(func(): g.choose(idx))
		v.add_child(b)
		level_buttons.append(b)
	var tools := HBoxContainer.new()
	tools.alignment = BoxContainer.ALIGNMENT_CENTER
	tools.add_theme_constant_override("separation", 8)
	v.add_child(tools)
	reroll_btn = Button.new()
	reroll_btn.add_theme_font_size_override("font_size", 13)
	reroll_btn.focus_mode = Control.FOCUS_NONE
	reroll_btn.pressed.connect(func(): g.reroll())
	tools.add_child(reroll_btn)
	banish_btn = Button.new()
	banish_btn.add_theme_font_size_override("font_size", 13)
	banish_btn.focus_mode = Control.FOCUS_NONE
	banish_btn.pressed.connect(func(): g.toggle_banish())
	tools.add_child(banish_btn)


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
	pause_equip = _label("", 12, SUB)
	v.add_child(pause_equip)
	# 企画書「安全の決まり」: 揺れとゆっくりは切れる。演出ひかえめでまとめて弱める
	var grid := GridContainer.new()
	grid.columns = 2
	grid.add_theme_constant_override("h_separation", 6)
	grid.add_theme_constant_override("v_separation", 6)
	v.add_child(grid)
	for key in Params.SETTINGS:
		var b := Button.new()
		b.add_theme_font_size_override("font_size", 13)
		b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		var k: String = key
		b.pressed.connect(func():
			Params.set_flag(k, not Params.flag(k))
			_update_settings())
		grid.add_child(b)
		setting_buttons[key] = b
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 6)
	v.add_child(row)
	var q := Button.new()
	q.text = "タイトルへ"
	q.add_theme_font_size_override("font_size", 14)
	q.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	q.pressed.connect(func(): g.to_title())
	row.add_child(q)
	wipe_btn = Button.new()
	wipe_btn.add_theme_font_size_override("font_size", 12)
	wipe_btn.pressed.connect(func():
		if not wipe_armed:
			wipe_armed = true
			wipe_btn.text = "本当に消す？"
			return
		Meta.wipe()
		wipe_armed = false
		wipe_btn.text = "店の記録を消した"
		wipe_btn.disabled = true)
	row.add_child(wipe_btn)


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
	result_koban = _label("", 14, ACCENT)
	v.add_child(result_koban)
	result_best = _label("", 18, ACCENT)
	result_best.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(result_best)
	result_btn = Button.new()
	result_btn.text = "もう一回"
	result_btn.pressed.connect(_on_result_button)
	v.add_child(result_btn)
	result_shop_btn = Button.new()
	result_shop_btn.text = "店へ"
	result_shop_btn.pressed.connect(func(): g.open_shop())
	v.add_child(result_shop_btn)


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
	dawn_go_btn.text = "延長戦へ（影はもっと強い。小判も増える）"
	dawn_go_btn.pressed.connect(func(): g.keep_going())
	v.add_child(dawn_go_btn)
	dawn_end_btn = Button.new()
	dawn_end_btn.text = "ここで終える"
	dawn_end_btn.pressed.connect(func(): g.finish_at_dawn())
	v.add_child(dawn_end_btn)


func _hide_panels() -> void:
	title_panel.visible = false
	shop_panel.visible = false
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
	dawn_stats.text = "今夜の稼ぎ  %s文\nレベル  %d\n\n延長戦では影が硬くなり続けます。\n稼ぎも小判も、もっと増えます。" % [Upgrades.num(g.earn), g.level]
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
	title_info.text = "小判 %s枚　・　%d夜目　・　稼ぎの最高 %s文" % [Upgrades.comma(Meta.koban), Meta.nights + 1, Upgrades.num(Meta.best)]
	shop_btn.text = "店（小判 %s枚）" % Upgrades.comma(Meta.koban)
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
	quest_label.visible = on
	if not on:
		combo_t = 0.0


## カードは1枚ずつ出す。金の縁は新しい武器と、最大レベルに届くもの。
func show_levelup(options: Array, title: String) -> void:
	_hide_panels()
	level_panel.visible = true
	level_title.text = title if title != "" else "レベル %d！ 1つ選んでください" % g.level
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
			card_text.append("%d. %s\n%s" % [i + 1, Upgrades.card_title(o, g.lv, g.legends), Upgrades.card_body(o, g.lv)])
			# 文字は始めから入れておき、伏せている間は透明にする（めくっても枠の大きさが変わらない）
			b.text = card_text[i]
			b.icon = Icons.tex(o["key"], true)
			_style_card(b, tier, true)
			b.visible = true
			b.modulate.a = 0.0
			b.disabled = true
		else:
			b.visible = false
	update_card_tools()
	level_buttons[0].grab_focus()


## 引き直しと封じのボタン（店で買った回数があるときだけ出す）。
func update_card_tools() -> void:
	var on := not g.legend_pick
	reroll_btn.visible = on and Meta.level("reroll") > 0
	banish_btn.visible = on and Meta.level("banish") > 0
	reroll_btn.text = "引き直す（R）あと%d" % g.rerolls
	reroll_btn.disabled = g.rerolls <= 0
	banish_btn.text = ("封じるカードを選ぶ…" if g.banish_mode else "封じる（B）あと%d" % g.banishes)
	banish_btn.disabled = g.banishes <= 0
	level_title.add_theme_color_override("font_color", Color("#ff9a6b") if g.banish_mode else ACCENT)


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
	var ic := Color(0, 0, 0, 0) if back else Color.WHITE
	for k in ["icon_normal_color", "icon_disabled_color", "icon_hover_color", "icon_pressed_color", "icon_focus_color"]:
		b.add_theme_color_override(k, ic)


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
	pause_equip.text = equip_text()
	wipe_armed = false
	wipe_btn.text = "店の記録を消す"
	wipe_btn.disabled = false
	pause_resume_btn.grab_focus()


func show_result(cleared: bool, time_s: float, level: int, earn: int, new_best: bool, koban: int) -> void:
	_hide_panels()
	_set_play_ui(false)
	result_panel.visible = true
	result_title.text = "夜明けまで生き延びた！" if cleared else ("延長戦、ここまで！" if g.extended else "影にのまれてしまった……")
	result_data = {"time": time_s, "level": level, "earn": earn, "best": new_best, "koban": koban}
	result_koban.text = ""
	result_shop_btn.visible = false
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


## 稼ぎの桁の段（0: 1万未満、1: 万、2: 億、3: 兆、4: 京）。
func _unit_of(v: int) -> int:
	var u := 0
	for lim in [10000, 100000000, 1000000000000, 10000000000000000]:
		if v >= lim:
			u += 1
	return u


## 銭を拾った場所から、右上の「稼ぎ」へ光の粒を飛ばす。
func add_mote(world_pos: Vector2) -> void:
	if motes.size() >= 40 or not top_bar.visible:
		return
	var sp := get_viewport().get_canvas_transform() * world_pos
	motes.append({"p": sp, "v": Vector2(randf_range(-60, 60), randf_range(-90, -30)), "t": 0.0})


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
		score_label.text = "稼ぎ %s文" % Upgrades.num(g.earn)
		if g.cat_t > 0.0:
			score_label.text = "招き猫×2 %d秒  " % ceili(g.cat_t) + score_label.text
		var unit := _unit_of(g.earn)
		if unit > unit_seen:
			unit_seen = unit
			if unit >= 1:
				announce("大台！ 稼ぎ 1%s文" % ["", "万", "億", "兆", "京"][unit])
				g.sfx.play("best")
		xp_bar.max_value = g.xp_need
		xp_bar.value = g.xp
		xp_flash = maxf(0.0, xp_flash - dt)
		xp_fill.bg_color = ACCENT.lerp(Color.WHITE, xp_flash / 0.12 * 0.8)
		xp_bar.custom_minimum_size.y = 6.0 + 3.0 * xp_flash / 0.12
	_update_motes(dt)
	_update_quest()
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


## 今夜の稼ぎを数え上げる。桁が進むたびに鳴らし、終わったら小判の内訳と自己ベストを出す。
func _count_up(dt: float) -> void:
	result_t += dt
	var dur := 1.2
	var k := clampf(result_t / dur, 0.0, 1.0)
	var total: int = result_data["earn"]
	var shown := float(total) * (1.0 - pow(1.0 - k, 2.0))
	var tick := int(k * 16.0)
	if tick != result_tick and k < 1.0:
		result_tick = tick
		g.sfx.play("tick", mini(tick, Sfx.PENTA.size() - 1), -6.0)
	result_stats.text = "生き延びた時間  %s\nレベル  %d\n今夜の稼ぎ  %s文" % [_mmss(result_data["time"]), result_data["level"], Upgrades.num(shown)]
	if k >= 1.0 and not result_done:
		result_done = true
		result_btn.text = "もう一回"
		result_koban.text = koban_text(int(result_data["koban"]))
		result_shop_btn.visible = true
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
	var t0 := Time.get_ticks_usec()
	_draw_overlay_inner()
	g.prof_add("hud.overlay", t0)


func _draw_overlay_inner() -> void:
	var size := root.size
	if g.state != Game.State.TITLE and g.state != Game.State.SHOP:
		_draw_vignette(size)
	if top_bar.visible:
		var t0 := Time.get_ticks_usec()
		_draw_equip(size)
		g.prof_add("hud.equip", t0)
		_draw_quest_bar()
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


## 周りの暗がり（りょぽんの明かりの外は夜）。ドット絵に合わせ、なめらかにせず4段で暗くする。
## 被弾したときは縁だけ赤くする（画面全体は光らせない）。
var vig_mesh: ArrayMesh
var vig_size := Vector2.ZERO


func _draw_vignette(size: Vector2) -> void:
	var edge := Color(0.02, 0.02, 0.06, 0.8)
	if g.hurt_t > 0.0:
		edge = edge.lerp(Color(0.55, 0.05, 0.08, 0.85), g.hurt_t / 0.45)
	# 形は画面の大きさが変わったときだけ作り直し、毎フレームは色を掛けて1回で描く
	if vig_mesh == null or vig_size != size:
		vig_size = size
		vig_mesh = _vignette_mesh(size)
	overlay.draw_mesh(vig_mesh, null, Transform2D.IDENTITY, edge)


func _vignette_mesh(size: Vector2) -> ArrayMesh:
	var c := size * 0.5
	var inner := minf(size.x, size.y) * 0.3
	var outer := size.length() * 0.55
	var steps := 4
	var n := 40
	var verts := PackedVector2Array()
	var cols := PackedColorArray()
	for st in steps:
		var r0 := lerpf(inner, outer, float(st) / steps)
		var r1 := lerpf(inner, outer, float(st + 1) / steps) if st < steps - 1 else outer * 2.0
		var col := Color(1, 1, 1, float(st + 1) / steps)
		for k in n:
			var d0 := Vector2.from_angle(TAU * k / n)
			var d1 := Vector2.from_angle(TAU * (k + 1) / n)
			for v in [c + d0 * r0, c + d1 * r0, c + d1 * r1, c + d0 * r0, c + d1 * r1, c + d0 * r1]:
				verts.append(v)
				cols.append(col)
	var arr := []
	arr.resize(Mesh.ARRAY_MAX)
	arr[Mesh.ARRAY_VERTEX] = verts
	arr[Mesh.ARRAY_COLOR] = cols
	var mesh := ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
	return mesh


## むいちゃんの装備が大きく動いたとき（小太鼓、共鳴）、画面の右下に大きく出る（右から滑り込む）。むいちゃんは喋らない。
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
	if k >= KEY_1 and k <= KEY_4:
		g.choose(int(k - KEY_1))
	elif k == KEY_R:
		g.reroll()
	elif k == KEY_B:
		g.toggle_banish()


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


# ---- 店（タイトルと結果から入る。強化と解放の2つの棚） ----

func _build_shop() -> void:
	var parts := _center_panel()
	shop_panel = parts[0]
	var v: VBoxContainer = parts[1]
	v.add_theme_constant_override("separation", 8)
	shop_title = _label("", 18, ACCENT)
	shop_title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(shop_title)
	var tabs := HBoxContainer.new()
	tabs.alignment = BoxContainer.ALIGNMENT_CENTER
	tabs.add_theme_constant_override("separation", 8)
	v.add_child(tabs)
	for i in 2:
		var b := Button.new()
		b.text = ["強化", "解放"][i]
		b.add_theme_font_size_override("font_size", 14)
		var idx := i
		b.pressed.connect(func():
			shop_tab = idx
			_fill_shop())
		tabs.add_child(b)
		shop_tab_btns.append(b)
	var sc := ScrollContainer.new()
	sc.custom_minimum_size = Vector2(340, 250)
	sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	v.add_child(sc)
	shop_list = VBoxContainer.new()
	shop_list.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	shop_list.add_theme_constant_override("separation", 4)
	sc.add_child(shop_list)
	var back := Button.new()
	back.text = "もどる"
	back.pressed.connect(func(): g.to_title())
	v.add_child(back)


func show_shop() -> void:
	_hide_panels()
	_set_play_ui(false)
	shop_panel.visible = true
	_fill_shop()


## 棚の中身を作り直す（買うたびに呼ぶ）。
func _fill_shop() -> void:
	shop_title.text = "店　　小判 %s枚" % Upgrades.comma(Meta.koban)
	for i in shop_tab_btns.size():
		shop_tab_btns[i].add_theme_color_override("font_color", ACCENT if i == shop_tab else SUB)
	for c in shop_list.get_children():
		shop_list.remove_child(c)
		c.queue_free()
	var first: Button = null
	if shop_tab == 0:
		for id in Meta.SHOP:
			var d: Dictionary = Meta.SHOP[id]
			var l := Meta.level(id)
			var top := l >= int(d["max"])
			var b := _shop_button("%s  Lv%d/%d　%s\n%s" % [d["name"], l, d["max"], "最大" if top else "小判 %d" % Meta.cost(id), d["text"]], "")
			b.disabled = not Meta.can_buy(id)
			var k: String = id
			b.pressed.connect(func():
				if Meta.buy(k):
					g.sfx.play("chest_item", 2, -4.0)
					_fill_shop())
			if first == null and not b.disabled:
				first = b
	else:
		var keys := Meta.locked()
		if keys.is_empty():
			var l := _label("ぜんぶ解放した！", 14, ACCENT)
			shop_list.add_child(l)
		for key in keys:
			var kind := Meta.unlock_kind(key)
			var kname: String = {"weapon": "武器", "passive": "パッシブ", "mui": "むいちゃん"}[kind]
			var b := _shop_button("%s（%s）　小判 %d\n%s" % [Upgrades.name_of(key), kname, Meta.unlock_cost(key), _describe(key)], key)
			b.disabled = Meta.koban < Meta.unlock_cost(key)
			var k: String = key
			b.pressed.connect(func():
				if Meta.buy_unlock(k):
					g.sfx.play("best", 0, -6.0)
					_fill_shop())
			if first == null and not b.disabled:
				first = b
	if first:
		first.grab_focus()
	else:
		shop_tab_btns[shop_tab].grab_focus()


func _shop_button(text: String, icon_key: String) -> Button:
	var b := Button.new()
	b.text = text
	b.alignment = HORIZONTAL_ALIGNMENT_LEFT
	b.add_theme_font_size_override("font_size", 12)
	b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	if icon_key != "":
		b.icon = Icons.tex(icon_key, true)
	shop_list.add_child(b)
	return b


## 装備やむいちゃんの装備の、ひとことの説明。
func _describe(key: String) -> String:
	if Upgrades.W.has(key):
		return Upgrades.W[key]["text"]
	if Upgrades.P.has(key):
		return "%s が上がる" % Upgrades.P[key]["label"]
	if MuiGear.DEFS.has(key):
		return MuiGear.DEFS[key]["text"]
	return ""


# ---- 依頼 ----

func _update_quest() -> void:
	if not quest_label.visible:
		return
	var qs := g.quests
	if qs.q.is_empty():
		quest_label.text = qs.last_result if qs.result_t > 0.0 else ""
		quest_label.add_theme_color_override("font_color", ACCENT)
		return
	var tier: int = qs.q["tier"]
	quest_label.text = "急ぎの依頼【%s】　残り %d秒\n%s　%s" % [Upgrades.TIERS[tier], ceili(float(qs.q["left"])), qs.text(), qs.progress()]
	quest_label.add_theme_color_override("font_color", TEXT if tier == 0 else TIER_COL[tier])


## 依頼の残り時間の棒（文字の下）。
func _draw_quest_bar() -> void:
	var qs := g.quests
	if qs.q.is_empty():
		return
	var tier: int = qs.q["tier"]
	var r := quest_label.get_global_rect()
	var w := 120.0
	var at := Vector2(r.end.x - w, r.end.y + 1).round()
	var k := clampf(float(qs.q["left"]) / maxf(float(qs.q["time"]), 0.01), 0.0, 1.0)
	overlay.draw_rect(Rect2(at, Vector2(w, 3)), DARK)
	overlay.draw_rect(Rect2(at + Vector2(w - roundf(w * k), 0), Vector2(roundf(w * k), 3)), TIER_COL[tier] if k > 0.25 else Color("#ff7a6b"))


# ---- 装備の枠 ----

## 画面の下: 1段目に武器、2段目にパッシブ、右下にむいちゃんの装備、右の1段目に印の数。
const SLOT := 26.0
const SLOT_STEP := 28.0


func _draw_equip(size: Vector2) -> void:
	var y0 := size.y - 4.0 - SLOT_STEP * 2.0
	var ws: Array = []
	var ps: Array = []
	for k in g.lv:
		if int(g.lv[k]) <= 0:
			continue
		if Upgrades.is_weapon(k):
			ws.append(k)
		else:
			ps.append(k)
	for i in g.weapon_slots():
		_slot(Vector2(6 + i * SLOT_STEP, y0), ws[i] if i < ws.size() else "")
	for i in Upgrades.PASSIVE_SLOTS:
		_slot(Vector2(6 + i * SLOT_STEP, y0 + SLOT_STEP), ps[i] if i < ps.size() else "")
	var ms: Array = g.mg.keys()
	var n := g.mui_slots()
	for i in n:
		_mui_slot(Vector2(size.x - 6 - (n - i) * SLOT_STEP, y0 + SLOT_STEP), ms[i] if i < ms.size() else "")
	# 印: 2つ以上そろうと掛け算で強くなるので、数を見せる
	var x := size.x - 6.0
	var font: Font = g.font if g.font else ThemeDB.fallback_font
	for si in range(Upgrades.SEALS.size() - 1, -1, -1):
		var seal: String = Upgrades.SEALS[si]
		var c := g.seal_count(seal)
		if c <= 0:
			continue
		var txt := "×%d" % c
		x -= 12.0
		overlay.draw_string_outline(font, Vector2(x, y0 + 18), txt, HORIZONTAL_ALIGNMENT_LEFT, -1, 9, 3, DARK)
		overlay.draw_string(font, Vector2(x, y0 + 18), txt, HORIZONTAL_ALIGNMENT_LEFT, -1, 9, ACCENT if c >= 2 else TEXT)
		x -= 13.0
		overlay.draw_texture(Icons.tex("seal_" + seal), Vector2(x, y0 + 8))
		x -= 3.0


## 1つの枠。空きは暗い縁、ふつうは灰、伝説は虹、覚醒は金。右下にレベル。
func _slot(at: Vector2, key: String) -> void:
	overlay.draw_rect(Rect2(at, Vector2(SLOT, SLOT)), Color(DARK, 0.8))
	var r := Rect2i(Vector2i(at), Vector2i(int(SLOT), int(SLOT)))
	if key == "":
		PixelFx.edge(overlay, r, func(q: int) -> Color: return Color("#3a4160") if q % 2 == 0 else Color(0, 0, 0, 0))
		return
	var t := g.real_t
	if g.legends.has(key):
		PixelFx.edge(overlay, r, func(q: int) -> Color: return PixelFx.hue(q / 3.0 - t * 12.0, "w"))
	elif g.awakened.has(key):
		PixelFx.edge(overlay, r, func(_q: int) -> Color: return ACCENT)
	else:
		PixelFx.edge(overlay, r, func(_q: int) -> Color: return SUB)
	overlay.draw_texture(Icons.tex(key, true), at + Vector2(1, 1))
	var l := int(g.lv[key])
	var top := l >= Upgrades.max_level(key, g.legends)
	_small_num(at + Vector2(SLOT, SLOT + 1), str(l), ACCENT if top else TEXT)


func _mui_slot(at: Vector2, key: String) -> void:
	overlay.draw_rect(Rect2(at, Vector2(SLOT, SLOT)), Color(DARK, 0.8))
	var r := Rect2i(Vector2i(at), Vector2i(int(SLOT), int(SLOT)))
	if key == "":
		PixelFx.edge(overlay, r, func(q: int) -> Color: return Color("#5a4a6a") if q % 2 == 0 else Color(0, 0, 0, 0))
		return
	PixelFx.edge(overlay, r, func(_q: int) -> Color: return Color("#ffb3d1"))
	overlay.draw_texture(Icons.tex(key, true), at + Vector2(1, 1))
	_small_num(at + Vector2(SLOT, SLOT + 1), str(int(g.mg[key])), Color("#ffb3d1"))


func _small_num(right_bottom: Vector2, txt: String, col: Color) -> void:
	var font: Font = g.font if g.font else ThemeDB.fallback_font
	var at := right_bottom + Vector2(-12, 0)
	overlay.draw_string_outline(font, at, txt, HORIZONTAL_ALIGNMENT_RIGHT, 12, 9, 3, DARK)
	overlay.draw_string(font, at, txt, HORIZONTAL_ALIGNMENT_RIGHT, 12, 9, col)


## 一時停止に出す、いまの装備の一覧。
func equip_text() -> String:
	var ws: Array = []
	var ps: Array = []
	for k in g.lv:
		var l := int(g.lv[k])
		if l <= 0:
			continue
		var s := "%s%d" % [Upgrades.name_of(k), l]
		if g.awakened.has(k):
			s += "（覚醒）"
		if Upgrades.is_weapon(k):
			ws.append(s)
		else:
			ps.append(s)
	var legs: Array = []
	for k in g.legends:
		legs.append(Upgrades.legend_of(k)[0])
	var ms: Array = []
	for k in g.mg:
		ms.append("%s%d" % [Upgrades.name_of(k), int(g.mg[k])])
	var out := "武器　%s\nパッシブ　%s" % ["、".join(ws), "、".join(ps)]
	if not legs.is_empty():
		out += "\n伝説　%s" % "、".join(legs)
	if not ms.is_empty():
		out += "\nむいちゃん　%s" % "、".join(ms)
	return out


## 結果に出す、持ち帰る小判の内訳。
func koban_text(total: int) -> String:
	var lines: Array = ["持ち帰る小判"]
	for k in ["時間", "中影", "ボス", "依頼", "夜明け", "延長戦"]:
		if int(g.koban.get(k, 0)) > 0:
			lines.append("　%s　+%d" % [k, int(g.koban[k])])
	lines.append("合計　+%d枚（手持ち %s枚）" % [total, Upgrades.comma(Meta.koban)])
	return "\n".join(lines)
