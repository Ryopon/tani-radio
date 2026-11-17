// その回だけの仕掛けの見本。舞台に星が降り、タップした場所に星が増えて、むいちゃんが驚く。
// 画面は区間の頭からの秒数 t だけから決める（シークしても同じ画面になるように。乱数も t と番号から作る）。
// タップで増えた星は、タップした時刻の t と位置だけを覚えておき、その t からの経過で描く。
let canvas;
let draw;
let taps = [];
let lastT = 0;

const rand = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

function star(g, x, y, r, alpha) {
  g.globalAlpha = alpha;
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const d = i % 2 === 0 ? r : r * 0.45;
    g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  g.closePath();
  g.fill();
}

export default {
  mount(el, ctx) {
    canvas = document.createElement('canvas');
    canvas.width = ctx.stage.width;
    canvas.height = ctx.stage.height;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    el.append(canvas);
    const g = canvas.getContext('2d');
    draw = (t) => {
      g.clearRect(0, 0, canvas.width, canvas.height);
      g.fillStyle = '#f4c542';
      for (let i = 0; i < 18; i++) {
        const speed = 60 + rand(i) * 80;
        const y = ((rand(i + 50) * canvas.height + t * speed) % (canvas.height * 0.6));
        const x = rand(i + 100) * canvas.width + Math.sin(t + i) * 20;
        star(g, x, y, 10 + rand(i + 7) * 10, 0.5 + rand(i + 9) * 0.4);
      }
      for (const tap of taps) {
        const age = t - tap.t;
        if (age < 0 || age > 1.5) continue;
        star(g, tap.x, tap.y - age * 80, 30 * (1 - age / 2), 1 - age / 1.5);
      }
      g.globalAlpha = 1;
    };
    canvas.addEventListener('pointerdown', (event) => {
      const rect = canvas.getBoundingClientRect();
      taps.push({ t: lastT, x: ((event.clientX - rect.left) / rect.width) * canvas.width, y: ((event.clientY - rect.top) / rect.height) * canvas.height });
      taps = taps.slice(-12);
      ctx.face('mui', 'surprise', 1200);
      ctx.sound('mui');
    });
  },
  update(t) {
    lastT = t;
    draw?.(t);
  },
  unmount() {
    canvas?.remove();
    taps = [];
  },
};
