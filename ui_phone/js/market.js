// Aplikasi Harga Pasar. Semua angka berasal dari server (app_market_cef.inc); halaman hanya menampilkan.
Phone.market = (function () {
  var $ = Phone.$, el = Phone.el, NS = 'http://www.w3.org/2000/svg';
  var LIST_PERIODS = ['Terakhir', '6J', '24J', '7H', '30H'], CHART_PERIODS = ['6J', '24J', '7H', '30H', 'Semua'];
  var SPANS = [21600, 86400, 604800, 2592000];
  var open = false, built = false, items = [], incoming = null, loadedAt = 0, nextAt = 0, mult = 1, ready = true;
  var period = 0, category = 'Semua', query = '';
  var current = null, chartPeriod = 1, points = [], partial = [], stats = null, history = null;
  var ui = {}, timer = null, watchdog = null;

  // ilustrasi per barang (viewBox 48x48)
  function gem(a, b) { return '<path fill="' + a + '" d="M13 12h22l8 10-19 20L5 22z"/><path fill="' + b + '" d="M13 12l5 10-13 0zM35 12l-5 10h13zM18 22h12l-6 20z"/><path fill="#fff" opacity=".55" d="M18 22l6-10 6 10z"/>'; }
  function bars(a, b) { return '<g fill="' + a + '" stroke="' + b + '" stroke-width="1.5" stroke-linejoin="round"><path d="M5 38l4-10h13l4 10zM22 38l4-10h13l4 10zM13 27l4-10h13l4 10z"/></g>'; }
  function fish(a, b) { return '<path fill="' + a + '" d="M5 24c8-13 23-13 30 0-7 13-22 13-30 0z"/><path fill="' + b + '" d="M33 24l11-10v20zM17 14l9 2-3 5z"/><circle cx="13" cy="21" r="2.4" fill="#14233a"/><path d="M19 17c4 4 4 10 0 14" fill="none" stroke="' + b + '" stroke-width="2"/>'; }
  function sack(a, b, mark) { return '<path fill="' + a + '" d="M17 8h14l-3 7c9 5 12 14 11 21-1 5-5 6-15 6S10 41 9 36c-1-7 2-16 11-21z"/><path fill="' + b + '" d="M18 14h12v4H18z"/>' + mark; }
  var ART = {
    'Berlian': ['#123a52', gem('#7fe3ff', '#35b6e6')],
    'Emas': ['#4a3708', bars('#ffd34d', '#b8860b')],
    'Tembaga': ['#4a2513', bars('#e58a57', '#9c4a25')],
    'Besi': ['#2b333b', bars('#b4bec8', '#66727e')],
    'Almunium': ['#263745', '<rect x="14" y="9" width="20" height="31" rx="4" fill="#d9e2ea"/><path fill="#8fa3b5" d="M14 15h20v3H14zM14 31h20v3H14z"/><ellipse cx="24" cy="9.500" rx="9" ry="2.500" fill="#f4f8fb"/>'],
    'Baja': ['#232b36', '<path fill="#9fb0c4" d="M8 11h32v7H28v12h12v7H8v-7h12V18H8z"/><path fill="#6b7d94" d="M20 18h3v12h-3z"/>'],
    'Kaca': ['#10404a', '<path fill="#9be7f2" opacity=".85" d="M12 8h24v32H12z"/><path d="M17 27l12-13M22 33l10-11" stroke="#fff" stroke-width="3" stroke-linecap="round"/>'],
    'Plastik': ['#143a63', '<path fill="#6fc3ff" d="M20 6h8v7l5 7v19a3 3 0 0 1-3 3H18a3 3 0 0 1-3-3V20l5-7z"/><path fill="#fff" opacity=".7" d="M15 25h18v9H15z"/>'],
    'Salmon': ['#4a2226', fish('#ff8a7a', '#e05a57')],
    'Tuna': ['#152a55', fish('#5b8def', '#2f57b5')],
    'Herring': ['#1e3b43', fish('#b9d9df', '#6fa3ad')],
    'Catfish': ['#3a3326', fish('#a8997a', '#75664a') + '<path d="M7 27l-4 8M10 29l-1 9" stroke="#d8cdb4" stroke-width="1.6" fill="none"/>'],
    'Daging': ['#4d1a1f', '<path fill="#e4525c" d="M9 24C9 13 20 8 30 10s13 12 8 20-14 12-22 8-7-7-7-14z"/><path fill="#ffd9d3" d="M15 23c3-7 12-8 18-4s3 11-3 13-18 0-15-9z"/><circle cx="29" cy="25" r="4" fill="#fff"/>'],
    'Kulit': ['#40281a', '<path fill="#c18a5a" d="M15 7l9 4 9-4 3 9 7 3-5 9 4 11-10-1-8 7-8-7-10 1 4-11-5-9 7-3z"/><path fill="none" stroke="#8a5c36" stroke-width="1.5" stroke-dasharray="3 3" d="M17 16h14l2 12-9 8-9-8z"/>'],
    'Tanduk': ['#3a3428', '<g fill="none" stroke="#e9dcbb" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M22 40C10 32 8 20 12 8M11 19L5 13M15 29l-9-3M26 40c12-8 14-20 10-32M37 19l6-6M33 29l9-3"/></g>'],
    'Ayam Kemas': ['#4a3416', '<path fill="#e8c48f" d="M7 17h34v23H7z"/><path fill="#c99a5c" d="M5 11h38v8H5z"/><path fill="#fff" d="M30 24a7 7 0 0 0-10 9l-4 3 2 3 4-3a7 7 0 0 0 8-12z"/>'],
    'Susu Olahan': ['#173b5c', '<path fill="#fff" d="M18 6h12v7l5 8v19a2 2 0 0 1-2 2H15a2 2 0 0 1-2-2V21l5-8z"/><path fill="#4aa8ff" d="M13 25h22v10H13zM17 5h14v4H17z"/>'],
    'Kayu Kemas': ['#3d2814', '<g fill="#c8894b" stroke="#7a4b22" stroke-width="1.5"><path d="M6 11h36v8H6zM6 20h36v8H6zM6 29h36v8H6z"/></g><path fill="#3a3a3c" d="M13 9h4v30h-4zM31 9h4v30h-4z"/>'],
    'Minyak': ['#451b14', '<path fill="#ff6b4a" d="M12 15l7-8h17a3 3 0 0 1 3 3v29a3 3 0 0 1-3 3H15a3 3 0 0 1-3-3z"/><path d="M19 23l13 13M32 23L19 36" stroke="#b8331b" stroke-width="3"/><path fill="#ffd34d" d="M24 7h9v6h-9z"/>'],
    'Pakaian': ['#2d2257', '<path fill="#a48cff" d="M17 7l7 4 7-4 12 8-5 9-4-2v20H14V22l-4 2-5-9z"/><path fill="#6f55d9" d="M17 7c1 6 13 6 14 0l-7 4z"/>'],
    'Kursi': ['#3a2a1c', '<g fill="#d39a63"><path d="M13 6h5v20h-5zM30 6h5v20h-5zM17 10h14v4H17zM10 24h28v6H10zM12 30h5v12h-5zM31 30h5v12h-5z"/></g>'],
    'Beras': ['#3b3a22', sack('#e9e0c3', '#b9a86f', '<g fill="#fff"><ellipse cx="20" cy="29" rx="2" ry="4" transform="rotate(-30 20 29)"/><ellipse cx="27" cy="27" rx="2" ry="4" transform="rotate(25 27 27)"/><ellipse cx="25" cy="35" rx="2" ry="4" transform="rotate(70 25 35)"/></g>')],
    'Tepung': ['#35302a', sack('#f4ecdf', '#c7a77d', '<path d="M24 37V22M24 27l-6-4M24 27l6-4M24 33l-6-4M24 33l6-4" stroke="#c28f3f" stroke-width="2.5" fill="none" stroke-linecap="round"/>')],
    'Sambal': ['#4a140f', '<path fill="#e53927" d="M32 14c7 5 4 20-6 25s-18 2-19 0c9 0 14-6 15-13s3-15 10-12z"/><path fill="none" stroke="#4fc56a" stroke-width="4" stroke-linecap="round" d="M32 15c0-5 3-7 7-8"/>'],
    'Gula': ['#2c3550', '<g stroke="#9fb0d4" stroke-width="1.5" stroke-linejoin="round"><path fill="#fff" d="M7 26l9-5 9 5v11l-9 5-9-5zM23 26l9-5 9 5v11l-9 5-9-5zM15 11l9-5 9 5v11l-9 5-9-5z"/></g>']
  };
  // keterangan sesuai alur jual di server
  var INFO = {
    'Tambang': 'Hasil pertambangan. Dijual di Pasar, loket hasil tambang.',
    'Daur Ulang': 'Hasil recycler. Dijual di Pasar, loket daur ulang.',
    'Perikanan': 'Hasil memancing. Dijual di loket ikan.',
    'Buruan': 'Hasil berburu. Dijual di loket hasil buruan.',
    'Produksi': 'Hasil olahan pekerjaan. Dijual di Pasar.',
    'Pertanian': 'Hasil pertanian. Dijual di Pasar, loket pertanian.'
  };
  var NOTE = { 'Kursi': 'Harga tercatat di server, tetapi saat ini belum ada titik jual untuk barang ini.', 'Minyak': 'Barang di inventaris bernama GAS.' };

  function send() { if (Phone.live) cef.emit.apply(cef, arguments); }
  function money(n) { return '$' + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function elapsed() { return (Date.now() - loadedAt) / 1000; }
  function when(at) {
    var d = new Date(at), p = function (n) { return (n < 10 ? '0' : '') + n; };
    var time = p(d.getHours()) + ':' + p(d.getMinutes());
    return d.toDateString() === new Date().toDateString() ? time : d.getDate() + '/' + (d.getMonth() + 1) + ' ' + time;
  }
  function change(price, base) {
    if (price <= 0 || !(base > 0)) return { dir: 'none', diff: 0, pct: 0 };
    var diff = price - base;
    return { dir: diff > 0 ? 'up' : diff < 0 ? 'down' : 'flat', diff: diff, pct: diff / base * 100 };
  }
  function baseOf(it, p) { return p === 0 ? it.prev : it.bases[p - 1]; }
  function pctText(c) {
    if (c.dir === 'none') return 'Belum ada';
    if (c.dir === 'flat') return '– Tetap';
    return (c.dir === 'up' ? '▲ +' : '▼ −') + Math.abs(c.pct).toFixed(1).replace('.', ',') + '%';
  }
  function diffText(c) {
    if (c.dir === 'none') return 'Belum ada data pembanding';
    if (c.dir === 'flat') return 'Tidak berubah';
    return (c.diff > 0 ? '+' : '−') + money(Math.abs(c.diff));
  }
  function art(parent, name, cls) {
    var a = ART[name] || ['#333', '<circle cx="24" cy="24" r="12" fill="#999"/>'];
    var box = el('i', cls || 'mkArt', parent);
    box.style.background = a[0];
    box.innerHTML = '<svg viewBox="0 0 48 48" aria-hidden="true">' + a[1] + '</svg>';
    return box;
  }
  function svg(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function button(parent, text, cls, run) {
    var b = el('button', cls, parent, text);
    b.onclick = run;
    return b;
  }
  function segmented(parent, labels, active, run, disabled) {
    var box = el('div', 'mkSeg', parent);
    labels.forEach(function (label, i) {
      var b = button(box, label, i === active ? 'on' : '', function () { run(i); });
      if (disabled && disabled(i)) b.disabled = true;
    });
    return box;
  }

  /* ---------------- data ---------------- */

  function request() {
    clearTimeout(watchdog);
    watchdog = setTimeout(function () {
      if (!open || incoming === null && loadedAt) return;
      showProblem('Server belum merespons.');
    }, 10000);
    send('mkt:open', 0);
  }
  function requestDetail() {
    points = []; partial = []; stats = null;
    send('mkt:detail', current, chartPeriod);
  }
  function showProblem(text) {
    var target = current === null ? ui.list : ui.chartBox;
    if (!target) return;
    target.textContent = '';
    var box = el('div', 'mkEmpty', target);
    el('b', '', box, text);
    button(box, 'Coba lagi', 'mkRetry', function () { if (current === null || !find(current)) request(); else requestDetail(); });
  }
  function find(id) { return items.filter(function (it) { return it.id === id; })[0]; }
  function pairs(text) {
    if (text === '-') return [];
    return String(text).split(',').map(function (v) {
      var p = v.split(':');
      return { at: Date.now() - Number(p[0]) * 1000, price: Number(p[1]) };
    });
  }

  Phone.on('mkt:begin', function (next, vip, ok) {
    if (!open) return;
    incoming = [];
    nextAt = Date.now() + Number(next) * 1000;
    mult = Number(vip) || 1;
    ready = !!Number(ok);
  });
  Phone.on('mkt:item', function (id, name, cat, vip, price, prev, bases, spark, age) {
    if (!open || !incoming) return;
    incoming.push({ id: Number(id), name: String(name), category: String(cat), vip: !!Number(vip), price: Number(price), prev: Number(prev),
      bases: String(bases).split(',').map(Number), spark: spark === '-' ? [] : String(spark).split(',').map(Number), age: Number(age) });
  });
  Phone.on('mkt:end', function () {
    if (!open || !incoming) return;
    clearTimeout(watchdog);
    items = incoming;
    incoming = null;
    loadedAt = Date.now();
    renderList();
    if (current !== null) renderDetail();
  });
  Phone.on('mkt:changed', function () {
    if (!open) return;
    // beri jeda dari pembatas permintaan di server
    setTimeout(function () {
      if (!open) return;
      request();
      if (current !== null) requestDetail();
    }, 600);
  });
  Phone.on('mkt:offline', function () { if (open) { clearTimeout(watchdog); showProblem('Tidak ada koneksi internet.'); } });
  Phone.on('mkt:history', function (id, text) {
    if (!open || Number(id) !== current) return;
    history = pairs(text);
    renderHistory();
  });
  Phone.on('mkt:points', function (id, p, text) {
    if (!open || Number(id) !== current || Number(p) !== chartPeriod) return;
    partial = partial.concat(pairs(text));
  });
  Phone.on('mkt:detail', function (id, p, low, high, avg, rows) {
    if (!open || Number(id) !== current || Number(p) !== chartPeriod) return;
    points = partial;
    partial = [];
    stats = { low: Number(low), high: Number(high), avg: Number(avg), rows: Number(rows) };
    renderChart();
  });

  /* ---------------- dashboard ---------------- */

  function build() {
    var root = $('marketapp');
    root.textContent = '';
    ui = {};
    ui.home = el('div', 'mkPage', root);
    var top = el('div', 'mkTop', ui.home);
    button(top, 'Beranda', 'iosBack', function () { send('phone:home', 0); });
    ui.live = el('span', 'mkLive', top);
    var scroll = el('div', 'mkScroll', ui.home);
    el('h2', '', scroll, 'Harga Pasar');
    ui.status = el('p', 'mkSub', scroll);
    ui.summary = el('div', 'mkSummary', scroll);
    ui.movers = el('div', 'mkMovers', scroll);
    var sticky = el('div', 'mkSticky', scroll);
    ui.search = el('input', 'mkSearch', sticky);
    ui.search.type = 'search';
    ui.search.placeholder = 'Cari barang atau komoditas';
    ui.search.maxLength = 24;
    ui.search.value = query;
    ui.search.autocomplete = 'off';
    ui.search.oninput = function () { query = ui.search.value; renderRows(); };
    ui.chips = el('div', 'mkChips', sticky);
    ui.periods = el('div', '', sticky);
    ui.list = el('div', 'mkList', scroll);
    ui.scroll = scroll;
    ui.detail = el('div', 'mkPage', root);
    ui.detail.hidden = true;
    Phone.loading(ui.list);
    built = true;
  }

  function renderList() {
    if (!built) return;
    var count = { up: 0, down: 0, flat: 0 };
    items.forEach(function (it) { var c = change(it.price, baseOf(it, period)); if (count[c.dir] !== undefined) count[c.dir]++; });
    ui.summary.textContent = '';
    [['up', 'Naik'], ['down', 'Turun'], ['flat', 'Tetap']].forEach(function (s) {
      var box = el('div', s[0], ui.summary);
      el('b', '', box, String(count[s[0]]));
      el('span', '', box, s[1]);
    });

    ui.movers.textContent = '';
    var movers = items.map(function (it) { return { it: it, c: change(it.price, baseOf(it, period)) }; })
      .filter(function (m) { return m.c.dir === 'up' || m.c.dir === 'down'; })
      .sort(function (a, b) { return Math.abs(b.c.pct) - Math.abs(a.c.pct); }).slice(0, 6);
    movers.forEach(function (m) {
      var card = button(ui.movers, undefined, 'mkMover ' + m.c.dir, function () { show(m.it.id); });
      art(card, m.it.name, 'mkArt small');
      el('span', '', card, m.it.name);
      el('b', '', card, money(m.it.price));
      el('small', '', card, pctText(m.c));
    });
    ui.movers.hidden = !movers.length;

    var cats = ['Semua'];
    items.forEach(function (it) { if (cats.indexOf(it.category) < 0) cats.push(it.category); });
    var left = ui.chips.scrollLeft;
    ui.chips.textContent = '';
    cats.forEach(function (c) {
      button(ui.chips, c, c === category ? 'on' : '', function () { category = c; renderList(); });
    });
    ui.chips.scrollLeft = left;

    ui.periods.textContent = '';
    segmented(ui.periods, LIST_PERIODS, period, function (i) { period = i; renderList(); });
    renderRows();
    tick();
  }

  function sparkline(parent, values, dir) {
    var s = svg('svg', { viewBox: '0 0 64 28', 'class': 'mkSpark ' + dir, 'aria-hidden': 'true' }, parent);
    if (values.length < 2) {
      svg('path', { d: 'M2 14H62', 'stroke-dasharray': '3 3' }, s);
      return;
    }
    var min = Math.min.apply(null, values), max = Math.max.apply(null, values);
    var d = values.map(function (v, i) {
      var x = 2 + i * 60 / (values.length - 1), y = max === min ? 14 : 25 - (v - min) / (max - min) * 22;
      return (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
    }).join('');
    svg('path', { d: d }, s);
  }

  function renderRows() {
    ui.list.textContent = '';
    var q = query.trim().toLowerCase();
    var shown = items.filter(function (it) {
      return (category === 'Semua' || it.category === category) && (!q || (it.name + ' ' + it.category).toLowerCase().indexOf(q) >= 0);
    });
    if (!shown.length) {
      el('b', '', el('div', 'mkEmpty', ui.list), items.length ? 'Barang tidak ditemukan' : 'Belum ada data harga');
      return;
    }
    shown.forEach(function (it) {
      var c = change(it.price, baseOf(it, period));
      var card = button(ui.list, undefined, 'mkCard', function () { show(it.id); });
      art(card, it.name);
      var mid = el('div', 'mkName', card);
      el('b', '', mid, it.name);
      el('small', '', mid, it.category);
      sparkline(card, it.spark, c.dir);
      var side = el('div', 'mkPrice', card);
      el('b', '', side, it.price > 0 ? money(it.price) : '—');
      el('small', 'mkPill ' + (it.price > 0 ? c.dir : 'none'), side, it.price > 0 ? pctText(c) : 'Tak tersedia');
    });
  }

  function tick() {
    if (!built) return;
    var left = Math.max(0, Math.round((nextAt - Date.now()) / 1000));
    ui.live.textContent = loadedAt ? '● Live' : '';
    if (!loadedAt) ui.status.textContent = 'Memuat data dari server';
    else if (!ready) ui.status.textContent = 'Histori harga belum tersedia di server';
    else ui.status.textContent = left ? 'Pembaruan harga dalam ' + Math.floor(left / 60) + ':' + (left % 60 < 10 ? '0' : '') + left % 60 : 'Menunggu harga baru';
    // cadangan bila kabar perubahan dari server terlewat
    if (loadedAt && !left && Date.now() - loadedAt > 15000) {
      loadedAt = Date.now();
      request();
      if (current !== null) requestDetail();
    }
  }

  /* ---------------- detail ---------------- */

  function show(id) {
    current = id;
    history = null;
    ui.home.hidden = true;
    ui.detail.hidden = false;
    ui.detail.textContent = '';
    var top = el('div', 'mkTop', ui.detail);
    button(top, 'Pasar', 'iosBack', back);
    el('span', 'mkLive', top, '● Live');
    var scroll = el('div', 'mkScroll', ui.detail);
    ui.head = el('div', 'mkHead', scroll);
    ui.periodBox = el('div', '', scroll);
    ui.chartBox = el('div', 'mkChart', scroll);
    ui.stats = el('div', 'mkStats', scroll);
    el('h3', '', scroll, 'Informasi barang');
    ui.info = el('div', 'mkSheet', scroll);
    el('h3', '', scroll, 'Riwayat harga');
    ui.history = el('div', 'mkSheet', scroll);
    Phone.loading(ui.chartBox);
    Phone.loading(ui.history);
    renderDetail();
    requestDetail();
  }
  function back() {
    current = null;
    ui.detail.hidden = true;
    ui.home.hidden = false;
  }

  function renderDetail() {
    var it = find(current);
    if (!it || !ui.head) return;
    var p = chartPeriod < 4 ? it.bases[chartPeriod] : points.length ? points[0].price : -1;
    var c = change(it.price, p);
    ui.head.textContent = '';
    var title = el('div', 'mkTitle', ui.head);
    art(title, it.name, 'mkArt big');
    var t = el('div', '', title);
    el('h2', '', t, it.name);
    el('small', '', t, it.category);
    ui.price = el('strong', '', ui.head, it.price > 0 ? money(it.price) : 'Belum tersedia');
    ui.delta = el('p', c.dir, ui.head, c.dir === 'none' || c.dir === 'flat' ? diffText(c) : diffText(c) + ' (' + pctText(c).slice(2) + ')');
    ui.readout = el('small', '', ui.head, chartPeriod < 4 ? 'Dibanding ' + CHART_PERIODS[chartPeriod] + ' lalu' : 'Sejak catatan pertama');

    ui.periodBox.textContent = '';
    // periode tanpa data pembanding tetap bisa dilihat, hanya diberi keterangan
    segmented(ui.periodBox, CHART_PERIODS, chartPeriod, function (i) {
      chartPeriod = i;
      Phone.loading((ui.chartBox.textContent = '', ui.chartBox));
      ui.stats.textContent = '';
      requestDetail();
      renderDetail();
    });

    ui.info.textContent = '';
    var row = function (label, value) {
      var r = el('div', 'mkRow', ui.info);
      el('span', '', r, label);
      el('b', '', r, value);
    };
    row('Harga dasar per unit', it.price > 0 ? money(it.price) : '—');
    if (it.vip) row(mult > 1 ? 'Harga jual Anda (VIP ×' + mult + ')' : 'Bonus VIP', mult > 1 ? money(it.price * mult) : 'VIP 2 ×2, VIP 3 ×3');
    var last = change(it.price, it.prev);
    row('Perubahan terakhir', last.dir === 'none' || last.dir === 'flat' ? diffText(last) : diffText(last) + ' · ' + pctText(last));
    if (it.prev > 0) row('Harga sebelumnya', money(it.prev));
    if (it.age >= 0) row('Tercatat', when(loadedAt - it.age * 1000));
    el('p', '', ui.info, NOTE[it.name] ? (it.name === 'Kursi' ? NOTE[it.name] : INFO[it.category] + ' ' + NOTE[it.name]) : INFO[it.category] || '');
  }

  function renderChart() {
    var it = find(current);
    if (!it) return;
    renderDetail();
    ui.chartBox.textContent = '';
    ui.stats.textContent = '';
    var now = Date.now(), data = points.slice();
    // harga yang berlaku di awal periode
    if (chartPeriod < 4 && it.bases[chartPeriod] > 0) data.unshift({ at: now - SPANS[chartPeriod] * 1000, price: it.bases[chartPeriod] });
    if (!points.length || data.length < 2) {
      var box = el('div', 'mkEmpty', ui.chartBox);
      el('b', '', box, 'Histori belum cukup');
      el('span', '', box, 'Grafik muncul setelah minimal dua harga tercatat pada periode ini.');
    } else draw(data, it, now);
    if (stats && stats.rows) {
      [['Tertinggi', stats.high], ['Terendah', stats.low], ['Rata-rata', stats.avg], ['Awal periode', data[0].price]].forEach(function (s) {
        var cell = el('div', '', ui.stats);
        el('span', '', cell, s[0]);
        el('b', '', cell, money(s[1]));
      });
    }
  }

  // grafik tangga: harga server tetap sama sampai pembaruan berikutnya
  function draw(data, it, now) {
    var W = 320, H = 170, PAD = 8;
    var prices = data.map(function (d) { return d.price; });
    var min = Math.min.apply(null, prices), max = Math.max.apply(null, prices);
    var lo = min === max ? min - 1 : min, hi = min === max ? max + 1 : max;
    var start = data[0].at, span = Math.max(1, now - start);
    function x(at) { return PAD + (at - start) / span * (W - PAD * 2); }
    function y(v) { return H - PAD - (v - lo) / (hi - lo) * (H - PAD * 2); }
    var dir = change(data[data.length - 1].price, data[0].price).dir;
    var s = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, 'class': dir, role: 'img', 'aria-label': 'Grafik harga ' + it.name }, ui.chartBox);
    var d = 'M' + x(data[0].at) + ' ' + y(data[0].price);
    for (var i = 1; i < data.length; i++) d += 'H' + x(data[i].at).toFixed(1) + 'V' + y(data[i].price).toFixed(1);
    d += 'H' + (W - PAD);
    svg('path', { d: d + 'V' + H + 'H' + PAD + 'Z', 'class': 'area' }, s);
    svg('path', { d: 'M' + PAD + ' ' + y(data[0].price) + 'H' + (W - PAD), 'class': 'ref' }, s);
    svg('path', { d: d, 'class': 'line' }, s);
    var cross = svg('path', { 'class': 'cross', d: '' }, s);
    var dot = svg('circle', { r: 4, cx: W - PAD, cy: y(data[data.length - 1].price) }, s);
    var axis = el('div', 'mkAxis', ui.chartBox);
    el('span', '', axis, when(start));
    el('span', '', axis, money(min) + ' – ' + money(max));
    el('span', '', axis, 'Kini');

    var idle = ui.readout.textContent;
    function scrub(e) {
      var r = s.getBoundingClientRect(), at = start + Math.max(0, Math.min(1, ((e.clientX - r.left) / r.width * W - PAD) / (W - PAD * 2))) * span;
      var found = data[0];
      data.forEach(function (p) { if (p.at <= at) found = p; });
      cross.setAttribute('d', 'M' + x(at) + ' 0V' + H);
      dot.setAttribute('cx', x(at));
      dot.setAttribute('cy', y(found.price));
      ui.price.textContent = money(found.price);
      ui.readout.textContent = when(at);
    }
    function rest() {
      cross.setAttribute('d', '');
      dot.setAttribute('cx', W - PAD);
      dot.setAttribute('cy', y(data[data.length - 1].price));
      ui.price.textContent = it.price > 0 ? money(it.price) : 'Belum tersedia';
      ui.readout.textContent = idle;
    }
    s.addEventListener('pointerdown', scrub);
    s.addEventListener('pointermove', scrub);
    s.addEventListener('pointerleave', rest);
    s.addEventListener('pointercancel', rest);
  }

  function renderHistory() {
    ui.history.textContent = '';
    if (!history.length) {
      el('b', '', el('div', 'mkEmpty', ui.history), 'Belum ada riwayat tersimpan');
      return;
    }
    // terbaru di atas; catatan terlama hanya dipakai sebagai pembanding bila daftar penuh
    for (var i = history.length - 1; i >= 0 && history.length - 1 - i < 20; i--) {
      var h = history[i], c = change(h.price, i ? history[i - 1].price : -1);
      var r = el('div', 'mkRow', ui.history);
      el('span', '', r, when(h.at));
      el('b', '', r, money(h.price));
      el('small', 'mkPill ' + c.dir, r, c.dir === 'none' ? 'Awal' : pctText(c));
    }
  }

  function toggle(on) {
    var root = $('marketapp');
    root.hidden = !on;
    if (on === open) return;
    open = on;
    clearInterval(timer);
    clearTimeout(watchdog);
    incoming = null;
    if (!on) return;
    current = null;
    items = [];
    loadedAt = 0;
    nextAt = 0;
    build();
    request();
    tick();
    timer = setInterval(tick, 1000);
  }

  return { toggle: toggle };
})();
