class_name Upgrades
extends RefCounted
## 装備（武器20・パッシブ20）と、装備に付かない伝説10の表。レベルアップのカードの抽選（レアリティ）と文。
## 武器の性能は「元の数値（params.json の同じ名前のグループで上書きできる）」に「レベルごとの差」を順に足して作る。
## カードの文は「今のレベル」と「上がったあとのレベル」の性能の差から作るので、表を変えれば文もそろう。

const WEAPON_MAX := 8
const PASSIVE_MAX := 5
const TIERS := ["ふつう", "レア", "レジェンダリー"]
const WEAPON_SLOTS := 6
const PASSIVE_SLOTS := 6
## 印（伝説の属性）。同じ印の伝説がそろうほど、その印の攻撃が掛け算で伸びる。
const SEALS := ["火", "雷", "氷", "風", "光", "月", "銭", "鉄"]

## 武器。base は元の数値、lv はレベル2からの差（「名前*」は掛け算）。seal は攻撃の印。
## legend は伝説の名前・効き目・印。start が true のものは初めから出る（ほかは店で解放）。
const W := {
	"sword": {"name": "大剣", "seal": "鉄", "start": true, "text": "前をなぎ払う",
		"base": {"威力": 24.0, "間隔": 0.95, "届く距離": 62.0, "角度": 140.0},
		"lv": [{"威力": 8}, {"角度": 50}, {"間隔*": 0.85}, {"届く距離": 16}, {"威力": 10}, {"届く距離": 16}, {"威力": 12}],
		"legend": ["二の太刀", "振りが2回になる", ["鉄"]]},
	"word": {"name": "言霊の光弾", "seal": "光", "start": true, "text": "いちばん近い影へ、光の言葉を飛ばす",
		"base": {"威力": 10.0, "間隔": 0.9, "数": 1.0, "貫通": 0.0},
		"lv": [{"数": 1}, {"威力": 5}, {"間隔*": 0.85}, {"数": 1}, {"貫通": 1}, {"威力": 5}, {"数": 1}],
		"legend": ["追尾", "光弾が影を追いかけ、照らす", ["光"]]},
	"bell": {"name": "鈴の結界", "seal": "月", "start": true, "text": "まわりに鈴の音の輪を広げ、近くの影を払う",
		"base": {"威力": 6.0, "広さ": 44.0, "間隔": 0.7},
		"lv": [{"広さ": 10}, {"威力": 3}, {"間隔*": 0.85}, {"広さ": 10}, {"威力": 4}, {"広さ": 12}, {"威力": 5}],
		"legend": ["大鐘", "結界の広さ ×1.5、触れた影を浮かせる", ["月", "風"]]},
	"lantern": {"name": "灯籠の火", "seal": "火", "start": true, "text": "火の玉がまわりを回り、触れた影を焼く",
		"base": {"威力": 10.0, "数": 2.0, "回る半径": 50.0, "回る速さ": 3.0},
		"lv": [{"数": 1}, {"威力": 5}, {"回る半径": 12}, {"数": 1}, {"威力": 6}, {"回る速さ*": 1.25}, {"数": 1}],
		"legend": ["鬼火", "火の玉 +2、触れた影が燃える", ["火"]]},
	"arrow": {"name": "星屑の矢", "seal": "光", "start": true, "text": "向いている方へ、影を貫く星の矢を放つ",
		"base": {"威力": 14.0, "間隔": 1.1, "数": 1.0, "貫通": 2.0},
		"lv": [{"数": 1}, {"威力": 6}, {"間隔*": 0.85}, {"数": 1}, {"威力": 8}, {"貫通": 2}, {"数": 2}],
		"legend": ["流星", "矢の数 ×2", ["光"]]},
	"shuriken": {"name": "手裏剣", "seal": "鉄", "start": true, "text": "影から影へ、はねて飛ぶ刃",
		"base": {"威力": 12.0, "間隔": 1.0, "数": 1.0, "はね": 2.0},
		"lv": [{"数": 1}, {"威力": 6}, {"はね": 1}, {"間隔*": 0.85}, {"数": 1}, {"威力": 8}, {"はね": 2}],
		"legend": ["燕返し", "はねるたびに威力 ×1.3", ["鉄", "風"]]},
	"drum": {"name": "雷太鼓", "seal": "雷", "start": true, "text": "画面のどこかの影に雷を落とす。感電させる",
		"base": {"威力": 26.0, "間隔": 1.6, "数": 1.0},
		"lv": [{"威力": 10}, {"数": 1}, {"間隔*": 0.85}, {"威力": 12}, {"数": 1}, {"間隔*": 0.85}, {"数": 2}],
		"legend": ["百雷", "雷がまわりの4体へつながる", ["雷"]]},
	"icicle": {"name": "氷柱", "seal": "氷", "start": true, "text": "当たった影を凍らせて止める",
		"base": {"威力": 10.0, "間隔": 1.3, "数": 1.0, "凍る秒": 1.0},
		"lv": [{"数": 1}, {"凍る秒": 0.4}, {"威力": 6}, {"間隔*": 0.85}, {"数": 1}, {"凍る秒": 0.5}, {"数": 2}],
		"legend": ["永久凍土", "凍った影を倒すと、まわりも凍る", ["氷"]]},
	"whirl": {"name": "風車", "seal": "風", "start": false, "text": "影を巻き込みながら進むつむじ風。浮かせる",
		"base": {"威力": 6.0, "間隔": 2.4, "数": 1.0, "秒": 2.2, "大きさ": 16.0},
		"lv": [{"威力": 3}, {"秒": 0.6}, {"数": 1}, {"大きさ": 6}, {"威力": 4}, {"間隔*": 0.85}, {"数": 1}],
		"legend": ["大嵐", "まわりの影を吸い込む", ["風"]]},
	"sickle": {"name": "鎖鎌", "seal": "鉄", "start": false, "text": "まわりを大きく回る鎖",
		"base": {"威力": 12.0, "届く距離": 72.0, "回る速さ": 4.0},
		"lv": [{"威力": 5}, {"届く距離": 14}, {"回る速さ": 1}, {"威力": 6}, {"届く距離": 16}, {"回る速さ": 1}, {"威力": 10}],
		"legend": ["双鎌", "鎖が2本になる", ["鉄"]]},
	"talisman": {"name": "呪符", "seal": "火", "start": false, "text": "足もとに罠を貼る。踏んだ影が弾けて燃える",
		"base": {"威力": 30.0, "間隔": 1.4, "数": 3.0, "広さ": 36.0},
		"lv": [{"数": 1}, {"威力": 12}, {"広さ": 8}, {"間隔*": 0.85}, {"数": 2}, {"威力": 16}, {"広さ": 10}],
		"legend": ["千枚貼り", "弾けた所に火が残る", ["火"]]},
	"firework": {"name": "花火", "seal": "火", "start": false, "text": "弧を描いて飛び、落ちた所で弾ける。燃やす",
		"base": {"威力": 24.0, "間隔": 2.0, "数": 1.0, "広さ": 40.0},
		"lv": [{"威力": 10}, {"数": 1}, {"広さ": 8}, {"間隔*": 0.85}, {"威力": 12}, {"数": 1}, {"広さ": 12}],
		"legend": ["連発", "弾けるのが3回続く", ["火", "光"]]},
	"fox": {"name": "狐の面", "seal": "月", "start": false, "text": "後ろに分身が付き、大剣と飛び道具をまねる",
		"base": {"威力": 0.3, "間隔": 1.6, "数": 1.0},
		"lv": [{"威力": 0.05}, {"間隔*": 0.9}, {"威力": 0.05}, {"数": 1}, {"威力": 0.05}, {"間隔*": 0.85}, {"威力": 0.1}],
		"legend": ["九尾", "分身 +2", ["月"]]},
	"hammer": {"name": "大槌", "seal": "鉄", "start": false, "text": "遅いが重い。地面を割る衝撃波がまっすぐ進む",
		"base": {"威力": 60.0, "間隔": 2.4, "広さ": 36.0, "衝撃波の秒": 0.6},
		"lv": [{"威力": 20}, {"広さ": 8}, {"間隔*": 0.85}, {"威力": 25}, {"衝撃波の秒": 0.3}, {"広さ": 10}, {"威力": 40}],
		"legend": ["地割れ", "凍った影を砕くとき ×3 が ×6 に", ["鉄", "氷"]]},
	"fan": {"name": "扇", "seal": "風", "start": false, "text": "前へ紙を扇形にまく",
		"base": {"威力": 5.0, "間隔": 1.2, "数": 6.0, "角度": 70.0},
		"lv": [{"数": 2}, {"威力": 2}, {"角度": 20}, {"間隔*": 0.85}, {"数": 3}, {"威力": 3}, {"数": 3}],
		"legend": ["神風", "紙が影を浮かせる", ["風"]]},
	"brush": {"name": "墨の筆", "seal": "雷", "start": false, "text": "歩いた跡に墨の線。触れた影にダメージ",
		"base": {"威力": 8.0, "長さ": 10.0, "当たり直し秒": 0.4},
		"lv": [{"長さ": 4}, {"威力": 4}, {"長さ": 4}, {"当たり直し秒": -0.08}, {"威力": 5}, {"長さ": 6}, {"威力": 8}],
		"legend": ["一筆書き", "墨の線に雷が走り、感電させる", ["雷"]]},
	"mirror": {"name": "鏡", "seal": "光", "start": false, "text": "まわりを回る鏡。光線を放ち、敵の弾をはね返す",
		"base": {"威力": 14.0, "間隔": 1.5, "数": 1.0, "貫通": 2.0},
		"lv": [{"威力": 6}, {"数": 1}, {"間隔*": 0.85}, {"貫通": 2}, {"威力": 8}, {"数": 1}, {"間隔*": 0.85}],
		"legend": ["八咫鏡", "光線が影を照らす", ["光"]]},
	"rod": {"name": "釣り竿", "seal": "鉄", "start": false, "text": "遠くの影を引き寄せる（間合いを活かす）",
		"base": {"威力": 20.0, "間隔": 2.0, "数": 1.0, "届く距離": 220.0},
		"lv": [{"威力": 10}, {"数": 1}, {"届く距離": 40}, {"間隔*": 0.85}, {"威力": 14}, {"数": 1}, {"間隔*": 0.8}],
		"legend": ["大物釣り", "中影と大影も引き寄せ、引いた影への1撃目 ×3", ["鉄"]]},
	"sky": {"name": "打ち上げ提灯", "seal": "光", "start": false, "text": "上から照らす。照らされた影は受けるダメージ ×1.5",
		"base": {"威力": 4.0, "間隔": 2.5, "広さ": 110.0, "照らす秒": 3.0},
		"lv": [{"広さ": 20}, {"照らす秒": 1}, {"威力": 3}, {"間隔*": 0.85}, {"広さ": 25}, {"照らす秒": 1}, {"威力": 5}],
		"legend": ["満月", "照らしの倍率が ×3 になる", ["光", "月"]]},
	"coin": {"name": "銭投げ", "seal": "銭", "start": false, "text": "銭を投げる。今夜の稼ぎの桁が多いほど強い",
		"base": {"威力": 9.0, "間隔": 0.8, "数": 1.0, "弾速": 300.0},
		"lv": [{"数": 1}, {"威力": 4}, {"間隔*": 0.85}, {"数": 1}, {"威力": 6}, {"弾速": 80}, {"数": 2}],
		"legend": ["千両箱", "威力に、今夜の稼ぎの桁の数を掛ける", ["銭"]]},
}

