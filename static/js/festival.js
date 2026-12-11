/* 节日背景动画：按北京时间自动播放。预览：网址后加 ?festival=christmas */
(function () {
  'use strict';

  // type: fall=飘落, rise=上升, firework=烟花
  var FESTIVALS = {
    newyear:   { type: 'firework' },
    spring:    { type: 'firework', extra: ['🧧', '🏮'] },
    lantern:   { type: 'rise', icons: ['🏮'], count: 14 },
    qixi:      { type: 'rise', icons: ['✨', '💫'], count: 25 },
    dragon:    { type: 'fall', icons: ['🍃'], count: 22 },
    midautumn: { type: 'fall', icons: ['🌼', '✨'], count: 24, moon: true },
    national:  { type: 'firework' },
    halloween: { type: 'fall', icons: ['🎃', '🦇', '👻'], count: 16 },
    dongzhi:   { type: 'fall', icons: ['❄'], count: 30 },
    christmas: { type: 'fall', icons: ['❄', '❄', '❄', '❄', '🎄'], count: 45 }
  };

  var DAY = 86400000;

  // 北京时间的公历月日
  function solar(date) {
    var d = new Date(date.getTime() + 8 * 3600000);
    return { m: d.getUTCMonth() + 1, d: d.getUTCDate() };
  }

  // 农历月日（浏览器内置）；闰月或不支持时返回 null
  function lunar(date) {
    try {
      var f = new Intl.DateTimeFormat('en-US-u-ca-chinese',
        { month: 'numeric', day: 'numeric', timeZone: 'Asia/Shanghai' });
      if (f.resolvedOptions().calendar !== 'chinese') return null;
      var r = {};
      f.formatToParts(date).forEach(function (p) { r[p.type] = p.value; });
      if (!/^\d+$/.test(r.month)) return null;
      return { m: Number(r.month), d: Number(r.day) };
    } catch (e) { return null; }
  }

  function detect(now) {
    var s = solar(now), l = lunar(now), next = lunar(new Date(now.getTime() + DAY));
    // 农历节日优先
    if (next && next.m === 1 && next.d === 1) return 'spring';           // 除夕
    if (l) {
      if (l.m === 1 && l.d <= 7) return 'spring';
      if (l.m === 1 && l.d === 15) return 'lantern';
      if (l.m === 5 && l.d === 5) return 'dragon';
      if (l.m === 7 && l.d === 7) return 'qixi';
      if (l.m === 8 && l.d >= 14 && l.d <= 16) return 'midautumn';
    }
    if ((s.m === 12 && s.d === 31) || (s.m === 1 && s.d <= 3)) return 'newyear';
    if (s.m === 10 && s.d <= 7) return 'national';
    if (s.m === 10 && s.d === 31) return 'halloween';
    if (s.m === 12 && (s.d === 21 || s.d === 22)) return 'dongzhi';      // 冬至按日期近似
    if (s.m === 12 && s.d >= 23 && s.d <= 26) return 'christmas';
    return null;
  }

  var query = new URLSearchParams(location.search).get('festival');
  var name = query || detect(new Date());
  if (!Object.prototype.hasOwnProperty.call(FESTIVALS, name)) return;
  if (!query && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var cfg = FESTIVALS[name];
  var canvas = document.createElement('canvas');
  var ctx = canvas.getContext('2d');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:999';
  document.body.appendChild(canvas);

  var W, H;
  function resize() {
    var r = window.devicePixelRatio || 1;
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = W * r; canvas.height = H * r;
    ctx.setTransform(r, 0, 0, r, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  function rand(a, b) { return a + Math.random() * (b - a); }

  function particle(icons, anywhere, rise) {
    return {
      icon: icons[Math.floor(Math.random() * icons.length)],
      x: rand(0, W),
      y: anywhere ? rand(0, H) : (rise ? H + 30 : -30),
      v: rand(20, 55) * (rise ? -1 : 1),
      size: rand(10, 22),
      phase: rand(0, 6.28),
      alpha: rand(0.35, 0.75)
    };
  }

  var icons = cfg.icons || cfg.extra || [];
  var count = cfg.count || (cfg.extra ? 10 : 0);
  if (W < 600) count = Math.ceil(count / 2);
  var items = [];
  for (var i = 0; i < count; i++) items.push(particle(icons, true, cfg.type === 'rise'));

  var sparks = [], wait = 0;
  function explode() {
    // 尽量在两侧绽放，少挡正文
    var x = Math.random() < 0.5 ? rand(0.05, 0.28) * W : rand(0.72, 0.95) * W;
    var y = rand(0.12, 0.5) * H, hue = rand(0, 360);
    if (name === 'spring') hue = rand(0, 45);
    for (var i = 0; i < 48; i++) {
      var a = i / 48 * 6.283, p = rand(40, 130);
      sparks.push({ x: x, y: y, vx: Math.cos(a) * p, vy: Math.sin(a) * p, life: 1, hue: hue });
    }
  }

  var last = 0;
  function frame(t) {
    var dt = Math.min((t - last) / 1000, 0.05); last = t;
    ctx.clearRect(0, 0, W, H);

    if (cfg.moon) {
      ctx.save();
      ctx.shadowColor = '#ffe9a8'; ctx.shadowBlur = 40;
      ctx.fillStyle = 'rgba(255,233,168,0.85)';
      ctx.beginPath(); ctx.arc(W * 0.86, 140, 34, 0, 6.283); ctx.fill();
      ctx.restore();
    }

    items.forEach(function (p, i) {
      p.y += p.v * dt;
      p.phase += dt;
      if (p.y > H + 40 || p.y < -40) p = items[i] = particle(icons, false, p.v < 0);
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = '#9cc4ff';   // 雪花颜色，深浅主题都看得见
      ctx.font = p.size + 'px sans-serif';
      ctx.fillText(p.icon, p.x + Math.sin(p.phase) * 18, p.y);
    });

    if (cfg.type === 'firework') {
      wait -= dt;
      if (wait <= 0) { explode(); wait = rand(0.8, 2.2); }
      sparks = sparks.filter(function (s) { return (s.life -= dt * 0.7) > 0; });
      sparks.forEach(function (s) {
        s.vy += 50 * dt; s.x += s.vx * dt; s.y += s.vy * dt;
        ctx.globalAlpha = s.life;
        ctx.fillStyle = 'hsl(' + s.hue + ',90%,60%)';
        ctx.fillRect(s.x, s.y, 2.5, 2.5);
      });
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();