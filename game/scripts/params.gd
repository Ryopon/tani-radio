class_name Params
extends RefCounted
## 調整する数値を data/params.json から読む。キーは企画書の【】の名前と同じ。
## 実行中に F5 で読み直せる。遊ぶ人が一時停止の画面で切り替える設定（SETTINGS）は user:// に残し、読み直しても上書きする。

const PATH := "res://data/params.json"
const SAVE := "user://settings.json"
const SETTINGS := ["音楽", "効果音", "画面のゆれ", "ゆっくり演出", "演出ひかえめ"]

static var data: Dictionary = {}


static func load_all() -> void:
	var f := FileAccess.open(PATH, FileAccess.READ)
	if f == null:
		push_error("params.json を開けません")
		return
	var parsed: Variant = JSON.parse_string(f.get_as_text())
	if parsed is Dictionary:
		data = parsed
	else:
		push_error("params.json の形が正しくありません")
	var saved: Variant = null
	var sf := FileAccess.open(SAVE, FileAccess.READ)
	if sf:
		saved = JSON.parse_string(sf.get_as_text())
	if saved is Dictionary:
		for k in SETTINGS:
			if saved.has(k):
				data[k] = bool(saved[k])


static func n(key: String) -> float:
	return float(data.get(key, 0.0))


static func flag(key: String) -> bool:
	return bool(data.get(key, false))


static func group(name: String) -> Dictionary:
	var g: Variant = data.get(name, {})
	return g if g is Dictionary else {}


static func sub(name: String, key: String) -> float:
	return float(group(name).get(key, 0.0))


static func set_flag(key: String, value: bool) -> void:
	data[key] = value
	var out := {}
	for k in SETTINGS:
		out[k] = flag(k)
	var f := FileAccess.open(SAVE, FileAccess.WRITE)
	if f:
		f.store_string(JSON.stringify(out))