## パッシブ。fmt は文の作り方（x: 掛け算、+%/-%: 割合、hp: 最大HP、steps: 決まったレベルで +1、add: 足し算）。
const P := {
	"might": {"name": "腕力", "start": true, "label": "全部の威力", "fmt": "x", "step": 1.12,
		"legend": ["剛力", "全部の威力 ×1.5", ["鉄"]]},
	"haste": {"name": "詠唱短縮", "start": true, "label": "攻撃の間隔", "fmt": "-%", "step": 8,
		"legend": ["早口", "攻撃の間隔 さらに −15%", ["風"]]},
	"star": {"name": "星読み", "start": true, "label": "運（カード・依頼・宝箱のレアリティ）", "fmt": "+%", "step": 10,
		"legend": ["流れ星", "銭 ×2", ["銭"]]},
	"boots": {"name": "旅の靴", "start": true, "label": "歩く速さ", "fmt": "+%", "step": 10,
		"legend": ["韋駄天", "歩く速さ +25%、被弾後の無敵 +0.4秒", ["風"]]},
	"breakfast": {"name": "朝ごはん", "start": true, "label": "最大HP", "fmt": "hp", "step": 20,
		"legend": ["おかわり", "1度だけ、倒れても半分のHPで起きる", ["月"]]},
	"whet": {"name": "砥石", "start": true, "label": "武器の広さと届く距離", "fmt": "+%", "step": 10,
		"legend": ["名刀", "会心のダメージが2倍から4倍に", ["鉄"]]},
	"band": {"name": "会心の鉢巻", "start": true, "label": "会心（2倍のダメージ）の率", "fmt": "+%", "step": 5,
		"legend": ["一閃", "会心が出ると、まわりに斬撃", ["鉄"]]},
	"armor": {"name": "鎧", "start": true, "label": "受けるダメージ", "fmt": "-%", "step": 6,
		"legend": ["不動", "止まっている間、受けるダメージ半分・威力 ×1.5", ["鉄"]]},
	"quill": {"name": "速筆", "start": false, "label": "弾の速さと残る時間", "fmt": "+%", "step": 10,
		"legend": ["疾風", "弾の速さ ×2、貫通 +2", ["風"]]},
	"tongue": {"name": "多弁", "start": false, "label": "全武器の数", "fmt": "steps", "step": [3, 5],
		"legend": ["百人力", "全武器の数 +2", ["光"]]},
	"belly": {"name": "鉄の胃袋", "start": false, "label": "回復量と、おにぎりの出やすさ", "fmt": "+%", "step": 20,
		"legend": ["満腹", "HPが満タンの間、威力 ×1.5", ["月"]]},
	"beads": {"name": "数珠", "start": false, "label": "影を倒すたびに HP", "fmt": "add", "step": 0.2,
		"legend": ["輪廻", "影を倒すたびに威力 +0.1%（その夜のあいだ重なる）", ["月"]]},
	"purse": {"name": "財布", "start": false, "label": "稼ぎ", "fmt": "+%", "step": 10,
		"legend": ["商売繁盛", "稼ぎ ×2、持ち帰る小判 +20%", ["銭"]]},
	"ledger": {"name": "依頼帳", "start": false, "label": "依頼の制限時間と、レアの依頼の来やすさ", "fmt": "+%", "step": 10,
		"legend": ["お得意さま", "依頼が1段上のレアリティで来る", ["銭"]]},
	"hunch": {"name": "宝探しの勘", "start": false, "label": "宝箱の格が上がる率", "fmt": "+%", "step": 8,
		"legend": ["埋蔵金", "木の宝箱が出なくなる", ["銭"]]},
	"mask": {"name": "呪いの面", "start": false, "label": "影の数と硬さ、稼ぎと経験値", "fmt": "+%", "step": 10,
		"legend": ["百鬼夜行", "影が2倍になり、1体ごとの稼ぎ ×3", ["火", "月"]]},
	"early": {"name": "早起き", "start": false, "label": "経験値", "fmt": "+%", "step": 8,
		"legend": ["朝焼け", "レベルアップのカードが4枚になる", ["光"]]},
	"brink": {"name": "背水", "start": false, "label": "HPが減っているほど威力（HP0の手前で）", "fmt": "+%", "step": 20,
		"legend": ["死中に活", "HPが3割以下の間、威力 ×3", ["火"]]},
	"magnet": {"name": "磁石", "start": false, "label": "銭を拾う範囲", "fmt": "+%", "step": 30,
		"legend": ["引力", "銭を拾うたびに、まわりで小さく弾ける", ["雷"]]},
	"owl": {"name": "夜目", "start": false, "label": "敵の弾の遅さと、武器の狙える距離", "fmt": "+%", "step": 10,
		"legend": ["千里眼", "会心の率 +20%、狙える距離 ×2", ["月"]]},
}

