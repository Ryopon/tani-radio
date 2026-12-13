class_name Icons
extends RefCounted
## 12×12 のドット絵のアイコン（装備40、むいちゃんの装備12、印8、覚醒2）。行ごとの文字が1ドットで、pal が色。
## 画面に何度も描くので、1度だけ ImageTexture にして使い回す（tex）。

const K := "#0b0d16"

const ICONS := {
	"sword": [{"b": "#d7dde9", "e": "#8f97ab", "h": "#7a5232", "g": "#d9b25a"}, ["..........kk", ".........kbk", "........kbek", ".......kbek.", "......kbek..", "..k..kbek...", "..kgkbek....", "...kgek.....", "...kgk......", "..khkgk.....", ".khk.kk.....", ".kk........."]],
	"might": [{"s": "#f2d5bd", "d": "#d9ae92", "r": "#ff7a6b"}, ["............", "...kkkkk....", "..ksssssk...", ".ksskskssk..", ".kssksksk...", ".kssssssk...", ".ksdssssk...", ".kdssssdk...", "..kddddk....", "...krrk.....", "...krrk.....", "...kkkk....."]],
	"word": [{"w": "#c8f4ff", "y": "#ffffff"}, [".....k......", "....kwk.....", "....kwk.....", ".kkkwywkkk..", "kwwwyyywwwk.", ".kwwyyywwk..", "..kwwywwk...", "..kwkkkwk...", ".kwk...kwk..", ".kk.....kk..", "............", "............"]],
	"star": [{"y": "#ffd45c", "w": "#ffffff"}, [".....k......", "....kyk.....", "....kyk.....", "kkkkywykkkk.", ".kyyywyyyk..", "..kyyyyyk...", "..kyykyyk...", ".kyyk.kyyk..", ".kyk...kyk..", ".kk.....kk..", "............", "............"]],
	"breakfast": [{"w": "#ffffff", "b": "#c24a3a", "d": "#8a2f24"}, ["............", "...k.k.k....", "..k.k.k.....", "............", ".kkkkkkkkkk.", ".kwwwwwwwwk.", ".kbbbbbbbbk.", "..kbbbbbbk..", "..kddddddk..", "...kkkkkk...", "............", "............"]],
	"haste": [{"g": "#d9b25a", "s": "#fff1c9", "w": "#c8f4ff"}, ["..kkkkkkkk..", "..kggggggk..", "...kwwwwk...", "...kwwwwk...", "....kwwk....", ".....kk.....", "....kssk....", "...kssssk...", "...kssssk...", "..kggggggk..", "..kkkkkkkk..", "............"]],
	"bell": [{"y": "#c8f4ff", "d": "#5ec8ff", "w": "#ffffff", "r": "#ff7a6b"}, [".....kk.....", "....krrk....", "...kyyyyk...", "..kywyyyyk..", "..kywyyyyk..", "..kyyyyyyk..", ".kyyyyyyyyk.", ".kddddddddk.", "..kkkkkkkk..", ".....kk.....", "....kddk....", ".....kk....."]],
	"lantern": [{"d": "#7c8094", "y": "#ffb347", "l": "#fff1b0"}, ["....kk......", "...kddk.....", "..kkkkkk....", "..kyyyyk....", ".kyylyyyk...", ".kyllyyyk...", ".kyylyyyk...", ".kyyyyyyk...", "..kkkkkk....", "...kddk.....", "..kddddk....", ".kkkkkkkk..."]],
	"arrow": [{"y": "#ffd45c", "w": "#ffffff", "s": "#5ec8ff"}, ["........kkk.", ".......kwwk.", "......kwyk..", ".....kyyk...", "....kyyk....", "...kyyk.....", "..kyyk......", ".kssk.......", "kssk........", "ksk.........", "kk..........", "............"]],
	"boots": [{"b": "#8a5a32", "l": "#b07a46", "w": "#ffffff"}, ["............", "...kkkk.....", "...kbbk.....", "...kblk.....", "...kblk.....", "...kblk.....", "...kbbkkk...", "...kbbbbbk..", "..kbbbbbbbk.", "..kwwwwwwwk.", "..kkkkkkkkk.", "............"]],
	"awaken_sword": [{"b": "#fff1c9", "e": "#ff9a6b", "h": "#7a5232", "g": "#ffd45c", "w": "#ffffff"}, ["..........kk", ".........kwk", "........kwbk", ".......kwbk.", "......kwek..", "..k..kwek...", "..kgkweek...", "...kgek.....", "...kgk......", "..khkgk.....", ".khk.kk.....", ".kk........."]],
	"awaken_word": [{"w": "#ffffff", "y": "#ffd45c", "s": "#5ec8ff", "p": "#ffb3d1"}, [".....k......", "....kwk.....", "...kwwwk....", "..kwwywwk...", "...kwwwk..k.", "....kwk..kyk", ".....k..kyyk", "..k....kyyk.", ".ksk..kyyk..", "ksssk.kyk...", ".ksk...k....", "..k........."]],
	# ---- 新しい武器 ----
	"shuriken": [{"b": "#b9bfd3", "w": "#ffffff"}, ["............", ".....kk.....", "....kwbk....", "....kbbk....", ".kkkkbbkkkk.", "kwbbbkkbbbbk", "kbbbbkkbbbbk", ".kkkkbbkkkk.", "....kbbk....", "....kbbk....", ".....kk.....", "............"]],
	"drum": [{"w": "#f3eee4", "r": "#c24a3a", "y": "#ffd45c"}, ["..kkkkkkkk..", ".kwwwwwwwwk.", ".krrrrrrrrk.", ".kryyrrrrrk.", ".krryyrrrrk.", ".krrryyyrrk.", ".krrrryyrrk.", ".krrrrryyrk.", ".krrrrrrrrk.", ".kwwwwwwwwk.", "..kkkkkkkk..", "............"]],
	"icicle": [{"w": "#ffffff", "s": "#8fe0ff"}, [".kkkkkkkkkk.", ".kwwwwwwwwk.", "..kssssssk..", "..kswsssk...", "...kswssk...", "...kswsk....", "....kssk....", "....kswk....", ".....ksk....", ".....kk.....", "............", "............"]],
	"whirl": [{"g": "#7ddc8a", "b": "#5ec8ff", "y": "#ffd45c", "p": "#ffb3d1", "w": "#ffffff"}, [".kk....kkk..", ".kgk..kbbk..", ".kggk.kbk...", "..kggkbk....", "...kkwwkkk..", "..kkkwwkppk.", "....kykkppk.", "...kyyk.kpk.", "..kyyk...k..", "..kkk.......", "............", "............"]],
	"sickle": [{"b": "#d7dde9", "h": "#7a5232", "c": "#8f97ab"}, ["..kkkkk.....", ".kbbbbbk....", "kbkkkkbbk...", "kk....kbk...", "......khk...", ".....khk....", "....khk.....", "...kck......", "..k.k.......", ".kck........", "..k.........", "............"]],
	"talisman": [{"w": "#f3e6c0", "r": "#c24a3a"}, ["...kkkkkk...", "...kwwwwk...", "...kwrrwk...", "...kwwrwk...", "...kwrrwk...", "...kwrwwk...", "...kwrrwk...", "...kwwwwk...", "...kwrwrk...", "...kwwwwk...", "...kkkkkk...", "............"]],
	"firework": [{"y": "#ffd45c", "r": "#ff7a6b", "w": "#ffffff"}, ["............", ".y...y...y..", "..y..y..y...", "...y.r.y....", "....rrr.....", "yyyrrwrryyy.", "....rrr.....", "...y.r.y....", "..y..y..y...", ".y...y...y..", "............", "............"]],
	"fox": [{"w": "#ffffff", "r": "#c24a3a"}, [".kk......kk.", ".kwk....kwk.", ".kwwkkkkwwk.", ".kwwwwwwwwk.", "kwrwwwwwwrwk", "kwwkkwwkkwwk", "kwwwwwwwwwwk", ".kwwrwwrwwk.", "..kwwwwwwk..", "...kwrrwk...", "....kkkk....", "............"]],
	"hammer": [{"b": "#8f97ab", "d": "#5a6070", "h": "#7a5232"}, ["............", ".kkkkkkkk...", ".kddddddk...", ".kbbbbbbk...", ".kbbbbbbk...", ".kddddddk...", ".kkkkhkkk...", "....khk.....", "....khk.....", "....khk.....", "....kkk.....", "............"]],
	"fan": [{"w": "#f3eee4", "r": "#ff7a6b"}, ["............", "..kkkkkkkk..", ".krwrwrwrwk.", ".kwrwrwrwrk.", "..kwrwrwrk..", "...kwrwrk...", "....kwrk....", ".....kk.....", ".....kk.....", "............", "............", "............"]],
	"brush": [{"h": "#a8743e", "g": "#d9b25a", "w": "#f3eee4", "d": "#262b40"}, ["..........kk", ".........khk", "........khk.", ".......khk..", "......khk...", ".....kgk....", "....kwwk....", "...kwwk.....", "..kddk......", ".kddk.......", ".kdk........", "..kk........"]],
	"mirror": [{"y": "#ffd45c", "s": "#c8f4ff", "w": "#ffffff"}, ["...kkkkkk...", "..kyyyyyyk..", ".kyssssssyk.", ".kyswwsssyk.", ".kyswssssyk.", ".kyssssssyk.", ".kyssssssyk.", "..kyyyyyyk..", "...kkyykk...", "....kyyk....", "...kkyykk...", "............"]],
	"rod": [{"h": "#a8743e", "l": "#c8f4ff"}, ["kk..........", "khk.........", ".khkllll....", "..khk...l...", "...khk...l..", "....khk...l.", ".....khk..l.", "......khk.l.", ".......kk.l.", "........k.ll", "..........kl", "...........k"]],
	"sky": [{"r": "#ff7a3c", "l": "#ffd45c", "y": "#fff1b0", "d": "#7a5232"}, [".....kk.....", "....kddk....", "...kkkkkk...", "..krrrrrrk..", ".krrlrrrrrk.", ".krllyrrrrk.", ".krrlrrrrrk.", ".krrrrrrrrk.", "..krrrrrrk..", "...kkkkkk...", "....kddk....", ".....kk....."]],
	"coin": [{"y": "#ffd45c", "l": "#fff1b0", "d": "#c8962e"}, ["............", "...kkkkkk...", "..kyyyyyyk..", ".kylllyyydk.", ".kylkkkkydk.", ".kyyk..kydk.", ".kyyk..kydk.", ".kyykkkkydk.", ".kyyyyyyddk.", "..kddddddk..", "...kkkkkk...", "............"]],
	# ---- 新しいパッシブ ----
	"whet": [{"b": "#8f97ab", "l": "#d7dde9", "d": "#5a6070", "w": "#ffffff"}, ["............", "............", "...........w", "..kkkkkkkk.w", ".kbbbbbbbbk.", "kbllllllllbk", "kbbbbbbbbbbk", "kddddddddddk", ".kkkkkkkkkk.", "............", "............", "............"]],
	"band": [{"r": "#c24a3a", "w": "#ffffff"}, ["............", "............", ".kkkkkkkkkk.", "krrrrkkrrrrk", "krrrkwwkrrrk", "krrrkwwkrrrk", "krrrrkkrrrrk", ".kkkkkkkkkrk", ".........krk", "........krk.", "........kk..", "............"]],
	"armor": [{"b": "#8f97ab", "l": "#d7dde9", "d": "#5a6070"}, ["............", ".kkk....kkk.", ".kbbk..kbbk.", ".kbbbkkbbbk.", "..kbbbbbbk..", "..kbllllbk..", "..kbbbbbbk..", "..kbllllbk..", "..kbbbbbbk..", "..kddddddk..", "...kkkkkk...", "............"]],
	"quill": [{"w": "#f3eee4", "g": "#8f97ab"}, ["..........kk", "........kkwk", ".......kwwwk", "......kwwwk.", ".....kwwwk..", "....kwwwk...", "...kwwgk....", "...kwgk.....", "..kgk.......", "..kk........", ".kk.........", "............"]],
	"tongue": [{"w": "#ffffff", "y": "#ffd45c"}, ["............", ".kkkkkkk....", "kwwwwwwwk...", "kwkwkwkwk...", "kwwwwwwwk...", ".kkkwkkk....", "...kwkkkkkk.", "...kkyyyyyyk", "....kykykyyk", "....kyyyyyyk", ".....kkkkyk.", "........kk.."]],
	"belly": [{"w": "#ffffff", "b": "#8f97ab", "d": "#5a6070"}, ["...k...k....", "..k...k.....", "...k...k....", "............", "kkkkkkkkkkkk", "kwwwwwwwwwwk", "kbbbbbbbbbbk", ".kbbbbbbbbk.", "..kbbbbbbk..", "...kkkkkk...", "....kddk....", "...kkkkkk..."]],
	"beads": [{"b": "#8a5a32", "r": "#c24a3a"}, ["....kkkk....", "..kkbbbbkk..", ".kbk....kbk.", ".kbk....kbk.", "kbk......kbk", "kbk......kbk", ".kbk....kbk.", ".kbk....kbk.", "..kkbbbbkk..", "....kkrk....", ".....krk....", ".....kk....."]],
	"purse": [{"b": "#3f8a5a", "d": "#2a5a3c", "y": "#ffd45c", "l": "#fff1b0"}, ["............", "....kkkk....", "...kddddk...", "....kyyk....", "..kkbbbbkk..", ".kbbbbbbbbk.", "kbbbkkkkbbbk", "kbbkyyyykbbk", "kbbkyllykbbk", "kbbbkkkkbbbk", ".kbbbbbbbbk.", "..kkkkkkkk.."]],
	"ledger": [{"r": "#c24a3a", "w": "#f3e6c0"}, ["............", ".kkkkkkkkk..", ".krwwwwwwwk.", ".krwkkkkwwk.", ".krwwwwwwwk.", ".krwkkkwwwk.", ".krwwwwwwwk.", ".krwkkkkwwk.", ".krwwwwwwwk.", ".krrrrrrrrk.", ".kkkkkkkkkk.", "............"]],
	"hunch": [{"s": "#c8f4ff", "w": "#ffffff", "h": "#a8743e"}, ["............", "...kkkk.....", "..kssssk....", ".ksswsssk...", ".kswssssk...", ".kssssssk...", ".kssssssk...", "..kssssk....", "...kkkkhk...", ".......khk..", "........khk.", ".........kk."]],
	"mask": [{"y": "#ffd45c", "r": "#c24a3a", "w": "#ffffff"}, [".k........k.", "kyk......kyk", ".kykkkkkkyk.", "..krrrrrrk..", ".krrrrrrrrk.", ".krkkrrkkrk.", ".krwkrrkwrk.", ".krrrrrrrrk.", ".krkwkkwkrk.", "..krrrrrrk..", "...kkkkkk...", "............"]],
	"early": [{"y": "#ff9a6b", "l": "#ffd45c", "r": "#ffb347"}, ["............", ".....l......", "..l..l..l...", "...l...l....", "....kkkk....", "..kkyyyykk..", ".kyyyllyyyk.", "kyyyllllyyyk", "kkkkkkkkkkkk", "rrrrrrrrrrrr", "............", "............"]],
	"brink": [{"r": "#ff4a5a"}, ["............", ".kkk...kkk..", "krrrk.krrrk.", "krrrrkrrrrk.", "krrrrrkrrrk.", "krrrrkrrrrk.", ".krrrrkrrk..", "..krrkrrk...", "...krrrk....", "....krk.....", ".....k......", "............"]],
	"magnet": [{"r": "#ff4a5a", "b": "#5ec8ff", "w": "#ffffff"}, ["............", "..kkk..kkk..", "..kwk..kwk..", "..krk..kbk..", "..krk..kbk..", "..krk..kbk..", "..krkkkkbk..", "..krrrbbbk..", "...krrbbk...", "....kkkk....", "............", "............"]],
	"owl": [{"b": "#8a5a32", "y": "#ffd45c"}, ["..k......k..", "..kkkkkkkk..", ".kbbbbbbbbk.", "kbkkkbbkkkbk", "kkyyykkyyykk", "kkykykkykykk", "kkyyykkyyykk", ".kbkkkbkkbk.", ".kbbbkkbbbk.", "..kbbbbbbk..", "...kkkkkk...", "............"]],
	# ---- むいちゃんの装備 ----
	"basket": [{"b": "#c9a06a", "d": "#8a5a32"}, ["............", "....kkkk....", "...k....k...", "..k......k..", ".kkkkkkkkkk.", ".kbdbdbdbdk.", ".kdbdbdbdbk.", "..kbdbdbdk..", "..kdbdbdbk..", "...kkkkkk...", "............", "............"]],
	"earring": [{"y": "#ffd45c", "r": "#ff4a5a", "b": "#5ec8ff"}, ["............", ".....kk.....", "....kyyk....", ".....kk.....", "....kyyk....", "...ky..yk...", "...ky..yk...", "....kyyk....", "...kkrbkk...", "...krrbbk...", "....kkkk....", "............"]],
	"kit": [{"w": "#ffffff", "r": "#ff4a5a"}, ["............", "....kkkk....", "....k..k....", ".kkkkkkkkkk.", ".kwwwwwwwwk.", ".kwwwrrwwwk.", ".kwwrrrrwwk.", ".kwwwrrwwwk.", ".kwwwwwwwwk.", ".kkkkkkkkkk.", "............", "............"]],
	"charm": [{"p": "#ff7a9b", "y": "#ffd45c", "w": "#ffffff"}, [".....kk.....", "....k..k....", "...kkkkkk...", "...kppppk...", "...kpyypk...", "...kpyypk...", "...kppppk...", "...kpwwpk...", "...kppppk...", "...kppppk...", "...kkkkkk...", "............"]],
	"taiko": [{"w": "#f3eee4", "r": "#ff9a3c"}, ["k.........k.", ".k.......k..", "..kkkkkkkk..", ".kwwwwwwwwk.", ".krrrrrrrrk.", ".krkrkrkrrk.", ".krrrrrrrrk.", ".kwwwwwwwwk.", "..kkkkkkkk..", "............", "............", "............"]],
	"flute": [{"g": "#9ad48a", "d": "#5a8a4a"}, ["............", "............", "............", "............", "kkkkkkkkkkkk", "kggkgkgkgggk", "kddddddddddk", "kkkkkkkkkkkk", "............", "...k.....k..", "..k.k...k.k.", "............"]],
	"map": [{"w": "#f3e6c0", "r": "#c24a3a"}, ["............", "kkkkkkkkkkk.", "kwwwwwwwwwk.", "kwkwwwwrwrk.", "kwwkwwwwrwk.", "kwwwkkwrwrk.", "kwwwwwkwwwk.", "kwwwwwwkwwk.", "kkkkkkkkkkk.", "............", "............", "............"]],
	"cat": [{"r": "#c24a3a", "y": "#ffd45c", "l": "#fff1b0"}, ["............", "..rrrrrrrr..", "....krrk....", "...kyyyyk...", "..kylyyyyk..", "..kyyyyyyk..", "..kkkkkkkk..", "..kyyykyyk..", "...kyykyk...", "....kkkk....", "............", "............"]],
	"eye": [{"w": "#ffffff", "b": "#5ec8ff"}, ["............", "............", "...kkkkkk...", "..kwwwwwwk..", ".kwwkkkkwwk.", "kwwkbbbbkwwk", "kwwkbkkbkwwk", ".kwwkkkkwwk.", "..kwwwwwwk..", "...kkkkkk...", "............", "............"]],
	"chochin": [{"w": "#fff1c9", "y": "#ffd45c", "d": "#262b40"}, ["....kkkk....", "...kddddk...", "..kwwwwwwk..", ".kwwywwwwwk.", ".kkkkkkkkkk.", ".kwwwwwwwwk.", ".kkkkkkkkkk.", ".kwwwwwwwwk.", "..kwwwwwwk..", "...kddddk...", "....kkkk....", "............"]],
	"koban": [{"y": "#ffd45c", "l": "#fff1b0", "d": "#c8962e"}, ["............", "...kkkkkk...", "..kyyyyyyk..", ".kyllyyyyyk.", ".kylyyyyyyk.", ".kyyykkyyyk.", ".kyyyyyyyyk.", ".kyyykkyyyk.", ".kyyyyyyydk.", "..kddddddk..", "...kkkkkk...", "............"]],
	"carrot": [{"o": "#ff9a3c", "l": "#ffd45c", "g": "#7ddc8a"}, ["......kk.k..", ".....kgkgk..", "......kggk..", ".....kooook.", "....koloook.", "....kooook..", "...koolok...", "...kooook...", "..kooook....", "..kook......", ".kok........", ".kk........."]],
	# ---- 印（装備に付かない伝説） ----
	"seal_火": [{"r": "#ff4a3a", "o": "#ff9a3c", "y": "#ffd45c"}, [".....k......", "....krk.....", "....krrk....", "...krrrk.k..", "..krroorkrk.", "..kroooorrk.", ".kroooyyork.", ".kroyyyyork.", ".kroyyyyork.", "..krooooork.", "...kkkkkkk..", "............"]],
	"seal_雷": [{"y": "#ffd45c"}, ["......kkkk..", ".....kyyyk..", "....kyyyk...", "...kyyyk....", "..kyyyykkk..", "..kkkyyyyk..", "....kyyyk...", "...kyyk.....", "..kyyk......", "..kyk.......", "..kk........", "............"]],
	"seal_氷": [{"s": "#8fe0ff", "w": "#ffffff"}, [".....s......", "..s..s..s...", "...s.s.s....", "....sss.....", "ssssswsssss.", "....sss.....", "...s.s.s....", "..s..s..s...", ".....s......", "............", "............", "............"]],
	"seal_風": [{"w": "#9ad4c8"}, ["............", "...kkkkk....", "..kwwwwwk...", ".kwk...kwk..", ".kwk.kkkwk..", ".kwk.kwwk...", ".kwk..kk....", "..kwk.......", "...kwkkkkkk.", "....kwwwwwwk", ".....kkkkkk.", "............"]],
	"seal_光": [{"w": "#fff1b0", "y": "#ffd45c"}, [".....y......", ".y...y...y..", "..y.kkk.y...", "...kwwwk....", "..kwwwwwk...", "yykwwwwwkyy.", "..kwwwwwk...", "...kwwwk....", "..y.kkk.y...", ".y...y...y..", ".....y......", "............"]],
	"seal_月": [{"y": "#ffd45c"}, ["....kkkk....", "..kkyyyk....", ".kyyyk......", ".kyyk.......", "kyyk........", "kyyk........", "kyyk........", "kyyyk.......", ".kyyyk......", ".kkyyykk....", "...kkyyyk...", ".....kkkk..."]],
}

