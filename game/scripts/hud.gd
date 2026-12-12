class_name Hud
extends CanvasLayer
## 画面の文字とボタン。タイトル、プレイ中の表示、レベルアップのカード、一時停止、結果。

const TEXT := Color("#f3eee4")
const SUB := Color("#b9bfd3")
const ACCENT := Color("#ffd45c")

var g: Game
var root: Control
var top_bar: Control
var time_label: Label
var level_label: Label
var score_label: Label
var xp_bar: ProgressBar
var fps_label: Label
var announce_label: Label
var announce_t := 0.0
var pause_btn: Button
var poke_btn: Button
var overlay: Control
var title_panel: Control
var title_btn: Button
var level_panel: Control
var level_title: Label
var level_buttons: Array[Button] = []
var pause_panel: Control
var pause_resume_btn: Button
var result_panel: Control
var result_title: Label
var result_stats: Label
var result_btn: Button
var result_t := 0.0
var result_data := {}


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
	announce_label.add_theme_color_override("font_outline_color", Color("#121729"))
	announce_label.add_theme_constant_override("outline_size", 6)
	root.add_child(announce_label)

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


func _make_theme() -> Theme:
	var th := Theme.new()
	th.default_font_size = 17
	if g.font:
		th.default_font = g.font
	var normal := StyleBoxFlat.new()
	normal.bg_color = Color("#26304f")
	normal.set_corner_radius_all(12)
	normal.content_margin_left = 16
	normal.content_margin_right = 16
	normal.content_margin_top = 10
	normal.content_margin_bottom = 10
	var hover := normal.duplicate() as StyleBoxFlat
	hover.bg_color = Color("#33406a")
	var pressed := normal.duplicate() as StyleBoxFlat
	pressed.bg_color = Color("#1c2440")
	var focus := StyleBoxFlat.new()
	focus.draw_center = false
	focus.set_border_width_all(3)
	focus.border_color = ACCENT
	focus.set_corner_radius_all(12)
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
	var panel := StyleBoxFlat.new()
	panel.bg_color = Color(0.05, 0.07, 0.13, 0.94)
	panel.set_corner_radius_all(16)
	panel.content_margin_left = 24
	panel.content_margin_right = 24
	panel.content_margin_top = 20
	panel.content_margin_bottom = 20
	th.set_stylebox("panel", "PanelContainer", panel)
	th.set_color("font_color", "Label", TEXT)
	var bar_bg := StyleBoxFlat.new()
	bar_bg.bg_color = Color("#1c2440")
	var bar_fg := StyleBoxFlat.new()
	bar_fg.bg_color = Color("#6fe6f2")
	th.set_stylebox("background", "ProgressBar", bar_bg)
	th.set_stylebox("fill", "ProgressBar", bar_fg)
	return th


func _label(text: String, size: int, col: Color) -> Label:
	var l := Label.new()
	l.text = text
	l.add_theme_font_size_override("font_size", size)
	l.add_theme_color_override("font_color", col)
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return l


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
		l.add_theme_color_override("font_outline_color", Color("#121729"))
		l.add_theme_constant_override("outline_size", 5)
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
	root.add_child(poke_btn)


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


func _build_title() -> void:
	var parts := _center_panel()
	title_panel = parts[0]
	var v: VBoxContainer = parts[1]
	var t := _label("ミッドナイト・ノイズばらい", 24, TEXT)
	t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(t)
	var s := _label("試作・5分", 15, ACCENT)
	s.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(s)
	var h := _label("動く：WASD、矢印キー、画面をなぞる\nむいちゃんをつつく：スペース、むいちゃんをタップ\nノイズに近いほど、声がよく届く", 14, SUB)
	v.add_child(h)
	title_btn = Button.new()
	title_btn.text = "はじめる"
	title_btn.pressed.connect(func(): g.start_game())
	v.add_child(title_btn)


func _build_levelup() -> void:
	var parts := _center_panel()
	level_panel = parts[0]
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
	var q := Button.new()
	q.text = "タイトルへ"
	q.pressed.connect(func(): g.to_title())
	v.add_child(q)