## 装備に付かない伝説。金の宝箱と、レジェンダリーの依頼の「伝説の3択」からだけ出る。
const G := {
	"g_fire": ["火の神髄", "火の印の倍率が 1.3 から 1.6 に", ["火"]],
	"g_thunder": ["雷の神髄", "雷の印の倍率が 1.3 から 1.6 に", ["雷"]],
	"g_ice": ["氷の神髄", "氷の印の倍率が 1.3 から 1.6 に", ["氷"]],
	"g_wind": ["風の神髄", "風の印の倍率が 1.3 から 1.6 に", ["風"]],
	"g_light": ["光の神髄", "光の印の倍率が 1.3 から 1.6 に", ["光"]],
	"g_moon": ["満ち欠け", "30秒ごとに、威力が ×1 と ×3 を行き来する", ["月"]],
	"g_greed": ["欲張り", "装備の最大レベル +2", ["銭"]],
	"g_dual": ["二刀流", "武器の枠 +1", ["鉄"]],
	"g_luck": ["招福", "運 ×2", ["銭"]],
	"g_once": ["一期一会", "持っている伝説の数だけ、全部の威力 ×1.15", ["火", "雷", "氷", "風", "光", "月", "銭", "鉄"]],
}
const SEAL_OF_G := {"g_fire": "火", "g_thunder": "雷", "g_ice": "氷", "g_wind": "風", "g_light": "光"}

