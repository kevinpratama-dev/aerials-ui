// Peta San Andreas di canvas: geser, zoom, penanda. Koordinat = koordinat dunia game (-3000..3000).
// Bila img/sanmap.jpg tersedia (gambar peta persegi penuh, utara di atas) dipakai sebagai dasar;
// bila tidak, peta digambar dari zona GetLocation server (js/zones.js).
Phone.map = function (parent) {
  var el = Phone.el, canvas = el('canvas', 'ubMap', parent), ctx = canvas.getContext('2d');
  var view = { x: 0, y: 0, k: 0.12 }, data = {}, drag = null, frame = 0, api;
  var WIDE = 5000000; // zona seluas ini = wilayah, digambar sebagai daratan
  var zones = (Phone.zones || []).map(function (z) {
    return { n: z[0], x1: z[1], y1: z[2], x2: z[3], y2: z[4], a: (z[3] - z[1]) * (z[4] - z[2]) };
  }).sort(function (a, b) { return b.a - a.a; });
  var image = new Image(), hasImage = false;
  image.onload = function () { hasImage = true; queue(); };
  image.src = 'img/sanmap.jpg';

  function sx(x) { return canvas.clientWidth / 2 + (x - view.x) * view.k; }
  function sy(y) { return canvas.clientHeight / 2 - (y - view.y) * view.k; }
  function queue() { if (!frame) frame = requestAnimationFrame(draw); }
  function limit() {
    view.k = Math.max(0.05, Math.min(1.6, view.k));
    view.x = Math.max(-3000, Math.min(3000, view.x));
    view.y = Math.max(-3000, Math.min(3000, view.y));
  }
  function base(w, h) {
    ctx.fillStyle = '#b9d7ee';
    ctx.fillRect(0, 0, w, h);
    if (hasImage) return ctx.drawImage(image, sx(-3000), sy(3000), 6000 * view.k, 6000 * view.k);
    zones.forEach(function (z) {
      var x = sx(z.x1), y = sy(z.y2), zw = (z.x2 - z.x1) * view.k, zh = (z.y2 - z.y1) * view.k;
      if (x > w || y > h || x + zw < 0 || y + zh < 0) return;
      if (z.a >= WIDE) { ctx.fillStyle = '#e8ebe4'; return ctx.fillRect(x, y, zw + 1, zh + 1); }
      var park = /park|forest|golf|country club|farm|woods|creek|flats|hills|mount|valley/i.test(z.n);
      var water = /ocean|sound|bay\b|lagoon|reservoir|dam\b|river|beach club/i.test(z.n);
      ctx.fillStyle = water ? '#b9d7ee' : park ? '#d3e8cd' : '#f4f3ef';
      ctx.fillRect(x, y, zw, zh);
      ctx.lineWidth = Math.max(1, Math.min(6, 16 * view.k));
      ctx.strokeStyle = '#fff';
      ctx.strokeRect(x, y, zw, zh);
    });
    ctx.font = '600 10px -apple-system, "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#8a8f98';
    var used = [];
    zones.slice().reverse().forEach(function (z) {
      if (z.a >= WIDE || (z.x2 - z.x1) * view.k < 46) return;
      var x = sx((z.x1 + z.x2) / 2), y = sy((z.y1 + z.y2) / 2);
      if (x < 0 || y < 0 || x > w || y > h) return;
      if (used.some(function (p) { return Math.abs(p.x - x) < 80 && Math.abs(p.y - y) < 16; })) return;
      used.push({ x: x, y: y });
      ctx.fillText(z.n, x, y);
    });
  }
  function pin(p, square) {
    var x = sx(p.x), y = sy(p.y);
    ctx.fillStyle = '#000';
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (square) ctx.rect(x - 7, y - 7, 14, 14); else ctx.arc(x, y, 8, 0, 7);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.fillRect(x - 2.5, y - 2.5, 5, 5);
  }
  function car(c) {
    ctx.save();
    ctx.translate(sx(c.x), sy(c.y));
    ctx.rotate(-(c.a || 0) * Math.PI / 180);
    ctx.fillStyle = '#111'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-7, -12, 14, 24, 5); else ctx.rect(-7, -12, 14, 24);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#9ecbff';
    ctx.fillRect(-4.500, -6, 9, 5);
    ctx.restore();
  }
  function draw() {
    frame = 0;
    var w = canvas.clientWidth, h = canvas.clientHeight, d = window.devicePixelRatio || 1;
    if (!w || !h) return;
    if (canvas.width !== Math.round(w * d)) canvas.width = Math.round(w * d);
    if (canvas.height !== Math.round(h * d)) canvas.height = Math.round(h * d);
    ctx.setTransform(d, 0, 0, d, 0, 0);
    base(w, h);
    if (data.from && data.to) {
      ctx.beginPath();
      ctx.moveTo(sx(data.from.x), sy(data.from.y));
      ctx.lineTo(sx(data.to.x), sy(data.to.y));
      ctx.lineCap = 'round'; ctx.lineWidth = 4; ctx.strokeStyle = '#111';
      ctx.stroke();
    }
    if (data.me) {
      ctx.fillStyle = 'rgba(39,110,241,.2)';
      ctx.beginPath(); ctx.arc(sx(data.me.x), sy(data.me.y), 18, 0, 7); ctx.fill();
      ctx.fillStyle = '#276ef1'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(sx(data.me.x), sy(data.me.y), 7, 0, 7); ctx.fill(); ctx.stroke();
    }
    if (data.from) pin(data.from, false);
    if (data.to) pin(data.to, true);
    if (data.car) car(data.car);
  }
  function factor() { return canvas.getBoundingClientRect().width / canvas.offsetWidth || 1; }
  canvas.onpointerdown = function (e) {
    drag = { x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = function (e) {
    if (!drag) return;
    var f = factor() * view.k;
    view.x -= (e.clientX - drag.x) / f;
    view.y += (e.clientY - drag.y) / f;
    drag = { x: e.clientX, y: e.clientY };
    limit(); queue();
  };
  canvas.onpointerup = canvas.onpointercancel = function () { drag = null; };
  canvas.onwheel = function (e) { e.preventDefault(); api.zoom(e.deltaY < 0 ? 1.25 : 0.8); };

  api = {
    node: canvas,
    set: function (next) { data = next; queue(); },
    center: function (x, y, k) { view.x = x; view.y = y; if (k) view.k = k; limit(); queue(); },
    at: function () { return { x: Math.round(view.x), y: Math.round(view.y) }; },
    zoom: function (by) { view.k *= by; limit(); queue(); },
    // tampilkan beberapa titik; bottom = tinggi area yang tertutup sheet
    fit: function (points, bottom) {
      var list = points.filter(Boolean);
      if (!list.length) return;
      var xs = list.map(function (p) { return p.x; }), ys = list.map(function (p) { return p.y; });
      var x1 = Math.min.apply(null, xs), x2 = Math.max.apply(null, xs), y1 = Math.min.apply(null, ys), y2 = Math.max.apply(null, ys);
      var w = canvas.clientWidth || 340, h = canvas.clientHeight || 660, free = h - (bottom || 0) - 90;
      view.k = Math.min(0.6, (w - 80) / Math.max(1, x2 - x1), Math.max(60, free) / Math.max(1, y2 - y1));
      limit();
      view.x = (x1 + x2) / 2;
      view.y = (y1 + y2) / 2 - ((bottom || 0) - 60) / 2 / view.k;
      queue();
    },
    redraw: queue
  };
  return api;
};
