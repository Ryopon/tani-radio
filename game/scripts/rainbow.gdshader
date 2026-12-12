shader_type canvas_item;
// 金の宝箱の虹。基準の解像度の1ドットごとに色を決める（なめらかにしない）。
// 色は明るさをそろえた24色（PixelFx）を表にしたもの。点滅はさせず、色相を流して回す。
// 縁はディザの表でぎざぎざにし、外側はディザで暗くする。

uniform sampler2D pal : filter_nearest;
uniform vec2 size = vec2(480.0, 480.0);
uniform vec2 center = vec2(240.0, 240.0);
uniform float iris = 0.0;
uniform float tt = 0.0;
uniform float dim = 0.0;
uniform bool calm = false;

const int BAY[16] = int[](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
const vec4 DARK = vec4(0.043, 0.051, 0.086, 1.0);

vec4 pick(int row, int h) {
	return texelFetch(pal, ivec2(((h % 24) + 24) % 24, row), 0);
}

void fragment() {
	vec2 p = floor(UV * size);
	int bx = int(mod(p.x, 4.0));
	int by = int(mod(p.y, 4.0));
	float b = float(BAY[by * 4 + bx]);
	vec2 d = p - center;
	d.y *= 1.15;
	float r = length(d);
	int ra = calm ? 3 : 0;
	if (iris > 0.0 && r + (b - 7.5) * 1.6 < iris) {
		int cyc = int(floor(tt * (calm ? 2.0 : 5.0)));
		int h;
		int row;
		if (calm) {
			int ring = int(floor(r / 10.0));
			h = ring + cyc;
			row = ra + ((ring % 2 == 1) ? 1 : 0);
		} else {
			float ang = fract(atan(d.y, d.x) / 6.2831853 + 1.0);
			float s = ang * 12.0 + r * 0.018 - tt * 0.55;
			int w = int(floor(s)) % 12;
			if (w < 0) { w += 12; }
			h = w * 2 + cyc;
			row = (w % 2 == 1) ? 1 : 0;
			float m = mod(r - tt * 70.0, 90.0);
			if (m < 5.0) { row = 2; }
		}
		if (r < 16.0) { row = ra + 2; }
		COLOR = pick(row, h);
	} else if (b < dim) {
		COLOR = DARK;
	} else {
		COLOR = vec4(0.0);
	}
}
