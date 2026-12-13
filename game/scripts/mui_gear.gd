class_name MuiGear
extends RefCounted
## むいちゃんの装備（12種、最大Lv3）。むいちゃんは自分で動く手伝い役で、装備ごとに役目が増える。
## 依頼の報酬と宝箱で手に入り、同じものを引くとレベルが上がる。店で解放したものだけが夜の中で出る。

const MAX := 3
const SLOTS := 2

const DEFS := {
	"basket": {"name": "拾い籠", "start": true, "text": "拾いに行く範囲が広がり、落とし物も拾ってくる"},
	"earring": {"name": "磁石の耳飾り", "start": false, "text": "むいちゃんの近くの銭を吸い寄せる"},
	"kit": {"name": "救急箱", "start": true, "text": "ときどき、りょぽんのHPを回復する"},
	"charm": {"name": "お守り", "start": false, "text": "倒れるダメージを1度だけ防ぐ（しばらくで戻る）"},
	"taiko": {"name": "小太鼓", "start": true, "text": "ときどき衝撃波で影を払い、押し返す"},
	"flute": {"name": "横笛", "start": false, "text": "ときどき、しばらく攻撃が速くなる"},
	"map": {"name": "宝の地図", "start": false, "text": "宝箱の格が上がりやすく、依頼の時間が少し延びる"},
	"cat": {"name": "招き猫の鈴", "start": false, "text": "運が上がる"},
	"eye": {"name": "見張りの目", "start": false, "text": "ときどき、近くの敵の弾を消す"},
	"chochin": {"name": "提灯", "start": false, "text": "むいちゃんのまわりの影が遅くなる"},
	"koban": {"name": "小判入れ", "start": false, "text": "持ち帰る小判が増える"},
	"carrot": {"name": "にんじん", "start": false, "text": "むいちゃんが自分で影に体当たりする"},
}

var g: Game
var cd := {}


func _init(game: Game) -> void:
	g = game


func reset() -> void:
	cd = {"kit": 6.0, "taiko": 4.0, "flute": 8.0, "eye": 3.0, "carrot": 2.0, "charm": 0.0}


func lv(key: String) -> int:
	return int(g.mg.get(key, 0))


## レベルごとの効き目の文（カードと一時停止の一覧で使う）。
static func level_text(key: String, l: int) -> String:
	match key:
		"basket":
			return "拾いに行く範囲 +%d%%、落とし物も拾う" % (40 * l)
		"earring":
			return "むいちゃんのまわり %d の銭を吸い寄せる" % (50 + 25 * l)
		"kit":
			return "%d秒ごとに HP +%d" % [int(kit_every(l)), int(10 + 5 * l)]
		"charm":
			return "倒れるダメージを防ぐ（%d秒で戻る）" % int(charm_every(l))
		"taiko":
			return "%d秒ごとに衝撃波（威力 %d）" % [int(taiko_every(l)), 30 * l]
		"flute":
			return "15秒ごとに、%d秒のあいだ攻撃の間隔 −%d%%" % [5, 25 + 5 * l]
		"map":
			return "宝箱の格が上がる率 +%d%%、依頼の時間 +%d%%" % [15 * l, 10 * l]
		"cat":
			return "運 +%d%%" % (15 * l)
		"eye":
			return "%d秒ごとに近くの敵の弾を消す" % int(eye_every(l))
		"chochin":
			return "むいちゃんのまわり %d の影が 30%% 遅くなる" % (60 + 15 * l)
		"koban":
			return "持ち帰る小判 +%d%%" % (15 * l)
		"carrot":
			return "%s秒ごとに体当たり（威力 %d）" % [str(snappedf(carrot_every(l), 0.1)), 20 * l]
	return ""


static func kit_every(l: int) -> float:
	return 24.0 - 4.0 * l


static func charm_every(l: int) -> float:
	return 105.0 - 15.0 * l


static func taiko_every(l: int) -> float:
	return 14.0 - 2.0 * l


static func eye_every(l: int) -> float:
	return 6.0 - l


static func carrot_every(l: int) -> float:
	return 3.5 - 0.5 * l


func pick_reach_mult() -> float:
	return 1.0 + 0.4 * lv("basket")


func luck() -> float:
	return 0.15 * lv("cat")


func koban_mult() -> float:
	return 1.0 + 0.15 * lv("koban")


func chest_up() -> float:
	return 0.15 * lv("map")


func quest_time() -> float:
	return 0.1 * lv("map")


func slow_radius() -> float:
	return 0.0 if lv("chochin") <= 0 else 60.0 + 15.0 * lv("chochin")


## 倒れるダメージを受けたとき: お守りがあれば防ぐ。防いだら true。
func try_charm() -> bool:
	if lv("charm") <= 0 or float(cd.get("charm", 0.0)) > 0.0:
		return false
	cd["charm"] = charm_every(lv("charm"))
	g.mui_cheer("surprise")
	g.hud.announce("お守りが守ってくれた！")
	return true


func update(delta: float) -> void:
	for k in cd:
		cd[k] = float(cd[k]) - delta
	if lv("kit") > 0 and float(cd["kit"]) <= 0.0:
		cd["kit"] = kit_every(lv("kit"))
		if g.p_hp < g.p_max_hp:
			g.heal(10.0 + 5.0 * lv("kit"))
			g.mui_cheer("smile")
	if lv("taiko") > 0 and float(cd["taiko"]) <= 0.0:
		cd["taiko"] = taiko_every(lv("taiko"))
		g.mui_shockwave(30.0 * lv("taiko"))
	if lv("flute") > 0 and float(cd["flute"]) <= 0.0:
		cd["flute"] = 15.0
		g.laugh_t = 5.0
		g.flute_cut = 0.25 + 0.05 * lv("flute")
		g.fx.append({"kind": "notes", "pos": g.m_pos, "t": 0.0, "life": 0.8})
		g.mui_cheer("smile")
	if lv("eye") > 0 and float(cd["eye"]) <= 0.0:
		cd["eye"] = eye_every(lv("eye"))
		g.foes.erase_bullet_near(g.p_pos, 120.0)
	if lv("carrot") > 0 and float(cd["carrot"]) <= 0.0:
		cd["carrot"] = carrot_every(lv("carrot"))
		g.mui_dash(20.0 * lv("carrot"))
	if lv("earring") > 0:
		var r := 50.0 + 25.0 * lv("earring")
		for k in g.g_pos.size():
			if g.g_fly[k] == 0 and g.g_vel[k] == Vector2.ZERO and g.g_pos[k].distance_squared_to(g.m_pos) < r * r:
				g.g_fly[k] = 1
