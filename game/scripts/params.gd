class_name Params
extends RefCounted
## 調整する数値を data/params.json から読む。キーは企画書の【】の名前と同じ。
## 実行中に F5 で読み直せる。

const PATH := "res://data/params.json"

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


static func n(key: String) -> float:
	return float(data.get(key, 0.0))


static func flag(key: String) -> bool:
	return bool(data.get(key, false))


static func group(name: String) -> Dictionary:
	var g: Variant = data.get(name, {})
	return g if g is Dictionary else {}


static func sub(name: String, key: String) -> float:
	return float(group(name).get(key, 0.0))
