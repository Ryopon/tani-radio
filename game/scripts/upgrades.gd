class_name Upgrades
extends RefCounted
## 武器とパッシブのレベルごとの性能、レベルアップのカードの抽選（レアリティ）と文。
## カードの文は「今のレベル」と「上がったあとのレベル」の性能の差から作るので、性能を変えれば文もそろう。

const WEAPON_MAX := 8
const PASSIVE_MAX := 5
const TIERS := ["ふつう", "レア", "レジェンダリー"]

const NAMES := {
	"sword": "大剣",
	"word": "言霊の光弾",
	"bell": "鈴の結界",
	"lantern": "灯籠の火",
	"arrow": "星屑の矢",
	"might": "腕力",
	"haste": "詠唱短縮",
	"star": "星読み",
	"boots": "旅の靴",
	"breakfast": "朝ごはん",
}

const PASSIVES := ["might", "haste", "star", "boots", "breakfast"]

## 伝説の付与: レジェンダリーのカードで1度だけ付く、そのものだけの効き目。
const LEGENDS := {
	"sword": ["二の太刀", "振りが2回になる"],
	"word": ["追尾", "光弾が影を追いかける"],
	"might": ["剛力", "全部の威力 ×1.5"],
	"haste": ["早口", "攻撃の間隔 さらに −15%"],
	"star": ["流れ星", "かけらの明かり ×2"],
	"boots": ["韋駄天", "歩く速さ +25%、被弾後の無敵 +0.4秒"],
	"breakfast": ["おかわり", "1度だけ、倒れても半分のHPで起きる"],
	"bell": ["大鐘", "結界の広さ ×1.5"],
	"lantern": ["鬼火", "火の玉 +2"],
	"arrow": ["流星", "矢の数 ×2"],
}

## 覚醒: 最大レベルの武器と、決まったパッシブがそろうと、宝箱から覚醒が出る。
const AWAKEN := {
	"sword": {"passive": "might", "name": "夜明けの大剣", "text": "振るたびに光の三日月が飛んでいく"},
	"word": {"passive": "haste", "name": "言霊の流星群", "text": "追いかける星が降りそそぐ"},
}
## 共鳴: 覚醒した2つと、むいちゃんのきもち満タンで、つつくと1つの武器になる。
const RESONANCE := {"name": "灯りの言葉をまとう剣", "text": "振りから光の言葉が放たれる"}


## 覚醒できる武器（最大レベル＋パッシブ1以上、まだ覚醒していない）。
static func awaken_ready(lv: Dictionary, awakened: Dictionary) -> Array:
	var out: Array = []
	for k in AWAKEN:
		if not awakened.has(k) and int(lv[k]) >= WEAPON_MAX and int(lv[AWAKEN[k]["passive"]]) >= 1:
			out.append(k)
	return out


static func word_stats(l: int) -> Dictionary:
	var p := Params.group("言霊の光弾")
	var dmg := float(p.get("威力", 10)) + (5.0 if l >= 3 else 0.0) + (5.0 if l >= 7 else 0.0)
	var count := 1 + (1 if l >= 2 else 0) + (1 if l >= 5 else 0) + (1 if l >= 8 else 0)
	var interval := float(p.get("間隔", 0.9)) * (0.85 if l >= 4 else 1.0)
	var pierce := int(p.get("貫通", 0)) + (1 if l >= 6 else 0)
	return {"威力": dmg, "数": count, "間隔": interval, "貫通": pierce}


static func sword_stats(l: int) -> Dictionary:
	var p := Params.group("大剣")
	var dmg := float(p.get("威力", 24)) + (8.0 if l >= 2 else 0.0) + (10.0 if l >= 6 else 0.0) + (12.0 if l >= 8 else 0.0)
	var ang := float(p.get("角度", 120)) + (50.0 if l >= 3 else 0.0)
	var interval := float(p.get("間隔", 1.1)) * (0.85 if l >= 4 else 1.0)
	var reach := float(p.get("届く距離", 58)) + (16.0 if l >= 5 else 0.0) + (16.0 if l >= 7 else 0.0)
	return {"威力": dmg, "角度": ang, "間隔": interval, "届く距離": reach}


static func bell_stats(l: int) -> Dictionary:
	var p := Params.group("鈴の結界")
	var dmg := float(p.get("威力", 6)) + (3.0 if l >= 3 else 0.0) + (4.0 if l >= 6 else 0.0) + (5.0 if l >= 8 else 0.0)
	var r := float(p.get("広さ", 44)) + (10.0 if l >= 2 else 0.0) + (10.0 if l >= 5 else 0.0) + (12.0 if l >= 7 else 0.0)
	var interval := float(p.get("間隔", 0.7)) * (0.85 if l >= 4 else 1.0)
	return {"威力": dmg, "広さ": r, "間隔": interval}


