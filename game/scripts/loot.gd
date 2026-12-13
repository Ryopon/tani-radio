class_name Loot
extends RefCounted
## 落とし物の表とアイコン。どれも拾った瞬間に効くものだけ（持ち物の管理はさせない）。
## 小鬼がまれに落とし、灯籠を壊すと必ず1つ出る。強いもの（鐘など）は決まった時間まで出ない。

const KINDS := ["おにぎり", "金貨袋", "星のしずく", "灯りの瓶", "夜明けの鐘"]
## この時間（秒）より前は出ない。params.json の「落とし物」の「〜の秒」。
const FROM_KEY := {"星のしずく": "星のしずくの秒", "灯りの瓶": "灯りの瓶の秒", "夜明けの鐘": "夜明けの鐘の秒"}

## 12×12 のアイコン（文字ごとの色は pal）。
const ICONS := {
	"おにぎり": [{"k": "#0b0d16", "w": "#ffffff", "g": "#d9dde6", "n": "#1f3a2a"}, [".....kk.....", "....kwwk....", "...kwwwwk...", "..kwwwwwwk..", "..kwwwwwwk..", ".kwwwwwwwwk.", ".kwwwwwwwgk.", "kwwnnnnnngwk", "kwnnnnnnnngk", "kgnnnnnnnngk", ".kkkkkkkkkk.", "............"]],
	"金貨袋": [{"k": "#0b0d16", "b": "#a8743e", "d": "#7a5232", "y": "#ffd45c", "l": "#fff1b0"}, ["....kkkk....", "...kdddk....", "....kyyk....", "...kbbbbk...", "..kbbbbbbk..", ".kbbbyybbbk.", ".kbbylyybbk.", ".kbbyyyybbk.", ".kbbbyybbbk.", ".kdbbbbbbdk.", "..kkkkkkkk..", "............"]],
	"星のしずく": [{"k": "#0b0d16", "s": "#5ec8ff", "w": "#ffffff", "y": "#ffd45c"}, [".....k......", "....ksk.....", "....ksk.....", "...kssskk...", "..ksswsssk..", "..kswwsssk..", ".kssssssssk.", ".kssssssysk.", ".ksssssyysk.", "..ksssssk...", "...kkkkk....", "............"]],
	"灯りの瓶": [{"k": "#0b0d16", "c": "#a8743e", "g": "#c8f4ff", "y": "#ffd45c", "l": "#fff1b0"}, ["....kkkk....", "....kcck....", "....kggk....", "...kggggk...", "..kgyyyygk..", ".kgyylyyygk.", ".kgylllyygk.", ".kgyylyyygk.", ".kgyyyyyygk.", "..kgggggk...", "...kkkkk....", "............"]],
	"夜明けの鐘": [{"k": "#0b0d16", "y": "#ffd45c", "d": "#c8962e", "l": "#fff1b0", "r": "#ff9a6b"}, [".....kk.....", "....kyyk....", "...kyyyyk...", "..kylyyyyk..", "..kylyyyyk..", "..kyyyyyyk..", ".kyyyyyyyyk.", ".kddddddddk.", "kkkkkkkkkkkk", ".....kk.....", ".....kr.....", "............"]],
}

## 灯籠（遺跡に置かれる、壊せる明かり）。2コマで火がゆれる。
const LANTERN := [
	["....kk....", "...kddk...", "..kkkkkk..", "..kyyyyk..", ".kyylyyyk.", ".kyllyyyk.", ".kyylyyyk.", ".kyyyyyyk.", "..kkkkkk..", "...kddk...", "...kddk...", "..kddddk..", ".kkkkkkkk.", ".........."],
	["....kk....", "...kddk...", "..kkkkkk..", "..kyyyyk..", ".kyyylyyk.", ".kyyllyyk.", ".kyyylyyk.", ".kyyyyyyk.", "..kkkkkk..", "...kddk...", "...kddk...", "..kddddk..", ".kkkkkkkk.", ".........."],
]
const LANTERN_PAL := {"k": "#0b0d16", "d": "#7c8094", "y": "#ffb347", "l": "#fff1b0"}


## 落とし物を1つ引く。from_lantern なら灯籠の重みを使う。time_s より前に解禁されないものは除く。
static func roll(time_s: float, from_lantern: bool, rng: RandomNumberGenerator) -> String:
	var p := Params.group("落とし物")
	var w: Dictionary = p.get("灯籠の重み", {}) if from_lantern else p
	var total := 0.0
	var ok: Array = []
	for k in KINDS:
		if FROM_KEY.has(k) and time_s < float(p.get(FROM_KEY[k], 0)):
			continue
		var v := float(w.get(k, 0))
		if v > 0.0:
			ok.append([k, v])
			total += v
	var r := rng.randf() * total
	for e in ok:
		r -= e[1]
		if r <= 0.0:
			return e[0]
	return "金貨袋"


static func pal_of(d: Dictionary) -> Dictionary:
	var out := {}
	for k in d:
		out[k] = Color(d[k])
	return out
