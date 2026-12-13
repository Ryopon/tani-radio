class_name Quests
extends RefCounted
## 依頼（クエスト）: 遊んでいる途中に、制限時間つきの「急ぎの依頼」が届く。片付けると報酬が出る。
## 同時には1つだけ。断れず、しくじっても罰はない。レアリティはカードと同じ3つで、時間と運で上がる。

const KINDS := ["kill", "near", "still", "deliver", "nohit", "bounty", "guard", "collect"]
const TITLE := {
	"kill": "討伐", "near": "間合い", "still": "足止め", "deliver": "届け物",
	"nohit": "無傷", "bounty": "賞金首", "guard": "守り", "collect": "集金",
}
## 種類ごとの [ふつう, レア, レジェンダリー] の数と制限時間（秒）。
const NEED := {
	"kill": [40, 120, 300], "near": [15, 50, 120], "still": [5, 8, 12], "deliver": [1, 1, 3],
	"nohit": [15, 25, 40], "bounty": [1, 1, 1], "guard": [10, 20, 30], "collect": [60, 200, 500],
}
const TIME := {
	"kill": [20, 25, 30], "near": [20, 25, 30], "still": [15, 20, 25], "deliver": [20, 30, 45],
	"nohit": [15, 25, 40], "bounty": [25, 30, 35], "guard": [10, 20, 30], "collect": [20, 25, 30],
}
const KOBAN := [5, 15, 50]

var g: Game
var q := {}
var next_at := 40.0
var streak := 0
var done_count := [0, 0, 0]
var failed := 0
var last_result := ""
var result_t := 0.0


func _init(game: Game) -> void:
	g = game


func reset() -> void:
	q = {}
	next_at = g.rng.randf_range(30.0, 45.0)
	streak = 0
	done_count = [0, 0, 0]
	failed = 0
	last_result = ""
	result_t = 0.0


func active() -> bool:
	return not q.is_empty()


## 依頼のレアリティの確率（%）。時間と運で上がる。
func chances() -> Array:
	var luck := g.luck() + 0.15 * Meta.level("quest") + 0.1 * int(g.lv["ledger"])
	var m := 1.0 + luck
	var leg := minf(20.0, 5.0 * m * (1.0 + g.time_s / 150.0))
	var rare := minf(45.0, 25.0 * m * (1.0 + g.time_s / 300.0))
	return [100.0 - rare - leg, rare, leg]


func roll_tier() -> int:
	var c := chances()
	var r := g.rng.randf() * 100.0
	var t := 0
	if r < c[2]:
		t = 2
	elif r < c[2] + c[1]:
		t = 1
	if g.legends.has("ledger"):
		t = mini(2, t + 1)
	return t


func time_mult() -> float:
	return 1.0 + 0.1 * int(g.lv["ledger"]) + g.mui.quest_time()


func update(delta: float) -> void:
	result_t = maxf(0.0, result_t - delta)
	if q.is_empty():
		if g.time_s >= next_at and not g.boss_alive():
			start(KINDS[g.rng.randi_range(0, KINDS.size() - 1)], roll_tier())
		return
	q["left"] = float(q["left"]) - delta
	match q["kind"]:
		"still":
			if g.p_moving:
				q["have"] = 0.0
			else:
				q["have"] = float(q["have"]) + delta
			if float(q["have"]) >= float(q["need"]):
				succeed()
				return
		"nohit":
			q["have"] = float(q["need"]) - maxf(0.0, float(q["left"]))
			if float(q["left"]) <= 0.0:
				succeed()
				return
		"deliver":
			_update_deliver()
			if q.is_empty():
				return
		"guard":
			_update_guard(delta)
			if q.is_empty():
				return
		"bounty":
			if not _bounty_alive() and not q.get("got", false):
				# 画面の外へ逃げ切られた
				fail()
				return
	if float(q["left"]) <= 0.0:
		fail()


func start(kind: String, tier: int) -> void:
	var need: int = NEED[kind][tier]
	q = {"kind": kind, "tier": tier, "need": need, "have": 0, "time": float(TIME[kind][tier]) * time_mult(), "items": [], "stage": 0}
	q["left"] = q["time"]
	match kind:
		"deliver":
			for k in need:
				q["items"].append(_far_point(220.0, 320.0))
			if tier >= 1:
				q["client"] = _far_point(200.0, 300.0)
		"bounty":
			var p := g.spawn_point()
			var i := g.add_enemy(Game.BOUNTY, p)
			g.e_hp[i] *= [1.0, 2.5, 4.0][tier]
			g.e_max[i] = g.e_hp[i]
			q["bounty"] = true
			if tier == 2:
				for k in 8:
					g.add_enemy(Game.ELITE if k == 0 else Game.IMP, p + Vector2.from_angle(TAU * k / 8.0) * 30.0)
		"guard":
			q["box"] = g.p_pos + g.p_dir * 80.0
			q["box_hp"] = 100.0
			q["have"] = 0.0
			if tier == 2:
				for side in 4:
					for k in 6:
						g.add_enemy(Game.IMP, q["box"] + Vector2.from_angle(TAU * side / 4.0) * (260.0 + k * 12.0))
		"still", "nohit":
			q["have"] = 0.0
	g.hud.announce("急ぎの依頼！ %s" % text())
	g.sfx.play("card_new" if tier < 2 else "card_legend", 0, -2.0)