## 覚醒: 最大レベルの武器と、決まったパッシブがそろうと、宝箱から覚醒が出る。
const AWAKEN := {
	"sword": {"passive": "might", "name": "夜明けの大剣", "text": "振るたびに光の三日月が飛んでいく"},
	"word": {"passive": "haste", "name": "言霊の流星群", "text": "追いかける星が降りそそぐ"},
}
## 共鳴: 覚醒が2つそろった次の宝箱で、ひとつの武器になる。
const RESONANCE := {"name": "灯りの言葉をまとう剣", "text": "振りから光の言葉が放たれる"}


static func is_weapon(key: String) -> bool:
	return W.has(key)


static func is_passive(key: String) -> bool:
	return P.has(key)


static func all_keys() -> Array:
	return W.keys() + P.keys()


static func name_of(key: String) -> String:
	if W.has(key):
		return W[key]["name"]
	if P.has(key):
		return P[key]["name"]
	if G.has(key):
		return G[key][0]
	if MuiGear.DEFS.has(key):
		return MuiGear.DEFS[key]["name"]
	return key


## 伝説 [名前, 効き目, 印の並び]。
static func legend_of(key: String) -> Array:
	if W.has(key):
		return W[key]["legend"]
	if P.has(key):
		return P[key]["legend"]
	if G.has(key):
		return G[key]
	return ["", "", []]


