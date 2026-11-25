// src/engine/poke-sound.ts
var e = {
	ryopon: [[[0, 420], [.1, 672]]],
	mui: [
		[[0, 760], [.1, 1216]],
		[
			[0, 900],
			[.05, 660],
			[.14, 1150]
		],
		[
			[0, 700],
			[.07, 1400],
			[.15, 1120]
		]
	],
	prop: [[[0, 1046], [.12, 1318]]]
}, t = {};
function n(n, r, i, a = 1) {
	if (!(a >= .01)) return;
	let o = e[r], s = i ?? Math.floor(Math.random() * o.length);
	i === void 0 && o.length > 1 && s === t[r] && (s = (s + 1) % o.length), t[r] = s;
	let c = o[s], l = n.currentTime, u = c[c.length - 1][0], d = n.createOscillator(), f = n.createGain();
	d.frequency.setValueAtTime(c[0][1], l);
	for (let [e, t] of c.slice(1)) d.frequency.exponentialRampToValueAtTime(t, l + e);
	f.gain.setValueAtTime(.15 * a, l), f.gain.setValueAtTime(.15 * a, l + Math.max(0, u - .08)), f.gain.exponentialRampToValueAtTime(.001, l + u + .08), d.connect(f).connect(n.destination), d.start(l), d.stop(l + u + .1);
}
// src/engine/style.css?inline
var r = ":host{display:block;position:absolute;inset:0}.player{all:initial;--bg:#f2f2f0;--card:#fff;--text:#1d1f20;--text-2:#6b6f6e;--hair:#e3e4e2;--red:#d63a2c;--track:#d9dad7;--purple-soft:#e2d9fb;--purple-ink:#4a3a86;--purple-mark:#9b86e6;--purple-poke:#7b62d6;--beige-soft:#f7f0e5;--beige:#eadcc6;--beige-ink:#6a5233;--beige-mark:#b89d77;--glass:#ffffff9e;--glass-edge:#ffffffb8;--glass-shadow:0 10px 30px #0000001a;--ease:cubic-bezier(.22, 1, .36, 1);--bounce:cubic-bezier(.34, 1.56, .64, 1);--ui:-apple-system, BlinkMacSystemFont, \"Hiragino Sans\", \"Hiragino Kaku Gothic ProN\", \"Yu Gothic UI\", \"Meiryo\", system-ui, sans-serif;--round:\"M PLUS Rounded 1c\", var(--ui);--mono:\"IBM Plex Mono\", ui-monospace, \"SF Mono\", Consolas, monospace;--wordmark:\"IBM Plex Sans JP\", var(--ui);--top:env(safe-area-inset-top,0px);--bottom:env(safe-area-inset-bottom,0px);--needle:#d63a2c;--lightningcss-light:initial;--lightningcss-dark: ;color-scheme:light}@media (prefers-color-scheme:dark){.sheet{--bg:#161718;--card:#1f2022;--text:#ececea;--text-2:#a2a6a5;--hair:#303234;--red:#ef5a4b;--lightningcss-light: ;--lightningcss-dark:initial;color-scheme:dark}}*{box-sizing:border-box}.player{box-sizing:border-box;color:var(--text);font-family:var(--ui);-webkit-text-size-adjust:100%;-webkit-tap-highlight-color:transparent;font-size:14px;line-height:20px;display:block}button,input,textarea{font:inherit;color:inherit}p,h2,h3,dl,dd{margin:0}[hidden]{display:none!important}.visually-hidden{clip-path:inset(50%);white-space:nowrap;width:1px;height:1px;position:absolute;overflow:hidden}.fatal{padding:24px 16px}:focus-visible{outline:2px solid var(--text);outline-offset:2px}a{color:inherit;text-underline-offset:3px;overflow-wrap:anywhere}.glass{background:var(--glass);-webkit-backdrop-filter:blur(20px)saturate(180%);backdrop-filter:blur(20px)saturate(180%);border:1px solid var(--glass-edge);box-shadow:inset 0 1px 0 #ffffffe6, var(--glass-shadow)}.icon{fill:none;stroke:currentColor;stroke-width:1.8px;stroke-linecap:round;stroke-linejoin:round;flex:none;width:20px;height:20px}.player{z-index:10;color:#1d1f20;transform-origin:50% 0;background:#f2f2f0;position:absolute;inset:0;overflow:hidden}.stage{position:absolute;inset:0;overflow:hidden}.stage-inner{transform-origin:0 0;width:1000px;height:1234px;position:absolute;top:0;left:0}.stage-bg{-webkit-user-select:none;user-select:none;pointer-events:none;width:3000px;max-width:none;height:3000px;position:absolute;top:-800px;left:-1000px}.stage-bg-gl{pointer-events:none;width:100%;height:100%;display:block;position:absolute;inset:0}.char{cursor:pointer;touch-action:manipulation;position:absolute}.char-native{transform-origin:0 0;position:absolute;top:0;left:0}.char-breath,.char-pose,.char-bump{transform-origin:50% 100%;position:absolute;inset:0}.char-breath.whole{animation:3.6s ease-in-out infinite breath}.char-pose,.char-layer{transition:transform .22s var(--bounce)}.char-layer{-webkit-user-select:none;user-select:none;pointer-events:none;width:100%;height:100%;position:absolute;inset:0}@keyframes breath{0%,to{transform:scale(1)}50%{transform:scale(1.008,.985)}}.emote{width:160px;height:160px;font-family:var(--round);color:var(--purple-poke);-webkit-text-stroke:6px #fff;paint-order:stroke fill;opacity:0;pointer-events:none;place-items:center;margin:-80px 0 0 -80px;font-size:96px;font-weight:800;line-height:1;display:grid;position:absolute}.emote img{object-fit:contain;-webkit-user-select:none;user-select:none;width:100%;height:100%}.emote.show{animation:1.6s ease-out both emote-pop}@keyframes emote-pop{0%{opacity:0;transform:translateY(30px)scale(.3)rotate(-12deg)}15%{opacity:1;transform:translateY(-10px)scale(1.2)rotate(6deg)}28%{transform:translateY(0)scale(1)rotate(0)}80%{opacity:1}to{opacity:0;transform:translateY(-12px)scale(1)}}.poke-mark{font-family:var(--round);color:var(--purple-poke);-webkit-text-stroke:10px #fff;paint-order:stroke fill;opacity:0;pointer-events:none;font-size:120px;font-weight:800;line-height:1;position:absolute;translate:-50% -50%}.poke-mark.show{animation:poke-mark .9s var(--ease) both}@keyframes poke-mark{0%{opacity:0;transform:scale(.4)rotate(-14deg)}22%{opacity:1;transform:scale(1.15)rotate(6deg)}40%{transform:scale(1)rotate(0)}75%{opacity:1}to{opacity:0;transform:translateY(-30px)}}.bubble{border:4px dotted var(--beige-mark);background:var(--beige-soft);max-width:560px;color:var(--beige-ink);font-family:var(--round);white-space:nowrap;opacity:0;transform-origin:70% 100%;pointer-events:none;border-radius:48px;padding:16px 30px;font-size:40px;font-weight:500;line-height:1.4;position:absolute}.bubble:before,.bubble:after{content:\"\";border:4px dotted var(--beige-mark);background:var(--beige-soft);border-radius:50%;position:absolute}.bubble:before{width:26px;height:26px;bottom:-30px;right:34%}.bubble:after{width:14px;height:14px;bottom:-50px;right:30%}.bubble.show{animation:bubble-in .28s var(--bounce) both}@keyframes bubble-in{0%{opacity:0;transform:scale(.7)}to{opacity:1;transform:scale(1)}}.static{opacity:0;pointer-events:none;mix-blend-mode:hard-light;position:absolute;top:0;left:0;right:0}.static canvas{width:100%;height:100%;image-rendering:pixelated;display:block}.static:after{content:\"\";background:repeating-linear-gradient(#00000059 0 1px,#0000 1px 4px);position:absolute;inset:0}.head{left:12px;right:12px;top:calc(var(--top) + 8px);z-index:2;border-radius:22px;align-items:center;gap:8px;min-height:56px;padding:6px 6px 6px 16px;display:flex;position:absolute}.head-text{flex:1;min-width:0}.head-title{text-overflow:ellipsis;white-space:nowrap;font-size:15px;font-weight:600;line-height:22px;overflow:hidden}.head-meta{font-family:var(--mono);color:var(--text-2);font-size:12px;line-height:16px}.head-keys{gap:6px;display:flex}.btn{min-width:44px;height:44px;color:var(--text);cursor:pointer;touch-action:manipulation;transition:transform .14s var(--ease), background-color .14s var(--ease), opacity .14s var(--ease);background:0 0;border:0;border-radius:999px;justify-content:center;align-items:center;gap:6px;padding:0;display:inline-flex}.btn:active{transform:scale(.94)}.btn:disabled{opacity:.35;cursor:default}.btn-glass{background:#fff9;border:1px solid #fffc;box-shadow:inset 0 1px #ffffffe6,0 2px 8px #0000000f}.panel{z-index:1;min-height:43%;padding:26px 16px calc(var(--bottom) + 14px);-webkit-backdrop-filter:blur(20px)saturate(180%);backdrop-filter:blur(20px)saturate(180%);background:#ffffff8c;border-top:1px solid #fffc;border-bottom:0;border-radius:30px 30px 0 0;flex-direction:column;justify-content:space-between;gap:10px;display:flex;position:absolute;bottom:0;left:0;right:0;box-shadow:inset 0 1px #fffffff2,0 -8px 30px #00000014}.say{font-family:var(--round);--mark:var(--purple-mark);background:#fff;border:1px solid #fff;border-radius:24px;padding:18px 20px 14px;font-weight:500;position:relative;box-shadow:0 4px 14px #0000000f}.say.who-mui{border-color:var(--beige);background:var(--beige-soft);--mark:var(--beige-mark)}.say-tag{font-family:var(--round);background:var(--purple-soft);color:var(--purple-ink);border-radius:10px;padding:3px 12px;font-size:13px;font-weight:800;line-height:18px;position:absolute;top:-14px;left:14px;rotate:-3deg;box-shadow:0 2px 6px #00000014}.who-mui .say-tag{background:var(--beige);color:var(--beige-ink);rotate:2deg}.say-text{height:52px;color:var(--text);font-size:16px;line-height:26px;overflow:hidden}.say-text.long{font-size:14px;line-height:17px}.say-rest{visibility:hidden}.say-next{color:var(--mark);opacity:0;font-size:10px;line-height:1;position:absolute;bottom:8px;right:16px}.say.done .say-next{animation:1s step-end infinite blink}@keyframes blink{0%,to{opacity:1}50%{opacity:0}}.topic-row{gap:6px;display:flex}.topic-source{height:40px;color:var(--text);background:#ffffffb3;border-radius:14px;flex:none;align-items:center;gap:4px;padding:0 12px;font-size:13px;font-weight:600;text-decoration:none;display:flex}.topic-source[hidden]{display:none}.topic-source:active{background:#ffffffe6}.topic-source .icon{width:16px;height:16px;color:var(--text-2)}.topic{text-align:left;cursor:pointer;background:#ffffffb3;border:0;border-radius:14px;align-items:center;gap:8px;width:100%;height:40px;padding:0 12px 0 8px;display:flex;overflow:hidden}.topic:active{background:#ffffffe6}.topic-text{flex:1;align-items:center;gap:8px;min-width:0;display:flex}.topic-tag{background:var(--text);color:#fff;border-radius:7px;flex:none;padding:2px 8px;font-size:12px;font-weight:700;line-height:18px}.topic-title{text-overflow:ellipsis;white-space:nowrap;font-size:14px;font-weight:500;overflow:hidden}.topic .icon{color:var(--text-2)}.bar{cursor:pointer;touch-action:none;border-radius:6px;height:28px;position:relative}.bar-segs{gap:3px;height:6px;display:flex;position:absolute;top:11px;left:0;right:0}.seg{background:var(--track);border-radius:3px;flex:1 1 0;min-width:2px;position:relative;overflow:hidden}.seg.done{background:var(--text)}.seg-fill{background:var(--red);transform-origin:0;visibility:hidden;position:absolute;inset:0;transform:scaleX(0)}.seg.now .seg-fill{visibility:visible}.seg-tick{background:#fff;width:2px;margin-left:-1px;position:absolute;top:0;bottom:0}.bar-knob{border:3px solid var(--red);pointer-events:none;background:#fff;border-radius:50%;width:18px;height:18px;margin:-9px 0 0 -9px;position:absolute;top:50%;left:0;box-shadow:0 1px 4px #0000002e}.bar-time{background:var(--text);color:#fff;font-family:var(--mono);font-variant-numeric:tabular-nums;white-space:nowrap;opacity:0;pointer-events:none;transition:opacity .16s var(--ease), translate .16s var(--ease);border-radius:8px;padding:3px 8px;font-size:12px;line-height:16px;position:absolute;bottom:calc(100% + 12px);left:0;translate:-50% 4px}.bar.scrubbing .bar-time,.bar:focus-visible .bar-time{opacity:1;translate:-50%}.bar-labels{color:var(--text-2);gap:3px;margin-top:-8px;font-size:11px;line-height:14px;display:flex}.bar-label{white-space:nowrap;text-overflow:clip;flex:1 1 0;min-width:0;overflow:hidden}.bar-label.now{color:var(--text);font-weight:700}.keys{grid-template-columns:1fr auto 1fr;align-items:center;gap:8px;display:grid}.keys-center{align-items:center;gap:14px;display:flex}.btn-step{width:50px;height:50px}.btn-step .icon{fill:currentColor;width:18px;height:18px}.btn-play{background:var(--text);color:#fff;width:64px;height:64px;box-shadow:0 6px 18px #0000002e}.btn-play .icon{fill:currentColor;width:24px;height:24px}.btn-speed{min-width:52px;height:36px;font-family:var(--mono);padding:0 12px;font-size:13px;font-weight:500}.keys-lead{justify-self:start}.keys-side{justify-self:end;align-items:center;gap:8px;display:flex}.volume{position:relative}.btn-volume{width:36px;height:36px}.volume-pop{z-index:3;white-space:nowrap;border-radius:999px;align-items:center;gap:6px;padding:6px 14px 6px 6px;display:flex;position:absolute;bottom:calc(100% + 10px);left:-6px}.volume-pop[hidden]{display:none}.btn-volume-mute{background:0 0;border:0;width:32px;height:32px}.volume-slider{--fill:100%;cursor:pointer;appearance:none;background:0 0;width:132px;height:20px;margin:0}.volume-slider::-webkit-slider-runnable-track{background:linear-gradient(to right, #1d1f20 var(--fill), #1d1f202e var(--fill));border-radius:2px;height:4px}.volume-slider::-moz-range-track{background:linear-gradient(to right, #1d1f20 var(--fill), #1d1f202e var(--fill));border-radius:2px;height:4px}.volume-slider::-webkit-slider-thumb{appearance:none;background:#fff;border:1px solid #0000001f;border-radius:50%;width:16px;height:16px;margin-top:-6px;box-shadow:0 1px 4px #0003}.volume-slider::-moz-range-thumb{background:#fff;border:1px solid #0000001f;border-radius:50%;width:16px;height:16px;box-shadow:0 1px 4px #0003}.volume-slider:focus-visible{outline:2px solid var(--red);outline-offset:4px;border-radius:4px}.start-prompt{z-index:4;-webkit-backdrop-filter:blur(18px)saturate(140%);backdrop-filter:blur(18px)saturate(140%);animation:fade-in .3s var(--ease) both;background:#f2f2f04d;justify-content:center;align-items:center;padding:24px;display:flex;position:absolute;inset:0}.start-prompt[hidden]{display:none}.start-card{text-align:center;width:100%;max-width:340px;animation:rise .42s 80ms var(--ease) both;border-radius:28px;flex-direction:column;align-items:center;gap:10px;padding:28px 24px 24px;display:flex}.start-meta{font-family:var(--mono);color:#6b6f6e;margin:0;font-size:13px}.start-title{font-family:var(--round);margin:0 0 8px;font-size:22px;font-weight:800;line-height:1.35}.start-play{color:#fff;cursor:pointer;background:#1d1f20;border:0;border-radius:999px;justify-content:center;align-items:center;gap:8px;height:52px;padding:0 30px;font-size:16px;font-weight:700;display:inline-flex}.start-play .icon{fill:currentColor;width:20px;height:20px}.start-play:focus-visible{outline:2px solid var(--red);outline-offset:3px}.ending{z-index:1;padding:calc(var(--top) + 74px) 12px calc(var(--panel-h,43%) + 12px);-webkit-backdrop-filter:blur(22px)saturate(140%);backdrop-filter:blur(22px)saturate(140%);animation:ending-in .6s var(--ease) both;background:#f2f2f059;justify-content:center;align-items:center;display:flex;position:absolute;inset:0}.ending-card{width:100%;max-width:520px;max-height:100%;animation:rise .42s .12s var(--ease) both;border-radius:24px;flex-direction:column;gap:8px;padding:12px 10px 10px;display:flex}.ending-heading{font-family:var(--round);padding:0 8px;font-size:15px;font-weight:800}.ending-list{overscroll-behavior:contain;flex-direction:column;gap:2px;min-height:0;display:flex;overflow-y:auto}.ending-row{flex-direction:column;display:flex}.ending-jump{text-align:left;cursor:pointer;background:#fff9;border:0;border-radius:14px;align-items:center;gap:8px;width:100%;min-height:44px;padding:6px 8px;display:flex}.ending-jump:active{background:#fffffff2}.ending-tag{background:var(--text);color:#fff;border-radius:7px;flex:none;padding:2px 8px;font-size:12px;font-weight:700;line-height:18px}.ending-title{flex:1;min-width:0;font-size:13px;font-weight:500;line-height:1.4}.ending-time{color:var(--text-2);font-family:var(--mono);flex:none;font-size:12px}.ending-source{color:var(--text-2);align-self:flex-start;margin:0 0 2px 12px;padding:2px 0;font-size:12px}.ending-keys{justify-content:flex-end;gap:6px;display:flex}.btn-pill{background:#fff;height:36px;padding:0 14px;font-size:13px;font-weight:600}.btn-pill-dark{background:var(--text);color:#fff}@keyframes ending-in{0%{opacity:0}}@keyframes rise{0%{opacity:0;transform:translateY(12px)}}.sheet{background:var(--card);width:100%;max-width:560px;max-height:82dvh;color:var(--text);border:0;border-radius:28px 28px 0 0;margin:auto auto 0;padding:0;box-shadow:0 -10px 40px #00000024}.sheet[open]{animation:sheet-in .34s var(--ease) both;flex-direction:column;display:flex}.sheet.closing{animation:sheet-out .24s var(--ease) both}.sheet::backdrop,.menu::backdrop{animation:fade-in .3s var(--ease) both;background:#1416175c}.sheet.closing::backdrop,.menu.closing::backdrop{animation:fade-out .24s var(--ease) both}@keyframes sheet-in{0%{transform:translateY(100%)}}@keyframes sheet-out{to{transform:translateY(100%)}}@keyframes fade-in{0%{opacity:0}}@keyframes fade-out{to{opacity:0}}.sheet-head{flex:none;justify-content:space-between;align-items:center;gap:12px;padding:14px 12px 6px 20px;display:flex}.sheet-title{font-size:17px;font-weight:700;line-height:24px}.btn-close{background:var(--bg);width:36px;min-width:36px;height:36px;box-shadow:none;border:0}.btn-close .icon{width:18px;height:18px}.sheet-body{overscroll-behavior:contain;padding:8px 20px calc(var(--bottom) + 24px);overflow-y:auto}.sheet-text{line-height:22px}.sheet-heading{margin:20px 0 6px;font-size:13px;font-weight:700;line-height:18px}.sheet-heading:first-child{margin-top:4px}.sheet-note{color:var(--text-2);margin-top:14px;font-size:12px;line-height:18px}.link{color:inherit;text-underline-offset:3px;cursor:pointer;background:0 0;border:0;margin-left:4px;padding:0;text-decoration:underline}.plain-list{color:var(--text-2);margin:0;padding:0;line-height:22px;list-style:none}.prog{margin:0 -8px 16px;display:grid}.prog-row{text-align:left;cursor:pointer;background:0 0;border:0;border-radius:12px;align-items:baseline;gap:12px;width:100%;min-height:44px;padding:11px 8px;display:flex}.prog-row:active{background:var(--bg)}.prog-title{flex:1;min-width:0}.prog-chapter{font-weight:700}.prog-item{padding-left:22px}.prog-item-wrap+.prog-chapter{margin-top:4px}.prog-time{font-family:var(--mono);color:var(--text-2);font-variant-numeric:tabular-nums;font-size:12px;font-weight:400}.prog-row[aria-current],.prog-row[aria-current] .prog-time{color:var(--red)}.prog-source{color:var(--text-2);margin:-8px 0 6px 30px;font-size:12px;line-height:18px;display:block}.btn-wide{background:var(--bg);border-radius:14px;width:100%;height:48px;font-weight:600}.btn-wide-dark{background:var(--text);color:var(--card)}.letter{gap:14px;display:grid}.letter-about{background:var(--bg);border-radius:8px;justify-self:start;padding:3px 10px;font-size:12px;font-weight:600;line-height:18px}.field{gap:6px;display:grid}.field-label{justify-content:space-between;font-size:13px;font-weight:600;display:flex}.field-count{font-family:var(--mono);color:var(--text-2);font-size:12px;font-weight:400}.field-input{border:1px solid var(--hair);background:var(--bg);border-radius:12px;width:100%;padding:11px 14px;font-size:16px;line-height:22px}.field-area{resize:vertical;min-height:120px}.letter-status:empty{display:none}.letter-status{color:var(--text-2);font-size:13px}.letter-notes{color:var(--text-2);margin:0;padding-left:18px;font-size:12px;line-height:18px}.corners{grid-template-columns:auto 1fr;gap:8px 14px;margin-top:16px;display:grid}.corners dt{font-weight:700}.corners dd{color:var(--text-2)}@media (prefers-reduced-motion:reduce){.char-breath.whole,.sheet[open],.sheet.closing,.sheet::backdrop,.ending,.ending-card,.bubble.show,.say.done .say-next{opacity:1;animation:none}.poke-mark.show{animation:.9s step-end both fade-out}.char-pose,.char-layer{transition:none}}.custom-layer{pointer-events:none;position:absolute;inset:0}.custom-frame{color-scheme:normal;background:0 0;border:0;position:absolute}.prop-layer{pointer-events:none;position:absolute;inset:0}.prop{pointer-events:auto;cursor:pointer;-webkit-tap-highlight-color:transparent;will-change:transform;background:0 0;border:0;padding:0;position:absolute;top:0;left:0}.prop-body{transform-origin:50% 85%;width:100%;height:100%;display:block}.prop img{object-fit:contain;filter:drop-shadow(0 6px 4px #0000001f);width:100%;height:100%;transition:transform .25s cubic-bezier(.34,1.56,.64,1);display:block}.prop img[hidden]{display:none}.stage-card{color:#1d1f20;pointer-events:none;background:#ffffffe6;border-radius:34px;align-items:center;gap:24px;padding:24px 30px;display:flex;position:absolute;top:210px;left:60px;right:60px;box-shadow:0 10px 30px #0000001f}.stage-card[hidden]{display:none}.stage-card-image{object-fit:cover;border-radius:18px;flex:none;width:220px;height:160px}.stage-card-text p{margin:0}.stage-card-title{font-size:40px;font-weight:700;line-height:1.3}.stage-card-body{color:#3d4140;font-size:32px;line-height:1.45;margin-top:8px!important}.stage-card-source{color:#6b6f6e;font-size:26px;margin-top:8px!important}.logo-needle{stroke:var(--needle,#d63a2c)}@media (aspect-ratio>=390/844) and (width>=600px) and (height>=560px){.sheet{max-width:min(100vw,46.2085dvh)}}", i = (e) => `tani-radio:position:${e}`, a = "\nprecision highp float;\nuniform vec2 uRes;      // 描画ピクセル\nuniform vec3 uStage;    // 舞台の左、上（上端から）、一辺（描画ピクセル）\nuniform float uTime;    // コマ数で区切った秒\nuniform float uDay;     // 0 朝, 0.5 昼, 1 夕方\nuniform float uSeason;  // 0 春, 1 夏, 2 秋, 3 冬\nuniform float uWeather; // 0 晴れ, 1 くもり, 2 雨, 3 雪\nuniform float uMotion;  // 0 で線のゆれを止める\nuniform vec2 uPar;      // 視差（-1〜1）\nuniform vec3 uShadow[2];// キャラクターの足元の影（舞台座標の x, y, 横半径）\nuniform float uView;    // 1 なら室内を描かず、窓の外の景色だけを画面いっぱいに描く（サムネイル）\n\nvec3 col;\nfloat AA;\n\nvec3 C(float r, float g, float b) { return vec3(r, g, b) / 255.; }\nfloat hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }\nfloat noise(vec2 p) {\n  vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);\n  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);\n}\nfloat fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * noise(p); p *= 2.03; a *= .5; } return s; }\nfloat sdCircle(vec2 p, float r) { return length(p) - r; }\nfloat sdBox(vec2 p, vec2 b) { vec2 d = abs(p) - b; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }\nfloat sdSeg(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h); }\nfloat smin(float a, float b, float k) { float h = clamp(.5 + .5 * (b - a) / k, 0., 1.); return mix(b, a, h) - k * h * (1. - h); }\nfloat sdTri(vec2 p, vec2 p0, vec2 p1, vec2 p2) {\n  vec2 e0 = p1 - p0, e1 = p2 - p1, e2 = p0 - p2;\n  vec2 v0 = p - p0, v1 = p - p1, v2 = p - p2;\n  vec2 q0 = v0 - e0 * clamp(dot(v0, e0) / dot(e0, e0), 0., 1.);\n  vec2 q1 = v1 - e1 * clamp(dot(v1, e1) / dot(e1, e1), 0., 1.);\n  vec2 q2 = v2 - e2 * clamp(dot(v2, e2) / dot(e2, e2), 0., 1.);\n  float s = sign(e0.x * e2.y - e0.y * e2.x);\n  vec2 d = min(min(vec2(dot(q0, q0), s * (v0.x * e0.y - v0.y * e0.x)),\n                   vec2(dot(q1, q1), s * (v1.x * e1.y - v1.y * e1.x))),\n                   vec2(dot(q2, q2), s * (v2.x * e2.y - v2.y * e2.x)));\n  return -sqrt(d.x) * sign(d.y);\n}\n\n// 手描きの線のゆれ。コマが変わるたびに種が変わり、形がわずかに震える。\nvec2 boil(vec2 p, float amp) {\n  float s = floor(uTime * 8.);\n  return p + (vec2(noise(p * .012 + s * 3.1), noise(p * .012 + s * 5.7 + 9.)) - .5) * amp * uMotion;\n}\n\nvec3 lineOf(vec3 fill) { return mix(fill * vec3(.62, .57, .58), C(90., 70., 64.), .25); }\nvoid fill(float d, vec3 c) { col = mix(col, c, 1. - smoothstep(-AA, AA, d)); }\nvoid stroke(float d, vec3 c, float w) { col = mix(col, c, 1. - smoothstep(w * .5 - AA, w * .5 + AA, abs(d))); }\nvoid shape(float d, vec3 c, float w) { fill(d, c); stroke(d, lineOf(c), w); }\n// 塗りの内側、表面から band だけ明るくする（ハイライト帯）。\nvoid rim(float d, vec3 c, float band) { fill(max(d, -d - band), c); }\n\nvec3 pFar, pHill1, pHill2, pGround, pCanopy, pCanopy2, pPart1, pPart2;\nvoid palette() {\n  if (uSeason < .5) {         // 春\n    pFar = C(185., 201., 220.); pHill1 = C(200., 226., 170.); pHill2 = C(170., 212., 149.); pGround = C(185., 220., 154.);\n    pCanopy = C(246., 204., 213.); pCanopy2 = C(233., 169., 186.); pPart1 = C(249., 215., 222.); pPart2 = C(242., 184., 198.);\n  } else if (uSeason < 1.5) { // 夏\n    pFar = C(166., 192., 218.); pHill1 = C(169., 217., 145.); pHill2 = C(141., 203., 123.); pGround = C(162., 210., 136.);\n    pCanopy = C(134., 197., 111.); pCanopy2 = C(102., 171., 90.); pPart1 = C(255., 246., 200.); pPart2 = C(255., 246., 200.);\n  } else if (uSeason < 2.5) { // 秋\n    pFar = C(196., 195., 209.); pHill1 = C(223., 211., 158.); pHill2 = C(208., 187., 126.); pGround = C(220., 199., 146.);\n    pCanopy = C(239., 171., 108.); pCanopy2 = C(217., 132., 79.); pPart1 = C(239., 160., 96.); pPart2 = C(231., 194., 92.);\n  } else {                    // 冬\n    pFar = C(207., 216., 228.); pHill1 = C(239., 242., 245.); pHill2 = C(226., 232., 239.); pGround = C(244., 245., 247.);\n    pCanopy = C(231., 236., 241.); pCanopy2 = C(211., 219., 229.); pPart1 = C(255., 255., 255.); pPart2 = C(255., 255., 255.);\n  }\n}\n\nfloat hFar(float x) { return 960. + 60. * sin(x * .0021 + 1.) + 35. * sin(x * .0053 + 2.) - 90. * fbm(vec2(x * .003, 1.3)); }\nfloat hBack(float x) { return 1075. + 45. * sin(x * .0027 + .3) + 22. * sin(x * .0071 + 1.7); }\nfloat hFront(float x) { return 1255. + 14. * sin(x * .0041 + .8) + 8. * sin(x * .011); }\n// 高さの関数から表面までのおおよその距離を出す（傾きで割って、線の太さをそろえる）。\n#define SURF(fn, p) ((fn(p.x) - p.y) / sqrt(1. + pow((fn(p.x + 1.) - fn(p.x - 1.)) * .5, 2.)))\n\nfloat cloudSD(vec2 p, float s) {\n  float d = sdCircle(p - vec2(0, -42) * s, 68. * s);\n  d = smin(d, sdCircle(p - vec2(-82, -8) * s, 46. * s), 18. * s);\n  d = smin(d, sdCircle(p - vec2(80, -14) * s, 54. * s), 18. * s);\n  d = smin(d, sdCircle(p - vec2(-34, -78) * s, 44. * s), 18. * s);\n  return max(d, p.y - 12. * s);\n}\nvoid cloud(vec2 p, vec2 c, float s, vec3 skyTop) {\n  vec2 q = boil(p, 3.) - c;\n  if (abs(q.x) > 200. * s || abs(q.y) > 160. * s) return;\n  float d = cloudSD(q, s);\n  vec3 w = C(255., 253., 248.);\n  vec3 sh = mix(w, skyTop, .28);\n  fill(d, w);\n  fill(max(d, -(q.y + 14. * s)), sh);\n  stroke(d, lineOf(sh), 3.);\n}\n\nfloat canopySD(vec2 p, vec2 c) {\n  float d = sdCircle(p - c, 150.);\n  d = smin(d, sdCircle(p - c - vec2(-120., 60.), 100.), 40.);\n  d = smin(d, sdCircle(p - c - vec2(130., 50.), 110.), 40.);\n  d = smin(d, sdCircle(p - c - vec2(40., -110.), 105.), 40.);\n  d = smin(d, sdCircle(p - c - vec2(-80., -80.), 90.), 40.);\n  return uSeason > 2.5 ? d + 30. : d;\n}\n\nvoid particles(vec2 p, float t, float cell, float size, float speed, float seed, float density) {\n  vec2 q = p; q.y -= t * speed; q.x -= t * speed * .35;\n  vec2 id = floor(q / cell);\n  vec2 f = q - (id + .5) * cell;\n  float h = hash(id + seed);\n  if (h > density) return;\n  f -= (vec2(hash(id + 3.1 + seed), hash(id + 7.7 + seed)) - .5) * cell * .4;\n  f.x -= sin(t * 1.4 + h * 30.) * cell * .08;\n  float a = t * (1. + h) + h * 20.;\n  vec2 r = mat2(cos(a), -sin(a), sin(a), cos(a)) * f;\n  vec3 c = mix(pPart1, pPart2, step(.5, fract(h * 13.)));\n  if (uWeather > 2.5) {\n    shape(sdCircle(f, size * .6), C(255., 255., 255.), 2.);\n  } else if (uSeason > .5 && uSeason < 1.5) {\n    fill((abs(f.x) + abs(f.y) * .7 - size * .5) * .7, mix(c, col, .3)); // 夏: きらきら\n  } else {\n    shape((length(r / vec2(size, size * .5)) - 1.) * size * .5, c, 2.); // 花びら、落ち葉\n  }\n}\nvoid rain(vec2 p, float t) {\n  vec2 q = p; q.y -= t * 1400.; q.x += q.y * .18;\n  vec2 id = floor(q / vec2(46., 220.));\n  vec2 f = q - (id + .5) * vec2(46., 220.);\n  if (hash(id) > .45) return;\n  f.y -= (hash(id + 2.) - .5) * 120.;\n  float d = sdSeg(f, vec2(0, -26), vec2(0, 26)) - 1.5;\n  col = mix(col, C(233., 238., 245.), (1. - smoothstep(-AA, AA, d)) * .8);\n}\n\n// 窓の外の谷。p は景色座標。col に描く。\nvoid valley(vec2 p, float wGray) {\n  float t = uTime;\n\n  // 空（4段に区切ったグラデーション）\n  vec3 mTop = C(165., 212., 239.), mBot = C(253., 240., 214.);\n  vec3 nTop = C(140., 198., 236.), nBot = C(230., 243., 247.);\n  vec3 eTop = C(154., 148., 200.), eBot = C(247., 187., 140.);\n  vec3 skyTop = uDay < .5 ? mix(mTop, nTop, uDay * 2.) : mix(nTop, eTop, uDay * 2. - 1.);\n  vec3 skyBot = uDay < .5 ? mix(mBot, nBot, uDay * 2.) : mix(nBot, eBot, uDay * 2. - 1.);\n  skyTop = mix(skyTop, C(185., 192., 203.), wGray); skyBot = mix(skyBot, C(228., 228., 226.), wGray);\n  float sy = clamp((p.y - 100.) / 1000., 0., 1.);\n  sy = (floor(sy * 4.) + smoothstep(0., .06, fract(sy * 4.)) - .5) / 3.;\n  col = mix(skyTop, skyBot, clamp(sy, 0., 1.));\n\n  // 太陽（輪を重ねた、段のある光）\n  float sunVis = uWeather < .5 ? 1. : (uWeather > 2.5 ? .25 : 0.);\n  vec2 sunP = vec2(mix(2150., 650., uDay), 600. - sin(uDay * 3.1416) * 260.);\n  float ds = length(p + uPar * 4. - sunP);\n  vec3 sunC = mix(C(255., 243., 189.), C(255., 214., 160.), smoothstep(.6, 1., uDay));\n  col = mix(col, mix(col, sunC, .35), (1. - smoothstep(170. - AA, 170. + AA, ds)) * sunVis);\n  col = mix(col, mix(col, sunC, .5), (1. - smoothstep(118. - AA, 118. + AA, ds)) * sunVis);\n  col = mix(col, sunC, (1. - smoothstep(72. - AA, 72. + AA, ds)) * sunVis);\n\n  // 雲（大きいものほど速く流れる）\n  vec2 pc = p + uPar * 6.;\n  float cn = uWeather > .5 ? 1. : 0.;\n  for (int i = 0; i < 7; i++) {\n    float fi = float(i);\n    float s = .7 + .5 * hash(vec2(fi, 2.)) + cn * .25;\n    float x = mod(hash(vec2(fi, 1.)) * 3600. + t * (6. + 10. * s), 3600.) - 400.;\n    float y = 180. + 640. * hash(vec2(fi, 3.)) * (.6 + .4 * s);\n    if (fi < 4. || cn > .5) cloud(pc, vec2(x, y), s, skyTop);\n  }\n\n  // 遠くの山（線なし、空の色に溶かす）\n  vec2 pf = p + uPar * 10.;\n  float dFar = SURF(hFar, pf);\n  vec3 farC = mix(pFar, skyBot, .35);\n  fill(dFar, farC);\n  if (uSeason > 2.5) fill(max(dFar, pf.y - hFar(pf.x) - 26.), mix(farC, vec3(1.), .55));\n\n  // 奥の丘と、放送小屋\n  vec2 pb = boil(p + uPar * 18., 2.5);\n  float dBack = SURF(hBack, pb);\n  shape(dBack, pHill1, 3.);\n  rim(dBack, mix(pHill1, vec3(1.), .28), 12.);\n\n  vec2 hut = vec2(1795., hBack(1795.) - 34.);\n  vec3 wall = C(243., 230., 211.);\n  vec3 roof = uSeason > 2.5 ? C(246., 248., 251.) : C(169., 140., 122.);\n  shape(sdBox(pb - hut, vec2(42., 34.)), wall, 3.);\n  shape(sdTri(pb, hut + vec2(-56., -30.), hut + vec2(56., -30.), hut + vec2(0., -78.)), roof, 3.);\n  shape(sdBox(pb - hut - vec2(-14., 2.), vec2(11., 10.)), mix(C(255., 242., 196.), C(255., 216., 143.), uDay), 2.);\n  shape(sdBox(pb - hut - vec2(20., 12.), vec2(9., 22.)), roof * .9, 2.);\n  vec2 aTop = hut + vec2(24., -150.);\n  stroke(sdSeg(pb, hut + vec2(24., -50.), aTop), lineOf(roof), 3.);\n  float blink = step(.5, fract(t * .8));\n  shape(sdCircle(pb - aTop, 6.), mix(C(227., 165., 138.), C(216., 112., 76.), blink), 2.);\n  // 電波（キャラ絵の動きの記号と同じ、短い弧）\n  for (int i = 0; i < 2; i++) {\n    float r = mod(t * 26. + float(i) * 34., 68.) + 14.;\n    vec2 v = pb - aTop;\n    float arc = abs(length(v) - r) - 1.6;\n    float side = smoothstep(.2, .45, abs(v.x) / max(length(v), 1.)) * step(v.y, -2.);\n    col = mix(col, lineOf(pHill1), (1. - smoothstep(-AA, AA, arc)) * side * (1. - r / 82.));\n  }\n\n  // 手前の木（舞台の左端にかかる）\n  vec2 pt = boil(p, 3.);\n  vec3 trunk = C(164., 130., 106.);\n  shape(sdBox(pt - vec2(800., 1180.), vec2(26., 140.)) - 6., trunk, 4.);\n  float dBranch = sdSeg(pt, vec2(810., 1110.), vec2(880., 1040.)) - 7.;\n  stroke(dBranch, lineOf(trunk), 4.);\n  fill(dBranch, trunk);\n  vec2 cc = vec2(800., 900.);\n  vec2 pk = pt - vec2(sin(t * .9) * 4. * (1180. - pt.y) / 300., 0.);\n  float dC = canopySD(pk, cc);\n  // セル影: 光の来る左上へずらした形と重なる所だけ明るく、残りを影色にする\n  float dL = canopySD(pk + vec2(34., 30.), cc);\n  fill(dC, pCanopy2);\n  fill(max(dC, dL), pCanopy);\n  rim(dC, mix(pCanopy, vec3(1.), .25), 10.);\n  stroke(dC, lineOf(pCanopy2), 4.);\n\n  // 手前の地面（キャラクターが立つ面）\n  vec2 pg = boil(p, 2.);\n  float dG = SURF(hFront, pg);\n  shape(dG, pGround, 4.);\n  rim(dG, mix(pGround, vec3(1.), .3), 16.);\n  // 草の「ハ」の字\n  if (pg.y > 1290. && pg.y < 1560.) {\n    vec2 cell = vec2(130., 90.);\n    vec2 id = floor(pg / cell);\n    vec2 f = pg - (id + .5) * cell;\n    if (hash(id + 11.) < .5) {\n      f -= (vec2(hash(id + 1.), hash(id + 2.)) - .5) * cell * .5;\n      float d = min(sdSeg(f, vec2(-7., 0.), vec2(-12., -14.)), sdSeg(f, vec2(5., 0.), vec2(11., -12.)));\n      stroke(d, lineOf(pGround), 3.);\n    }\n  }\n\n  // 天気と季節の粒\n  vec2 pp = p - uPar * 8.;\n  if (uWeather > 1.5 && uWeather < 2.5) rain(pp, t);\n  else if (uWeather > 2.5) { particles(pp, t, 140., 9., 70., 5., .55); particles(pp * 1.3 + 50., t, 140., 7., 50., 9., .5); }\n  else if (uSeason < .5 || (uSeason > 1.5 && uSeason < 2.5)) particles(pp, t, 260., 14., 60., 1., .28);\n  else if (uSeason < 1.5) particles(pp, t, 300., 14., 10., 3., .25);\n}\n\n// 室内の決まり（舞台座標）。窓の外枠、窓枠の太さ、床の高さ。\nconst vec2 WIN_MIN = vec2(192., 269.);\nconst vec2 WIN_MAX = vec2(808., 718.);\nconst float WIN_FRAME = 14.;\nconst float FLOOR_Y = 1128.;\n// 窓に映す景色の範囲（景色座標）。左上と幅。\nconst vec2 VIEW_MIN = vec2(1050., 560.);\nconst float VIEW_W = 1100.;\n\nvoid main() {\n  vec2 sp = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);\n  vec2 p = (sp - uStage.xy) / uStage.z * 1000.;\n  float px = 1000. / uStage.z;\n  AA = px * .8;\n  palette();\n  float wGray = uWeather > .5 ? (uWeather > 2.5 ? .45 : (uWeather > 1.5 ? .75 : .6)) : 0.;\n\n  if (uView > .5) {\n    // 窓に映す範囲を横幅に合わせ、上下の中央をそろえて描く。\n    float k = VIEW_W / uRes.x;\n    float viewH = VIEW_W * (WIN_MAX.y - WIN_MIN.y - WIN_FRAME * 2.) / (WIN_MAX.x - WIN_MIN.x - WIN_FRAME * 2.);\n    vec2 q = vec2(VIEW_MIN.x + sp.x * k, VIEW_MIN.y + (viewH - uRes.y * k) * .5 + sp.y * k);\n    AA = k * .8;\n    valley(q, wGray);\n    col = mix(col, col * vec3(1., .88, .84), smoothstep(.6, 1., uDay) * .35);\n    col = mix(col, vec3(dot(col, vec3(.3, .59, .11))), wGray * .25);\n    gl_FragColor = vec4(col, 1.);\n    return;\n  }\n\n  // 壁。上ほどわずかに明るい2段。\n  vec3 wallC = C(236., 233., 227.);\n  col = mix(wallC * 1.012, wallC, step(560., p.y));\n  // 床と、壁との境の細い線\n  vec3 floorC = C(214., 203., 189.);\n  if (p.y > FLOOR_Y) {\n    col = floorC;\n    // 板の継ぎ目。奥ほど詰まって見えるように、下へ行くほど間隔を広げる。\n    float k = log(max(p.y - FLOOR_Y + 40., 1.)) * 6.;\n    float seam = abs(fract(k) - .5) * 2.;\n    col = mix(col, col * .955, 1. - smoothstep(.0, .12, 1. - seam));\n  }\n  stroke(p.y - FLOOR_Y, C(178., 168., 156.), 3.);\n  // 窓の下の、壁に落ちる淡い影\n  float dWinShadow = sdBox(p - (WIN_MIN + WIN_MAX) * .5 - vec2(0., 18.), (WIN_MAX - WIN_MIN) * .5 + vec2(10., 6.));\n  if (p.y < FLOOR_Y) col = mix(col, col * .95, (1. - smoothstep(-10., 26., dWinShadow)) * .8);\n\n  // 窓\n  vec2 inMin = WIN_MIN + WIN_FRAME, inMax = WIN_MAX - WIN_FRAME;\n  if (p.x > inMin.x && p.x < inMax.x && p.y > inMin.y && p.y < inMax.y) {\n    float k = VIEW_W / (inMax.x - inMin.x);\n    vec2 q = VIEW_MIN + (p - inMin) * k;\n    float aaRoom = AA;\n    AA = aaRoom * k;\n    valley(q, wGray);\n    AA = aaRoom;\n    // 窓枠の上と左が、ガラスの内側に落とす影\n    float edge = min(p.y - inMin.y, p.x - inMin.x);\n    col = mix(col * .9, col, smoothstep(0., 16., edge));\n  }\n  // 窓枠と桟（白）\n  vec3 frameC = C(252., 252., 250.);\n  vec2 wc = (WIN_MIN + WIN_MAX) * .5, wh = (WIN_MAX - WIN_MIN) * .5;\n  float dOuter = sdBox(p - wc, wh);\n  float dInner = sdBox(p - (inMin + inMax) * .5, (inMax - inMin) * .5);\n  float dBars = min(sdBox(p - vec2(wc.x, wc.y), vec2(4., wh.y)), sdBox(p - vec2(wc.x, mix(inMin.y, inMax.y, .42)), vec2(wh.x, 4.)));\n  float dFrame = min(max(dOuter, -dInner), max(dBars, dOuter));\n  shape(dFrame, frameC, 2.5);\n  // 窓台\n  shape(sdBox(p - vec2(wc.x, WIN_MAX.y + 8.), vec2(wh.x + 16., 7.)), frameC, 2.5);\n\n  // キャラクターの足元の影\n  for (int i = 0; i < 2; i++) {\n    vec3 s = uShadow[i];\n    if (s.z <= 0.) continue;\n    float dSh = (length((p - s.xy) / vec2(s.z, 16.)) - 1.) * 16.;\n    col = mix(col, col * vec3(.84, .82, .8), 1. - smoothstep(-5., 5., dSh));\n  }\n\n  // 時間と天気による色かぶり\n  col = mix(col, col * vec3(1., .88, .84), smoothstep(.6, 1., uDay) * .35);\n  col = mix(col, vec3(dot(col, vec3(.3, .59, .11))), wGray * .25);\n\n  // 紙の質感（画面に固定。動かすとちらつく）\n  col *= 1. + (hash(floor(sp / 1.5)) - .5) * .045 + (fbm(sp * .02) - .5) * .05;\n\n  gl_FragColor = vec4(col, 1.);\n}\n", o = 8, s = 26e5, c = .35, l = {
	spring: 0,
	summer: 1,
	autumn: 2,
	winter: 3
}, u = {
	morning: 0,
	noon: .5,
	evening: 1
}, d = {
	clear: 0,
	cloudy: 1,
	rain: 2,
	snow: 3
}, f = [
	"uRes",
	"uStage",
	"uTime",
	"uDay",
	"uSeason",
	"uWeather",
	"uMotion",
	"uPar",
	"uShadow",
	"uView"
], p = matchMedia("(prefers-reduced-motion: reduce)");
function m(e) {
	let t = Number(e.slice(5, 7));
	return t >= 3 && t <= 5 ? "spring" : t >= 6 && t <= 8 ? "summer" : t >= 9 && t <= 11 ? "autumn" : "winter";
}
var h = class e {
	gl;
	el;
	lost = !1;
	uniforms;
	spec;
	season = "spring";
	shadows = [];
	lastKey = "";
	parallax = [0, 0];
	pointer = [0, 0];
	static create() {
		let t = document.createElement("canvas"), n = t.getContext("webgl", {
			antialias: !1,
			alpha: !1,
			depth: !1,
			powerPreference: "low-power"
		});
		if (!n) return;
		let r = g(n);
		return r ? new e(t, n, r) : void 0;
	}
	constructor(e, t, n) {
		this.gl = t, this.el = e, e.className = "stage-bg-gl", e.setAttribute("aria-hidden", "true"), t.useProgram(n), t.bindBuffer(t.ARRAY_BUFFER, t.createBuffer()), t.bufferData(t.ARRAY_BUFFER, new Float32Array([
			-1,
			-1,
			3,
			-1,
			-1,
			3
		]), t.STATIC_DRAW), t.enableVertexAttribArray(0), t.vertexAttribPointer(0, 2, t.FLOAT, !1, 0, 0), this.uniforms = Object.fromEntries(f.map((e) => [e, t.getUniformLocation(n, e)])), e.addEventListener("webglcontextlost", (e) => {
			e.preventDefault(), this.lost = !0;
		}), document.addEventListener("pointermove", this.track, { passive: !0 });
	}
	track = (e) => {
		e.pointerType === "mouse" && (this.pointer[0] = (e.clientX / innerWidth - .5) * 2, this.pointer[1] = (e.clientY / innerHeight - .5) * 2);
	};
	destroy() {
		document.removeEventListener("pointermove", this.track), this.gl.getExtension("WEBGL_lose_context")?.loseContext(), this.lost = !0;
	}
	snapshot(e, t, n, r) {
		let i = this.gl, a = this.uniforms;
		return this.el.width = n, this.el.height = r, i.viewport(0, 0, n, r), i.uniform2f(a.uRes, n, r), i.uniform3f(a.uStage, 0, 0, n), i.uniform1f(a.uTime, 0), i.uniform1f(a.uDay, u[e.time ?? "morning"]), i.uniform1f(a.uSeason, l[e.season ?? m(t)]), i.uniform1f(a.uWeather, d[e.weather ?? "clear"]), i.uniform1f(a.uMotion, 0), i.uniform2f(a.uPar, 0, 0), i.uniform3fv(a.uShadow, /* @__PURE__ */ new Float32Array(6)), i.uniform1f(a.uView, 1), i.drawArrays(i.TRIANGLES, 0, 3), this.lastKey = "", this.el.toDataURL("image/jpeg", .85);
	}
	still(e, t, n, r, i) {
		let a = this.gl, o = this.uniforms;
		this.el.width = n, this.el.height = n, a.viewport(0, 0, n, n), a.uniform2f(o.uRes, n, n), a.uniform3f(o.uStage, r[0], r[1], r[2]), a.uniform1f(o.uTime, 0), a.uniform1f(o.uDay, u[e.time ?? "morning"]), a.uniform1f(o.uSeason, l[e.season ?? m(t)]), a.uniform1f(o.uWeather, d[e.weather ?? "clear"]), a.uniform1f(o.uMotion, 0), a.uniform2f(o.uPar, 0, 0);
		let s = /* @__PURE__ */ new Float32Array(6);
		return i.slice(0, 2).forEach((e, t) => s.set(e, t * 3)), a.uniform3fv(o.uShadow, s), a.uniform1f(o.uView, 0), a.drawArrays(a.TRIANGLES, 0, 3), this.lastKey = "", this.el.toDataURL("image/webp", .82);
	}
	set(e, t, n) {
		this.spec = e, this.season = e.season ?? m(t), this.shadows = n;
	}
	render(e, t) {
		if (this.lost || !this.spec || e.width === 0) return;
		let n = p.matches, r = n ? 0 : Math.floor(t / 1e3 * o), i = this.el.clientWidth, a = this.el.clientHeight, f = this.spec, m = `${r}|${e.left}|${e.top}|${e.width}|${i}|${a}|${this.season}|${f.time}|${f.weather}|${this.shadows.join()}`;
		if (m === this.lastKey) return;
		this.lastKey = m;
		let h = Math.min(devicePixelRatio || 1, 2);
		i * a * h * h > s && (h = Math.sqrt(s / (i * a)));
		let g = Math.round(i * h), _ = Math.round(a * h);
		(this.el.width !== g || this.el.height !== _) && (this.el.width = g, this.el.height = _);
		for (let e = 0; e < 2; e++) this.parallax[e] += ((n ? 0 : this.pointer[e]) - this.parallax[e]) * c;
		let v = /* @__PURE__ */ new Float32Array(6);
		this.shadows.slice(0, 2).forEach((e, t) => v.set(e, t * 3));
		let y = this.gl, b = this.uniforms, x = this.el.getBoundingClientRect(), S = x.width / i || 1;
		y.viewport(0, 0, g, _), y.uniform2f(b.uRes, g, _), y.uniform3f(b.uStage, (e.left - x.left) / S * h, (e.top - x.top) / S * h, e.width / S * h), y.uniform1f(b.uTime, r / o), y.uniform1f(b.uDay, u[f.time ?? "morning"]), y.uniform1f(b.uSeason, l[this.season]), y.uniform1f(b.uWeather, d[f.weather ?? "clear"]), y.uniform1f(b.uMotion, +!n), y.uniform2f(b.uPar, this.parallax[0], this.parallax[1]), y.uniform3fv(b.uShadow, v), y.uniform1f(b.uView, 0), y.drawArrays(y.TRIANGLES, 0, 3);
	}
};
function g(e) {
	let t = (t, n) => {
		let r = e.createShader(t);
		if (r) {
			if (e.shaderSource(r, n), e.compileShader(r), e.getShaderParameter(r, e.COMPILE_STATUS)) return r;
			console.warn("背景シェーダのコンパイルに失敗しました", e.getShaderInfoLog(r));
		}
	}, n = t(e.VERTEX_SHADER, "attribute vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }"), r = t(e.FRAGMENT_SHADER, a), i = e.createProgram();
	if (n && r && i) return e.attachShader(i, n), e.attachShader(i, r), e.bindAttribLocation(i, 0, "a"), e.linkProgram(i), e.getProgramParameter(i, e.LINK_STATUS) ? i : void 0;
}
// src/engine/character.ts
function _(e, t, n) {
	let r = Math.min(e.width / t, e.height / n), i = t * r, a = n * r;
	return {
		left: e.left + (e.width - i) / 2,
		top: e.top + e.height - a,
		width: i,
		height: a
	};
}
var v = 80, y = [
	"closed",
	"half",
	"open"
], b = .15, x = 260, S = 400, ee = 230, C = 3600, te = .015, w = 6, ne = .5, re = 25, ie = matchMedia("(prefers-reduced-motion: reduce)"), T = (e, t = 1) => Math.max(-t, Math.min(t, e));
function E(e) {
	if (!e) return "";
	let t = [];
	return e.translate && t.push(`translate(${e.translate[0]}px, ${e.translate[1]}px)`), e.rotate && t.push(`rotate(${e.rotate}deg)`), e.scale && t.push(`scale(${e.scale[0]}, ${e.scale[1]})`), t.join(" ");
}
function ae(e) {
	return new Promise((t) => {
		let n = new Image();
		n.onload = n.onerror = () => t(), n.src = e;
	});
}
var oe = class e {
	rig;
	base;
	el = document.createElement("div");
	box;
	faceCenter;
	emoteAt;
	onPoke;
	get faceNames() {
		let e = new Set(this.rig.poke?.faces ?? []);
		return Object.keys(this.rig.faces).filter((t) => !e.has(t));
	}
	poseRoot = document.createElement("div");
	bump = document.createElement("div");
	layers = /* @__PURE__ */ new Map();
	parts = [];
	lastKey = "";
	lastFace = "";
	lastPose = "";
	lastNow = 0;
	nextBlink = 0;
	blinkAt = -Infinity;
	blinkAgain = !1;
	mouthLevel = 0;
	mouthAt = 0;
	look = [0, 0];
	swayPhase = Math.random() * 1e3;
	lastLookX = 0;
	kick = 0;
	pokeUntil = 0;
	pokeFace = "";
	static async load(t, n) {
		let r = await (await fetch(new URL("rig.json", t))).json(), i = /* @__PURE__ */ new Set();
		for (let e of r.layers) e.image && i.add(e.image);
		for (let e of Object.values(r.faces)) for (let t of Object.values(e)) i.add(t);
		for (let e of Object.values(r.poses)) for (let t of Object.values(e)) t.image && i.add(t.image);
		return r.talk && i.add(r.talk.half).add(r.talk.open), r.blink && i.add(r.blink.image), r.blink?.half && i.add(r.blink.half), await Promise.all([...i].map((e) => ae(new URL(e, t).href))), new e(r, t, n);
	}
	constructor(e, t, n) {
		this.rig = e, this.base = t, this.box = _(n, e.width, e.height);
		let r = this.box.width / e.width, i = e.look?.origin ?? [.5, .35];
		this.faceCenter = [this.box.left + this.box.width * i[0], this.box.top + this.box.height * i[1]];
		let a = e.emote ?? [.85, .02];
		this.emoteAt = [this.box.left + this.box.width * a[0], this.box.top + this.box.height * a[1]], this.el.className = "char", Object.assign(this.el.style, {
			left: `${this.box.left}px`,
			top: `${this.box.top}px`,
			width: `${this.box.width}px`,
			height: `${this.box.height}px`
		});
		let o = document.createElement("div");
		o.className = "char-native", Object.assign(o.style, {
			width: `${e.width}px`,
			height: `${e.height}px`,
			transform: `scale(${r})`
		});
		let s = document.createElement("div");
		s.className = e.breath ? "char-breath" : "char-breath whole", this.poseRoot.className = "char-pose", this.bump.className = "char-bump";
		for (let t of e.layers) {
			let n = document.createElement("img");
			n.className = "char-layer", n.alt = "", n.draggable = !1;
			let r = t.origin ?? [.5, .5];
			t.origin && (n.style.transformOrigin = `${r[0] * 100}% ${r[1] * 100}%`), this.layers.set(t.id, n), this.parts.push({
				img: n,
				depth: t.depth ?? 0,
				body: e.breath?.layers.includes(t.id) ?? !1,
				origin: [r[0] * e.width, r[1] * e.height],
				sway: t.sway ?? 0,
				side: r[0] === .5 ? Math.random() < .5 ? -1 : 1 : Math.sign(r[0] - .5),
				phase: this.parts.length * 1.3,
				angle: 0,
				speed: 0,
				shown: ""
			}), this.bump.append(n);
		}
		this.poseRoot.append(this.bump), s.append(this.poseRoot), o.append(s), this.el.append(o), this.el.addEventListener("click", () => this.poke());
	}
	poke() {
		let { faces: e = [], duration: t = 800 } = this.rig.poke ?? {};
		e.length > 0 && (this.pokeFace = e[Math.floor(Math.random() * e.length)], this.pokeUntil = performance.now() + t), ie.matches || this.bump.animate([
			{ transform: "scale(1, 1)" },
			{
				transform: "scale(1.1, 0.88)",
				offset: .18
			},
			{
				transform: "scale(0.9, 1.16)",
				offset: .45
			},
			{
				transform: "scale(1.04, 0.97)",
				offset: .72
			},
			{ transform: "scale(1, 1)" }
		], {
			duration: 520,
			easing: "ease-out"
		}), this.kick = 1, this.onPoke?.();
	}
	render(e, t) {
		let n = this.rig, r = t < this.pokeUntil ? this.pokeFace : e.face, i = Object.hasOwn(n.poses, e.pose) ? n.poses[e.pose] : {}, a = this.lastNow ? Math.min(t - this.lastNow, 100) : 0;
		this.lastNow = t;
		let o = y.indexOf(e.mouth);
		o !== this.mouthLevel && t - this.mouthAt >= v && (this.mouthLevel += Math.sign(o - this.mouthLevel), this.mouthAt = t);
		let s = y[this.mouthLevel];
		if (t >= this.nextBlink) {
			let e = this.nextBlink === 0;
			e || (this.blinkAt = t), this.blinkAgain = !e && !this.blinkAgain && Math.random() < b, this.nextBlink = t + (this.blinkAgain ? x : 2e3 + Math.random() * 4e3);
		}
		let c = "open";
		if (n.blink && (!n.blink.faces || n.blink.faces.includes(r))) {
			let e = t - this.blinkAt;
			n.blink.half ? c = e < 40 ? "half" : e < 120 ? "closed" : e < 170 ? "half" : "open" : e < 120 && (c = "closed");
		}
		let l = !!this.lastFace && (e.face !== this.lastFace || e.pose !== this.lastPose);
		l && (this.kick = Math.max(this.kick, .5)), this.renderMotion(e.lookAt, i, t, a);
		let u = `${r}|${e.pose}|${s}|${c}`;
		if (u === this.lastKey) return;
		this.lastKey = u;
		let d = (Object.hasOwn(n.faces, r) ? n.faces[r] : n.faces.neutral) ?? {};
		for (let e of n.layers) {
			let t = i[e.id]?.image ?? d[e.id] ?? e.image;
			n.talk && e.id === n.talk.layer && s !== "closed" && (t = n.talk[s]), n.blink && e.id === n.blink.layer && c !== "open" && (t = c === "half" && n.blink.half ? n.blink.half : n.blink.image);
			let r = this.layers.get(e.id), a = t ? new URL(t, this.base).href : "";
			r.dataset.url !== a && (r.dataset.url = a, a && (r.src = a), r.hidden = !a), r.style.transform = E(i[e.id]);
		}
		this.poseRoot.style.transform = E(i._root), l && this.bump.animate([
			{ transform: "scale(1)" },
			{ transform: "scale(1.05, 0.95)" },
			{ transform: "scale(1)" }
		], {
			duration: 200,
			easing: "ease-out"
		}), this.lastFace = e.face, this.lastPose = e.pose;
	}
	renderMotion(e, t, n, r) {
		let i = this.rig, a = ie.matches, o = r / 1e3, s = 0, c = 0, l = 0, u = i.look?.range;
		if (u) {
			let i = [0, 0];
			a || (i = e ? [T((e[0] - this.faceCenter[0]) / S), T((e[1] - this.faceCenter[1]) / S)] : [Math.sin(n / 2300 + this.swayPhase) * .25, Math.sin(n / 3100 + this.swayPhase) * .15]);
			let d = 1 - Math.exp(-r / ee);
			this.look[0] += (i[0] - this.look[0]) * d, this.look[1] += (i[1] - this.look[1]) * d;
			let f = (t._root?.scale?.[0] ?? 1) < 0 ? -1 : 1;
			s = this.look[0] * u[0] * f, c = this.look[1] * u[1], o > 0 && (l = T((s - this.lastLookX) / u[0] / o, 6)), this.lastLookX = s;
		}
		let d = 1, f = 1, p = 0;
		if (i.breath && !a) {
			let e = (1 - Math.cos(n / (i.breath.period ?? C) * 2 * Math.PI)) / 2, t = (i.breath.amount ?? te) * e;
			f = 1 + t, d = 1 + t * .3, p = (i.height - i.breath.ride) * t;
		}
		let m = this.kick;
		this.kick = 0;
		for (let e of this.parts) {
			let t = s * e.depth, r = c * e.depth, u = "";
			e.body ? (t += (i.width / 2 - e.origin[0]) * (1 - d), r += (i.height - e.origin[1]) * (1 - f), u = `${d.toFixed(4)} ${f.toFixed(4)}`) : r -= p;
			let h = "";
			if (e.sway) {
				if (a) e.angle = e.speed = 0;
				else {
					let t = e.sway * (.5 * Math.sin(n / 1900 + e.phase) - ne * l);
					e.speed += m * e.sway * re * e.side;
					for (let n = o; n > 0; n -= .016) {
						let r = Math.min(n, .016);
						e.speed += (-100 * (e.angle - t) - w * e.speed) * r, e.angle = T(e.angle + e.speed * r, e.sway * 4);
					}
				}
				h = `${e.angle.toFixed(2)}deg`;
			}
			let g = `${t.toFixed(1)}px ${r.toFixed(1)}px|${u}|${h}`;
			g !== e.shown && (e.shown = g, e.img.style.translate = `${t.toFixed(1)}px ${r.toFixed(1)}px`, u && (e.img.style.scale = u), h && (e.img.style.rotate = h));
		}
	}
}, D = 1e3, O = 1234, se = "/custom-frame-v1.html", k = 2, A = 5e3, ce = 3e3, le = 5e3, ue = 8, j = 2, de = (e) => {
	window.__taniRadio ??= { customErrors: [] }, window.__taniRadio.customErrors.push(e), console.warn(`その回だけの仕掛け（${e.module}）を止めました: ${e.kind} ${e.message}`);
}, fe = class {
	segs;
	host;
	running;
	broken = /* @__PURE__ */ new Set();
	sources = /* @__PURE__ */ new Map();
	hiddenSince = 0;
	constructor(e, t) {
		this.segs = e, this.host = t, document.addEventListener("visibilitychange", this.onVisibility);
	}
	onVisibility = () => {
		let e = this.running;
		if (document.hidden) this.hiddenSince = performance.now();
		else if (e && this.hiddenSince) {
			let t = performance.now() - Math.max(this.hiddenSince, e.loadedAt ?? Infinity);
			if (this.hiddenSince = 0, !(t > 0)) return;
			e.hiddenFor += t, e.lastAlive += t;
		}
	};
	destroy() {
		document.removeEventListener("visibilitychange", this.onVisibility), this.stop();
	}
	render(e, t) {
		let n = this.segs.find((t) => !this.broken.has(t.module) && e >= t.start - k && e < t.end);
		if (this.running && this.running.seg !== n && this.stop(), !n) return;
		this.running || this.start(n);
		let r = this.running;
		r?.port ? e < n.start || (r.mounted || (r.mounted = !0, r.frame.style.visibility = "visible", r.lastAlive = performance.now(), r.port.postMessage({ type: "mount" })), r.port.postMessage({
			type: "update",
			t: e - n.start
		}), t && !document.hidden && performance.now() - r.lastAlive > ce && this.fail(r, "timeout", "応答が止まりました")) : r?.loadedAt !== void 0 && !document.hidden && performance.now() - r.loadedAt - r.hiddenFor > A && this.fail(r, "timeout", "準備が時間内に終わりませんでした");
	}
	load(e) {
		let t = this.sources.get(e.module);
		if (!t) {
			let n = async (e) => {
				let t = await fetch(new URL(e, this.host.base));
				if (!t.ok) throw Error(`${e} を読めません（${t.status}）`);
				return t;
			};
			t = (async () => {
				let t = await (await n(e.module)).text(), r = {};
				for (let t of e.images ?? []) r[t] = await (await n(t)).blob();
				return {
					source: t,
					images: r
				};
			})(), this.sources.set(e.module, t);
		}
		return t;
	}
	start(e) {
		let t = document.createElement("iframe");
		t.setAttribute("sandbox", "allow-scripts"), t.setAttribute("referrerpolicy", "no-referrer"), t.setAttribute("aria-hidden", "true"), t.setAttribute("tabindex", "-1"), t.className = "custom-frame", t.src = se;
		let [n, r, i, a] = e.rect ?? [
			0,
			0,
			1e3,
			1234
		];
		Object.assign(t.style, {
			left: `${n}px`,
			top: `${r}px`,
			width: `${i}px`,
			height: `${a}px`,
			visibility: "hidden"
		}), t.style.pointerEvents = e.interactive ? "auto" : "none";
		let o = {
			seg: e,
			frame: t,
			loads: 0,
			hiddenFor: 0,
			lastAlive: performance.now(),
			mounted: !1,
			requests: [],
			sounds: []
		};
		this.running = o, t.addEventListener("load", () => {
			o.loads++, o.loads > 1 ? this.fail(o, "navigation", "枠が別のページへ移りました") : (o.loadedAt = performance.now(), this.load(e).then(({ source: e, images: n }) => {
				if (this.running !== o || !t.contentWindow) return;
				let r = new MessageChannel();
				r.port1.onmessage = (e) => this.onMessage(o, e.data), t.contentWindow.postMessage({
					type: "init",
					source: e,
					images: n,
					stage: {
						width: i,
						height: a
					}
				}, "*", [r.port2]), o.pending = r.port1;
			}, (e) => this.fail(o, "load", String(e instanceof Error ? e.message : e))));
		}), this.host.layer.append(t);
	}
	onMessage(e, t) {
		if (this.running !== e || typeof t != "object" || !t) return;
		let n = t, r = n.type;
		if (r === "ready") {
			e.port = e.pending;
			return;
		}
		if (r === "alive") {
			e.lastAlive = performance.now();
			return;
		}
		if (r === "error") {
			this.fail(e, "error", String(n.message ?? "").slice(0, 300));
			return;
		}
		let i = performance.now();
		if (e.requests = e.requests.filter((e) => i - e < 1e3), e.requests.length >= ue) return;
		e.requests.push(i);
		let a = n.who;
		if (a === "ryopon" || a === "mui") {
			if (r === "face") {
				let e = String(n.face ?? ""), t = Math.min(Math.max(Number(n.ms) || 0, 0), le);
				this.host.faces[a].includes(e) && this.host.face(a, e, i + t);
			} else if (r === "sound") {
				let t = navigator.userActivation;
				if (e.sounds = e.sounds.filter((e) => i - e < 1e3), !e.seg.interactive || !t?.isActive || e.sounds.length >= j) return;
				e.sounds.push(i), this.host.sound(a);
			}
		}
	}
	fail(e, t, n) {
		this.broken.add(e.seg.module), de({
			module: e.seg.module,
			kind: t,
			message: n
		}), this.running === e && this.stop();
	}
	stop() {
		let e = this.running;
		e && (this.running = void 0, e.frame.remove(), (e.port ?? e.pending)?.close(), this.host.clearFaces());
	}
}, pe = matchMedia("(prefers-reduced-motion: reduce)"), M = () => pe.matches, me = "cubic-bezier(0.22, 1, 0.36, 1)", he = "cubic-bezier(0.34, 1.56, 0.64, 1)", ge = {
	play: "<polygon points=\"6 3 20 12 6 21 6 3\"/>",
	pause: "<rect x=\"14\" y=\"4\" width=\"4\" height=\"16\" rx=\"1\"/><rect x=\"6\" y=\"4\" width=\"4\" height=\"16\" rx=\"1\"/>",
	prev: "<polygon points=\"19 20 9 12 19 4 19 20\"/><line x1=\"5\" x2=\"5\" y1=\"19\" y2=\"5\"/>",
	next: "<polygon points=\"5 4 15 12 5 20 5 4\"/><line x1=\"19\" x2=\"19\" y1=\"5\" y2=\"19\"/>",
	list: "<path d=\"M3 12h.01\"/><path d=\"M3 18h.01\"/><path d=\"M3 6h.01\"/><path d=\"M8 12h13\"/><path d=\"M8 18h13\"/><path d=\"M8 6h13\"/>",
	menu: "<line x1=\"4\" x2=\"20\" y1=\"7\" y2=\"7\"/><line x1=\"4\" x2=\"20\" y1=\"12\" y2=\"12\"/><line x1=\"4\" x2=\"20\" y1=\"17\" y2=\"17\"/>",
	down: "<path d=\"m6 9 6 6 6-6\"/>",
	close: "<path d=\"M18 6 6 18\"/><path d=\"m6 6 12 12\"/>",
	search: "<circle cx=\"11\" cy=\"11\" r=\"7\"/><path d=\"m20 20-4.3-4.3\"/>",
	archive: "<rect width=\"20\" height=\"5\" x=\"2\" y=\"3\" rx=\"1\"/><path d=\"M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8\"/><path d=\"M10 12h4\"/>",
	mail: "<rect width=\"20\" height=\"16\" x=\"2\" y=\"4\" rx=\"2\"/><path d=\"m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7\"/>",
	info: "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 16v-4\"/><path d=\"M12 8h.01\"/>",
	external: "<path d=\"M15 3h6v6\"/><path d=\"M10 14 21 3\"/><path d=\"M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6\"/>",
	volume: "<path d=\"M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z\"/><path d=\"M16 9a5 5 0 0 1 0 6\"/><path d=\"M19.364 18.364a9 9 0 0 0 0-12.728\"/>",
	volumeLow: "<path d=\"M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z\"/><path d=\"M16 9a5 5 0 0 1 0 6\"/>",
	volumeOff: "<path d=\"M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z\"/><line x1=\"22\" x2=\"16\" y1=\"9\" y2=\"15\"/><line x1=\"16\" x2=\"22\" y1=\"9\" y2=\"15\"/>",
	note: "<path d=\"M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z\"/><path d=\"M14 2v4a2 2 0 0 0 2 2h4\"/><path d=\"M16 13H8\"/><path d=\"M16 17H8\"/><path d=\"M10 9H8\"/>"
}, _e = "わくてく たにらじお！";
function N(e, t = "", n = "", r = {}) {
	let i = document.createElement(e);
	t && (i.className = t), n && (i.textContent = n);
	for (let [e, t] of Object.entries(r)) i.setAttribute(e, t);
	return i;
}
function ve(e, t, n) {
	let r = document.createElementNS("http://www.w3.org/2000/svg", "svg");
	return r.setAttribute("viewBox", t), r.setAttribute("class", n), r.setAttribute("aria-hidden", "true"), r.innerHTML = e, r;
}
var P = (e) => ve(ge[e], "0 0 24 24", "icon");
function F(e, t, n = "") {
	let r = N("button", `btn ${n}`.trim(), "", {
		type: "button",
		"aria-label": t,
		title: t
	});
	return r.append(P(e)), r;
}
function I(e) {
	let t = Math.max(0, Math.floor(e));
	return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
}
var ye = "日月火水木金土";
function be(e) {
	let [t, n, r] = e.split("-").map(Number);
	return `${n}/${r}（${ye[new Date(Date.UTC(t, n - 1, r)).getUTCDay()]}）`;
}
function xe(e, t) {
	try {
		let n = new URL(e, t);
		return n.protocol === "https:" || n.protocol === "http:" ? n.href : null;
	} catch {
		return null;
	}
}
function Se(e, t, n = "") {
	return N("a", n, e, {
		href: t,
		target: "_blank",
		rel: "noopener noreferrer"
	});
}
function Ce(e, t = "") {
	let n = N("dialog", `sheet ${t}`.trim()), r = N("div", "sheet-head"), i = N("h2", "sheet-title", e), a = F("close", "閉じる", "btn-close");
	r.append(i, a);
	let o = N("div", "sheet-body");
	n.append(r, o);
	let s = () => L(n);
	return a.addEventListener("click", s), n.addEventListener("click", (e) => {
		e.target === n && s();
	}), {
		dialog: n,
		heading: i,
		body: o,
		open: () => {
			n.classList.remove("closing"), n.open || n.showModal(), o.scrollTop = 0;
		},
		close: s
	};
}
function L(e) {
	if (!e.open || e.classList.contains("closing")) return;
	if (M()) {
		e.close();
		return;
	}
	e.classList.add("closing");
	let t = () => {
		e.classList.contains("closing") && (e.classList.remove("closing"), e.style.translate = "", e.close());
	};
	e.addEventListener("animationend", t, { once: !0 }), setTimeout(t, 500);
}
// src/engine/timeline.ts
function R(e, t) {
	if (!e) return;
	let n = 0, r = e.length - 1, i = -1;
	for (; n <= r;) {
		let a = n + r >> 1;
		e[a].start <= t ? (i = a, n = a + 1) : r = a - 1;
	}
	if (!(i < 0)) return t < e[i].end ? e[i] : void 0;
}
// src/engine/props.ts
var we = 7, z = matchMedia("(prefers-reduced-motion: reduce)"), Te = {
	windowsill: {
		x: 690,
		y: 640,
		size: 220
	},
	"wall-left": {
		x: 96,
		y: 400,
		size: 170
	},
	"wall-right": {
		x: 905,
		y: 480,
		size: 170
	}
}, B = {
	window: {
		x: 520,
		y: 430,
		rx: 230,
		ry: 100,
		size: 170
	},
	sill: {
		x: 600,
		y: 660,
		rx: 180,
		ry: 0,
		size: 150
	}
}, Ee = .5, V = 17, De = 11;
function H(e) {
	let t = 0;
	for (let n of e) t = (t * 31 + n.charCodeAt(0)) % 1e3;
	return t / 1e3;
}
function Oe(e, t) {
	let n = B[e.area ?? ""] ?? B.window;
	if (z.matches) return {
		x: n.x,
		y: n.y,
		tilt: 0,
		frame: 0,
		face: 1
	};
	let r = H(e.id) * Math.PI * 2, i = 2 * Math.PI / V, a = 2 * Math.PI / De, o = Math.floor(t / Ee) % 2, s = n.x + n.rx * Math.sin(t * i + r), c = n.y + n.ry * Math.sin(t * a + r * 1.3) - o * 6, l = n.rx * i * Math.cos(t * i + r);
	return {
		x: s,
		y: c,
		tilt: Math.max(-8, Math.min(8, l * .12)),
		frame: o,
		face: l < 0 ? -1 : 1
	};
}
var ke = class {
	segs;
	onTap;
	el = document.createElement("div");
	shown = /* @__PURE__ */ new Map();
	urls = /* @__PURE__ */ new Map();
	roaming;
	constructor(e, t, n) {
		this.segs = e, this.onTap = n, this.el.className = "prop-layer";
		for (let n of e) {
			let e = (n.images ?? []).map((e) => xe(e, t)).filter((e) => !!e);
			e.length && this.urls.set(n, e);
		}
	}
	get roamingAt() {
		return this.roaming;
	}
	render(e) {
		this.roaming = void 0;
		for (let t of this.segs) {
			let n = e >= t.start && e < t.end, r = this.shown.get(t);
			if (n && !r) r = this.show(t);
			else if (!n && r) {
				let e = r.el.getRootNode().activeElement;
				e instanceof HTMLElement && r.el.contains(e) && e.blur(), r.el.remove(), this.shown.delete(t);
				continue;
			}
			if (!r || t.kind !== "roam") continue;
			let i = Oe(t, e - t.start);
			this.place(r, i.x, i.y, i.tilt, i.face);
			let a = r.frames.length > 1 ? i.frame : 0;
			r.frames.forEach((e, t) => e.hidden = t !== a), this.roaming ??= r.pos;
		}
	}
	place(e, t, n, r = 0, i = 1) {
		e.pos = [t, n], e.el.style.transform = `translate(${t - e.size / 2}px, ${n - e.size / 2}px) rotate(${r}deg) scale(${i}, 1)`;
	}
	show(e) {
		let t = this.urls.get(e);
		if (!t) return;
		let n = e.kind === "roam" ? B[e.area ?? ""] ?? B.window : Te[e.spot ?? ""] ?? Te.windowsill, r = e.size ?? n.size, i = document.createElement("button");
		i.type = "button", i.className = `prop prop-${e.kind}`, i.setAttribute("aria-label", "小物"), i.style.width = `${r}px`, i.style.height = `${r}px`;
		let a = document.createElement("span");
		a.className = "prop-body";
		let o = t.map((e, t) => {
			let n = document.createElement("img");
			return n.src = e, n.alt = "", n.draggable = !1, n.hidden = t > 0, n;
		});
		a.append(...o), i.append(a);
		let s = {
			el: i,
			body: a,
			frames: o,
			size: r,
			pos: [n.x, n.y],
			state: 0
		};
		return this.place(s, n.x, n.y), i.addEventListener("click", () => this.tapped(e, s)), this.el.append(i), this.shown.set(e, s), z.matches || a.animate([{
			opacity: 0,
			scale: "0.6"
		}, {
			opacity: 1,
			scale: "1"
		}], {
			duration: 360,
			easing: "cubic-bezier(0.34, 1.56, 0.64, 1)"
		}), s;
	}
	tapped(e, t) {
		let n = z.matches;
		if (e.kind === "roam") n || t.body.animate([
			{
				translate: "0 0",
				scale: "1 1"
			},
			{
				translate: "0 6px",
				scale: "1.12 0.86",
				offset: .15
			},
			{
				translate: "0 -70px",
				scale: "0.92 1.1",
				offset: .5
			},
			{
				translate: "0 0",
				scale: "1.08 0.92",
				offset: .85
			},
			{
				translate: "0 0",
				scale: "1 1"
			}
		], {
			duration: 620,
			easing: "ease-out"
		});
		else {
			if (t.state ^= 1, t.frames.length > 1) t.frames.forEach((e, n) => e.hidden = n !== t.state);
			else {
				let n = e.flip === "mirror" ? `scale(${t.state ? -1 : 1}, 1)` : `rotate(${t.state * 180}deg)`;
				t.frames[0].style.transform = n;
			}
			n || t.body.animate([
				{ scale: "1 1" },
				{
					scale: "1.14 0.88",
					offset: .25
				},
				{
					scale: "0.94 1.08",
					offset: .6
				},
				{ scale: "1 1" }
			], {
				duration: 420,
				easing: "ease-out"
			});
		}
		this.onTap({
			kind: e.kind,
			pos: t.pos
		});
	}
}, Ae = class {
	segs;
	base;
	el = document.createElement("div");
	shown;
	constructor(e, t) {
		this.segs = e, this.base = t, this.el.className = "stage-card", this.el.hidden = !0, this.el.setAttribute("aria-hidden", "true");
	}
	render(e) {
		let t = R(this.segs, e), n = t && e - t.start < we ? t : void 0;
		if (n === this.shown || (this.shown = n, this.el.hidden = !n, !n)) return;
		let r = [], i = n.image ? xe(n.image, this.base) : null;
		if (i) {
			let e = document.createElement("img");
			e.className = "stage-card-image", e.src = i, e.alt = "", r.push(e);
		}
		let a = document.createElement("div");
		a.className = "stage-card-text";
		let o = document.createElement("p");
		if (o.className = "stage-card-title", o.textContent = n.title, a.append(o), n.body) {
			let e = document.createElement("p");
			e.className = "stage-card-body", e.textContent = n.body, a.append(e);
		}
		if (n.source?.name) {
			let e = document.createElement("p");
			e.className = "stage-card-source", e.textContent = `出典 ${n.source.name}`, a.append(e);
		}
		r.push(a), this.el.replaceChildren(...r), z.matches || this.el.animate([{
			opacity: 0,
			translate: "0 -12px"
		}, {
			opacity: 1,
			translate: "0 0"
		}], {
			duration: 300,
			easing: "cubic-bezier(0.22, 1, 0.36, 1)"
		});
	}
}, U = D / 390, W = (e, t, n, r) => ({
	left: e * U,
	top: t * U,
	width: (n - e) * U,
	height: (r - t) * U
}), G = {
	ryopon: W(12, 207, 214, 467),
	mui: W(235, 327, 360, 467)
}, K = ["ryopon", "mui"], q = (e) => [
	e.left + e.width / 2,
	e.top + e.height - 4,
	e.width * .36
];
function je(e) {
	return K.map((t) => q(_(G[t], e[t].width, e[t].height)));
}
var Me = 4e3, Ne = 1400, Pe = 1600, J = 1200, Y = .75, Fe = 9, X = 1.6, Ie = [
	"！",
	"？",
	"♪"
], Le = [
	"（くすぐったい）",
	"（なあに？）",
	"（えへへ）",
	"（もう〜）"
], Re = 30, ze = {
	exclaim: "！",
	question: "？",
	sweat: "💦",
	sparkle: "✨",
	heart: "♥",
	gloom: "〰",
	idea: "💡",
	note: "♪"
}, Be = matchMedia("(prefers-reduced-motion: reduce)");
async function Ve(e, t) {
	let n = /* @__PURE__ */ new Map();
	if (!e.emotes) return n;
	let r = new URL(e.emotes, t);
	try {
		let e = await (await fetch(new URL("emotes.json", r))).json();
		for (let [t, i] of Object.entries(e)) n.set(t, new URL(i, r).href);
	} catch {
		return n;
	}
	return await Promise.all([...n.values()].map(ae)), n;
}
var Z = (e) => e[Math.floor(Math.random() * e.length)], He = class e {
	episode;
	base;
	chars;
	emoteImages;
	el = document.createElement("div");
	onPoke;
	onPropSound;
	propAttention;
	inner = document.createElement("div");
	pointer;
	background = document.createElement("img");
	procedural = h.create();
	shadows;
	emoteEls = {};
	emoteTracks = {};
	shownEmote = {};
	pokeMark = document.createElement("div");
	bubble = document.createElement("div");
	shownBubble = "";
	muiPokeUntil = 0;
	muiPokeText = "";
	noise = document.createElement("canvas");
	noiseWrap = document.createElement("div");
	tuning;
	customEl = document.createElement("div");
	custom;
	props;
	cards;
	overrides = {};
	static async create(t, n) {
		let [[r, i], a] = await Promise.all([Promise.all(K.map((e) => oe.load(new URL(t.characters[e], n), G[e]))), Ve(t, n)]);
		return new e(t, n, {
			ryopon: r,
			mui: i
		}, a);
	}
	constructor(e, t, n, r) {
		this.episode = e, this.base = t, this.chars = n, this.emoteImages = r, this.el.className = "stage";
		let i = this.inner;
		i.className = "stage-inner", this.background.className = "stage-bg", this.background.alt = "", this.background.draggable = !1, i.append(this.background), this.procedural && this.el.append(this.procedural.el), this.shadows = K.map((e) => q(n[e].box));
		for (let t of K) {
			let r = n[t];
			r.el.setAttribute("role", "button"), r.el.setAttribute("aria-label", t === "ryopon" ? "りょぽんをつつく" : "むいちゃんをつつく"), r.onPoke = () => this.poked(t), i.append(r.el);
			let a = document.createElement("div");
			a.className = "emote", a.style.left = `${r.emoteAt[0]}px`, a.style.top = `${r.emoteAt[1]}px`, this.emoteEls[t] = a, this.emoteTracks[t] = (e.tracks.emote ?? []).filter((e) => e.who === t), i.append(a);
		}
		let a = n.ryopon;
		this.pokeMark.className = "poke-mark", this.pokeMark.style.left = `${a.emoteAt[0] + 40}px`, this.pokeMark.style.top = `${a.emoteAt[1] + 60}px`, this.pokeMark.setAttribute("aria-hidden", "true");
		let o = n.mui.box;
		this.bubble.className = "bubble", this.bubble.style.right = `${D - Math.min(D - 24, o.left + o.width + 30)}px`, this.bubble.style.bottom = `${O - o.top + 16}px`, this.bubble.setAttribute("aria-hidden", "true"), this.customEl.className = "custom-layer", e.tracks.prop?.length && (this.props = new ke(e.tracks.prop, t, (e) => {
			let t = performance.now();
			this.propAttention = {
				pos: e.pos,
				until: t + Pe
			};
			let r = {
				ryopon: "smile",
				mui: "surprise"
			};
			for (let e of K) n[e].faceNames.includes(r[e]) && (this.overrides[e] = {
				face: r[e],
				until: t + J
			});
			this.onPropSound?.();
		}), i.append(this.props.el)), i.append(this.customEl, this.pokeMark, this.bubble), e.tracks.card?.length && (this.cards = new Ae(e.tracks.card, t), i.append(this.cards.el)), e.tracks.custom?.length && (this.custom = new fe(e.tracks.custom, {
			layer: this.customEl,
			base: t,
			faces: {
				ryopon: n.ryopon.faceNames,
				mui: n.mui.faceNames
			},
			face: (e, t, n) => {
				this.overrides[e] = {
					face: t,
					until: n
				};
			},
			sound: (e) => this.onPoke?.(e),
			clearFaces: () => {
				delete this.overrides.ryopon, delete this.overrides.mui;
			}
		})), this.el.append(i), this.noiseWrap.className = "static", this.noiseWrap.setAttribute("aria-hidden", "true"), this.noiseWrap.append(this.noise), this.el.append(this.noiseWrap), document.addEventListener("pointermove", this.track, { passive: !0 }), document.addEventListener("pointerdown", this.track, { passive: !0 });
	}
	track = (e) => {
		this.pointer = {
			x: e.clientX,
			y: e.clientY,
			at: performance.now()
		};
	};
	destroy() {
		document.removeEventListener("pointermove", this.track), document.removeEventListener("pointerdown", this.track), this.tuning && cancelAnimationFrame(this.tuning), this.custom?.destroy(), this.procedural?.destroy(), this.el.remove();
	}
	layout(e, t) {
		let n = Math.min(e / D, t / O), r = (e - D * n) / 2;
		this.inner.style.transform = `translate(${r}px, 0) scale(${n})`, this.noiseWrap.style.height = `${t}px`;
	}
	toStage(e, t) {
		let n = this.inner.getBoundingClientRect();
		if (n.width !== 0) return [(e - n.left) / n.width * D, (t - n.top) / n.height * O];
	}
	poked(e) {
		if (e === "ryopon") {
			let e = this.pokeMark;
			e.textContent = Z(Ie), e.classList.remove("show"), e.offsetWidth, e.classList.add("show");
		} else this.muiPokeText = Z(Le), this.muiPokeUntil = performance.now() + Ne;
		this.onPoke?.(e);
	}
	tune(e, t) {
		if (Be.matches) return;
		let n = e * 1e3, r = this.noiseWrap, i = this.noise, a = Math.max(1, Math.round(r.clientWidth / 2)), o = Math.max(1, Math.round(r.clientHeight / 2));
		(i.width !== a || i.height !== o) && (i.width = a, i.height = o);
		let s = i.getContext("2d");
		if (!s) return;
		let c = s.createImageData(a, o), l = new Uint32Array(c.data.buffer), u = () => {
			for (let e = 0; e < l.length; e++) {
				let t = Math.random() * 255 | 0;
				l[e] = 4278190080 | t << 16 | t << 8 | t;
			}
			s.putImageData(c, 0, 0);
		}, d = performance.now(), f = -Infinity;
		this.tuning && cancelAnimationFrame(this.tuning);
		let p = (e) => {
			let i = (e - d) / n;
			i >= 1 ? (r.style.opacity = "0", this.tuning = void 0) : (e - f >= Re && (f = e, u()), r.style.opacity = String(t * (i < .7 ? 1 : 1 - (i - .7) / .3)), this.tuning = requestAnimationFrame(p));
		};
		u(), r.style.opacity = String(t), this.tuning = requestAnimationFrame(p);
		let m = 6 * t + 2;
		this.inner.animate([
			{
				filter: "saturate(0.1)",
				translate: "0 0"
			},
			{
				filter: "saturate(0.4)",
				translate: `${-m}px 0`,
				offset: .3
			},
			{
				filter: "saturate(0.8)",
				translate: `${m}px 0`,
				offset: .65
			},
			{
				filter: "saturate(1)",
				translate: "0 0"
			}
		], {
			duration: Math.max(n * 1.6, 160),
			easing: "linear"
		});
	}
	lookTargets(e, t) {
		if (this.pointer && t - this.pointer.at < Me) {
			let e = this.toStage(this.pointer.x, this.pointer.y);
			if (e) return {
				ryopon: e,
				mui: e
			};
		}
		if (this.propAttention && t < this.propAttention.until) {
			let e = this.propAttention.pos;
			return {
				ryopon: e,
				mui: e
			};
		}
		let n = R(this.episode.tracks.subtitle, e)?.who, r = (e) => this.chars[e === "ryopon" ? "mui" : "ryopon"].faceCenter, i = this.props?.roamingAt, a = (e) => {
			if (!i) return r(e);
			let t = r(e);
			return [t[0] + (i[0] - t[0]) * Y, t[1] + (i[1] - t[1]) * Y];
		}, o = i !== void 0 && e % Fe < X;
		return n === "ryopon" ? {
			ryopon: o ? i : void 0,
			mui: a("mui")
		} : n === "mui" ? {
			ryopon: a("ryopon"),
			mui: o ? i : void 0
		} : {
			ryopon: a("ryopon"),
			mui: a("mui")
		};
	}
	render(e, t, n = !0) {
		let r = this.episode.tracks;
		this.custom?.render(e, n), this.props?.render(e), this.cards?.render(e);
		let i = (e) => {
			let n = this.overrides[e];
			return n && t < n.until ? n.face : void 0;
		}, a = this.lookTargets(e, t), o = r.scene ?? [], s = R(o, e) ?? [...o].reverse().find((t) => t.start <= e), c = this.procedural, l = c && !c.lost ? s?.procedural : void 0;
		c && (c.el.hidden = !l), c && l && (c.set(l, this.episode.date, this.shadows), c.render(this.inner.getBoundingClientRect(), t));
		let u = !l && s?.background ? new URL(s.background, this.base).href : "";
		this.background.dataset.url !== u && (this.background.dataset.url = u, u && (this.background.src = u), this.background.hidden = !u), this.chars.ryopon.render({
			face: i("ryopon") ?? R(r.ryoponFace, e)?.face ?? "neutral",
			pose: R(r.ryoponPose, e)?.pose ?? "default",
			mouth: R(r.ryoponMouth, e)?.shape ?? "closed",
			lookAt: a.ryopon
		}, t), this.chars.mui.render({
			face: i("mui") ?? R(r.muiFace, e)?.face ?? "neutral",
			pose: R(r.muiPose, e)?.pose ?? "default",
			mouth: "closed",
			lookAt: a.mui
		}, t);
		for (let t of K) {
			let n = R(this.emoteTracks[t], e);
			if (n === this.shownEmote[t]) continue;
			this.shownEmote[t] = n;
			let r = this.emoteEls[t];
			if (r.classList.remove("show"), n) {
				let e = this.emoteImages.get(n.symbol);
				if (e) {
					let t = document.createElement("img");
					t.src = e, t.alt = "", t.draggable = !1, r.replaceChildren(t);
				} else r.textContent = ze[n.symbol] ?? n.symbol;
				r.offsetWidth, r.classList.add("show");
			}
		}
		let d = t < this.muiPokeUntil ? this.muiPokeText : "";
		d !== this.shownBubble && (this.shownBubble = d, this.bubble.classList.remove("show"), d && (this.bubble.textContent = d, this.bubble.offsetWidth, this.bubble.classList.add("show")));
	}
};
function Ue(e) {
	let t = e.trim();
	return t.startsWith("（") && t.endsWith("）") ? t : `（${t}）`;
}
// src/engine/player.ts
var Q;
function We() {
	return Q || (Q = new CSSStyleSheet(), Q.replaceSync(r)), Q;
}
var Ge = 1, Ke = (e) => {
	let t = e.composedPath()[0];
	return t instanceof Element ? t : null;
}, qe = Symbol.for("tani-radio.audio-owner"), Je = Symbol.for("tani-radio.session-owner"), Ye = (e) => e[qe], Xe = globalThis, Ze = {
	op: "OP",
	intro: "紹介",
	news: "ニュース",
	trivia: "雑学",
	otayori: "おたより",
	ed: "ED"
}, Qe = {
	ryopon: "りょぽん",
	mui: "むい"
}, $e = [
	1,
	1.5,
	2
], et = .038, tt = 1.5, nt = "番組の台本と声は、AIと合成音声で作っています。内容が正しいとは限りません。", rt = "tani-radio:volume";
function it() {
	if (!matchMedia("(hover: hover) and (pointer: fine)").matches || /iPhone|iPad|iPod/.test(navigator.userAgent) || /Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1) return !1;
	try {
		let e = new Audio();
		return e.volume = .5, Math.abs(e.volume - .5) < .01;
	} catch {
		return !1;
	}
}
function at() {
	try {
		let e = localStorage.getItem(rt), t = e === null ? NaN : Number(e);
		return t >= 0 && t <= 1 ? t : void 0;
	} catch {
		return;
	}
}
function ot(e) {
	try {
		localStorage.setItem(rt, String(Math.round(e * 100) / 100));
	} catch {}
}
function st(e, t) {
	if (!e) return;
	let n;
	for (let r of e) {
		if (r.start > t) break;
		n = r;
	}
	return n;
}
async function $(e, t, r) {
	if (e.schema !== Ge) throw Error(`対応していない形式です（schema ${e.schema}）`);
	let a = e.duration, o = r.audio;
	o.pause();
	let s = Symbol(e.date);
	o[qe] = s, o.src = new URL(e.audio, t).href, o.playbackRate = 1;
	let c = await He.create(e, t), l = be(e.date), u = [() => c.destroy()], d = e.chapters, f = (e) => d[e].short ?? Ze[d[e].id] ?? d[e].title, p = (e) => [e === 0 ? 0 : d[e].start, d[e + 1]?.start ?? a], m = d.flatMap((e, t) => {
		let n = e.items ?? [], r = [];
		return (n.length === 0 || n[0].start > e.start + .05) && r.push({
			chapter: t,
			item: -1,
			start: e.start,
			title: e.title
		}), n.forEach((e, n) => r.push({
			chapter: t,
			item: n,
			start: e.start,
			title: e.title
		})), r;
	}), h = (e) => {
		let t = 0;
		return m.forEach((n, r) => {
			n.start <= e + .01 && (t = r);
		}), t;
	}, g = () => {
		try {
			let t = Number(localStorage.getItem(i(e.date)));
			return t > 5 && t < a * .97 ? t : 0;
		} catch {
			return 0;
		}
	}, _ = 0, v = (t) => {
		_ = t;
		try {
			localStorage.setItem(i(e.date), String(Math.floor(t)));
		} catch {}
	}, y = N("header", "head glass"), b = N("div", "head-text");
	b.append(N("p", "head-title", e.title), N("p", "head-meta", e.number ? `第${e.number}回・${l}` : l));
	let x = F("menu", "メニュー", "btn-glass");
	x.addEventListener("click", () => r.openMenu());
	let S = F("down", "アーカイブへ戻る", "btn-glass");
	S.addEventListener("click", () => r.close());
	let ee = N("div", "head-keys");
	ee.append(x, S), y.append(b, ee);
	let C = N("div", "say"), te = N("span", "say-tag"), w = N("p", "say-text"), ne = N("span"), re = N("span", "say-rest");
	w.append(ne, re);
	let ie = N("span", "say-next", "▼", { "aria-hidden": "true" }), T = N("p", "visually-hidden", "", { "aria-live": "polite" });
	C.append(te, w, ie, T);
	let E = N("button", "topic", "", {
		type: "button",
		"aria-label": "番組表を開く"
	}), ae = N("span", "topic-tag"), oe = N("span", "topic-title"), D = N("span", "topic-text");
	D.append(ae, oe), E.append(D, P("list"));
	let O = N("a", "topic-source", "", {
		target: "_blank",
		rel: "noopener noreferrer"
	});
	O.append(N("span", "", "出典"), P("external")), O.hidden = !0;
	let se = N("div", "topic-row");
	se.append(E, O);
	let k = N("div", "bar", "", {
		role: "slider",
		tabindex: "0",
		"aria-label": "再生位置",
		"aria-valuemin": "0",
		"aria-valuemax": String(Math.round(a))
	}), A = N("div", "bar-segs"), ce = N("div", "bar-labels", "", { "aria-hidden": "true" }), le = d.map((e, t) => {
		let [n, r] = p(t), i = N("div", "seg");
		i.style.flexGrow = String(Math.max(r - n, .001));
		let a = N("div", "seg-fill");
		i.append(a);
		for (let t of e.items ?? []) {
			if (t.start <= n + .05) continue;
			let e = N("i", "seg-tick");
			e.style.left = `${(t.start - n) / (r - n) * 100}%`, i.append(e);
		}
		A.append(i);
		let o = N("span", "bar-label", f(t));
		return o.style.flexGrow = i.style.flexGrow, ce.append(o), {
			seg: i,
			fill: a,
			label: o
		};
	}), ue = N("div", "bar-knob"), j = N("span", "bar-time", "", { "aria-hidden": "true" });
	A.append(ue, j), k.append(A);
	let de = [], fe = () => {
		de = le.map(({ seg: e }) => ({
			left: e.offsetLeft,
			width: e.offsetWidth
		}));
	}, pe = (e) => {
		let t = d.findIndex((t, n) => e < p(n)[1]), n = t < 0 ? d.length - 1 : t, [r, i] = p(n), a = de[n];
		return a ? a.left + Math.min(Math.max((e - r) / (i - r), 0), 1) * a.width : 0;
	}, ge = (e) => {
		for (let t = 0; t < d.length; t++) {
			let n = de[t], [r, i] = p(t);
			if (e < n.left + n.width || t === d.length - 1) {
				let t = (e - n.left) / n.width;
				return r + (t * n.width >= n.width - 2 ? 1 : Math.max(t, 0)) * (i - r);
			}
		}
		return 0;
	}, ve = N("div", "keys"), ye = F("prev", "前の話題", "btn-glass btn-step"), L = F("play", "再生", "btn-play"), R = F("next", "次の話題", "btn-glass btn-step"), we = N("div", "keys-center");
	we.append(ye, L, R);
	let z = N("button", "btn btn-glass btn-speed", "1x", {
		type: "button",
		"aria-label": "再生速度 1倍",
		title: "再生速度"
	}), Te = N("div", "keys-lead"), B = N("div", "keys-side");
	if (it()) {
		let e = F("volume", "音量", "btn-glass btn-volume");
		e.setAttribute("aria-expanded", "false");
		let t = N("div", "volume-pop glass", "", {
			role: "group",
			"aria-label": "音量"
		});
		t.hidden = !0;
		let n = F("volume", "消音", "btn-volume-mute"), r = N("input", "volume-slider", "", {
			type: "range",
			min: "0",
			max: "100",
			step: "1",
			"aria-label": "音量"
		});
		t.append(n, r);
		let i = () => {
			let t = o.muted ? 0 : o.volume, i = t === 0 ? "volumeOff" : t < .5 ? "volumeLow" : "volume";
			e.replaceChildren(P(i)), n.replaceChildren(P(t === 0 ? "volumeOff" : "volume")), n.setAttribute("aria-label", o.muted ? "消音を解除" : "消音"), r.value = String(Math.round(t * 100)), r.style.setProperty("--fill", `${Math.round(t * 100)}%`);
		}, a = at();
		a !== void 0 && (o.volume = a), i(), r.addEventListener("input", () => {
			o.volume = Number(r.value) / 100, o.muted = !1, ot(o.volume);
		}), n.addEventListener("click", () => {
			o.muted || o.volume === 0 ? (o.muted = !1, o.volume === 0 && (o.volume = .5), ot(o.volume)) : o.muted = !0;
		}), o.addEventListener("volumechange", i), u.push(() => o.removeEventListener("volumechange", i));
		let s = () => {
			t.hidden = !0, e.setAttribute("aria-expanded", "false");
		};
		e.addEventListener("click", () => {
			t.hidden = !t.hidden, e.setAttribute("aria-expanded", String(!t.hidden)), t.hidden || r.focus();
		});
		let c = (n) => {
			let r = Ke(n);
			!t.hidden && !(r && (t.contains(r) || e.contains(r))) && s();
		}, l = (n) => {
			n.key === "Escape" && !t.hidden && (s(), e.focus());
		};
		document.addEventListener("pointerdown", c), document.addEventListener("keydown", l), u.push(() => {
			document.removeEventListener("pointerdown", c), document.removeEventListener("keydown", l);
		});
		let d = N("div", "volume");
		d.append(t, e), Te.append(d);
	}
	B.append(z), ve.append(Te, we, B);
	let Ee = N("div", "track");
	Ee.append(k, ce);
	let V = N("section", "panel", "", { "aria-label": "操作盤" });
	V.append(C, se, Ee, ve);
	let De = m.map((t) => {
		if (t.item < 0) return;
		let n = (e.tracks.card ?? []).find((e) => Math.abs(e.start - t.start) < .05), r = n?.source && xe(n.source.url);
		return n?.source && r ? {
			name: n.source.name,
			url: r
		} : void 0;
	}), H = N("div", "ending", "", {
		role: "region",
		"aria-label": "今日の放送のまとめ"
	});
	H.hidden = !0;
	let Oe = N("div", "ending-card glass"), ke = N("div", "ending-list");
	m.forEach((e, t) => {
		let n = d[e.chapter].id;
		if (n === "op" || n === "ed" || e.item < 0 && (d[e.chapter].items?.length ?? 0) > 0) return;
		let r = N("div", "ending-row"), i = N("button", "ending-jump", "", { type: "button" });
		i.append(N("span", "ending-tag", f(e.chapter)), N("span", "ending-title", e.title), N("span", "ending-time", I(e.start))), i.addEventListener("click", () => {
			Q(e.start, .12, .3), o.play().catch(() => {});
		}), r.append(i);
		let a = De[t];
		a && r.append(Se(`出典 ${a.name}`, a.url, "ending-source")), ke.append(r);
	});
	let Ae = N("button", "btn btn-pill btn-pill-dark", "次の回", { type: "button" });
	Ae.addEventListener("click", () => r.next());
	let U = N("div", "ending-keys"), W = r.openLetter;
	if (W) {
		let t = N("button", "btn btn-pill", "おたより", { type: "button" });
		t.addEventListener("click", () => W(e)), U.append(t);
	}
	U.append(Ae), Oe.append(N("p", "ending-heading", "今日の放送"), ke, U), H.append(Oe);
	let G = Ce(`番組表・${l}`), K = [], q = [], je = N("div", "prog"), Me = (e, t, n) => {
		let r = N("button", `prog-row ${n}`, "", { type: "button" });
		return r.append(N("span", "prog-title", e), N("span", "prog-time", I(t))), r.addEventListener("click", () => {
			G.close(), Q(t, .12, .3), o.paused && o.play().catch(() => {});
		}), r;
	};
	d.forEach((t, n) => {
		let r = t.items ?? [], i = Me(t.title, t.start, "prog-chapter");
		je.append(i), K.push(i);
		let a = r.length === 1 && Math.abs(r[0].start - t.start) < .05;
		m.forEach((e, t) => {
			e.chapter === n && (e.item === -1 || a) && (q[t] = i);
		}), a || r.forEach((t, r) => {
			let i = Me(t.title, t.start, "prog-item"), a = N("div", "prog-item-wrap");
			a.append(i);
			let o = (e.tracks.card ?? []).find((e) => Math.abs(e.start - t.start) < .05), s = o?.source && xe(o.source.url);
			o?.source && s && a.append(Se(`出典 ${o.source.name}`, s, "prog-source")), je.append(a), K.push(i);
			let c = m.findIndex((e) => e.chapter === n && e.item === r);
			c >= 0 && (q[c] = i);
		});
	});
	let Ne = N("p", "sheet-note", `${nt} `), Pe = N("button", "link", "免責事項とクレジット", { type: "button" });
	if (Pe.addEventListener("click", () => {
		G.close(), r.openLegal(e);
	}), Ne.append(Pe), G.body.append(je), W) {
		let t = N("button", "btn btn-wide", "この回におたよりを送る", { type: "button" });
		t.addEventListener("click", () => {
			G.close(), W(e);
		}), G.body.append(t);
	}
	G.body.append(Ne);
	let J = N("div", "player", "", {
		role: "region",
		"aria-label": "番組"
	}), Y = N("div", "start-prompt", "", {
		role: "dialog",
		"aria-modal": "true",
		"aria-label": "再生をはじめる"
	});
	Y.hidden = !0;
	let Fe = N("div", "start-card glass"), X = N("button", "start-play", "", { type: "button" });
	X.append(P("play"), N("span", "", "再生する")), Fe.append(N("p", "start-meta", e.number ? `第${e.number}回・${l}` : l), N("p", "start-title", e.title), X), Y.append(Fe);
	let Ie = () => {
		Y.hidden = !0;
	}, Le = () => {
		Y.hidden = !1, requestAnimationFrame(() => X.focus({ preventScroll: !0 }));
	};
	X.addEventListener("click", () => {
		Ie(), o.play().catch(() => {});
	}), o.addEventListener("play", Ie), u.push(() => o.removeEventListener("play", Ie)), J.append(c.el, y, H, V, G.dialog, Y);
	let Re = N("div"), ze = Re.attachShadow({ mode: "open" });
	ze.adoptedStyleSheets = [We()], ze.append(J);
	let Be = () => {
		J.isConnected && (c.layout(J.clientWidth, V.offsetTop), J.style.setProperty("--panel-h", `${V.offsetHeight}px`), fe());
	}, Ve = new ResizeObserver(Be);
	Ve.observe(J), Ve.observe(V), u.push(() => Ve.disconnect());
	function Z(e) {
		o.currentTime = Math.min(Math.max(e, 0), a - .05);
	}
	function Q(e, t, n) {
		let r = pe(o.currentTime);
		if (Z(e), c.tune(t, n), !M()) {
			let t = r - pe(e);
			ue.animate([{ translate: `${t}px 0` }, { translate: "0 0" }], {
				duration: 220,
				easing: he
			});
		}
	}
	let rt = () => {
		o.paused ? o.play().catch(() => {}) : o.pause();
	}, $ = (e) => {
		let t = o.currentTime, n = h(t);
		e > 0 ? n + 1 < m.length && Q(m[n + 1].start, .12, .3) : t - m[n].start >= tt ? Q(m[n].start, .12, .3) : Q(n === 0 ? 0 : m[n - 1].start, .12, .3);
	}, ct = (e) => {
		let t = o.currentTime, n = d.map((e) => e.start);
		Z((e > 0 ? n.find((e) => e > t + .5) : [...n].reverse().find((e) => e < t - 2)) ?? (e > 0 ? a : 0));
	};
	L.addEventListener("click", rt), ye.addEventListener("click", () => $(-1)), R.addEventListener("click", () => $(1)), z.addEventListener("click", () => {
		let e = $e[($e.indexOf(o.playbackRate) + 1) % $e.length] ?? 1;
		o.playbackRate = e, z.textContent = `${e}x`, z.setAttribute("aria-label", `再生速度 ${e}倍`);
	}), E.addEventListener("click", () => G.open());
	let lt = !1, ut = (e) => {
		let t = A.getBoundingClientRect();
		Z(ge(e.clientX - t.left));
	};
	k.addEventListener("pointerdown", (e) => {
		lt = !0, k.classList.add("scrubbing"), k.setPointerCapture(e.pointerId), ut(e);
	}), k.addEventListener("pointermove", (e) => {
		lt && ut(e);
	});
	let dt = () => {
		lt && (lt = !1, k.classList.remove("scrubbing"), c.tune(.1, .22));
	};
	k.addEventListener("pointerup", dt), k.addEventListener("pointercancel", dt), k.addEventListener("keydown", (e) => {
		(e.key === "ArrowLeft" || e.key === "ArrowRight") && (e.preventDefault(), Z(o.currentTime + (e.key === "ArrowLeft" ? -5 : 5)));
	});
	let ft = (e) => {
		Ke(e)?.closest("input, textarea, button, a, dialog, [role=\"slider\"]") || document.querySelector("dialog[open]") || ze.querySelector("dialog[open]") || (e.key === " " ? (e.preventDefault(), rt()) : e.key === "ArrowLeft" ? $(-1) : e.key === "ArrowRight" && $(1));
	};
	if (document.addEventListener("keydown", ft), u.push(() => document.removeEventListener("keydown", ft)), "mediaSession" in navigator) {
		let t = navigator.mediaSession, n = [192, 512].map((e) => ({
			src: new URL(`/icon-${e}.png`, location.href).href,
			sizes: `${e}x${e}`,
			type: "image/png"
		}));
		t.metadata = new MediaMetadata({
			title: e.title,
			artist: _e,
			album: e.number ? `第${e.number}回・${l}` : l,
			artwork: n
		});
		let r = [
			["play", () => void o.play().catch(() => {})],
			["pause", () => o.pause()],
			["seekbackward", (e) => Z(o.currentTime - (e.seekOffset ?? 10))],
			["seekforward", (e) => Z(o.currentTime + (e.seekOffset ?? 10))],
			["seekto", (e) => Z(e.seekTime ?? o.currentTime)],
			["previoustrack", () => ct(-1)],
			["nexttrack", () => ct(1)]
		], i = (e) => {
			for (let [n, i] of r) try {
				t.setActionHandler(n, e ? i : null);
			} catch {}
		};
		i(!0);
		let s = () => {
			t.playbackState = o.paused ? "paused" : "playing";
			try {
				t.setPositionState?.({
					duration: a,
					playbackRate: o.playbackRate,
					position: Math.min(Math.max(o.currentTime, 0), a)
				});
			} catch {}
		}, c = [
			"play",
			"pause",
			"seeked",
			"ratechange",
			"loadedmetadata"
		];
		for (let e of c) o.addEventListener(e, s);
		let d = Symbol(e.date);
		Xe[Je] = d, u.push(() => {
			for (let e of c) o.removeEventListener(e, s);
			Xe[Je] === d && (Xe[Je] = void 0, i(!1), t.metadata = null, t.playbackState = "none");
		});
	}
	let pt, mt = (e) => {
		try {
			pt ??= new AudioContext(), n(pt, e, void 0, o.muted ? 0 : o.volume);
		} catch {}
	};
	c.onPropSound = () => mt("prop"), c.onPoke = (e) => mt(e), u.push(() => void pt?.close().catch(() => {}));
	let ht = "";
	try {
		ht = decodeURIComponent(location.hash.slice(1));
	} catch {
		ht = "";
	}
	let gt = m.find((e) => (e.item < 0 ? d[e.chapter].id : `${d[e.chapter].id}-${e.item + 1}`) === ht), _t = d.find((e) => e.id === ht);
	Z(gt?.start ?? _t?.start ?? g()), r.autoplay && o.play().catch((e) => {
		e instanceof DOMException && e.name === "NotAllowedError" && Ye(o) === s && Le();
	});
	let vt = null, yt = -1, bt = -1, xt = -1, St = -1, Ct, wt, Tt = -1, Et = 0, Dt = !1, Ot = (e) => e.who === "mui" ? Ue(e.text) : e.text;
	function kt(e) {
		C.className = e ? `say who-${e.who}` : "say", te.textContent = e ? Qe[e.who] : "", te.hidden = !e, T.textContent = e ? `${Qe[e.who]}「${Ot(e)}」` : "", e && !M() && C.animate([
			{ scale: "0.97" },
			{
				scale: "1.012",
				offset: .55
			},
			{ scale: "1" }
		], {
			duration: 280,
			easing: he
		});
	}
	function At() {
		if (Et = requestAnimationFrame(At), !J.isConnected || Ye(o) !== s) return;
		Dt || (Dt = !0, Be());
		let t = o.currentTime, n = performance.now();
		c.render(t, n, !o.paused);
		let r = st(e.tracks.subtitle, t);
		r !== vt && (vt = r, yt = -1, kt(r));
		let i = r ? Ot(r) : "", l = M() || !r ? i.length : Math.min(i.length, Math.floor((t - r.start) / et) + 1);
		if (l !== yt) {
			let e = yt < 0;
			yt = l, ne.textContent = i.slice(0, l), re.textContent = i.slice(l), C.classList.toggle("done", !!r && l >= i.length), e && (w.classList.remove("long"), w.scrollHeight > w.clientHeight + 1 && w.classList.add("long"));
		}
		let u = h(t);
		if (u !== bt) {
			let e = bt < 0;
			bt = u;
			let t = m[u], n = d[t.chapter].items ?? [];
			ae.textContent = n.length >= 2 && t.item >= 0 ? `${f(t.chapter)} ${t.item + 1}/${n.length}` : f(t.chapter), oe.textContent = t.title, !e && !M() && D.animate([{
				translate: "28px 0",
				opacity: 0
			}, {
				translate: "0 0",
				opacity: 1
			}], {
				duration: 200,
				easing: me
			});
			let r = De[u];
			O.hidden = !r, r && (O.href = r.url, O.title = `出典 ${r.name}`, O.setAttribute("aria-label", `出典 ${r.name} を新しいタブで開く`)), K.forEach((e) => e.removeAttribute("aria-current")), q[u]?.setAttribute("aria-current", "true"), R.disabled = u >= m.length - 1;
		}
		let g = m[u].chapter;
		le.forEach(({ seg: e, fill: n, label: r }, i) => {
			if ((i === g || xt !== g) && (e.className = i < g ? "seg done" : i === g ? "seg now" : "seg", r.classList.toggle("now", i === g), i === g)) {
				let [e, r] = p(i);
				n.style.transform = `scaleX(${Math.min(Math.max((t - e) / (r - e), 0), 1).toFixed(4)})`;
			}
		}), xt = g;
		let y = pe(t);
		if (Math.abs(y - Tt) > .2) {
			Tt = y, ue.style.left = `${y.toFixed(1)}px`;
			let e = j.offsetWidth / 2, t = A.clientWidth;
			j.style.left = `${Math.min(Math.max(y, e), Math.max(t - e, e)).toFixed(1)}px`;
		}
		let b = Math.floor(t);
		if (b !== St && (St = b, j.textContent = `${I(t)} / ${I(a)}`, k.setAttribute("aria-valuenow", String(b)), k.setAttribute("aria-valuetext", `${I(t)}、全体 ${I(a)}`)), o.paused !== Ct) {
			Ct = o.paused, L.replaceChildren(P(o.paused ? "play" : "pause"));
			let e = o.paused ? "再生" : "一時停止";
			L.setAttribute("aria-label", e), L.title = e;
		}
		let x = o.ended || t >= a - .25;
		x !== wt && (wt = x, H.hidden = !x), (Math.abs(t - _) >= 5 || x && _ < a - 1) && v(x ? a : t);
	}
	return Et = requestAnimationFrame(At), u.push(() => cancelAnimationFrame(Et)), {
		el: Re,
		episode: e,
		tune: (e, t) => c.tune(e, t),
		blocksGesture: (e) => e.some((e) => e instanceof Element && e.matches(".bar, .panel button, .panel a, .ending-list")),
		hasModal: () => !!ze.querySelector("dialog[open]"),
		destroy: () => {
			Ye(o) === s && (o.currentTime > 0 && v(o.currentTime >= a - .25 ? a : o.currentTime), o.pause());
			for (let e of u) e();
			G.dialog.open && G.dialog.close(), Re.remove();
		}
	};
}
// src/engine/index.ts
var ct = 1;
export { ct as ENGINE_API, h as ProceduralBackground, $ as mountPlayer, je as shadowsFor };
