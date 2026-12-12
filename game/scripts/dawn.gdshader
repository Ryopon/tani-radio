shader_type canvas_item;
// 5:00 の夜明け。朝の光の帯が左から右へ画面を渡り、通ったあとはディザで朝の色をうっすら重ねる。
// 半透明は使わず、点を打つか打たないかで濃さを出す。帯は光らせず（白くしない）、暖色の段で描く。

uniform vec2 size = vec2(480.0, 480.0);
uniform float sweep = -100.0;

const int BAY[16] = int[](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);

void fragment() {
	vec2 p = floor(UV * size);
	float b = float(BAY[int(mod(p.y, 4.0)) * 4 + int(mod(p.x, 4.0))]);
	float d = sweep - p.x - (size.y - p.y) * 0.35;
	if (d < 0.0) {
		COLOR = vec4(0.0);
	} else if (d < 4.0) {
		COLOR = b < 12.0 ? vec4(1.0, 0.945, 0.788, 1.0) : vec4(0.0);
	} else if (d < 10.0) {
		COLOR = b < 8.0 ? vec4(1.0, 0.788, 0.235, 1.0) : vec4(0.0);
	} else if (d < 22.0) {
		COLOR = b < 5.0 ? vec4(1.0, 0.604, 0.42, 1.0) : vec4(0.0);
	} else {
		COLOR = b < 1.0 ? vec4(1.0, 0.788, 0.627, 1.0) : vec4(0.0);
	}
}