static func start_lv() -> Dictionary:
	var out := {}
	for k in all_keys():
		out[k] = 0
	out["sword"] = 1
	return out


## 覚醒できる武器（最大レベル＋パッシブ1以上、まだ覚醒していない）。
static func awaken_ready(lv: Dictionary, awakened: Dictionary) -> Array:
	var out: Array = []
	for k in AWAKEN:
		if not awakened.has(k) and int(lv[k]) >= WEAPON_MAX and int(lv[AWAKEN[k]["passive"]]) >= 1:
			out.append(k)
	return out


# ---- 性能 ----

## 武器 key のレベル l の性能。欲張り（伝説）で表より上のレベルは、威力が1つごとに ×1.2。
static func stats(key: String, l: int) -> Dictionary:
	var d: Dictionary = W[key]
	var out: Dictionary = (d["base"] as Dictionary).duplicate()
	var p := Params.group(d["name"])
	for k in p:
		if out.has(k) and (p[k] is float or p[k] is int):
			out[k] = float(p[k])
	var table: Array = d["lv"]
	for i in range(mini(l - 1, table.size())):
		var step: Dictionary = table[i]
		for k in step:
			var kk: String = k
			if kk.ends_with("*"):
				kk = kk.trim_suffix("*")
				out[kk] = float(out[kk]) * float(step[k])
			else:
				out[kk] = float(out[kk]) + float(step[k])
	if l - 1 > table.size():
		out["威力"] = float(out["威力"]) * pow(1.2, l - 1 - table.size())
	return out