## アイコンを持たないもの（装備に付かない伝説）は、近いアイコンを借りる。
const ALIAS := {
	"g_fire": "seal_火", "g_thunder": "seal_雷", "g_ice": "seal_氷", "g_wind": "seal_風", "g_light": "seal_光",
	"g_moon": "seal_月", "g_greed": "coin", "g_dual": "sword", "g_luck": "cat", "g_once": "star",
	"seal_銭": "coin", "seal_鉄": "armor",
}

static var _tex := {}


static func has(key: String) -> bool:
	return ICONS.has(key) or ALIAS.has(key)


static func rows(key: String) -> Array:
	var k: String = ALIAS.get(key, key)
	return ICONS.get(k, ICONS["star"])


## アイコンの絵。big なら Scale2x で 24×24 に描き直す（拡大ではないので1ドットの大きさは変わらない）。
## 1度作ったら使い回す。
static func tex(key: String, big := false) -> Texture2D:
	var ck := key + ("@2" if big else "")
	if _tex.has(ck):
		return _tex[ck]
	var ic := rows(key)
	var pal := {"k": Color(K)}
	for c in ic[0]:
		pal[c] = Color(ic[0][c])
	var t := PixelFx.texture(scale2x(ic[1]) if big else ic[1], pal)
	_tex[ck] = t
	return t


## Scale2x（EPX）: 1文字を2×2にし、斜めの段差だけをなめらかにする。
static func scale2x(src: Array) -> Array:
	var h := src.size()
	var w := (src[0] as String).length()
	var out: Array = []
	for y in h:
		var top := ""
		var bottom := ""
		for x in w:
			var p := _at(src, x, y)
			var a := _at(src, x, y - 1)
			var b := _at(src, x + 1, y)
			var c := _at(src, x - 1, y)
			var d := _at(src, x, y + 1)
			top += (a if c == a and c != d and a != b else p) + (b if a == b and a != c and b != d else p)
			bottom += (c if d == c and d != b and c != a else p) + (d if b == d and b != a and d != c else p)
		out.append(top)
		out.append(bottom)
	return out


static func _at(src: Array, x: int, y: int) -> String:
	if y < 0 or y >= src.size():
		return "."
	var row: String = src[y]
	if x < 0 or x >= row.length():
		return "."
	return row[x]
