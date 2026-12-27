// Aplikasi Uber (roleplay). Semua data dari server; klien hanya menampilkan dan mengirim permintaan.
Phone.uber = (function () {
  var $ = Phone.$, el = Phone.el, root = $('uberapp');
  var SEARCHING = 1, ACCEPTED = 2, ARRIVED = 3, TRIP = 4, DONE = 5;
  var START = 1, COMPLETE = 2, END_EARLY = 3, DRIVER_CANCEL = 4, ARRIVE = 5;
  var open = false, map = null, sheet, top_, pinEl, nav, tab = 'ride', step = 'home';
  var me = null, places = [], incoming = [], ride = null, pending = null, pos = null, done = null;
  var pickup = null, dest = null, quote = null, services = [], chosen = 1, picking = 'dest';
  var offers = [], offerIn = [], hist = [], histIn = [], histMore = false, histLoading = false, quoteTimer = 0, lastKey = '';

  function emit(name) { if (Phone.live) cef.emit.apply(cef, [name].concat([].slice.call(arguments, 1))); }
  function money(n) { return '$' + Number(n).toLocaleString('en-US'); }
  function meters(n) { return n >= 1000 ? (n / 1000).toFixed(1) + ' km' : n + ' m'; }
  function eta(s) { return s < 60 ? '<1 mnt' : Math.ceil(s / 60) + ' mnt'; }
  function button(parent, label, cls, run, disabled) {
    var b = el('button', cls, parent, label);
    b.disabled = !!disabled;
    b.onclick = run;
    return b;
  }
  function confirmBox(title, text, label, run) {
    Phone.alert(title, text, [{ label: 'Tidak' }, { label: label, kind: 'danger', run: run }]);
  }
  function glyph(parent, service) {
    var i = el('i', 'ubCar', parent);
    var moto = '<circle cx="14" cy="28" r="7"/><circle cx="50" cy="28" r="7"/><path d="M14 28l10-12h14l12 12M34 16l-4-7h-6"/>';
    var body = [null,
      '<path d="M5 27v-6l9-2 8-9h19l10 9 8 3v5z"/>',
      '<path d="M5 27V10h38l9 9 7 3v5z"/>',
      '<path d="M3 27v-6l13-3 9-7h16l9 7 11 3v6z"/>'][service];
    i.innerHTML = '<svg viewBox="0 0 64 40" class="s' + service + '">' + (service === 0 ? moto : body +
      '<circle cx="17" cy="28" r="5"/><circle cx="47" cy="28" r="5"/>') + '</svg>';
    return i;
  }

  function build() {
    if (map) return;
    map = Phone.map(el('div', 'ubStage', root));
    pinEl = el('i', 'ubPin', root);
    top_ = el('div', 'ubTop', root);
    sheet = el('div', 'ubSheet', root);
    nav = el('nav', 'ubNav', root);
  }
  function points() {
    var d = {};
    if (me) d.me = { x: me.x, y: me.y };
    if (ride) {
      d.from = ride.from;
      d.to = ride.to;
      if (pos) { d.car = { x: pos.dx, y: pos.dy, a: pos.a }; d.me = ride.role ? null : { x: pos.rx, y: pos.ry }; }
      if (ride.role) d.me = pos ? { x: pos.rx, y: pos.ry } : null;
    } else if (step === 'choose') {
      d.from = pickup;
      d.to = dest;
    }
    return d;
  }
  function focus() {
    if (!map) return;
    var d = points();
    map.set(d);
    if (step === 'pin' && !ride) return;
    if (ride && pos) map.fit([d.car, ride.status === TRIP ? ride.to : ride.from], sheet.offsetHeight + 62);
    else if (ride) map.fit([ride.from, ride.to], sheet.offsetHeight + 62);
    else if (step === 'choose') map.fit([pickup, dest], sheet.offsetHeight + 62);
    else if (me) map.center(me.x, me.y - 500, 0.2);
  }

  function go(next) { step = next; render(); focus(); }

  function reset() {
    pickup = dest = quote = null;
    services = [];
    clearTimeout(quoteTimer);
    go('home');
  }
  function myPickup() { return pickup || (me ? { x: me.x, y: me.y, name: me.area, mine: true } : null); }

  function askQuote() {
    var from = myPickup();
    if (!from || !dest) return;
    if (from.mine && me) { from.x = me.x; from.y = me.y; }
    pickup = from;
    quote = null;
    services = [];
    go('choose');
    emit('uber:quote', from.x, from.y, dest.x, dest.y, dest.place === undefined ? -1 : dest.place);
    clearTimeout(quoteTimer);
    quoteTimer = setTimeout(function () {
      if (step === 'choose' && !quote) { Phone.toast('Server belum merespons'); reset(); }
    }, 8000);
  }

  /* ---------- pencarian ---------- */
  function searchScreen() {
    var box = el('div', 'ubSearch', top_), head = el('header', '', box);
    button(head, '\u2190', 'ubRound', reset);
    el('b', '', head, 'Rencanakan perjalanan');
    var fields = el('div', 'ubFields', box);
    var a = el('button', 'ubField from', fields);
    el('i', '', a);
    el('span', '', a, (myPickup() || {}).name || 'Lokasi saya');
    a.onclick = function () { picking = 'from'; go('pin'); };
    var b = el('label', 'ubField to', fields);
    el('i', '', b);
    var input = el('input', '', b);
    input.placeholder = 'Mau ke mana?';
    input.maxLength = 32;
    input.autocomplete = 'off';
    var list = el('div', 'ubResults', box);
    function row(title, sub, extra, run) {
      var r = el('button', 'ubRow', list);
      el('i', 'ubDot', r);
      var m = el('div', '', r);
      el('b', '', m, title);
      el('small', '', m, sub);
      if (extra) el('em', '', r, extra);
      r.onclick = run;
    }
    function far(p) { return me ? Math.round(Math.sqrt(Math.pow(p.x - me.x, 2) + Math.pow(p.y - me.y, 2))) : 0; }
    function fill() {
      var q = input.value.trim().toLowerCase();
      list.textContent = '';
      row('Pilih tujuan di peta', 'Geser peta ke titik tujuan', '', function () { picking = 'dest'; go('pin'); });
      var found = places.filter(function (p) { return !q || (p.name + ' ' + p.kind).toLowerCase().indexOf(q) >= 0; });
      if (q) {
        var seen = {};
        (Phone.zones || []).forEach(function (z) {
          if (seen[z[0]] || z[0].toLowerCase().indexOf(q) < 0) return;
          seen[z[0]] = 1;
          found.push({ name: z[0], kind: 'Daerah', x: Math.round((z[1] + z[3]) / 2), y: Math.round((z[2] + z[4]) / 2) });
        });
      }
      found.sort(function (x, y) { return far(x) - far(y); }).slice(0, 25).forEach(function (p) {
        row(p.name, p.kind, meters(far(p)), function () { dest = { x: p.x, y: p.y, name: p.name, place: p.id }; askQuote(); });
      });
      if (q && !found.length) el('p', 'ubNote', list, 'Lokasi tidak ditemukan.');
    }
    input.oninput = fill;
    fill();
    setTimeout(function () { input.focus(); }, 100);
  }

  /* ---------- isi sheet ---------- */
  function homeSheet() {
    el('h2', '', sheet, 'Uber');
    var where = el('button', 'ubWhere', sheet);
    el('b', '', where, 'Mau ke mana?');
    el('span', '', where, me ? money(me.money) : '');
    where.onclick = function () {
      if (me && !me.outdoor) return Phone.toast('Keluar dari gedung untuk memesan');
      go('search');
    };
    var tiles = el('div', 'ubTiles', sheet);
    var t = el('button', '', tiles);
    glyph(t, 1);
    el('span', '', t, 'Perjalanan');
    t.onclick = where.onclick;
    var f = el('button', '', tiles);
    el('i', 'ubFood', f, '\uD83C\uDF54');
    el('span', '', f, 'Makanan');
    f.onclick = function () { go('food'); };
    if (me) el('p', 'ubNote', sheet, 'Posisimu: ' + me.area);
  }
  function foodSheet() {
    el('h3', '', sheet, 'Pesan makanan');
    var area = el('textarea', 'ubText', sheet);
    area.placeholder = 'Contoh: 2 burger dan 1 minuman';
    area.maxLength = 90;
    button(sheet, 'Kirim pesanan', 'ubPrimary', function () {
      var text = area.value.trim();
      if (text.length < 3) return Phone.toast('Tulis pesananmu dahulu');
      emit('uber:food', text);
      go('home');
    });
    button(sheet, 'Batal', 'ubGhost', function () { go('home'); });
  }
  function pinSheet() {
    el('h3', '', sheet, picking === 'from' ? 'Atur titik jemput' : 'Atur tujuan');
    el('p', 'ubNote', sheet, picking === 'from' ? 'Geser peta. Maksimal 150 m dari posisimu.' : 'Geser peta sampai pin berada di tujuan.');
    button(sheet, picking === 'from' ? 'Konfirmasi titik jemput' : 'Konfirmasi tujuan', 'ubPrimary', function () {
      var at = map.at();
      at.name = 'Titik di peta';
      if (picking === 'from') {
        if (me && Math.sqrt(Math.pow(at.x - me.x, 2) + Math.pow(at.y - me.y, 2)) > 150) return Phone.toast('Terlalu jauh dari posisimu');
        pickup = at;
        return dest ? askQuote() : go('search');
      }
      dest = at;
      askQuote();
    });
    button(sheet, 'Batal', 'ubGhost', function () { go('search'); });
  }
  function chooseSheet() {
    el('h3', '', sheet, 'Pilih perjalanan');
    if (!quote) return Phone.loading(sheet);
    el('p', 'ubNote', sheet, quote.from + ' \u2192 ' + quote.to + ' \u00b7 ' + meters(quote.dist) + ' \u00b7 ' + eta(quote.dur));
    var list = el('div', 'ubCards', sheet);
    services.forEach(function (s) {
      var card = el('button', 'ubCard' + (s.id === chosen ? ' on' : '') + (s.count ? '' : ' off'), list);
      glyph(card, s.id);
      var m = el('div', '', card);
      el('b', '', m, s.name);
      el('small', '', m, s.count ? 'Jemput ' + eta(s.wait) + ' \u00b7 ' + s.count + ' driver' : 'Tidak ada driver');
      el('em', '', card, money(s.fare));
      card.onclick = function () { chosen = s.id; render(); };
    });
    var pick = services.filter(function (s) { return s.id === chosen; })[0];
    el('p', 'ubPay', sheet, '\uD83D\uDCB5 Tunai dari kantong' + (me ? ' \u00b7 ' + money(me.money) : ''));
    button(sheet, pick ? 'Pesan ' + pick.name : 'Pilih layanan', 'ubPrimary', function () {
      emit('uber:request', quote.token, chosen);
    }, !pick || !pick.count || (me && pick && me.money < pick.fare));
    var row = el('div', 'ubPair', sheet);
    button(row, 'Ubah titik jemput', 'ubGhost', function () { picking = 'from'; go('pin'); });
    button(row, 'Batal', 'ubGhost', reset);
  }
  function route(parent) {
    var r = el('div', 'ubRoute', parent);
    el('p', 'from', r, ride.pname);
    el('p', 'to', r, ride.dname);
  }
  function rideSheet() {
    var s = ride.status, driver = ride.role === 1;
    var title = driver
      ? ['', '', 'Jemput penumpang', 'Menunggu penumpang', 'Antar ke tujuan'][s]
      : ['', 'Mencari driver...', 'Driver menuju kamu', 'Driver sudah tiba', 'Dalam perjalanan'][s];
    var head = el('div', 'ubHead', sheet);
    el('h3', '', head, title);
    el('b', 'ubEta', head);
    var bar = el('div', 'ubBar' + (s === SEARCHING ? ' seek' : ''), sheet);
    for (var i = 1; i <= 4; i++) el('i', s > i || (s === i && s !== SEARCHING) ? 'on' : '', bar);
    el('p', 'ubNote ubDistance', sheet);
    if (s !== SEARCHING) {
      var card = el('div', 'ubPerson', sheet);
      Phone.avatar(card, ride.name);
      var m = el('div', '', card);
      el('b', '', m, ride.name);
      el('small', '', m, driver ? 'Penumpang' : '\u2605 ' + ride.rating + ' \u00b7 ' + ride.car);
      if (!driver) el('strong', 'ubPlate', card, ride.plate);
      button(sheet, '\uD83D\uDCDE Telepon ' + ride.phone, 'ubGhost', function () { emit('uber:call', ride.id); });
    }
    route(sheet);
    el('p', 'ubPay', sheet, 'Tarif ' + money(ride.fare) + ' \u00b7 sudah ditahan dari penumpang');
    function act(a) { return function () { emit('uber:step', ride.id, a); }; }
    if (driver) {
      if (s === ACCEPTED) button(sheet, 'Saya sudah tiba', 'ubPrimary', act(ARRIVE));
      if (s === ARRIVED) button(sheet, 'Mulai perjalanan', 'ubPrimary', act(START));
      if (s === TRIP) button(sheet, 'Selesaikan perjalanan', 'ubPrimary', act(COMPLETE));
      button(sheet, ride.noshow ? 'Penumpang tidak muncul' : 'Batalkan order', 'ubGhost ubRed', function () {
        confirmBox('Batalkan order?', ride.status === TRIP ? 'Seluruh tarif dikembalikan ke penumpang.' : ride.noshow ? 'Penumpang dikenai biaya batal.' : 'Order dicarikan driver lain.', 'Batalkan', act(DRIVER_CANCEL));
      });
    } else if (s === TRIP) {
      button(sheet, 'Akhiri di sini', 'ubGhost ubRed', function () {
        confirmBox('Akhiri perjalanan?', 'Kamu membayar sesuai jarak yang sudah ditempuh.', 'Akhiri', act(END_EARLY));
      });
    } else {
      button(sheet, 'Batalkan pesanan', 'ubGhost ubRed', function () {
        confirmBox('Batalkan pesanan?', ride.fee ? 'Biaya pembatalan ' + money(ride.fee) + '.' : 'Tanpa biaya, tarif dikembalikan.', 'Batalkan', function () { emit('uber:cancel', ride.id); });
      });
    }
    live();
  }
  // bagian yang berubah tiap detik, tanpa membangun ulang sheet
  function live() {
    if (!ride) return;
    var e = sheet.querySelector('.ubEta'), d = sheet.querySelector('.ubDistance');
    if (e) e.textContent = pos && (ride.status === ACCEPTED || ride.status === TRIP) ? eta(pos.eta) : '';
    if (d) d.textContent = ride.status === SEARCHING ? 'Menghubungi driver di sekitar kota.'
      : pos && ride.status !== ARRIVED ? meters(pos.dist) + (ride.status === TRIP ? ' lagi ke tujuan' : ' ke titik jemput') : 'Di titik jemput';
  }
  function doneSheet() {
    el('h3', '', sheet, done.status === DONE ? 'Perjalanan selesai' : 'Order dibatalkan');
    el('p', 'ubNote', sheet, done.note);
    el('div', 'ubBig', sheet, money(done.paid));
    el('p', 'ubNote', sheet, done.role ? 'Pendapatanmu' : 'Total dibayar');
    if (!done.role && done.status === DONE) {
      var stars = el('div', 'ubStars', sheet);
      [1, 2, 3, 4, 5].forEach(function (n) {
        button(stars, '\u2605', '', function () {
          emit('uber:rate', done.id, n);
          Phone.all('#uberapp .ubStars button').forEach(function (b, i) { b.classList.toggle('on', i < n); b.disabled = true; });
        });
      });
    }
    button(sheet, 'Selesai', 'ubPrimary', function () { done = null; reset(); });
  }
  function driveSheet() {
    var head = el('div', 'ubHead', sheet);
    el('h3', '', head, me && me.online ? 'Kamu online' : 'Kamu offline');
    el('b', 'ubEta', head, me ? '\u2605 ' + me.rating : '');
    if (!me || !me.role) return el('p', 'ubNote', sheet, 'On duty sebagai faksi TRANS atau /jobduty sebagai supir taksi untuk menerima order.');
    el('p', 'ubNote', sheet, me.vehicle ? 'Kendaraan: ' + me.vehicle : 'Duduk di kursi kemudi kendaraanmu untuk melihat order.');
    button(sheet, me.online ? 'Offline' : 'Mulai online', me.online ? 'ubGhost' : 'ubPrimary', function () { emit('uber:online', me.online ? 0 : 1); });
    if (!me.online) return;
    if (!offers.length) return el('p', 'ubNote', sheet, 'Belum ada permintaan yang cocok.');
    var names = ['Uber Moto', 'UberX', 'UberXL', 'Uber Black'];
    offers.forEach(function (o) {
      var c = el('div', 'ubOffer', sheet), h = el('div', 'ubHead', c);
      el('b', '', h, money(o.fare));
      el('small', '', h, names[o.service]);
      el('p', '', c, o.name + ' \u00b7 ' + meters(o.away) + ' darimu \u00b7 perjalanan ' + meters(o.dist));
      var r = el('div', 'ubRoute', c);
      el('p', 'from', r, o.pname);
      el('p', 'to', r, o.dname);
      var row = el('div', 'ubPair', c);
      button(row, 'Tolak', 'ubGhost', function () { emit('uber:decline', o.id); });
      button(row, 'Terima', 'ubPrimary', function () { emit('uber:accept', o.id); });
    });
  }
  function historyScreen() {
    var box = el('div', 'ubSearch', top_);
    el('h2', '', box, 'Aktivitas');
    var list = el('div', 'ubResults', box);
    hist.forEach(function (h) {
      var c = el('button', 'ubHist', list), head = el('div', 'ubHead', c);
      el('b', '', head, h.dname);
      el('em', '', head, money(h.fare));
      el('small', '', c, (h.date || '') + ' \u00b7 ' + (h.driver ? 'Sebagai driver' : h.serviceName || ''));
      el('small', h.status === DONE ? 'ok' : 'bad', c, h.status === DONE ? 'Selesai' : h.status === 6 ? 'Dibatalkan' : 'Berlangsung');
      c.onclick = function () {
        Phone.alert(h.serviceName || 'Perjalanan', '', [{ label: 'Tutup', kind: 'bold' }], function (body) {
          [['Jemput', h.pname], ['Tujuan', h.dname], [h.driver ? 'Penumpang' : 'Driver', h.who || '-'],
          ['Kendaraan', h.car ? h.car + ' \u00b7 ' + h.plate : '-'], ['Jarak', meters(h.dist)], ['Pembayaran', money(h.fare)],
          ['Rating', h.rating ? '\u2605 ' + h.rating : '-'], ['Catatan', h.note || '-']].forEach(function (row) {
            el('p', '', body, row[0] + ': ' + row[1]);
          });
        });
      };
    });
    if (histLoading) Phone.loading(list);
    else if (!hist.length) Phone.state(list, 'empty', 'Belum ada perjalanan', 'Riwayat perjalananmu akan muncul di sini.');
    else if (histMore) button(list, 'Muat lagi', 'ubGhost', function () { histLoading = true; emit('uber:history', hist.length); render(); });
  }

  function render() {
    if (!map) return;
    top_.textContent = '';
    sheet.textContent = '';
    nav.textContent = '';
    pinEl.hidden = true;
    sheet.hidden = false;
    var scroll = 0;
    var tabs = [['ride', 'Beranda'], ['activity', 'Aktivitas']];
    if (me && (me.role || me.online || (ride && ride.role))) tabs.push(['drive', 'Drive']);
    tabs.forEach(function (t) {
      button(nav, t[1], tab === t[0] ? 'on' : '', function () {
        tab = t[0];
        if (tab === 'activity') { hist = []; histLoading = true; emit('uber:history', 0); }
        render(); focus();
      });
    });
    button(nav, 'Keluar', '', function () { Phone.emit('phone:home'); });

    if (tab === 'activity') { sheet.hidden = true; return historyScreen(); }
    if (done) return doneSheet();
    if (ride && (ride.role === 1) === (tab === 'drive')) return rideSheet();
    if (tab === 'drive') { driveSheet(); sheet.scrollTop = scroll; return; }
    if (step === 'search') { sheet.hidden = true; return searchScreen(); }
    if (step === 'food') return foodSheet();
    if (step === 'pin') { pinEl.hidden = false; return pinSheet(); }
    if (step === 'choose') return chooseSheet();
    homeSheet();
  }

  function toggle(on) {
    if (on === open) return;
    open = on;
    root.hidden = !on;
    clearTimeout(quoteTimer);
    if (!on) return;
    build();
    tab = 'ride';
    ride = pos = me = null;
    lastKey = '';
    offers = [];
    reset();
    emit('uber:open', 0);
  }

  Phone.on('uber:me', function (x, y, outdoor, cash, role, online, vehicle, rating, area) {
    var first = !me, before = me && [me.money, me.role, me.online, me.vehicle, me.outdoor].join();
    me = { x: +x, y: +y, outdoor: !!+outdoor, money: +cash, role: !!+role, online: !!+online, vehicle: String(vehicle), rating: String(rating), area: String(area) };
    if (!open || !map) return;
    var changed = before !== [me.money, me.role, me.online, me.vehicle, me.outdoor].join();
    // jangan membangun ulang saat pemain sedang mengetik atau menggeser peta
    if (changed && step !== 'search' && step !== 'food' && tab !== 'activity') render();
    if (first) { render(); focus(); }
    else if (step !== 'pin') map.set(points());
  });
  Phone.on('uber:placebegin', function () { incoming = []; });
  Phone.on('uber:place', function (id, name, kind, x, y) { incoming.push({ id: +id, name: String(name), kind: String(kind), x: +x, y: +y }); });
  Phone.on('uber:placeend', function () { places = incoming; if (step === 'search') render(); });
  Phone.on('uber:noride', function () {
    if (!ride) return;
    ride = pos = null;
    lastKey = '';
    if (!done) reset();
  });
  Phone.on('uber:ride', function (role, id, status, service, fare, dist, px, py, dx, dy) {
    pending = { role: +role, id: +id, status: +status, service: +service, fare: +fare, dist: +dist, from: { x: +px, y: +py }, to: { x: +dx, y: +dy } };
  });
  Phone.on('uber:rideinfo', function (pname, dname, name, phone, car, plate, rating, fee, noshow) {
    if (!pending) return;
    var r = pending;
    pending = null;
    r.pname = String(pname); r.dname = String(dname); r.name = String(name); r.phone = String(phone);
    r.car = String(car); r.plate = String(plate); r.rating = String(rating); r.fee = +fee; r.noshow = !!+noshow;
    var key = JSON.stringify(r);
    if (key === lastKey) return;
    var fresh = !ride || ride.status !== r.status || ride.id !== r.id;
    lastKey = key;
    ride = r;
    if (fresh) {
      done = null;
      if (tab !== 'activity') tab = r.role ? 'drive' : 'ride';
      if (!r.role) step = 'home';
      Phone.haptic();
    }
    render();
    if (fresh) focus();
  });
  Phone.on('uber:pos', function (dx, dy, a, rx, ry, dist, sec) {
    var first = !pos;
    pos = { dx: +dx, dy: +dy, a: +a, rx: +rx, ry: +ry, dist: +dist, eta: +sec };
    if (!map || !ride) return;
    if (first) focus(); else map.set(points());
    live();
  });
  Phone.on('uber:quote', function (token, dist, dur, from, to, x, y) {
    clearTimeout(quoteTimer);
    quote = { token: +token, dist: +dist, dur: +dur, from: String(from), to: String(to) };
    dest = { x: +x, y: +y, name: String(to), place: dest && dest.place };
    services = [];
  });
  Phone.on('uber:service', function (id, name, fare, count, wait) {
    services.push({ id: +id, name: String(name), fare: +fare, count: +count, wait: +wait });
    if (services.length === 4 && step === 'choose') { render(); focus(); }
  });
  var seenOffers = '';
  Phone.on('uber:offerbegin', function () { offerIn = []; });
  Phone.on('uber:offer', function (id, name, pname, dname, fare, service, away, dist) {
    offerIn.push({ id: +id, name: String(name), pname: String(pname), dname: String(dname), fare: +fare, service: +service, away: +away, dist: +dist });
  });
  Phone.on('uber:offerend', function () {
    var key = offerIn.map(function (o) { return o.id + ':' + Math.round(o.away / 100); }).join();
    offers = offerIn;
    if (key === seenOffers) return;
    seenOffers = key;
    if (tab === 'drive' && !ride && !done) { var top = sheet.scrollTop; render(); sheet.scrollTop = top; }
  });
  Phone.on('uber:done', function (role, id, status, paid, note) {
    done = { role: +role, id: +id, status: +status, paid: +paid, note: String(note) };
    ride = pos = null;
    lastKey = '';
    step = 'home';
    pickup = dest = quote = null;
    tab = done.role ? 'drive' : 'ride';
    render(); focus();
  });
  Phone.on('uber:histbegin', function (offset) { histIn = []; if (!+offset) hist = []; });
  Phone.on('uber:hist', function (id, driver, status, service, fare, dist, pname, dname, rating) {
    histIn.push({ id: +id, driver: !!+driver, status: +status, service: +service, fare: +fare, dist: +dist, pname: String(pname), dname: String(dname), rating: +rating });
  });
  Phone.on('uber:histinfo', function (id, who, car, plate, note, date, serviceName) {
    var h = histIn[histIn.length - 1];
    if (!h || h.id !== +id) return;
    h.who = String(who); h.car = String(car); h.plate = String(plate); h.note = String(note); h.date = String(date); h.serviceName = String(serviceName);
  });
  Phone.on('uber:histend', function (more) {
    hist = hist.concat(histIn);
    histIn = [];
    histMore = !!+more;
    histLoading = false;
    if (tab === 'activity') render();
  });
  Phone.on('uber:msg', function (ok, text) {
    if (!open) return;
    Phone.toast(Phone.clean(text));
    if (!+ok && step === 'choose' && !quote) reset();
    else if (!+ok && step === 'choose') Phone.haptic('error');
  });

  return { toggle: toggle };
})();