static func max_level(key: String, legends: Dictionary = {}) -> int:
	var extra := 2 if legends.has("g_greed") else 0
	return (PASSIVE_MAX if P.has(key) else WEAPON_MAX) + extra


# ---- 抽選 ----

## カードのレアリティの確率（%）。レベルと運で上がり、上限で止まる。
static func tier_chances(level: int, luck: float) -> Array:
	var p := Params.group("レアリティ")
	var m := 1.0 + luck
	var leg := minf(float(p.get("レジェンダリーの上限", 12)), (float(p.get("レジェンダリー", 3)) + float(p.get("レベルごとのレジェンダリー", 0.15)) * level) * m)
	var rare := minf(float(p.get("レアの上限", 35)), (float(p.get("レア", 19)) + float(p.get("レベルごとのレア", 0.6)) * level) * m)
	return [100.0 - rare - leg, rare, leg]


static func roll_tier(level: int, luck: float, rng: RandomNumberGenerator) -> int:
	var c := tier_chances(level, luck)
	var r := rng.randf() * 100.0
	if r < c[2]:
		return 2
	if r < c[2] + c[1]:
		return 1
	return 0


static func count_kind(lv: Dictionary, weapons: bool) -> int:
	var n := 0
	for k in (W if weapons else P):
		if int(lv[k]) > 0:
			n += 1
	return n


## カードに出せる装備。解放済みで、封じていないもの。枠が埋まっていれば持っているものだけ。
static func pool(lv: Dictionary, unlocked: Dictionary, banned: Dictionary, wslots: int, pslots: int) -> Array:
	var wfull := count_kind(lv, true) >= wslots
	var pfull := count_kind(lv, false) >= pslots
	var out: Array = []
	for k in all_keys():
		if banned.has(k):
			continue
		var own := int(lv[k]) > 0
		if not own and not unlocked.has(k):
			continue
		if not own and ((W.has(k) and wfull) or (P.has(k) and pfull)):
			continue
		out.append(k)
	return out


## レベルアップの n 枚を引く。決まったレベルではレアやレジェンダリーを必ず入れ、
## レア以上が続けて出ないとき（天井）も必ず入れる。返すのは {"options": [...], "pity": 次の天井の数}。
static func roll_offers(keys: Array, lv: Dictionary, legends: Dictionary, level: int, pity: int, luck: float, n: int, rng: RandomNumberGenerator) -> Dictionary:
	keys = keys.duplicate()
	for i in range(keys.size() - 1, 0, -1):
		var j := rng.randi_range(0, i)
		var tmp = keys[i]
		keys[i] = keys[j]
		keys[j] = tmp
	var picks: Array = keys.slice(0, n)
	var tiers: Array = []
	for k in picks:
		tiers.append(roll_tier(level, luck, rng))
	if picks.is_empty():
		return {"options": [], "pity": pity}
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
	var inc := mini(want, max_level(key, legends) - now)
	return {"key": key, "tier": tier, "inc": inc, "break": want - inc, "legend": tier == 2 and not legends.has(key)}


## 伝説だけを付けるカード（伝説の3択）。
static func legend_option(key: String) -> Dictionary:
	return {"key": key, "tier": 2, "inc": 0, "break": 0, "legend": true, "only_legend": true}


## 伝説の3択の候補: 持っている装備の、まだ付いていない伝説と、装備に付かない伝説。
static func legend_pool(lv: Dictionary, legends: Dictionary) -> Array:
	var out: Array = []
	for k in all_keys():
		if int(lv[k]) > 0 and not legends.has(k):
			out.append(k)
	for k in G:
		if not legends.has(k):
			out.append(k)
	return out