func _build_result() -> void:
	var parts := _center_panel()
	result_panel = parts[0]
	var v: VBoxContainer = parts[1]
	result_title = _label("", 22, ACCENT)
	result_title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(result_title)
	result_stats = _label("", 16, TEXT)
	v.add_child(result_stats)
	result_btn = Button.new()
	result_btn.text = "もう一回"
	result_btn.pressed.connect(func(): g.start_game())
	v.add_child(result_btn)


# ---- 画面の切り替え ----

func _hide_panels() -> void:
	title_panel.visible = false
	level_panel.visible = false
	pause_panel.visible = false
	result_panel.visible = false


func show_title() -> void:
	_hide_panels()
	title_panel.visible = true
	_set_play_ui(false)
	title_btn.grab_focus()


func show_play() -> void:
	_hide_panels()
	_set_play_ui(true)
	var f := get_viewport().gui_get_focus_owner()
	if f:
		f.release_focus()


func _set_play_ui(on: bool) -> void:
	top_bar.visible = on
	pause_btn.visible = on
	poke_btn.visible = on and DisplayServer.is_touchscreen_available()


func show_levelup(options: Array) -> void:
	_hide_panels()
	level_panel.visible = true
	level_title.text = "レベル %d！ 1つ選んでください" % g.level
	for i in level_buttons.size():
		var b := level_buttons[i]
		if i < options.size():
			b.visible = true
			b.text = "%d. %s\n%s" % [i + 1, Upgrades.card_title(options[i], g.lv), Upgrades.card_body(options[i], g.lv)]
		else:
			b.visible = false
	level_buttons[0].grab_focus()


func show_pause() -> void:
	_hide_panels()
	pause_panel.visible = true
	pause_resume_btn.grab_focus()


func show_result(cleared: bool, time_s: float, level: int, listeners: int) -> void:
	_hide_panels()
	_set_play_ui(false)
	result_panel.visible = true
	result_title.text = "試作はここまで！" if cleared else "やられてしまった……"
	result_data = {"time": time_s, "level": level, "listeners": listeners}
	result_t = 0.0
	# やられた瞬間にスペースを押していても、すぐには次へ進まないようにする
	result_btn.disabled = true
	result_btn.grab_focus()
	get_tree().create_timer(0.6).timeout.connect(func(): result_btn.disabled = false)


func announce(text: String) -> void:
	announce_label.text = text
	announce_t = 2.0


# ---- 毎フレーム ----

func refresh() -> void:
	var dt := get_process_delta_time()
	if top_bar.visible:
		var limit := Params.n("試作の長さ秒")
		time_label.text = "%s / %s" % [_mmss(g.time_s), _mmss(limit)]
		level_label.text = "Lv %d" % g.level
		score_label.text = "リスナー %s人" % _comma(g.listeners())
		xp_bar.max_value = g.xp_need
		xp_bar.value = g.xp
	if result_panel.visible:
		result_t += dt
		var k := clampf(result_t / 0.8, 0.0, 1.0)
		var shown := int(float(result_data["listeners"]) * k)
		result_stats.text = "放送した時間  %s\nレベル  %d\n今夜のリスナー  %s人" % [_mmss(result_data["time"]), result_data["level"], _comma(shown)]
	if announce_t > 0.0:
		announce_t -= dt
		announce_label.modulate.a = clampf(announce_t / 0.5, 0.0, 1.0)
	else:
		announce_label.text = ""
	fps_label.text = "%d fps ・ 処理 %.1fms ・ ノイズ %d体" % [Engine.get_frames_per_second(), Performance.get_monitor(Performance.TIME_PROCESS) * 1000.0, g.e_pos.size()]
	overlay.queue_redraw()


func _draw_overlay() -> void:
	if g == null or g.stick_index == -1:
		return
	overlay.draw_circle(g.stick_origin, Game.STICK_R, Color(1, 1, 1, 0.07))
	overlay.draw_arc(g.stick_origin, Game.STICK_R, 0.0, TAU, 48, Color(1, 1, 1, 0.3), 2.0, true)
	overlay.draw_circle(g.stick_origin + g.stick_vec * Game.STICK_R, 18.0, Color(1, 1, 1, 0.35))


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
