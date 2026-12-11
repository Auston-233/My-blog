/* 节日背景动画：按北京时间自动播放。预览：网址后加 ?festival=christmas */
(function () {
  'use strict';

  // type: fall=飘落, rise=上升, firework=烟花
  var FESTIVALS = {
    newyear:   { type: 'firework' },
    spring:    { type: 'firework', extra: ['🎆', '🧨', '🎇', '🧧'], count: 22 },
    lantern:   { type: 'rise', icons: ['🏮'], count: 14 },
    qixi:      { type: 'rise', icons: ['✨', '💫'], count: 25 },
    dragon:    { type: 'fall', icons: ['🍃'], count: 22 },
    midautumn: { type: 'fall', icons: ['🌼', '✨'], count: 24, moon: true },
    national:  { type: 'firework' },
    halloween: { type: 'fall', icons: ['🎃', '🦇', '👻'], count: 16 },
    dongzhi:   { type: 'fall', icons: ['❄'], count: 30 },
    christmas: { type: 'fall', icons: ['🎁', '🎗', '❄', '✨', '🎄'], count: 45 }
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

  var clock = 0;
  function emoji(ch, x, y, size) {
    ctx.fillStyle = '#fff'; ctx.font = size + 'px sans-serif';
    ctx.fillText(ch, x, y);
  }
  function oval(x, y, rx, ry, color) {
    ctx.fillStyle = color; ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, 6.283); ctx.fill();
  }

  // 圣诞老人坐雪橇，驯鹿在前面拉，从右向左飞过
  function santa() {
    var k = W < 600 ? 0.6 : 1, span = W + 400 * k;
    var x = W - (clock * 110) % span, y = 150 + Math.sin(clock * 2) * 18;
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
    ctx.strokeStyle = '#c9a063'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(30, -8); ctx.lineTo(220, -4); ctx.stroke();
    for (var i = 0; i < 3; i++) emoji('🦌', i * 62, Math.sin(clock * 8 + i) * 6, 46);
    emoji('🎅', 222, -20, 42);
    emoji('🛷', 210, 14, 66);
    emoji('🎁', 262, -12, 30);
    for (var j = 0; j < 6; j++) emoji('✨', 290 + j * 18, Math.sin(clock * 6 + j) * 10, 14 - j);
    ctx.restore();
  }

  function couplet(text, x, y) {
    ctx.fillStyle = '#c8161d'; ctx.fillRect(x - 24, y, 48, text.length * 40 + 20);
    ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 30px serif'; ctx.textAlign = 'center';
    for (var i = 0; i < text.length; i++) ctx.fillText(text[i], x, y + 40 + i * 40);
    ctx.textAlign = 'start';
  }

  // 鞭炮：从下往上一节节炸完，再重新挂一串
  function crackers(x, offset) {
    var left = 14 - Math.floor(((clock + offset) * 3) % 15);
    ctx.fillStyle = '#c9a063'; ctx.fillRect(x - 1, 0, 2, 30 + left * 13);
    for (var i = 0; i < left; i++) {
      ctx.fillStyle = '#e0261c';
      ctx.fillRect(x + (i % 2 ? 2 : -12), 30 + i * 13, 10, 22);
      ctx.fillStyle = '#ffd76a';
      ctx.fillRect(x + (i % 2 ? 2 : -12), 30 + i * 13, 10, 3);
    }
    if (left > 0) emoji('💥', x - 14 + rand(-5, 5), 62 + left * 13, rand(18, 30));
  }

  function caishen() {
    var k = W < 600 ? 0.55 : 1;
    ctx.save();
    ctx.translate(W - 90 * k, H - 90 * k + Math.sin(clock * 2) * 8); ctx.scale(k, k);
    oval(0, 40, 62, 52, '#c8161d');                      // 红袍
    ctx.fillStyle = '#ffd76a'; ctx.fillRect(-50, 38, 100, 9); // 玉带
    oval(0, -28, 31, 30, '#ffd9b3');                     // 脸
    oval(-18, -20, 6, 4, '#f59a8b'); oval(18, -20, 6, 4, '#f59a8b');
    ctx.fillStyle = '#222';
    ctx.beginPath(); ctx.moveTo(-22, -16); ctx.quadraticCurveTo(0, 48, 22, -16);
    ctx.quadraticCurveTo(0, 0, -22, -16); ctx.fill();    // 长须
    oval(-11, -33, 3, 3, '#222'); oval(11, -33, 3, 3, '#222');
    ctx.fillRect(-30, -68, 60, 22);                      // 官帽
    oval(-48, -52, 20, 7, '#222'); oval(48, -52, 20, 7, '#222');
    oval(0, -57, 7, 7, '#ffd76a');
    oval(0, 58, 38, 17, '#f2b705'); oval(0, 50, 18, 14, '#ffd23f'); // 元宝
    ctx.fillStyle = '#a3120f'; ctx.font = 'bold 20px serif'; ctx.textAlign = 'center';
    ctx.fillText('财', 0, 64);
    ctx.restore();
  }

  function spring() {
    if (W >= 1000) {   // 窄屏不挂春联，免得挡住正文
      couplet('捞乜都掂样样顺', W - 45, 90);   // 上联在右
      couplet('赚到盆满钵满归', 45, 90);
      ctx.fillStyle = '#c8161d'; ctx.fillRect(W / 2 - 110, 70, 220, 48);
      ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 30px serif'; ctx.textAlign = 'center';
      ctx.fillText('财源滚滚', W / 2, 105); ctx.textAlign = 'start';
    }
    var x = W >= 1000 ? 120 : 16;
    crackers(x, 0); crackers(W - x, 2);
    caishen();
  }

  // 点击效果：财神爷爆金币，圣诞老人撒礼物
  var drops = [];
  function hit(e) {
    var x = e.clientX, y = e.clientY, k = W < 600 ? 0.6 : 1;
    if (name === 'spring') {
      var c = W < 600 ? 0.55 : 1;
      return Math.hypot(x - (W - 90 * c), y - (H - 90 * c)) < 90 * c;
    }
    if (name === 'christmas') {
      var sx = W - (clock * 110) % (W + 400 * k), sy = 150 + Math.sin(clock * 2) * 18;
      return x > sx - 10 * k && x < sx + 300 * k && y > sy - 70 * k && y < sy + 30 * k;
    }
    return false;
  }
  window.addEventListener('click', function (e) {
    if (!hit(e)) return;
    e.preventDefault(); e.stopPropagation();   // 避免同时点开下面的链接
    var icons = name === 'spring' ? ['💸', '💎', '🧧', '💰'] : ['🎁', '🎁', '🍬', '⭐'];
    for (var i = 0; i < 36 && drops.length < 200; i++) {
      drops.push({ icon: icons[i % icons.length], x: e.clientX, y: e.clientY,
        vx: rand(-220, 220), vy: rand(-480, -120), size: rand(18, 34) });
    }
  }, true);
  window.addEventListener('mousemove', function (e) {
    document.documentElement.style.cursor = hit(e) ? 'pointer' : '';
  });
  function burst(dt) {
    drops = drops.filter(function (d) {
      d.vy += 600 * dt; d.x += d.vx * dt; d.y += d.vy * dt;
      emoji(d.icon, d.x - d.size / 2, d.y, d.size);
      return d.y < H + 40;
    });
  }

  var last = 0;
  function frame(t) {
    var dt = Math.min((t - last) / 1000, 0.05); last = t;
    ctx.clearRect(0, 0, W, H);
    clock += dt;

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
    if (name === 'christmas') santa();
    if (name === 'spring') spring();
    burst(dt);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();