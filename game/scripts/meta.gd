class_name Meta
extends RefCounted
## 夜をまたいで残るもの（永続強化）。持ち帰った小判、店で買った強化、解放した装備、自己ベスト。
## user://meta.json に残す。autoplay の --meta none|half|full のときは書かずに、その場の値で遊ぶ。

const PATH := "user://meta.json"

## 店の強化。段ごとの値段は「1段目 × 1.6^(段−1)」。
const SHOP := {
	"hp": {"name": "体力", "text": "最大HP +10", "max": 5, "cost": 40},
	"power": {"name": "腕っぷし", "text": "全部の威力 ×1.05", "max": 10, "cost": 60},
	"speed": {"name": "早足", "text": "歩く速さ +3%", "max": 5, "cost": 40},
	"pick": {"name": "拾い上手", "text": "拾う範囲 +10%", "max": 5, "cost": 30},
	"luck": {"name": "運", "text": "レアリティの率 ×1.06", "max": 10, "cost": 80},
	"reroll": {"name": "引き直し", "text": "カードを引き直せる回数 +1", "max": 3, "cost": 150},
	"banish": {"name": "封じ", "text": "カードから1種を除ける回数 +1", "max": 3, "cost": 150},
	"revive": {"name": "起き上がり", "text": "1度だけ、倒れても半分のHPで起きる", "max": 1, "cost": 500},
	"mui_slot": {"name": "むいちゃんの枠", "text": "むいちゃんの装備の枠 +1", "max": 2, "cost": 300},
	"quest": {"name": "依頼の目利き", "text": "レアの依頼が来やすい", "max": 5, "cost": 80},
	"trade": {"name": "商売上手", "text": "持ち帰る小判 +10%", "max": 5, "cost": 100},
}
const UNLOCK_COST := {"weapon": 150, "passive": 100, "mui": 60}

static var koban := 0
static var shop := {}
static var unlocked := {}
static var nights := 0
static var best := 0
static var simulated := false


static func load_all() -> void:
	koban = 0
	shop = {}
	unlocked = {}
	nights = 0
	best = 0
	var f := FileAccess.open(PATH, FileAccess.READ)
	if f:
		var d: Variant = JSON.parse_string(f.get_as_text())
		if d is Dictionary:
			koban = int(d.get("小判", 0))
			var s: Variant = d.get("強化", {})
			if s is Dictionary:
				for k in s:
					shop[k] = int(s[k])
			var u: Variant = d.get("解放", [])
			if u is Array:
				for k in u:
					unlocked[str(k)] = true
			nights = int(d.get("夜", 0))
			best = int(d.get("稼ぎの最高", 0))
	# 前の版の自己ベスト（明かり）を引き継ぐ
	if best == 0:
		var bf := FileAccess.open("user://best.json", FileAccess.READ)
		if bf:
			var b: Variant = JSON.parse_string(bf.get_as_text())
			if b is Dictionary:
				best = int(b.get("明かり", 0))
	_add_starters()


static func _add_starters() -> void:
	for k in Upgrades.W:
		if Upgrades.W[k]["start"]:
			unlocked[k] = true
	for k in Upgrades.P:
		if Upgrades.P[k]["start"]:
			unlocked[k] = true
	for k in MuiGear.DEFS:
		if MuiGear.DEFS[k]["start"]:
			unlocked[k] = true


static func save() -> void:
	if simulated:
		return
	var f := FileAccess.open(PATH, FileAccess.WRITE)
	if f:
		f.store_string(JSON.stringify({"小判": koban, "強化": shop, "解放": unlocked.keys(), "夜": nights, "稼ぎの最高": best}))


## 店の記録を消す（一時停止の設定から）。
static func wipe() -> void:
	koban = 0
	shop = {}
	unlocked = {}
	nights = 0
	best = 0
	_add_starters()
	save()


## 確かめる用: 店の強化を、なし・半分・すべてにする（保存しない）。
static func simulate(mode: String) -> void:
	simulated = true
	shop = {}
	unlocked = {}
	_add_starters()
	if mode == "none":
		return
	for k in SHOP:
		var m := int(SHOP[k]["max"])
		shop[k] = m if mode == "full" else m / 2
	if mode == "full":
		for k in Upgrades.all_keys() + MuiGear.DEFS.keys():
			unlocked[k] = true


static func level(id: String) -> int:
	return int(shop.get(id, 0))


static func cost(id: String) -> int:
	var d: Dictionary = SHOP[id]
	return int(roundf(float(d["cost"]) * pow(1.6, level(id))))


static func can_buy(id: String) -> bool:
	return level(id) < int(SHOP[id]["max"]) and koban >= cost(id)


static func buy(id: String) -> bool:
	if not can_buy(id):
		return false
	koban -= cost(id)
	shop[id] = level(id) + 1
	save()
	return true


static func unlock_kind(key: String) -> String:
	if Upgrades.W.has(key):
		return "weapon"
	if Upgrades.P.has(key):
		return "passive"
	return "mui"


static func unlock_cost(key: String) -> int:
	return int(UNLOCK_COST[unlock_kind(key)])


static func locked() -> Array:
	var out: Array = []
	for k in Upgrades.all_keys() + MuiGear.DEFS.keys():
		if not unlocked.has(k):
			out.append(k)
	return out


static func buy_unlock(key: String) -> bool:
	if unlocked.has(key) or koban < unlock_cost(key):
		return false
	koban -= unlock_cost(key)
	unlocked[key] = true
	save()
	return true


## 依頼のごほうび: まだ解放していないものを1つ、ただで解放する。解放したものの key（無ければ ""）。
static func unlock_random(rng: RandomNumberGenerator) -> String:
	var l := locked()
	if l.is_empty():
		return ""
	var k: String = l[rng.randi_range(0, l.size() - 1)]
	unlocked[k] = true
	save()
	return k


## 夜を終えて小判を持ち帰る。
static func finish_night(gained: int, earn: int) -> bool:
	koban += gained
	nights += 1
	var new_best := earn > best
	if new_best:
		best = earn
	save()
	return new_best