func _far_point(a: float, b: float) -> Vector2:
	return g.p_pos + Vector2.from_angle(g.rng.randf() * TAU) * g.rng.randf_range(a, b)


func _bounty_alive() -> bool:
	for i in g.e_pos.size():
		if g.e_type[i] == Game.BOUNTY:
			if g.e_pos[i].distance_to(g.p_pos) > 900.0:
				g.vanish(i)
				return false
			return true
	return false


func _update_deliver() -> void:
	var items: Array = q["items"]
	for k in range(items.size() - 1, -1, -1):
		if (items[k] as Vector2).distance_to(g.p_pos) < Game.PLAYER_R + 10.0 or (items[k] as Vector2).distance_to(g.m_pos) < Game.MUI_R + 8.0:
			items.remove_at(k)
			q["have"] = int(q["have"]) + 1
			g.sfx.play("chest_item", 3, -3.0)
			g.burst_px(g.p_pos, 10, [Color("#ffd45c"), Color.WHITE], 60.0, 0.5, 20.0)
	if items.is_empty():
		if q.has("client"):
			q["stage"] = 1
			if (q["client"] as Vector2).distance_to(g.p_pos) < Game.PLAYER_R + 16.0:
				succeed()
		else:
			succeed()


func _update_guard(delta: float) -> void:
	var box: Vector2 = q["box"]
	q["have"] = float(q["have"]) + delta
	var drain := 0.0
	for i in g.query(box, 30.0):
		if g.e_pos[i].distance_squared_to(box) < pow(14.0 + g.rad[g.e_type[i]], 2.0):
			drain += Params.sub(Foes.pname(g.e_type[i]), "接触ダメージ")
	q["box_hp"] = float(q["box_hp"]) - drain * delta * 1.5
	if float(q["box_hp"]) <= 0.0:
		g.burst_px(box, 20, [Color("#a8743e"), Color("#ffd45c")], 90.0, 0.6, 30.0)
		fail()
	elif float(q["have"]) >= float(q["need"]):
		succeed()


## 守りの賽銭箱に、影が寄っていく先（守りの依頼の間だけ）。
func lure() -> Variant:
	if not q.is_empty() and q["kind"] == "guard":
		return q["box"]
	return null


func on_kill(t: int, near: bool) -> void:
	if q.is_empty():
		return
	match q["kind"]:
		"kill":
			_add(1)
		"near":
			if near:
				_add(1)
		"bounty":
			if t == Game.BOUNTY:
				q["got"] = true
				succeed()


func on_coin() -> void:
	if not q.is_empty() and q["kind"] == "collect":
		_add(1)


func on_hurt() -> void:
	if not q.is_empty() and q["kind"] == "nohit":
		fail()


func _add(n: int) -> void:
	q["have"] = int(q["have"]) + n
	if int(q["have"]) >= int(q["need"]):
		succeed()


func succeed() -> void:
	var tier: int = q["tier"]
	q = {}
	streak += 1
	done_count[tier] += 1
	next_at = g.time_s + g.rng.randf_range(40.0, 70.0)
	var bonus: float = [1.0, 1.2, 1.5][mini(streak - 1, 2)]
	var kb := int(roundf(KOBAN[tier] * bonus))
	last_result = "依頼達成！ 小判 +%d%s" % [kb, "（%d連続）" % streak if streak >= 2 else ""]
	result_t = 2.5
	g.quest_reward(tier, kb)


func fail() -> void:
	q = {}
	streak = 0
	failed += 1
	next_at = g.time_s + g.rng.randf_range(40.0, 70.0)
	last_result = "依頼をしくじった"
	result_t = 2.0
	g.sfx.play("poke_no", 0, -4.0)


## 依頼の中身の文（上の帯と、右上の枠）。
func text() -> String:
	if q.is_empty():
		return ""
	var n: int = q["need"]
	match q["kind"]:
		"kill":
			return "影を%d体倒す" % n
		"near":
			return "近距離で影を%d体倒す" % n
		"still":
			return "動かずに%d秒耐える" % n
		"deliver":
			if n > 1:
				return "光る品を%dつ集めて届ける" % n
			return "光る品を拾って届ける" if q.has("client") else "光る品を拾う"
		"nohit":
			return "%d秒、当たらない" % n
		"bounty":
			return "逃げる賞金首を倒す"
		"guard":
			return "賽銭箱を%d秒守る" % n
		"collect":
			return "銭を%d枚拾う" % n
	return ""


func progress() -> String:
	if q.is_empty():
		return ""
	match q["kind"]:
		"still", "nohit", "guard":
			var s := "%d/%d秒" % [int(q["have"]), int(q["need"])]
			if q["kind"] == "guard":
				s += "  箱 %d%%" % maxi(0, int(q["box_hp"]))
			return s
		"deliver":
			if int(q["stage"]) == 1:
				return "依頼人へ届ける"
			return "%d/%d" % [int(q["have"]), int(q["need"])]
		"bounty":
			return ""
	return "%d/%d" % [int(q["have"]), int(q["need"])]


## 画面の端に矢印を出す先（無ければ null）。
func target() -> Variant:
	if q.is_empty():
		return null
	match q["kind"]:
		"deliver":
			var items: Array = q["items"]
			if not items.is_empty():
				return items[0]
			return q.get("client", null)
		"guard":
			return q["box"]
		"bounty":
			for i in g.e_pos.size():
				if g.e_type[i] == Game.BOUNTY:
					return g.e_pos[i]
	return null
