class_name Loot
extends RefCounted
## 落とし物の表とアイコン。どれも拾った瞬間に効くものだけ（持ち物の管理はさせない）。
## 小鬼がまれに落とし、賽銭箱を壊すと必ず1つ出る。強いもの（鐘など）は決まった時間まで出ない。

const KINDS := ["おにぎり", "銭袋", "星のしずく", "招き猫", "夜明けの鐘"]
## この時間（秒）より前は出ない。params.json の「落とし物」の「〜の秒」。
const FROM_KEY := {"星のしずく": "星のしずくの秒", "招き猫": "招き猫の秒", "夜明けの鐘": "夜明けの鐘の秒"}

## 12×12 のアイコン（文字ごとの色は pal）。
const ICONS := {
	"おにぎり": [{"k": "#0b0d16", "w": "#ffffff", "g": "#d9dde6", "n": "#1f3a2a"}, [".....kk.....", "....kwwk....", "...kwwwwk...", "..kwwwwwwk..", "..kwwwwwwk..", ".kwwwwwwwwk.", ".kwwwwwwwgk.", "kwwnnnnnngwk", "kwnnnnnnnngk", "kgnnnnnnnngk", ".kkkkkkkkkk.", "............"]],
	"銭袋": [{"k": "#0b0d16", "b": "#a8743e", "d": "#7a5232", "y": "#ffd45c", "l": "#fff1b0"}, ["....kkkk....", "...kdddk....", "....kyyk....", "...kbbbbk...", "..kbbbbbbk..", ".kbbbyybbbk.", ".kbbylyybbk.", ".kbbyyyybbk.", ".kbbbyybbbk.", ".kdbbbbbbdk.", "..kkkkkkkk..", "............"]],
	"星のしずく": [{"k": "#0b0d16", "s": "#5ec8ff", "w": "#ffffff", "y": "#ffd45c"}, [".....k......", "....ksk.....", "....ksk.....", "...kssskk...", "..ksswsssk..", "..kswwsssk..", ".kssssssssk.", ".kssssssysk.", ".ksssssyysk.", "..ksssssk...", "...kkkkk....", "............"]],
	"招き猫": [{"k": "#0b0d16", "w": "#ffffff", "r": "#c24a3a", "y": "#ffd45c"}, ["..k......k..", ".kwk....kwk.", ".kwwkkkkwwk.", ".kwwwwwwwwk.", ".kwkwwwwkwk.", ".kwwwrrwwwk.", "..kwwwwwwk..", ".kwwkyykwwk.", ".kwwwyywwwk.", ".kwwwwwwwwk.", "..kkkkkkkk..", "............"]],
	"夜明けの鐘": [{"k": "#0b0d16", "y": "#ffd45c", "d": "#c8962e", "l": "#fff1b0", "r": "#ff9a6b"}, [".....kk.....", "....kyyk....", "...kyyyyk...", "..kylyyyyk..", "..kylyyyyk..", "..kyyyyyyk..", ".kyyyyyyyyk.", ".kddddddddk.", "kkkkkkkkkkkk", ".....kk.....", ".....kr.....", "............"]],
}

## 賽銭箱（遺跡に置かれる、壊せる箱）。2コマで銭がきらりと光る。
const BOX := [
	["..........", "..........", "kkkkkkkkkk", "kddddddddk", "kkkkkkkkkk", "kbkbkbkbkk", "kkkkkkkkkk", "kbbbbbbbbk", "kbbbbbbbbk", "kbbyybbbbk", "kbbbbbbbbk", "kddddddddk", "kkkkkkkkkk", ".........."],
	["..........", "..........", "kkkkkkkkkk", "kddddddddk", "kkkkkkkkkk", "kbkbkbkbkk", "kkkkkkkkkk", "kbbbbbbbbk", "kbbbbbybbk", "kbbbbbbbbk", "kbbbbbbbbk", "kddddddddk", "kkkkkkkkkk", ".........."],
]
const BOX_PAL := {"k": "#0b0d16", "b": "#a8743e", "d": "#7a5232", "y": "#ffd45c"}


## 落とし物を1つ引く。from_box なら賽銭箱の重みを使う。time_s より前に解禁されないものは除く。
## rice はおにぎりの重みに掛ける（鉄の胃袋）。
static func roll(time_s: float, from_box: bool, rng: RandomNumberGenerator, rice := 1.0) -> String:
	var p := Params.group("落とし物")
	var w: Dictionary = p.get("賽銭箱の重み", {}) if from_box else p
	var total := 0.0
	var ok: Array = []
	for k in KINDS:
		if FROM_KEY.has(k) and time_s < float(p.get(FROM_KEY[k], 0)):
			continue
		var v := float(w.get(k, 0)) * (rice if k == "おにぎり" else 1.0)
		if v > 0.0:
			ok.append([k, v])
			total += v
	var r := rng.randf() * total
	for e in ok:
		r -= e[1]
		if r <= 0.0:
			return e[0]
	return "銭袋"


static func pal_of(d: Dictionary) -> Dictionary:
	var out := {}
	for k in d:
		out[k] = Color(d[k])
	return out
