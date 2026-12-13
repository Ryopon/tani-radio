class_name PixelFx
extends RefCounted
## ドット絵のままで派手にするための描き方の部品（企画書「脳汁演出」）。
## - 虹は明るさをそろえた24色（OKLab で明るさと鮮やかさを固定し、色相だけ回す）。点滅させず、色を流して動かす
## - 消えるときは半透明にせず、4×4 のディザの表で点を間引く
## - 輪や縁は1ドットの四角で描く（なめらかな線は使わない）

const N := 24
const BAYER := [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]

## 虹の色の組。a/b は面（交互に使う）、w は明るい筋、t は文字や粒、ca/cb/cw は「演出ひかえめ」用の淡い組。
static var RB := {}
static var _ready := false


static func setup() -> void:
	if _ready:
		return
	_ready = true
	RB = {
		"a": _pal(0.70, 0.12), "b": _pal(0.665, 0.11), "w": _pal(0.80, 0.10), "t": _pal(0.86, 0.12),
		"ca": _pal(0.62, 0.06), "cb": _pal(0.60, 0.055), "cw": _pal(0.70, 0.05),
	}


static func _pal(l: float, c: float) -> PackedColorArray:
	var out := PackedColorArray()
	for i in N:
		out.append(oklch(l, c, float(i) / N * TAU + 0.6))
	return out


static func oklch(l: float, c: float, h: float) -> Color:
	var a := c * cos(h)
	var b := c * sin(h)
	var l_ := l + 0.3963377774 * a + 0.2158037573 * b
	var m_ := l - 0.1055613458 * a - 0.0638541728 * b
	var s_ := l - 0.0894841775 * a - 1.291485548 * b
	var L := l_ * l_ * l_
	var M := m_ * m_ * m_
	var S := s_ * s_ * s_
	var rgb := [4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S, -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S, -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S]
	var out := []
	for v in rgb:
		var x := clampf(v, 0.0, 1.0)
		x = 12.92 * x if x <= 0.0031308 else 1.055 * pow(x, 1.0 / 2.4) - 0.055
		out.append(roundf(x * 255.0) / 255.0)
	return Color(out[0], out[1], out[2])


## 虹の i 番目の色（i はいくつでもよい。24でひと回り）。
static func hue(i: float, set := "t") -> Color:
	setup()
	var p: PackedColorArray = RB[set]
	return p[posmod(int(floorf(i)), N)]


static func bayer(x: int, y: int) -> int:
	return BAYER[(posmod(y, 4) << 2) | posmod(x, 4)]


## k（0〜1）が増えるほど点を間引く。この点を描くなら true。
static func keep(x: int, y: int, k: float) -> bool:
	return bayer(x, y) >= int(clampf(k, 0.0, 1.0) * 16.0)


## ドットの輪（中点円の描き方）。col は Color か、角度を受け取って Color を返す Callable。
static func ring(ci: CanvasItem, c: Vector2, r: float, col: Variant) -> void:
	var cx := int(roundf(c.x))
	var cy := int(roundf(c.y))
	var rr := int(roundf(r))
	if rr < 1:
		ci.draw_rect(Rect2(cx, cy, 1, 1), col if col is Color else (col as Callable).call(0.0))
		return
	var px := rr
	var py := 0
	var e := 1 - rr
	var fn := col is Callable
	var fixed: Color = Color.WHITE if fn else col
	while px >= py:
		for o in [Vector2i(px, py), Vector2i(py, px), Vector2i(-py, px), Vector2i(-px, py), Vector2i(-px, -py), Vector2i(-py, -px), Vector2i(py, -px), Vector2i(px, -py)]:
			var cc: Color = (col as Callable).call(atan2(o.y, o.x)) if fn else fixed
			ci.draw_rect(Rect2(cx + o.x, cy + o.y, 1, 1), cc)
		py += 1
		if e < 0:
			e += 2 * py + 1
		else:
			px -= 1
			e += 2 * (py - px) + 1


## 四角の縁を1ドットずつ、f(番号) の色で描く（色を回すと電飾のように流れる）。
static func edge(ci: CanvasItem, r: Rect2i, f: Callable) -> void:
	var i := 0
	var x0 := r.position.x
	var y0 := r.position.y
	var w := r.size.x
	var h := r.size.y
	for a in w:
		ci.draw_rect(Rect2(x0 + a, y0, 1, 1), f.call(i))
		i += 1
	for a in range(1, h):
		ci.draw_rect(Rect2(x0 + w - 1, y0 + a, 1, 1), f.call(i))
		i += 1
	for a in range(w - 2, -1, -1):
		ci.draw_rect(Rect2(x0 + a, y0 + h - 1, 1, 1), f.call(i))
		i += 1
	for a in range(h - 2, 0, -1):
		ci.draw_rect(Rect2(x0, y0 + a, 1, 1), f.call(i))
		i += 1


## 文字の並び（"..kk.." のような行）を1ドットずつ描く。pal は文字→色。
static func grid(ci: CanvasItem, rows: Array, pal: Dictionary, at: Vector2) -> void:
	var x0 := int(roundf(at.x))
	var y0 := int(roundf(at.y))
	for j in rows.size():
		var row: String = rows[j]
		for i in row.length():
			var ch := row[i]
			if ch != "." and pal.has(ch):
				ci.draw_rect(Rect2(x0 + i, y0 + j, 1, 1), pal[ch])


## 文字の並びを絵にする（拡大しない。いちばん長い行が幅）。何度も描くものは、これで1度だけ絵にする。
static func texture(rows: Array, pal: Dictionary) -> ImageTexture:
	var w := 1
	for r in rows:
		w = maxi(w, (r as String).length())
	var img := Image.create(w, maxi(rows.size(), 1), false, Image.FORMAT_RGBA8)
	img.fill(Color(0, 0, 0, 0))
	for j in rows.size():
		var row: String = rows[j]
		for i in row.length():
			var ch := row[i]
			if ch != "." and pal.has(ch):
				img.set_pixel(i, j, pal[ch])
	return ImageTexture.create_from_image(img)