static func lantern_stats(l: int) -> Dictionary:
	var p := Params.group("灯籠の火")
	var dmg := float(p.get("威力", 10)) + (5.0 if l >= 3 else 0.0) + (6.0 if l >= 6 else 0.0)
	var count := 2 + (1 if l >= 2 else 0) + (1 if l >= 5 else 0) + (1 if l >= 8 else 0)
	var r := float(p.get("回る半径", 50)) + (12.0 if l >= 4 else 0.0)
	var speed := float(p.get("回る速さ", 3.0)) * (1.25 if l >= 7 else 1.0)
	return {"威力": dmg, "数": count, "回る半径": r, "回る速さ": speed}


static func arrow_stats(l: int) -> Dictionary:
	var p := Params.group("星屑の矢")
	var dmg := float(p.get("威力", 14)) + (6.0 if l >= 3 else 0.0) + (8.0 if l >= 6 else 0.0)
	var count := 1 + (1 if l >= 2 else 0) + (1 if l >= 5 else 0) + (2 if l >= 8 else 0)
	var interval := float(p.get("間隔", 1.1)) * (0.85 if l >= 4 else 1.0)
	var pierce := int(p.get("貫通", 2)) + (2 if l >= 7 else 0)
	return {"威力": dmg, "数": count, "間隔": interval, "貫通": pierce}


static func max_level(key: String) -> int:
	return PASSIVE_MAX if key in PASSIVES else WEAPON_MAX


# ---- 抽選 ----

## カードのレアリティの確率（%）。レベルと星読み（運）で上がり、上限で止まる。
static func tier_chances(level: int, star: int) -> Array:
	var p := Params.group("レアリティ")
	var luck := 1.0 + float(p.get("星読み1つの運", 0.15)) * star
	var leg := minf(float(p.get("レジェンダリーの上限", 12)), (float(p.get("レジェンダリー", 3)) + float(p.get("レベルごとのレジェンダリー", 0.15)) * level) * luck)
	var rare := minf(float(p.get("レアの上限", 35)), (float(p.get("レア", 19)) + float(p.get("レベルごとのレア", 0.6)) * level) * luck)
	return [100.0 - rare - leg, rare, leg]


static func roll_tier(level: int, star: int, rng: RandomNumberGenerator) -> int:
	var c := tier_chances(level, star)
	var r := rng.randf() * 100.0
	if r < c[2]:
		return 2
	if r < c[2] + c[1]:
		return 1
	return 0


## レベルアップの3枚を引く。決まったレベルではレアやレジェンダリーを必ず入れ、
## レア以上が続けて出ないとき（天井）も必ず入れる。返すのは {"options": [...], "pity": 次の天井の数}。
static func roll_offers(lv: Dictionary, legends: Dictionary, level: int, pity: int, rng: RandomNumberGenerator) -> Dictionary:
	var keys: Array = NAMES.keys()
	# 最大レベルのものも「限界突破」として出る
	for i in range(keys.size() - 1, 0, -1):
		var j := rng.randi_range(0, i)
		var tmp = keys[i]
		keys[i] = keys[j]
		keys[j] = tmp
	var picks: Array = keys.slice(0, 3)
	var tiers: Array = []
	for k in picks:
		tiers.append(roll_tier(level, int(lv["star"]), rng))
	var p := Params.group("レアリティ")
	var force_leg: bool = float(level) in p.get("レジェンダリー確定のレベル", [])
	var force_rare: bool = float(level) in p.get("レア確定のレベル", []) or pity >= int(p.get("天井", 6))
	if force_leg and not 2 in tiers:
		tiers[rng.randi_range(0, tiers.size() - 1)] = 2
	if force_rare and tiers.max() < 1:
		tiers[rng.randi_range(0, tiers.size() - 1)] = 1
	var options: Array = []
	for i in picks.size():
		options.append(make_option(picks[i], tiers[i], lv, legends))
	return {"options": options, "pity": 0 if tiers.max() >= 1 else pity + 1}


## カード1枚の中身: 何レベル上がるか、あふれた分の限界突破、伝説の付与が付くか。
static func make_option(key: String, tier: int, lv: Dictionary, legends: Dictionary) -> Dictionary:
	var now := int(lv[key])
	var want: int = [1, 2, 3][tier]
	var inc := mini(want, max_level(key) - now)
	return {"key": key, "tier": tier, "inc": inc, "break": want - inc, "legend": tier == 2 and not legends.has(key)}


# ---- カードの文 ----