# ---- カードの文 ----

static func card_title(o: Dictionary, lv: Dictionary, legends: Dictionary) -> String:
	var key: String = o["key"]
	if o.get("only_legend", false):
		return "伝説 ・ %s" % legend_of(key)[0]
	var now := int(lv[key])
	var head := "%s ・ %s" % [TIERS[o["tier"]], name_of(key)]
	if int(o["inc"]) == 0:
		return "%s  限界突破" % head
	if now == 0:
		return "%s（新しい）" % head
	var to := now + int(o["inc"])
	return "%s  Lv%d → %s" % [head, now, "最大" if to == max_level(key, legends) else str(to)]


static func card_body(o: Dictionary, lv: Dictionary) -> String:
	var key: String = o["key"]
	var lines: Array[String] = []
	if o.get("only_legend", false):
		var lg := legend_of(key)
		var head := "" if G.has(key) else "%s：" % name_of(key)
		lines.append("%s%s" % [head, lg[1]])
		lines.append("印  %s" % "・".join(lg[2]))
		return "\n".join(lines)
	var now := int(lv[key])
	var to := now + int(o["inc"])
	if int(o["inc"]) > 0:
		lines.append(_body(key, now, to))
	if int(o["break"]) > 0:
		var m := pow(Params.sub("成長", "限界突破の威力"), int(o["break"]))
		lines.append("限界突破  全部の威力 ×%s" % _fmt(snappedf(m, 0.01)))
	if o["legend"]:
		var lg := legend_of(key)
		lines.append("伝説：%s  %s（印 %s）" % [lg[0], lg[1], "・".join(lg[2])])
	lines.append_array(_awaken_hint(key, lv))
	return "\n".join(lines)


## 覚醒のしるし: 組み合わせに気づけるよう、関わるカードに1行添える。
static func _awaken_hint(key: String, lv: Dictionary) -> Array:
	var out: Array = []
	for w in AWAKEN:
		var a: Dictionary = AWAKEN[w]
		if (key == w or key == a["passive"]) and int(lv[w]) >= 4:
			out.append("【覚醒】%s（最大）＋%s → %s" % [name_of(w), name_of(a["passive"]), a["name"]])
	return out


static func _body(key: String, now: int, to: int) -> String:
	if W.has(key):
		if now == 0:
			return W[key]["text"] + ("（Lv%d から）" % to if to > 1 else "")
		return _diff(stats(key, now), stats(key, to))
	var d: Dictionary = P[key]
	var label: String = d["label"]
	match d["fmt"]:
		"x":
			return "%s  ×%s → ×%s" % [label, _fmt(snappedf(pow(float(d["step"]), now), 0.01)), _fmt(snappedf(pow(float(d["step"]), to), 0.01))]
		"+%", "-%":
			var sign := "+" if d["fmt"] == "+%" else "−"
			var st := int(d["step"])
			if now == 0:
				return "%s  %s%d%%" % [label, sign, to * st]
			return "%s  %s%d%% → %s%d%%" % [label, sign, now * st, sign, to * st]
		"hp":
			return "最大HP +%d、HPを%d回復" % [int(d["step"]) * (to - now), int(d["step"]) * (to - now)]
		"steps":
			return "%s +1（Lv%s で）  今 +%d → +%d" % [label, "、Lv".join((d["step"] as Array).map(func(x): return str(x))), steps_at(key, now), steps_at(key, to)]
		"add":
			return "%s +%s → +%s" % [label, _fmt(snappedf(float(d["step"]) * now, 0.01)), _fmt(snappedf(float(d["step"]) * to, 0.01))]
	return ""


static func steps_at(key: String, l: int) -> int:
	var n := 0
	for s in P[key]["step"]:
		if l >= int(s):
			n += 1
	return n


static func _diff(a: Dictionary, b: Dictionary) -> String:
	var lines: Array[String] = []
	for k in a.keys():
		if not is_equal_approx(float(a[k]), float(b[k])):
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
	var units := [[1e20, "垓"], [1e16, "京"], [1e12, "兆"], [1e8, "億"], [1e4, "万"]]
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
