class_name Upgrades
extends RefCounted
## 武器とパッシブのレベルごとの性能と、レベルアップのカードの文。
## カードの文は「今のレベル」と「次のレベル」の性能の差から作るので、性能を変えれば文もそろう。

const WEAPON_MAX := 8
const PASSIVE_MAX := 5

const NAMES := {
	"sword": "大剣",
	"word": "言霊の光弾",
	"might": "腕力",
	"haste": "詠唱短縮",
	"star": "星読み",
	"boots": "旅の靴",
	"breakfast": "朝ごはん",
}

const PASSIVES := ["might", "haste", "star", "boots", "breakfast"]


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


static func max_level(key: String) -> int:
	return PASSIVE_MAX if key in PASSIVES else WEAPON_MAX


## レベルアップで出せる候補（最大レベルでないもの）。
static func candidates(lv: Dictionary) -> Array:
	var out: Array = []
	for key in NAMES.keys():
		if int(lv[key]) < max_level(key):
			out.append(key)
	return out


## 金の縁のカード: 新しい武器と、最大レベルに届くもの。
static func is_rare(key: String, lv: Dictionary) -> bool:
	var now := int(lv[key])
	return (now == 0 and not key in PASSIVES) or now + 1 == max_level(key)


static func card_title(key: String, lv: Dictionary) -> String:
	var now := int(lv[key])
	if now == 0:
		return "%s（新しい）" % NAMES[key]
	if now + 1 == max_level(key):
		return "%s  Lv%d → 最大" % [NAMES[key], now]
	return "%s  Lv%d → %d" % [NAMES[key], now, now + 1]


static func card_body(key: String, lv: Dictionary) -> String:
	var now := int(lv[key])
	match key:
		"sword":
			return _diff(sword_stats(now), sword_stats(now + 1))
		"word":
			if now == 0:
				return "いちばん近い影へ、光の言葉を飛ばす"
			return _diff(word_stats(now), word_stats(now + 1))
		"might":
			return _pct("全部の威力", "+", now, 10)
		"haste":
			return _pct("攻撃の間隔", "−", now, 8)
		"star":
			return _pct("かけらを拾う範囲", "+", now, 30)
		"boots":
			return _pct("歩く速さ", "+", now, 10)
		"breakfast":
			return "最大HP +20、HPを20回復"
	return ""


static func _pct(label: String, sign: String, now: int, step: int) -> String:
	if now == 0:
		return "%s  %s%d%%" % [label, sign, step]
	return "%s  %s%d%% → %s%d%%" % [label, sign, now * step, sign, (now + 1) * step]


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
		return "%.2f" % f
	return str(v)