static func card_title(o: Dictionary, lv: Dictionary) -> String:
	var key: String = o["key"]
	var now := int(lv[key])
	var head := "%s ・ %s" % [TIERS[o["tier"]], NAMES[key]]
	if int(o["inc"]) == 0:
		return "%s  限界突破" % head
	if now == 0:
		return "%s（新しい）" % head
	var to := now + int(o["inc"])
	return "%s  Lv%d → %s" % [head, now, "最大" if to == max_level(key) else str(to)]


static func card_body(o: Dictionary, lv: Dictionary) -> String:
	var key: String = o["key"]
	var now := int(lv[key])
	var to := now + int(o["inc"])
	var lines: Array[String] = []
	if int(o["inc"]) > 0:
		lines.append(_body(key, now, to))
	if int(o["break"]) > 0:
		var m := pow(Params.sub("成長", "限界突破の威力"), int(o["break"]))
		lines.append("限界突破  全部の威力 ×%s" % _fmt(snappedf(m, 0.01)))
	if o["legend"]:
		lines.append("伝説：%s  %s" % LEGENDS[key])
	lines.append_array(_awaken_hint(key, lv))
	return "\n".join(lines)


## 覚醒のしるし: 組み合わせに気づけるよう、関わるカードに1行添える。
static func _awaken_hint(key: String, lv: Dictionary) -> Array:
	var out: Array = []
	for w in AWAKEN:
		var a: Dictionary = AWAKEN[w]
		if (key == w or key == a["passive"]) and int(lv[w]) >= 4:
			out.append("【覚醒】%s（最大）＋%s → %s" % [NAMES[w], NAMES[a["passive"]], a["name"]])
	return out


static func _body(key: String, now: int, to: int) -> String:
	match key:
		"sword":
			return _diff(sword_stats(now), sword_stats(to))
		"word":
			if now == 0:
				return "いちばん近い影へ、光の言葉を飛ばす" + ("（Lv%d から）" % to if to > 1 else "")
			return _diff(word_stats(now), word_stats(to))
		"bell":
			if now == 0:
				return "まわりに鈴の音の輪を広げ、近くの影を払う" + ("（Lv%d から）" % to if to > 1 else "")
			return _diff(bell_stats(now), bell_stats(to))
		"lantern":
			if now == 0:
				return "火の玉がまわりを回り、触れた影を焼く" + ("（Lv%d から）" % to if to > 1 else "")
			return _diff(lantern_stats(now), lantern_stats(to))
		"arrow":
			if now == 0:
				return "向いている方へ、影を貫く星の矢を放つ" + ("（Lv%d から）" % to if to > 1 else "")
			return _diff(arrow_stats(now), arrow_stats(to))
		"might":
			return _mult("全部の威力", now, to, Params.sub("成長", "腕力1つの威力"))
		"haste":
			return _pct("攻撃の間隔", "−", now, to, 8)
		"star":
			return _pct("かけらを拾う範囲と運", "+", now, to, 30)
		"boots":
			return _pct("歩く速さ", "+", now, to, 10)
		"breakfast":
			return "最大HP +%d、HPを%d回復" % [20 * (to - now), 20 * (to - now)]
	return ""


static func _pct(label: String, sign: String, now: int, to: int, step: int) -> String:
	if now == 0:
		return "%s  %s%d%%" % [label, sign, to * step]
	return "%s  %s%d%% → %s%d%%" % [label, sign, now * step, sign, to * step]


static func _mult(label: String, now: int, to: int, step: float) -> String:
	return "%s  ×%s → ×%s" % [label, _fmt(snappedf(pow(step, now), 0.01)), _fmt(snappedf(pow(step, to), 0.01))]


static func _diff(a: Dictionary, b: Dictionary) -> String:
	var lines: Array[String] = []
	for k in a.keys():
		if a[k] != b[k]:
			lines.append("%s  %s → %s" % [k, _fmt(a[k]), _fmt(b[k])])
	return "\n".join(lines)


static func _fmt(v: Variant) -> String:
	if v is float:
		var f: float = v
		if is_equal_approx(f, roundf(f)):
			return str(int(roundf(f)))
		return str(snappedf(f, 0.01))
	return str(v)


## 大きな数を日本の単位で短く書く（1.2万、34億、5.6兆、7.8京）。
static func num(v: float) -> String:
	var units := [[1e16, "京"], [1e12, "兆"], [1e8, "億"], [1e4, "万"]]
	for u in units:
		if v >= u[0]:
			var q: float = v / u[0]
			return ("%.1f" % q if q < 10.0 else str(int(q))) + u[1]
	return comma(int(roundf(v)))


static func comma(n: int) -> String:
	var s := str(n)
	var out := ""
	while s.length() > 3:
		out = "," + s.substr(s.length() - 3) + out
		s = s.substr(0, s.length() - 3)
	return s + out
